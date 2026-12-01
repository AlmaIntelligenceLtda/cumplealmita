import { db, isAdmin, query, send } from './_lib.js';

// Muestra la imagen: /api/photo?id=...
export default async function handler(req, res) {
  try {
    const id = String(query(req).get('id') || '').slice(0, 64);
    const [row] = id ? await db()`select kind, mime, data from photos where id = ${id}` : [];
    if (!row) return send(res, 404, { error: 'Foto no encontrada' });
    // Las boletas son privadas: solo el organizador (se piden con fetch + header del PIN)
    const priv = row.kind === 'receipt';
    if (priv && !isAdmin(req)) return send(res, 401, { error: 'Necesitas el PIN de organizador' });
    const buf = Buffer.from(row.data, 'base64');
    res.statusCode = 200;
    res.setHeader('Content-Type', row.mime);
    res.setHeader('Content-Length', buf.length);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', priv ? 'private, no-store' : 'public, max-age=31536000, immutable');
    res.end(buf);
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'Error del servidor' });
  }
}
