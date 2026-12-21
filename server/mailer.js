/* Envoi des emails du site (copie des devis et des candidatures).
   - SMTP configuré (SMTP_HOST, SMTP_USER, SMTP_PASS dans le .env) : le site envoie lui-même,
     depuis la boîte EMIS (ex. direction@emis.tn via Microsoft 365), avec le fichier joint.
   - Sinon : solution de secours FormSubmit (NOTIFY_DEVIS / NOTIFY_RECRUTEMENT).
   L'envoi ne bloque jamais la réponse au visiteur ; un échec est noté dans le journal du serveur. */
const nodemailer = require('nodemailer');
const config = require('./config');

const smtp = config.SMTP_HOST && config.SMTP_USER && config.SMTP_PASS
  ? nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,       // 465 : TLS direct ; 587 : STARTTLS
    requireTLS: config.SMTP_PORT === 587,
    auth: { user: config.SMTP_USER, pass: config.SMTP_PASS },
    connectionTimeout: 20_000,
  })
  : null;

const esc = (v) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Tableau HTML simple et lisible dans Outlook / Gmail. */
function html(title, fields) {
  const rows = Object.entries(fields).map(([k, v]) =>
    `<tr><th align="left" valign="top" style="padding:8px 12px;background:#f2f5fc;color:#0a1e4f;border-bottom:1px solid #e3e8f3;white-space:nowrap">${esc(k)}</th>` +
    `<td style="padding:8px 12px;border-bottom:1px solid #e3e8f3;white-space:pre-line">${esc(v)}</td></tr>`).join('');
  return `<div style="font-family:Arial,sans-serif;font-size:14px;color:#1f2a44">
    <h2 style="color:#0a1e4f;margin:0 0 12px">${esc(title)}</h2>
    <table cellspacing="0" cellpadding="0" style="border-collapse:collapse;border:1px solid #e3e8f3;min-width:420px">${rows}</table>
    <p style="color:#55607d;font-size:12px;margin-top:16px">Envoyé automatiquement par le site emis.tn. La demande est aussi dans l’espace admin : https://emis.tn/admin</p>
  </div>`;
}

/**
 * Envoie une copie par email.
 * @param {'devis'|'recrutement'} kind  destinataire (MAIL_DEVIS ou MAIL_RECRUTEMENT)
 * @param {{ subject: string, fields: Record<string,string>, replyTo?: string, file?: Express.Multer.File }} m
 */
function sendCopy(kind, { subject, fields, replyTo, file }) {
  const to = kind === 'devis' ? config.MAIL_DEVIS : config.MAIL_RECRUTEMENT;
  if (smtp && to) {
    smtp.sendMail({
      from: `"Site EMIS" <${config.MAIL_FROM || config.SMTP_USER}>`,
      to,
      replyTo: replyTo || undefined,           // « Répondre » écrit directement au client / candidat
      subject,
      text: Object.entries(fields).map(([k, v]) => `${k} : ${v}`).join('\n'),
      html: html(subject, fields),
      attachments: file ? [{ filename: file.originalname, content: file.buffer, contentType: file.mimetype }] : [],
    }).catch((e) => console.warn(`Email non envoyé à ${to} :`, e.message));
    return;
  }
  formSubmit(kind === 'devis' ? config.NOTIFY_DEVIS : config.NOTIFY_RECRUTEMENT, { _subject: subject, ...fields });
}

/** Secours : FormSubmit (service gratuit, lent, exige une activation de l'adresse). */
function formSubmit(endpoint, payload) {
  if (!endpoint) return;
  fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ _template: 'table', _captcha: 'false', ...payload }),
    signal: AbortSignal.timeout(120_000),
  })
    .then(async (r) => {
      // FormSubmit répond 200 même quand il n'envoie rien (adresse pas encore activée…) : on lit sa réponse
      const j = await r.json().catch(() => ({}));
      if (!r.ok || String(j.success) === 'false') console.warn(`Email non envoyé à ${endpoint.split('/').pop()} :`, j.message || `HTTP ${r.status}`);
    })
    .catch((e) => console.warn('Notification email non envoyée :', e.message));
}

/** Vérifie la connexion SMTP et envoie un email d'essai (npm run mail:test). */
async function testMail() {
  if (!smtp) throw new Error('SMTP non configuré : renseignez SMTP_HOST, SMTP_USER et SMTP_PASS dans le .env');
  await smtp.verify();
  const info = await smtp.sendMail({
    from: `"Site EMIS" <${config.MAIL_FROM || config.SMTP_USER}>`,
    to: config.MAIL_DEVIS,
    subject: 'Test : envoi des emails du site EMIS',
    html: html('Test : envoi des emails du site EMIS', { Résultat: 'Les copies des devis et des candidatures arriveront bien par email.' }),
  });
  return info.accepted;
}

module.exports = { sendCopy, testMail, smtpReady: Boolean(smtp) };
