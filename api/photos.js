import { db, HttpError, newId, parseImage, query, readBody, requireAdmin, route, text } from './_lib.js';

const KINDS = ['gallery', 'theme'];
const kindOf = (v) => (KINDS.includes(v) ? v : 'gallery');

export default route({
  // ?kind=gallery (álbum) | theme (imágenes de la temática)
  GET: async (req) => {
    const kind = kindOf(query(req).get('kind'));
    const photos = await db()`select id, caption, created_at from photos
      where kind = ${kind} order by created_at desc limit 500`;
    return { photos };
  },

  // Solo el organizador sube fotos
  POST: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const { mime, data } = parseImage(b.dataUrl);
    const [photo] = await db()`insert into photos (id, kind, mime, data, caption)
      values (${newId()}, ${kindOf(b.kind)}, ${mime}, ${data}, ${text(b.caption, 140)})
      returning id, caption, created_at`;
    return { photo };
  },

  PATCH: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const id = text(b.id, 64, { required: true, field: 'id' });
    const rows = await db()`update photos set caption = ${text(b.caption, 140)} where id = ${id} returning id`;
    if (!rows.length) throw new HttpError(404, 'Foto no encontrada');
    return { ok: true };
  },

  DELETE: async (req) => {
    requireAdmin(req);
    const id = text(query(req).get('id'), 64, { required: true, field: 'id' });
    await db()`delete from photos where id = ${id} and kind in ('gallery', 'theme')`;
    return { ok: true };
  },
});
