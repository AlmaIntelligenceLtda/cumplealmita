import { db, query, send } from './_lib.js';

// Entrega la imagen binaria: /api/photo?id=...  (agrega &download=1 para descargar)
export default async function handler(req, res) {
  try {
    const q = query(req);
    const id = String(q.get('id') || '').slice(0, 64);
    const [row] = id ? await db()`select mime, data from photos where id = ${id}` : [];
    if (!row) return send(res, 404, { error: 'Foto no encontrada' });
    const buf = Buffer.from(row.data, 'base64');
    res.statusCode = 200;
    res.setHeader('Content-Type', row.mime);
    res.setHeader('Content-Length', buf.length);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    if (q.get('download')) {
      res.setHeader('Content-Disposition', `attachment; filename="foto-alma-${id.slice(0, 8)}.jpg"`);
    }
    res.end(buf);
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'Error del servidor' });
  }
}
