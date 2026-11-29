// Utilidades compartidas por las funciones serverless (los archivos con "_" no son rutas en Vercel).
import { neon } from '@neondatabase/serverless';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

let _sql;
export const db = () => (_sql ??= neon(process.env.DATABASE_URL));
export const newId = () => randomUUID();

// Código corto y difícil de adivinar para el link personal de cada invitación (/i/<code>)
export const newCode = () => randomBytes(7).toString('base64url');
export const hashToken = (t) => createHash('sha256').update(String(t || '')).digest('hex');

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

export async function readBody(req) {
  if (req.body !== undefined && req.body !== null && req.body !== '') {
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  }
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 4.4e6) throw new HttpError(413, 'El archivo es demasiado grande');
    chunks.push(c);
  }
  const s = Buffer.concat(chunks).toString('utf8');
  try {
    return s ? JSON.parse(s) : {};
  } catch {
    throw new HttpError(400, 'JSON inválido');
  }
}

export const query = (req) => new URL(req.url, 'http://localhost').searchParams;

export function text(v, max, { required = false, field = 'campo' } = {}) {
  const s = String(v ?? '').trim().slice(0, max);
  if (required && !s) throw new HttpError(400, `Falta ${field}`);
  return s;
}

export function int(v, min, max) {
  const n = Math.round(Number(v) || 0);
  return Math.min(max, Math.max(min, n));
}

export function isAdmin(req) {
  const pin = String(req.headers['x-admin-pin'] || '');
  const real = String(process.env.ADMIN_PIN || '');
  if (!real || pin.length !== real.length) return false;
  return timingSafeEqual(Buffer.from(pin), Buffer.from(real));
}
export function requireAdmin(req) {
  if (!isAdmin(req)) throw new HttpError(401, 'Necesitas el PIN de organizador');
}

const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
export function parseImage(dataUrl) {
  const m = DATA_URL.exec(String(dataUrl || ''));
  if (!m) throw new HttpError(400, 'Imagen inválida');
  if (m[2].length > 4e6) throw new HttpError(413, 'La imagen es demasiado grande');
  return { mime: m[1], data: m[2] };
}

/** Envuelve un handler por método HTTP con manejo de errores uniforme. */
export function route(methods) {
  return async (req, res) => {
    const fn = methods[req.method];
    if (!fn) return send(res, 405, { error: 'Método no permitido' });
    try {
      const out = await fn(req, res);
      if (!res.writableEnded) send(res, 200, out ?? { ok: true });
    } catch (e) {
      const status = e.status || 500;
      if (status === 500) console.error(e);
      send(res, status, { error: status === 500 ? 'Error del servidor' : e.message });
    }
  };
}
