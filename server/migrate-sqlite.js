/* Transfert des données de l'ancienne base SQLite (server/data/emis.db) vers PostgreSQL.

   Utilisation :   npm run migrate-sqlite
             ou    node server/migrate-sqlite.js [chemin/vers/emis.db] [--replace]

   - Les CV (server/data/cv/) et logos (server/data/logos/) sont copiés dans PostgreSQL.
   - Les numéros (offres, candidatures, devis D-0001…) sont conservés.
   - Par sécurité, le script refuse de s'exécuter si PostgreSQL contient déjà des offres,
     candidatures ou devis. Ajoutez --replace pour TOUT effacer côté PostgreSQL avant le transfert.
   - La base SQLite n'est pas modifiée. */
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const Database = require('better-sqlite3');
const db = require('./db');

const args = process.argv.slice(2);
const replace = args.includes('--replace');
const sqlitePath = path.resolve(args.find((a) => !a.startsWith('--')) || path.join(__dirname, 'data', 'emis.db'));
const dataDir = path.dirname(sqlitePath);

const MIME = {
  '.pdf': 'application/pdf', '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
};
const date = (s) => (s ? s.replace(' ', 'T') + 'Z' : new Date().toISOString()); // dates SQLite = UTC sans fuseau

async function main() {
  if (!fs.existsSync(sqlitePath)) throw new Error(`Base SQLite introuvable : ${sqlitePath}`);
  const lite = new Database(sqlitePath, { readonly: true, fileMustExist: true });
  const has = (t) => !!lite.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);
  const rows = (t) => (has(t) ? lite.prepare(`SELECT * FROM ${t} ORDER BY id`).all() : []);

  await db.init({ seed: false });

  const { n } = await db.one(`SELECT (SELECT COUNT(*) FROM offers) + (SELECT COUNT(*) FROM applications) + (SELECT COUNT(*) FROM quotes) AS n`);
  if (n && !replace) {
    throw new Error(`PostgreSQL contient déjà ${n} offre(s)/candidature(s)/devis. Relancez avec --replace pour tout remplacer.`);
  }

  const missingFiles = [];
  /** Lit un fichier de l'ancien dossier (cv/ ou logos/) et le range dans la table files. */
  async function copyFile(q, kind, folder, name, originalName) {
    if (!name) return '';
    const p = path.join(dataDir, folder, path.basename(name));
    if (!fs.existsSync(p)) { missingFiles.push(p); return ''; }
    const data = fs.readFileSync(p);
    const id = crypto.randomUUID();
    await q.run('INSERT INTO files (id, kind, name, mime, size, data) VALUES ($1, $2, $3, $4, $5, $6)',
      [id, kind, originalName || name, MIME[path.extname(name).toLowerCase()] || 'application/octet-stream', data.length, data]);
    return id;
  }

  const counts = await db.tx(async (q) => {
    await q.run('TRUNCATE files, applications, quotes, offers, client_refs, sectors RESTART IDENTITY CASCADE');
    await q.run(`DELETE FROM settings WHERE key = 'contact'`);

    const offers = rows('offers');
    for (const o of offers) {
      await q.run(`INSERT INTO offers (id, type, title, place, duration, description, profile, published, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [o.id, o.type, o.title, o.place, o.duration, o.description, o.profile ?? '', !!o.published, date(o.created_at), date(o.updated_at)]);
    }

    const apps = rows('applications');
    for (const a of apps) {
      const cv = await copyFile(q, 'cv', 'cv', a.cv_file, a.cv_name);
      await q.run(`INSERT INTO applications (id, offer_id, offer_title, type, name, email, phone, education, period, cv_link, cv_file, cv_name, message, status, notes, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [a.id, a.offer_id, a.offer_title, a.type, a.name, a.email, a.phone, a.education, a.period, a.cv_link,
          cv, cv ? a.cv_name : '', a.message ?? '', a.status, a.notes, date(a.created_at)]);
    }

    const quotes = rows('quotes');
    for (const d of quotes) {
      await q.run(`INSERT INTO quotes (id, name, company, phone, email, sector, service, location, deadline, message, status, amount, notes, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [d.id, d.name, d.company, d.phone, d.email, d.sector, d.service, d.location, d.deadline, d.message, d.status, d.amount ?? '', d.notes, date(d.created_at)]);
    }

    // Contenu du site (si l'ancienne base l'avait déjà, sinon contenu de départ)
    const seed = require('./seed.json');
    const contact = has('settings') && lite.prepare(`SELECT value FROM settings WHERE key = 'contact'`).get();
    await q.run(`INSERT INTO settings (key, value) VALUES ('contact', $1)`, [contact ? contact.value : JSON.stringify(seed.contact)]);

    const sectors = has('sectors') ? rows('sectors') : seed.sectors.map((s, i) => ({ id: i + 1, ...s, position: i }));
    for (const s of sectors) {
      await q.run('INSERT INTO sectors (id, title, text, icon, position) VALUES ($1, $2, $3, $4, $5)', [s.id, s.title, s.text, s.icon, s.position]);
    }

    const refs = has('client_refs') ? rows('client_refs') : seed.references.map((r, i) => ({ id: i + 1, ...r, logo: '', position: i }));
    for (const r of refs) {
      const logo = await copyFile(q, 'logo', 'logos', r.logo, '');
      await q.run('INSERT INTO client_refs (id, client, sector, project, logo, position) VALUES ($1, $2, $3, $4, $5, $6)',
        [r.id, r.client, r.sector, r.project, logo, r.position]);
    }

    // Les prochains numéros continuent après les numéros transférés
    for (const t of ['offers', 'applications', 'quotes', 'sectors', 'client_refs']) {
      await q.run(`SELECT setval(pg_get_serial_sequence('${t}', 'id'), COALESCE((SELECT MAX(id) FROM ${t}), 1), (SELECT COUNT(*) > 0 FROM ${t}))`);
    }
    return { offers: offers.length, applications: apps.length, quotes: quotes.length, sectors: sectors.length, references: refs.length };
  });

  const { files } = await db.one('SELECT COUNT(*) AS files FROM files');
  console.log('\n✔ Transfert terminé :');
  console.log(`   ${counts.offers} offre(s), ${counts.applications} candidature(s), ${counts.quotes} devis,`);
  console.log(`   ${counts.sectors} secteur(s), ${counts.references} référence(s), ${files} fichier(s) (CV et logos).`);
  if (missingFiles.length) console.warn(`\n⚠  ${missingFiles.length} fichier(s) introuvable(s), ignoré(s) :\n   ` + missingFiles.join('\n   '));
  console.log(`\nL'ancienne base n'a pas été modifiée : ${sqlitePath}\n`);
  lite.close();
}

main()
  .catch((e) => { console.error('\n✖ ' + e.message + '\n'); process.exitCode = 1; })
  .finally(() => db.pool.end());
