/* Configuration du serveur.
   Les valeurs viennent du fichier server/.env (voir server/.env.example)
   ou des variables d'environnement de l'hébergeur. */
const path = require('path');
const fs = require('fs');

// Lecture minimale du fichier .env (sans dépendance)
const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

const DATABASE_URL = process.env.DATABASE_URL || '';
if (!DATABASE_URL) {
  console.error('\n✖  DATABASE_URL non défini : indiquez l’adresse de la base PostgreSQL dans server/.env');
  console.error('   ex. DATABASE_URL=postgres://emis:motdepasse@localhost:5432/emis\n');
  process.exit(1);
}

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
if (!ADMIN_PASSWORD) {
  console.warn('\n⚠  ADMIN_PASSWORD non défini : la connexion admin est désactivée.');
  console.warn('   Copiez server/.env.example en server/.env et choisissez un mot de passe.\n');
} else if (ADMIN_PASSWORD.length < 10) {
  console.warn('\n⚠  ADMIN_PASSWORD est court : utilisez au moins 10 caractères.\n');
}

module.exports = {
  PORT: Number(process.env.PORT) || 3000,
  // Sur le VPS : 127.0.0.1 (seul Nginx peut joindre le serveur). Vide = toutes les interfaces.
  HOST: process.env.HOST || '',
  DATABASE_URL,
  // true pour une base hébergée qui exige une connexion chiffrée (Neon, Supabase…)
  DATABASE_SSL: /^(1|true|yes)$/i.test(process.env.DATABASE_SSL || ''),
  SESSION_SECRET: process.env.SESSION_SECRET || '',
  SESSION_HOURS: Number(process.env.SESSION_HOURS) || 8,
  ADMIN_USER,
  ADMIN_PASSWORD,
  // Copie par email via FormSubmit (laisser vide pour désactiver)
  NOTIFY_DEVIS: process.env.NOTIFY_DEVIS ?? 'https://formsubmit.co/ajax/direction@emis.tn',
  NOTIFY_RECRUTEMENT: process.env.NOTIFY_RECRUTEMENT ?? 'https://formsubmit.co/ajax/emis-stageetrecrutement@gmail.com',
  // Envoi des emails par le site lui-même (recommandé). Microsoft 365 : smtp.office365.com, port 587.
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT) || 587,
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  MAIL_FROM: process.env.MAIL_FROM || '',   // vide : SMTP_USER
  MAIL_DEVIS: process.env.MAIL_DEVIS || 'direction@emis.tn',
  MAIL_RECRUTEMENT: process.env.MAIL_RECRUTEMENT || 'emis-stageetrecrutement@gmail.com',
  // Contact inscrit dans les notifications push (exigé par les services de notification)
  PUSH_CONTACT: process.env.PUSH_CONTACT || 'mailto:direction@emis.tn',
  STATIC_DIR: path.join(__dirname, '..', 'dist', 'emis-site', 'browser'),
};
