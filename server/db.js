/* Base de données PostgreSQL.
   La connexion se règle avec DATABASE_URL dans server/.env.
   Les tables sont créées automatiquement au démarrage du serveur. */
const crypto = require('crypto');
const { Pool, types } = require('pg');
const config = require('./config');

// COUNT(*) et les entiers 64 bits arrivent en texte par défaut : on les convertit en nombres
types.setTypeParser(types.builtins.INT8, (v) => Number(v));

const pool = new Pool({
  connectionString: config.DATABASE_URL,
  ssl: config.DATABASE_SSL ? { rejectUnauthorized: true } : undefined,
  max: 10,
});
pool.on('error', (e) => console.error('PostgreSQL :', e.message));

/** Exécute une requête et renvoie toutes les lignes. */
async function all(sql, params = []) { return (await pool.query(sql, params)).rows; }
/** Exécute une requête et renvoie la première ligne (ou undefined). */
async function one(sql, params = []) { return (await pool.query(sql, params)).rows[0]; }
/** Exécute une requête et renvoie le nombre de lignes touchées. */
async function run(sql, params = []) { return (await pool.query(sql, params)).rowCount; }

/** Exécute `fn` dans une transaction : tout est enregistré, ou rien. */
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const q = {
      all: async (s, p = []) => (await client.query(s, p)).rows,
      one: async (s, p = []) => (await client.query(s, p)).rows[0],
      run: async (s, p = []) => (await client.query(s, p)).rowCount,
    };
    const result = await fn(q);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS files (
    id         TEXT PRIMARY KEY,
    kind       TEXT NOT NULL,              -- 'cv', 'logo' ou 'cahier'
    name       TEXT NOT NULL DEFAULT '',   -- nom d'origine du fichier
    mime       TEXT NOT NULL,
    size       INTEGER NOT NULL,
    data       BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS offers (
    id          SERIAL PRIMARY KEY,
    type        TEXT NOT NULL CHECK (type IN ('Stage', 'Emploi')),
    title       TEXT NOT NULL,
    place       TEXT NOT NULL DEFAULT 'Sfax',
    duration    TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    profile     TEXT NOT NULL DEFAULT '',
    published   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS applications (
    id          SERIAL PRIMARY KEY,
    offer_id    INTEGER REFERENCES offers(id) ON DELETE SET NULL,
    offer_title TEXT NOT NULL,
    type        TEXT NOT NULL,
    name        TEXT NOT NULL,
    email       TEXT NOT NULL,
    phone       TEXT NOT NULL,
    education   TEXT NOT NULL,
    period      TEXT NOT NULL DEFAULT '',
    cv_link     TEXT NOT NULL DEFAULT '',
    cv_file     TEXT NOT NULL DEFAULT '',  -- id dans la table files
    cv_name     TEXT NOT NULL DEFAULT '',
    message     TEXT NOT NULL DEFAULT '',
    status      TEXT NOT NULL DEFAULT 'nouvelle',
    notes       TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS quotes (
    id          SERIAL PRIMARY KEY,
    name        TEXT NOT NULL,
    company     TEXT NOT NULL DEFAULT '',
    phone       TEXT NOT NULL,
    email       TEXT NOT NULL DEFAULT '',
    sector      TEXT NOT NULL DEFAULT '',
    service     TEXT NOT NULL DEFAULT '',
    location    TEXT NOT NULL DEFAULT '',
    deadline    TEXT NOT NULL DEFAULT '',
    message     TEXT NOT NULL,
    status      TEXT NOT NULL DEFAULT 'nouveau',
    amount      TEXT NOT NULL DEFAULT '',
    notes       TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value JSONB NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sectors (
    id       SERIAL PRIMARY KEY,
    title    TEXT NOT NULL UNIQUE,
    text     TEXT NOT NULL DEFAULT '',
    icon     TEXT NOT NULL DEFAULT 'bolt',
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS client_refs (
    id       SERIAL PRIMARY KEY,
    client   TEXT NOT NULL,
    sector   TEXT NOT NULL DEFAULT '',
    project  TEXT NOT NULL DEFAULT '',
    logo     TEXT NOT NULL DEFAULT '',     -- id dans la table files
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS applications_status_idx ON applications (status);
  CREATE INDEX IF NOT EXISTS quotes_status_idx ON quotes (status);

  -- Cahier des charges joint à une demande de devis (ajouté après coup aux bases existantes)
  ALTER TABLE quotes ADD COLUMN IF NOT EXISTS spec_file TEXT NOT NULL DEFAULT '';  -- id dans la table files
  ALTER TABLE quotes ADD COLUMN IF NOT EXISTS spec_name TEXT NOT NULL DEFAULT '';
  ALTER TABLE quotes ALTER COLUMN message SET DEFAULT '';
  -- 'devis' (page Devis) ou 'consultation' (formulaire de la page d'accueil)
  ALTER TABLE quotes ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'devis';

  -- Appareils inscrits aux notifications push de l'espace admin
  CREATE TABLE IF NOT EXISTS push_subscriptions (
    endpoint   TEXT PRIMARY KEY,
    p256dh     TEXT NOT NULL,
    auth       TEXT NOT NULL,
    device     TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
`;

/** Crée les tables si besoin et remplit le contenu de départ (sauf seed: false). */
async function init({ seed = true } = {}) {
  // Les accents et caractères arabes exigent une base en UTF-8
  const { enc } = await one('SELECT pg_encoding_to_char(encoding) AS enc FROM pg_database WHERE datname = current_database()');
  if (enc !== 'UTF8') {
    throw new Error(`la base est en ${enc} au lieu de UTF8. Recréez-la avec :\n` +
      `   CREATE DATABASE emis ENCODING 'UTF8' TEMPLATE template0;`);
  }
  await pool.query(SCHEMA);
  if (!seed) return;
  const data = require('./seed.json');
  await tx(async (q) => {
    await q.run(`INSERT INTO settings (key, value) VALUES ('contact', $1) ON CONFLICT (key) DO NOTHING`, [JSON.stringify(data.contact)]);
    if (!(await q.one('SELECT COUNT(*) AS n FROM sectors')).n) {
      for (const [i, s] of data.sectors.entries()) {
        await q.run('INSERT INTO sectors (title, text, icon, position) VALUES ($1, $2, $3, $4)', [s.title, s.text, s.icon, i]);
      }
    }
    if (!(await q.one('SELECT COUNT(*) AS n FROM client_refs')).n) {
      for (const [i, r] of data.references.entries()) {
        await q.run('INSERT INTO client_refs (client, sector, project, position) VALUES ($1, $2, $3, $4)', [r.client, r.sector, r.project, i]);
      }
    }
  });
}

/** Clé de signature des sessions admin : SESSION_SECRET, sinon générée une fois et gardée en base. */
async function sessionSecret() {
  if (config.SESSION_SECRET) return config.SESSION_SECRET;
  await run(`INSERT INTO settings (key, value) VALUES ('session_secret', $1) ON CONFLICT (key) DO NOTHING`,
    [JSON.stringify(crypto.randomBytes(48).toString('hex'))]);
  return (await one(`SELECT value FROM settings WHERE key = 'session_secret'`)).value;
}

/* --------------------------------------------------- fichiers (CV, logos) */
async function saveFile(q, kind, file) {
  const id = crypto.randomUUID();
  await q.run('INSERT INTO files (id, kind, name, mime, size, data) VALUES ($1, $2, $3, $4, $5, $6)',
    [id, kind, file.originalname.slice(0, 200), file.mimetype, file.size, file.buffer]);
  return id;
}
const getFile = (id, kind) => one('SELECT name, mime, size, data FROM files WHERE id = $1 AND kind = $2', [id, kind]);
const deleteFile = (q, id) => (id ? q.run('DELETE FROM files WHERE id = $1', [id]) : 0);

module.exports = { pool, all, one, run, tx, init, sessionSecret, saveFile, getFile, deleteFile };
