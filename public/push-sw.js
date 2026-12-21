/* Service worker des notifications de l'espace admin EMIS.
   Il ne fait QUE recevoir les notifications push et ouvrir la bonne page au clic
   (aucun cache : le site se charge toujours normalement depuis le serveur). */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'EMIS', {
    body: d.body || 'Nouvelle demande reçue sur le site.',
    icon: '/favicon-192.png',
    badge: '/favicon-192.png',
    tag: d.tag,                 // une seule notification par demande
    renotify: Boolean(d.tag),
    data: { url: d.url || '/admin' },
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url || '/admin';
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    // Espace admin déjà ouvert : on le met au premier plan et on lui demande d'ouvrir la demande
    const open = wins.find((w) => new URL(w.url).pathname.startsWith('/admin'));
    if (open) {
      await open.focus();
      open.postMessage({ type: 'emis-open', url });
      return;
    }
    await self.clients.openWindow(url);
  })());
});
