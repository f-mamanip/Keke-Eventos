import jwt from 'jsonwebtoken';
import { HttpError } from './errorHandler.js';

function extractToken(req) {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token, extra] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token || extra) {
    throw new HttpError(401, 'El encabezado de autorización no es válido.');
  }
  return token;
}

function verifyAdmin(token) {
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Tu sesión expiró o no es válida. Inicia sesión de nuevo.');
  }
  if (payload?.role !== 'admin' || !payload?.sub) {
    throw new HttpError(403, 'No tienes permisos de administrador para esta acción.');
  }
  return { id: String(payload.sub), role: 'admin', name: String(payload.name || 'Administrador') };
}

export function requireAdmin(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) throw new HttpError(401, 'Necesitas iniciar sesión como administrador.');
    req.admin = verifyAdmin(token);
    next();
  } catch (err) {
    next(err);
  }
}

export function optionalAdmin(req, res, next) {
  try {
    const token = extractToken(req);
    req.admin = token ? verifyAdmin(token) : null;
    next();
  } catch (err) {
    next(err);
  }
}

export function rateLimit({ windowMs, max, message, skip }) {
  const hits = new Map();
  const cleaner = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) {
      if (entry.reset <= now) hits.delete(key);
    }
  }, windowMs);
  cleaner.unref();

  return (req, res, next) => {
    if (skip?.(req)) {
      next();
      return;
    }
    const key = req.ip || 'desconocido';
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
      next(new HttpError(429, message || 'Enviaste muchas solicitudes seguidas. Espera un momento e inténtalo otra vez.'));
      return;
    }
    next();
  };
}
