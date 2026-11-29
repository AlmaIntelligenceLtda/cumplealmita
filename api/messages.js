import { db, newId, query, readBody, requireAdmin, route, text } from './_lib.js';

const COLOR = /^#[0-9a-fA-F]{6}$/;

export default route({
  GET: async () => ({
    messages: await db()`select id, name, text, color, sticker, created_at
      from messages order by created_at desc limit 500`,
  }),

  POST: async (req) => {
    const b = await readBody(req);
    const name = text(b.name, 40, { required: true, field: 'tu nombre' });
    const msg = text(b.text, 400, { required: true, field: 'el mensaje' });
    const color = COLOR.test(b.color) ? b.color : '#FFD60A';
    const sticker = text(b.sticker, 8) || '🎈';
    const [message] = await db()`insert into messages (id, name, text, color, sticker)
      values (${newId()}, ${name}, ${msg}, ${color}, ${sticker})
      returning id, name, text, color, sticker, created_at`;
    return { message };
  },

  DELETE: async (req) => {
    requireAdmin(req);
    await db()`delete from messages where id = ${text(query(req).get('id'), 64)}`;
    return { ok: true };
  },
});
