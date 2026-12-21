/* Notifications push (téléphone, ordinateur) pour l'espace admin.
   Chaque appareil qui a cliqué « Activer les notifications » est rangé dans push_subscriptions ;
   à chaque nouvelle demande, tous ces appareils reçoivent une notification, même site fermé.
   Les clés VAPID (qui signent les notifications) sont créées une seule fois et gardées en base. */
const webpush = require('web-push');
const db = require('./db');
const config = require('./config');
const { bad, str, ah } = require('./http');

let publicKey = '';

/** Charge (ou crée la première fois) les clés VAPID. À appeler après db.init(). */
async function setupPush() {
  const fresh = webpush.generateVAPIDKeys();
  await db.run(`INSERT INTO settings (key, value) VALUES ('vapid', $1) ON CONFLICT (key) DO NOTHING`, [JSON.stringify(fresh)]);
  const { value } = await db.one(`SELECT value FROM settings WHERE key = 'vapid'`);
  webpush.setVapidDetails(config.PUSH_CONTACT, value.publicKey, value.privateKey);
  publicKey = value.publicKey;
}

/** Envoie une notification à tous les appareils inscrits, sans bloquer la réponse. */
function pushAll(payload) {
  if (!publicKey) return;
  (async () => {
    const subs = await db.all('SELECT endpoint, p256dh, auth FROM push_subscriptions');
    await Promise.all(subs.map((s) => sendTo(s, payload)));
  })().catch((e) => console.warn('Notification push non envoyée :', e.message));
}

async function sendTo(s, payload) {
  try {
    await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
      JSON.stringify(payload), { TTL: 24 * 3600, urgency: 'high' });
  } catch (e) {
    // 404 / 410 : l'appareil s'est désinscrit (navigateur réinstallé, permission retirée…)
    if (e.statusCode === 404 || e.statusCode === 410) await db.run('DELETE FROM push_subscriptions WHERE endpoint = $1', [s.endpoint]);
    else console.warn('Notification push refusée :', e.statusCode || '', e.body || e.message);
  }
}

/** Routes /api/admin/push/… (protégées par le routeur admin). */
function registerPush(admin) {
  admin.get('/push/key', (req, res) => res.json({ publicKey }));

  admin.post('/push/subscribe', ah(async (req, res) => {
    const s = req.body?.subscription;
    const endpoint = str(s?.endpoint, 1000);
    if (!/^https:\/\//.test(endpoint) || !s?.keys?.p256dh || !s?.keys?.auth) bad('Abonnement invalide.');
    await db.run(`INSERT INTO push_subscriptions (endpoint, p256dh, auth, device) VALUES ($1, $2, $3, $4)
      ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, device = EXCLUDED.device`,
      [endpoint, str(s.keys.p256dh, 200), str(s.keys.auth, 100), str(req.body.device, 200)]);
    res.status(201).json({ ok: true });
  }));

  admin.post('/push/unsubscribe', ah(async (req, res) => {
    await db.run('DELETE FROM push_subscriptions WHERE endpoint = $1', [str(req.body?.endpoint, 1000)]);
    res.status(204).end();
  }));

  // Notification d'essai, envoyée seulement à l'appareil qui la demande
  admin.post('/push/test', ah(async (req, res) => {
    const s = await db.one('SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE endpoint = $1', [str(req.body?.endpoint, 1000)]);
    if (!s) bad('Cet appareil n’est pas inscrit aux notifications.');
    await sendTo(s, { title: 'EMIS · Notifications actives', body: 'Vous serez prévenu à chaque nouvelle demande.', url: '/admin', tag: 'test' });
    res.json({ ok: true });
  }));
}

module.exports = { setupPush, pushAll, registerPush };
