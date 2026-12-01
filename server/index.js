/* Serveur EMIS : API (offres, candidatures, devis, admin) + site Angular compilé.
   Données : PostgreSQL (voir db.js). */
const path = require('path');
const fs = require('fs');
const express = require('express');
const multer = require('multer');
const config = require('./config');
const db = require('./db');
const { checkCredentials, createToken, requireAdmin, setSecret } = require('./auth');
const { HttpError, bad, str, intId, ah } = require('./http');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '100kb' }));
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('X-Frame-Options', 'SAMEORIGIN'); // le site ne peut pas être affiché dans un autre site
  next();
});

/* ------------------------------------------------------------------ outils */
const APP_STATUS = ['nouvelle', 'etude', 'entretien', 'retenue', 'refusee'];
const QUOTE_STATUS = ['nouveau', 'en_cours', 'envoye', 'accepte', 'refuse'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Limiteur simple en mémoire : `max` requêtes par `minutes` et par adresse IP. */
function rateLimit(max, minutes) {
  const hits = new Map();
  setInterval(() => hits.clear(), minutes * 60 * 1000).unref();
  return (req, res, next) => {
    const n = (hits.get(req.ip) || 0) + 1;
    hits.set(req.ip, n);
    if (n > max) return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
    next();
  };
}

/** Copie par email via FormSubmit, sans bloquer la réponse. */
function notify(endpoint, payload) {
  if (!endpoint) return;
  fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _template: 'table', _captcha: 'false', ...payload }),
  }).catch((e) => console.warn('Notification email non envoyée :', e.message));
}

/* ------------------------------------- envoi des CV (gardés en base, table files) */
const CV_TYPES = {
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
};
const cvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20 },
  fileFilter: (req, file, cb) => {
    const type = CV_TYPES[path.extname(file.originalname).toLowerCase()];
    if (!type) return cb(new HttpError(400, 'Format de CV accepté : PDF, Word, JPG ou PNG.'));
    file.mimetype = type; // on ne fait pas confiance au type annoncé par le navigateur
    cb(null, true);
  },
});
const withCv = (req, res, next) => cvUpload.single('cv')(req, res, (err) =>
  next(err?.code === 'LIMIT_FILE_SIZE' ? new HttpError(400, 'Le CV ne doit pas dépasser 5 Mo.') : err));

/* ============================================================ API PUBLIQUE */
const OFFER_PUBLIC = 'id, type, title, place, duration, description, profile, created_at';

app.get('/api/offers', ah(async (req, res) => {
  res.json(await db.all(`SELECT ${OFFER_PUBLIC} FROM offers WHERE published ORDER BY created_at DESC, id DESC`));
}));

app.get('/api/offers/:id', ah(async (req, res) => {
  const o = await db.one(`SELECT ${OFFER_PUBLIC} FROM offers WHERE id = $1 AND published`, [intId(req.params.id)]);
  if (!o) throw new HttpError(404, 'Offre introuvable ou clôturée.');
  res.json(o);
}));

app.post('/api/applications', rateLimit(10, 15), withCv, ah(async (req, res) => {
  const b = req.body;
  if (str(b.site)) return res.status(201).json({ ok: true }); // robot

  const offer = await db.one('SELECT id, title, type FROM offers WHERE id = $1 AND published', [intId(b.offer_id)]);
  const a = {
    offer_id: offer?.id ?? null,
    offer_title: offer ? `${offer.type} – ${offer.title}` : 'Candidature spontanée',
    type: b.type === 'Emploi' ? 'Emploi' : 'Stage',
    name: str(b.name, 120), email: str(b.email, 160), phone: str(b.phone, 40),
    education: str(b.education, 200), period: str(b.period, 120),
    cv_link: str(b.cv_link, 500), message: str(b.message, 4000),
    cv_name: req.file ? str(req.file.originalname, 200) : '',
  };
  if (!a.name || !EMAIL_RE.test(a.email) || !a.phone || !a.education) bad('Champs obligatoires manquants ou invalides.');
  if (a.cv_link && !/^https?:\/\//i.test(a.cv_link)) bad('Le lien du CV doit commencer par http(s)://');

  const id = await db.tx(async (q) => {
    const cvFile = req.file ? await db.saveFile(q, 'cv', req.file) : '';
    return (await q.one(`INSERT INTO applications (offer_id, offer_title, type, name, email, phone, education, period, cv_link, cv_file, cv_name, message)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
      [a.offer_id, a.offer_title, a.type, a.name, a.email, a.phone, a.education, a.period, a.cv_link, cvFile, a.cv_name, a.message])).id;
  });

  notify(config.NOTIFY_RECRUTEMENT, {
    _subject: `Candidature ${a.type} – ${a.offer_title} – ${a.name}`,
    Poste: a.offer_title, Recherche: a.type, Nom: a.name, email: a.email, Téléphone: a.phone,
    Formation: a.education, ...(a.type === 'Stage' ? { 'Période de stage': a.period || 'Non précisée' } : {}),
    CV: req.file ? 'Fichier joint (à consulter dans l’espace admin)' : a.cv_link || 'Non fourni',
    Motivation: a.message || 'Non fournie',
  });
  res.status(201).json({ ok: true, id });
}));

app.post('/api/quotes', rateLimit(10, 15), ah(async (req, res) => {
  const b = req.body || {};
  if (str(b.site)) return res.status(201).json({ ok: true }); // robot
  const q = {
    name: str(b.name, 120), company: str(b.company, 160), phone: str(b.phone, 40), email: str(b.email, 160),
    sector: str(b.sector, 80), service: str(b.service, 120), location: str(b.location, 160),
    deadline: str(b.deadline, 80), message: str(b.message, 4000),
  };
  if (!q.name || !q.phone || q.message.length < 10) bad('Champs obligatoires manquants.');
  if (q.email && !EMAIL_RE.test(q.email)) bad('Adresse email invalide.');

  const { id } = await db.one(`INSERT INTO quotes (name, company, phone, email, sector, service, location, deadline, message)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [q.name, q.company, q.phone, q.email, q.sector, q.service, q.location, q.deadline, q.message]);
  const ref = `D-${String(id).padStart(4, '0')}`;

  notify(config.NOTIFY_DEVIS, {
    _subject: `Demande de devis ${ref} – ${q.service || 'site EMIS'} – ${q.name}`,
    Référence: ref, Nom: q.name, Société: q.company || '—', Téléphone: q.phone, email: q.email || 'non renseigné',
    Secteur: q.sector || '—', Service: q.service || 'Non précisé', Lieu: q.location || '—', Délai: q.deadline || '—',
    Message: q.message,
  });
  res.status(201).json({ ok: true, ref });
}));

/* ================================================================== ADMIN */
app.post('/api/admin/login', rateLimit(8, 15), (req, res) => {
  const { username, password } = req.body || {};
  if (!checkCredentials(str(username, 100), typeof password === 'string' ? password : '')) {
    return res.status(401).json({ error: 'Identifiant ou mot de passe incorrect.' });
  }
  res.json({ token: createToken(str(username, 100)), user: str(username, 100) });
});

const admin = express.Router();
admin.use(requireAdmin);

admin.get('/me', (req, res) => res.json({ user: req.admin.u }));

admin.get('/stats', ah(async (req, res) => {
  const counts = await db.one(`SELECT
    (SELECT COUNT(*) FROM offers WHERE published) AS offers,
    (SELECT COUNT(*) FROM offers) AS "offersTotal",
    (SELECT COUNT(*) FROM applications WHERE status = 'nouvelle') AS "applicationsNew",
    (SELECT COUNT(*) FROM applications) AS applications,
    (SELECT COUNT(*) FROM quotes WHERE status = 'nouveau') AS "quotesNew",
    (SELECT COUNT(*) FROM quotes WHERE status IN ('nouveau', 'en_cours', 'envoye')) AS "quotesOpen",
    (SELECT COUNT(*) FROM quotes) AS quotes`);
  res.json({
    ...counts,
    recentApplications: await db.all('SELECT id, name, offer_title, status, created_at FROM applications ORDER BY id DESC LIMIT 5'),
    recentQuotes: await db.all('SELECT id, name, company, service, status, created_at FROM quotes ORDER BY id DESC LIMIT 5'),
  });
}));

/* --- Offres --- */
function readOffer(b) {
  const o = [
    b.type === 'Emploi' ? 'Emploi' : 'Stage',
    str(b.title, 160), str(b.place, 120) || 'Sfax', str(b.duration, 120),
    str(b.description, 6000), str(b.profile, 6000), Boolean(b.published),
  ];
  if (!o[1]) bad('Le titre est obligatoire.');
  return o;
}

admin.get('/offers', ah(async (req, res) => {
  res.json(await db.all(`SELECT o.*, (SELECT COUNT(*) FROM applications a WHERE a.offer_id = o.id) AS applications
    FROM offers o ORDER BY o.created_at DESC, o.id DESC`));
}));

admin.post('/offers', ah(async (req, res) => {
  res.status(201).json(await db.one(`INSERT INTO offers (type, title, place, duration, description, profile, published)
    VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`, readOffer(req.body || {})));
}));

admin.put('/offers/:id', ah(async (req, res) => {
  const o = await db.one(`UPDATE offers SET type = $1, title = $2, place = $3, duration = $4,
    description = $5, profile = $6, published = $7, updated_at = now() WHERE id = $8 RETURNING *`,
    [...readOffer(req.body || {}), intId(req.params.id)]);
  if (!o) throw new HttpError(404, 'Offre introuvable.');
  res.json(o);
}));

admin.delete('/offers/:id', ah(async (req, res) => {
  await db.run('DELETE FROM offers WHERE id = $1', [intId(req.params.id)]);
  res.status(204).end();
}));

/* --- Candidatures --- */
admin.get('/applications', ah(async (req, res) => {
  res.json(await db.all('SELECT * FROM applications ORDER BY id DESC'));
}));

admin.patch('/applications/:id', ah(async (req, res) => {
  const b = req.body || {};
  const cur = await db.one('SELECT * FROM applications WHERE id = $1', [intId(req.params.id)]);
  if (!cur) throw new HttpError(404, 'Candidature introuvable.');
  const status = b.status === undefined ? cur.status : b.status;
  if (!APP_STATUS.includes(status)) bad('Statut inconnu.');
  const notes = b.notes === undefined ? cur.notes : str(b.notes, 4000);
  res.json(await db.one('UPDATE applications SET status = $1, notes = $2 WHERE id = $3 RETURNING *', [status, notes, cur.id]));
}));

admin.get('/applications/:id/cv', ah(async (req, res) => {
  const a = await db.one('SELECT cv_file, cv_name FROM applications WHERE id = $1', [intId(req.params.id)]);
  const file = a?.cv_file && (await db.getFile(a.cv_file, 'cv'));
  if (!file) throw new HttpError(404, 'CV introuvable.');
  res.attachment(a.cv_name || file.name || 'cv');
  res.set('Content-Type', file.mime);
  res.set('Cache-Control', 'private, no-store');
  res.send(file.data);
}));

admin.delete('/applications/:id', ah(async (req, res) => {
  await db.tx(async (q) => {
    const a = await q.one('DELETE FROM applications WHERE id = $1 RETURNING cv_file', [intId(req.params.id)]);
    if (a) await db.deleteFile(q, a.cv_file);
  });
  res.status(204).end();
}));

/* --- Devis --- */
admin.get('/quotes', ah(async (req, res) => {
  res.json(await db.all('SELECT * FROM quotes ORDER BY id DESC'));
}));

admin.patch('/quotes/:id', ah(async (req, res) => {
  const b = req.body || {};
  const cur = await db.one('SELECT * FROM quotes WHERE id = $1', [intId(req.params.id)]);
  if (!cur) throw new HttpError(404, 'Devis introuvable.');
  const status = b.status === undefined ? cur.status : b.status;
  const notes = b.notes === undefined ? cur.notes : str(b.notes, 4000);
  const amount = b.amount === undefined ? cur.amount : str(b.amount, 60);
  if (!QUOTE_STATUS.includes(status)) bad('Statut inconnu.');
  res.json(await db.one('UPDATE quotes SET status = $1, notes = $2, amount = $3 WHERE id = $4 RETURNING *', [status, notes, amount, cur.id]));
}));

admin.delete('/quotes/:id', ah(async (req, res) => {
  await db.run('DELETE FROM quotes WHERE id = $1', [intId(req.params.id)]);
  res.status(204).end();
}));

/* --- Contenu du site : coordonnées, secteurs, références --- */
require('./content').register(app, admin);

app.use('/api/admin', admin);
app.use('/api', (req, res) => res.status(404).json({ error: 'Route inconnue.' }));

/* ===================================================== SITE ANGULAR COMPILÉ */
if (fs.existsSync(config.STATIC_DIR)) {
  app.use(express.static(config.STATIC_DIR, { index: false, maxAge: '7d', setHeaders: (res, p) => {
    if (p.endsWith('.html')) res.set('Cache-Control', 'no-cache');
  } }));
  // Toutes les autres adresses (/offres, /devis, /admin…) renvoient l'application Angular
  app.get('*', (req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(config.STATIC_DIR, 'index.html')));
} else {
  console.warn('Site non compilé (dist/ absent) : lancez « npm run build » ou utilisez « npm start » en développement.');
}

/* ------------------------------------------------------------- erreurs */
app.use((err, req, res, next) => {
  const status = err.status || (err instanceof multer.MulterError ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Erreur du serveur. Réessayez plus tard.' : err.message });
});

/* ------------------------------------------------------------- démarrage */
(async () => {
  try {
    await db.init();
    setSecret(await db.sessionSecret());
  } catch (e) {
    const refused = e.code === 'ECONNREFUSED' || e.errors?.some((x) => x.code === 'ECONNREFUSED');
    console.error('\n✖  Connexion à PostgreSQL impossible :', refused ? 'aucun serveur PostgreSQL ne répond à cette adresse.' : e.message || e.code);
    console.error('   Vérifiez DATABASE_URL dans server/.env et que PostgreSQL est démarré.\n');
    process.exit(1);
  }
  const ready = () => console.log(`Serveur EMIS prêt sur http://${config.HOST || 'localhost'}:${config.PORT} (PostgreSQL)`);
  if (config.HOST) app.listen(config.PORT, config.HOST, ready);
  else app.listen(config.PORT, ready);
})();
