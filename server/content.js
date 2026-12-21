/* Contenu du site modifiable depuis l'admin : coordonnées, secteurs, références clients.
   Les tables sont créées par db.js ; les logos sont gardés en base (table files). */
const path = require('path');
const multer = require('multer');
const db = require('./db');
const { HttpError, bad, str, intId, ah } = require('./http');

const ICONS = ['egg', 'factory', 'office', 'health', 'drop', 'bolt', 'wrench', 'building', 'chip', 'sun', 'board', 'shield', 'user', 'clock', 'pin'];
const httpsUrl = (v) => { const s = str(v, 300); return /^https:\/\/\S+$/i.test(s) ? s : ''; };
/** Emplacement sur la carte : lien Google Maps, ou coordonnées GPS « 34.79, 10.61 » transformées en lien. */
function mapUrl(v) {
  const s = str(v, 500);
  if (!s) return '';
  const gps = s.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (gps) return `https://www.google.com/maps/search/?api=1&query=${gps[1]},${gps[2]}`;
  if (/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.[a-z.]+|(www\.)?google\.[a-z.]+\/maps)\S*$/i.test(s)) return s;
  bad('Emplacement : collez un lien Google Maps (https://maps.app.goo.gl/…) ou des coordonnées GPS (ex. 34.7955, 10.6120).');
}

// Pas de SVG : il pourrait contenir du code
const LOGO_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const logoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024, files: 1, fields: 10 },
  fileFilter: (req, file, cb) => {
    const type = LOGO_TYPES[path.extname(file.originalname).toLowerCase()];
    if (!type) return cb(new HttpError(400, 'Logo accepté : PNG, JPG ou WebP.'));
    file.mimetype = type;
    cb(null, true);
  },
});
const withLogo = (req, res, next) => logoUpload.single('logo')(req, res, (err) =>
  next(err?.code === 'LIMIT_FILE_SIZE' ? new HttpError(400, 'Le logo ne doit pas dépasser 1 Mo.') : err));

const getContact = async () => (await db.one(`SELECT value FROM settings WHERE key = 'contact'`)).value;
const listSectors = () => db.all('SELECT id, title, text, icon, position FROM sectors ORDER BY position, id');
const logoUrl = (r) => ({ ...r, logo: r.logo ? `uploads/logos/${r.logo}` : '' });
const listRefs = async () => (await db.all('SELECT id, client, sector, project, logo, position FROM client_refs ORDER BY position, id')).map(logoUrl);

/* Logo du site et icône de l'onglet, remplaçables depuis l'admin (vide = fichiers d'origine du site) */
const BRAND = { logo: 'site_logo', icon: 'site_icon' };
async function getBrand() {
  const rows = await db.all(`SELECT key, value FROM settings WHERE key IN ('site_logo', 'site_icon')`);
  const b = { logo: '', icon: '' };
  for (const r of rows) if (r.value?.id) b[r.key === 'site_logo' ? 'logo' : 'icon'] = `uploads/logos/${r.value.id}`;
  return b;
}
const brandKey = (which) => BRAND[which] || bad('Élément inconnu.');

/** Enregistre un nouvel ordre d'affichage à partir d'une liste d'ids. */
async function reorder(table, ids) {
  if (!Array.isArray(ids) || ids.length > 1000) bad('Liste invalide.');
  await db.tx(async (q) => {
    for (const [i, id] of ids.entries()) await q.run(`UPDATE ${table} SET position = $1 WHERE id = $2`, [i, intId(id)]);
  });
}

function register(app, admin) {
  // Logos des clients, publics (l'identifiant change à chaque nouveau logo : cache long possible)
  app.get('/uploads/logos/:id', ah(async (req, res) => {
    const f = /^[0-9a-f-]{36}$/.test(req.params.id) && (await db.getFile(req.params.id, 'logo'));
    if (!f) throw new HttpError(404, 'Logo introuvable.');
    res.set({ 'Content-Type': f.mime, 'Cache-Control': 'public, max-age=31536000, immutable' }).send(f.data);
  }));

  // Tout le contenu modifiable, en un seul appel pour le site public
  app.get('/api/site', ah(async (req, res) => {
    res.set('Cache-Control', 'no-cache');
    const [contact, sectors, references, brand] = await Promise.all([getContact(), listSectors(), listRefs(), getBrand()]);
    res.json({ contact, sectors, references, brand });
  }));

  /* --- Coordonnées --- */
  admin.get('/contact', ah(async (req, res) => res.json(await getContact())));
  admin.put('/contact', ah(async (req, res) => {
    const b = req.body || {};
    const c = {
      tel: str(b.tel, 40), fax: str(b.fax, 40), email: str(b.email, 160), address: str(b.address, 300),
      gsm: (Array.isArray(b.gsm) ? b.gsm : []).map((g) => str(g, 40)).filter(Boolean).slice(0, 5),
      hours: str(b.hours, 300),
      map: mapUrl(b.map),
      linkedin: httpsUrl(b.linkedin), facebook: httpsUrl(b.facebook),
    };
    if (!c.tel || !c.email || !c.address) bad('Téléphone, email et adresse sont obligatoires.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)) bad('Adresse email invalide.');
    if ((str(b.linkedin) && !c.linkedin) || (str(b.facebook) && !c.facebook)) bad('Les liens doivent commencer par https://');
    await db.run(`INSERT INTO settings (key, value) VALUES ('contact', $1)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [JSON.stringify(c)]);
    res.json(c);
  }));

  /* --- Logo du site et icône de l'onglet --- */
  admin.get('/brand', ah(async (req, res) => res.json(await getBrand())));
  admin.put('/brand/:which', withLogo, ah(async (req, res) => {
    const key = brandKey(req.params.which);
    if (!req.file) bad('Choisissez une image.');
    await db.tx(async (q) => {
      const cur = await q.one('SELECT value FROM settings WHERE key = $1 FOR UPDATE', [key]);
      await db.deleteFile(q, cur?.value?.id);
      const id = await db.saveFile(q, 'logo', req.file);
      await q.run(`INSERT INTO settings (key, value) VALUES ($1, $2)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, [key, JSON.stringify({ id })]);
    });
    res.json(await getBrand());
  }));
  admin.delete('/brand/:which', ah(async (req, res) => {
    const key = brandKey(req.params.which);
    await db.tx(async (q) => {
      const cur = await q.one('DELETE FROM settings WHERE key = $1 RETURNING value', [key]);
      await db.deleteFile(q, cur?.value?.id);
    });
    res.json(await getBrand());
  }));

  /* --- Secteurs --- */
  const readSector = (b) => {
    const s = { title: str(b.title, 60), text: str(b.text, 200), icon: ICONS.includes(b.icon) ? b.icon : 'bolt' };
    if (!s.title) bad('Le nom du secteur est obligatoire.');
    return s;
  };
  const sectorTaken = (q, title, id = 0) => q.one('SELECT 1 FROM sectors WHERE lower(title) = lower($1) AND id <> $2', [title, id]);

  admin.get('/sectors', ah(async (req, res) => {
    res.json(await db.all(`SELECT s.id, s.title, s.text, s.icon, s.position,
      (SELECT COUNT(*) FROM client_refs r WHERE r.sector = s.title) AS refs
      FROM sectors s ORDER BY s.position, s.id`));
  }));
  admin.post('/sectors', ah(async (req, res) => {
    const s = readSector(req.body || {});
    res.status(201).json(await db.tx(async (q) => {
      if (await sectorTaken(q, s.title)) bad('Ce secteur existe déjà.');
      return q.one(`INSERT INTO sectors (title, text, icon, position)
        VALUES ($1, $2, $3, (SELECT COALESCE(MAX(position), -1) + 1 FROM sectors)) RETURNING *`, [s.title, s.text, s.icon]);
    }));
  }));
  admin.put('/sectors/:id', ah(async (req, res) => {
    const id = intId(req.params.id);
    const s = readSector(req.body || {});
    res.json(await db.tx(async (q) => {
      const cur = await q.one('SELECT * FROM sectors WHERE id = $1 FOR UPDATE', [id]);
      if (!cur) throw new HttpError(404, 'Secteur introuvable.');
      if (await sectorTaken(q, s.title, id)) bad('Ce secteur existe déjà.');
      // Renommage : les références suivent
      await q.run('UPDATE client_refs SET sector = $1 WHERE sector = $2', [s.title, cur.title]);
      return q.one('UPDATE sectors SET title = $1, text = $2, icon = $3 WHERE id = $4 RETURNING *', [s.title, s.text, s.icon, id]);
    }));
  }));
  admin.delete('/sectors/:id', ah(async (req, res) => {
    await db.tx(async (q) => {
      const cur = await q.one('SELECT * FROM sectors WHERE id = $1 FOR UPDATE', [intId(req.params.id)]);
      if (!cur) return;
      const { n } = await q.one('SELECT COUNT(*) AS n FROM client_refs WHERE sector = $1', [cur.title]);
      if (n) bad(`${n} référence(s) utilisent ce secteur : changez-les de secteur avant de le supprimer.`);
      await q.run('DELETE FROM sectors WHERE id = $1', [cur.id]);
    });
    res.status(204).end();
  }));
  admin.put('/sectors-order', ah(async (req, res) => { await reorder('sectors', req.body?.ids); res.status(204).end(); }));

  /* --- Références clients --- */
  const readRef = async (q, b) => {
    const r = { client: str(b.client, 120), sector: str(b.sector, 60), project: str(b.project, 200) };
    if (!r.client) bad('Le nom du client est obligatoire.');
    if (!(await q.one('SELECT 1 FROM sectors WHERE title = $1', [r.sector]))) bad('Choisissez un secteur existant.');
    return r;
  };

  admin.get('/references', ah(async (req, res) => res.json(await listRefs())));
  admin.post('/references', withLogo, ah(async (req, res) => {
    const row = await db.tx(async (q) => {
      const r = await readRef(q, req.body || {});
      const logo = req.file ? await db.saveFile(q, 'logo', req.file) : '';
      return q.one(`INSERT INTO client_refs (client, sector, project, logo, position)
        VALUES ($1, $2, $3, $4, (SELECT COALESCE(MAX(position), -1) + 1 FROM client_refs)) RETURNING *`,
        [r.client, r.sector, r.project, logo]);
    });
    res.status(201).json(logoUrl(row));
  }));
  admin.put('/references/:id', withLogo, ah(async (req, res) => {
    const id = intId(req.params.id);
    const row = await db.tx(async (q) => {
      const cur = await q.one('SELECT * FROM client_refs WHERE id = $1 FOR UPDATE', [id]);
      if (!cur) throw new HttpError(404, 'Référence introuvable.');
      const r = await readRef(q, req.body || {});
      let logo = cur.logo;
      if (req.file || req.body.removeLogo === '1') {
        await db.deleteFile(q, cur.logo);
        logo = req.file ? await db.saveFile(q, 'logo', req.file) : '';
      }
      return q.one('UPDATE client_refs SET client = $1, sector = $2, project = $3, logo = $4 WHERE id = $5 RETURNING *',
        [r.client, r.sector, r.project, logo, id]);
    });
    res.json(logoUrl(row));
  }));
  admin.delete('/references/:id', ah(async (req, res) => {
    await db.tx(async (q) => {
      const cur = await q.one('DELETE FROM client_refs WHERE id = $1 RETURNING logo', [intId(req.params.id)]);
      if (cur) await db.deleteFile(q, cur.logo);
    });
    res.status(204).end();
  }));
  admin.put('/references-order', ah(async (req, res) => { await reorder('client_refs', req.body?.ids); res.status(204).end(); }));
}

module.exports = { register, ICONS };
