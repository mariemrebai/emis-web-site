/* Authentification admin : jeton signé (HMAC-SHA256) envoyé dans l'en-tête Authorization. */
const crypto = require('crypto');
const { SESSION_HOURS, ADMIN_USER, ADMIN_PASSWORD } = require('./config');

// Clé fournie au démarrage par setSecret() (voir db.sessionSecret)
let secret = '';
function setSecret(s) { secret = s; }

const b64 = (s) => Buffer.from(s).toString('base64url');
const sign = (data) => {
  if (!secret) throw new Error('Clé de session non initialisée');
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
};

function safeEqual(a, b) {
  // Compare des empreintes de longueur fixe pour ne rien révéler par le temps de réponse
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function checkCredentials(user, password) {
  if (!ADMIN_PASSWORD) return false;
  const okUser = safeEqual(user, ADMIN_USER);
  const okPass = safeEqual(password, ADMIN_PASSWORD);
  return okUser && okPass;
}

function createToken(user) {
  const payload = b64(JSON.stringify({ u: user, exp: Date.now() + SESSION_HOURS * 3600 * 1000 }));
  return `${payload}.${sign(payload)}`;
}

function verifyToken(token) {
  if (typeof token !== 'string') return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

function requireAdmin(req, res, next) {
  const h = req.get('authorization') || '';
  const session = verifyToken(h.startsWith('Bearer ') ? h.slice(7) : '');
  if (!session) return res.status(401).json({ error: 'Session expirée, reconnectez-vous.' });
  req.admin = session;
  next();
}

module.exports = { checkCredentials, createToken, requireAdmin, setSecret };
