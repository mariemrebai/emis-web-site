/* Petits outils communs aux routes de l'API. */

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

/** Erreur 400 (données invalides). */
const bad = (msg) => { throw new HttpError(400, msg); };

/** Texte nettoyé et tronqué. */
const str = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Identifiant numérique positif tiré d'un paramètre d'URL (0 si invalide). */
const intId = (v) => { const n = Number(v); return Number.isInteger(n) && n > 0 && n < 2 ** 31 ? n : 0; };

/** Route asynchrone : les erreurs sont transmises au gestionnaire d'erreurs d'Express. */
const ah = (fn) => (req, res, next) => Promise.resolve().then(() => fn(req, res, next)).catch(next);

module.exports = { HttpError, bad, str, intId, ah };
