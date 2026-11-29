import { db, HttpError, newId, parseImage, query, readBody, requireAdmin, route, text } from './_lib.js';

export default route({
  GET: async () => {
    const photos = await db()`select id, caption, created_at from photos
      where kind = 'gallery' order by created_at desc limit 500`;
    return { photos };
  },

  // Cualquier invitado puede subir fotos
  POST: async (req) => {
    const b = await readBody(req);
    const { mime, data } = parseImage(b.dataUrl);
    const caption = text(b.caption, 140);
    const [photo] = await db()`insert into photos (id, kind, mime, data, caption)
      values (${newId()}, 'gallery', ${mime}, ${data}, ${caption}) returning id, caption, created_at`;
    return { photo };
  },

  // Editar texto (solo organizador)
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
    await db()`delete from photos where id = ${id} and kind = 'gallery'`;
    return { ok: true };
  },
});
