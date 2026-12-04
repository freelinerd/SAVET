const { createHash, timingSafeEqual } = require('node:crypto');
const jwt = require('jsonwebtoken');

const QA_VIEW_USER = 'savet-qa';
const QA_VIEW_COOKIE = '__Host-savet_qa';
const QA_VIEW_TTL = 8 * 60 * 60;

function readQaConfig(env = process.env) {
  if (env.QA_MODE !== 'true') return null;
  if (env.DEV_MODE !== 'true' || env.NODE_ENV !== 'production' || env.SMS_PROVIDER !== 'disabled') {
    throw new Error('QA requiere DEV_MODE=true, NODE_ENV=production y SMS_PROVIDER=disabled');
  }
  let database;
  try { database = new URL(env.DATABASE_URL ?? 'about:blank'); } catch {}
  if (!database || !['postgres:', 'postgresql:'].includes(database.protocol) || database.pathname !== '/savet_qa') {
    throw new Error('QA requiere una base PostgreSQL independiente llamada savet_qa');
  }
  const { QA_VIEW_PASSWORD: viewPassword, QA_ADMIN_PASSWORD: initialAdminPassword, JWT_SECRET: jwtSecret } = env;
  if (!viewPassword || viewPassword.length < 24 ||
      !initialAdminPassword || initialAdminPassword.length < 20 || Buffer.byteLength(initialAdminPassword) > 72 ||
      !jwtSecret || jwtSecret.length < 32 ||
      new Set([viewPassword, initialAdminPassword, jwtSecret]).size !== 3) {
    throw new Error('QA requiere secretos separados y suficientemente largos');
  }
  return { viewPassword, initialAdminPassword, privateDatabase: env.QA_DATABASE_PRIVATE === 'true' };
}

function createQaAccess(viewPassword) {
  const hash = value => createHash('sha256').update(value).digest();
  const expected = hash(`${QA_VIEW_USER}:${viewPassword}`);
  const matchesPassword = req => {
    const auth = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(req.headers.authorization || '');
    return Boolean(auth && timingSafeEqual(expected, hash(Buffer.from(auth[1], 'base64'))));
  };
  const hasSession = req => {
    const prefix = QA_VIEW_COOKIE + '=';
    const cookie = req.headers.cookie?.split(';').map(item => item.trim()).find(item => item.startsWith(prefix));
    if (!cookie) return false;
    try {
      jwt.verify(cookie.slice(prefix.length), expected, { algorithms: ['HS256'], audience: QA_VIEW_USER });
      return true;
    } catch {
      return false;
    }
  };
  const allows = req => hasSession(req) || matchesPassword(req);
  const middleware = (req, res, next) => {
    if ((req.method === 'GET' || req.method === 'HEAD') && req.path === '/api/health') return next();
    res.set('Cache-Control', 'private, no-store').set('X-Robots-Tag', 'noindex');
    if (hasSession(req)) return next();
    if (matchesPassword(req)) {
      // Leave Authorization available for the actual HVP bearer token.
      res.cookie(QA_VIEW_COOKIE, jwt.sign({}, expected, { audience: QA_VIEW_USER, expiresIn: QA_VIEW_TTL }), {
        secure: true, httpOnly: true, sameSite: 'strict', path: '/', maxAge: QA_VIEW_TTL * 1000,
      });
      return next();
    }
    return res.set('WWW-Authenticate', 'Basic realm="SAVET QA", charset="UTF-8"')
      .status(401).send('Acceso de pruebas restringido');
  };
  return { allows, middleware };
}

module.exports = { readQaConfig, createQaAccess, QA_VIEW_USER };
