import { db, int, newId, query, readBody, requireAdmin, route, text } from './_lib.js';

export default route({
  GET: async () => ({
    rsvp: await db()`select id, name, adults, kids, note, created_at from rsvp order by created_at asc limit 1000`,
  }),

  POST: async (req) => {
    const b = await readBody(req);
    const name = text(b.name, 60, { required: true, field: 'el nombre' });
    const [row] = await db()`insert into rsvp (id, name, adults, kids, note)
      values (${newId()}, ${name}, ${int(b.adults, 0, 50)}, ${int(b.kids, 0, 50)}, ${text(b.note, 200)})
      returning id, name, adults, kids, note, created_at`;
    return { rsvp: row };
  },

  DELETE: async (req) => {
    requireAdmin(req);
    await db()`delete from rsvp where id = ${text(query(req).get('id'), 64)}`;
    return { ok: true };
  },
});
