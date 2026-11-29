import { db, newId, parseImage, readBody, requireAdmin, route, text } from './_lib.js';

const DEFAULT_EVENT = {
  date: '',
  time: '16:00',
  place: '',
  address: '',
  dress: '¡Ven con ropa de muchos colores! 🌈',
  note: 'Habrá torta, juegos, globos y mucha diversión de circo.',
};

export default route({
  // Datos de la fiesta + id de la foto de portada
  GET: async () => {
    const rows = await db()`select key, value from settings where key in ('event', 'cover')`;
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return { event: { ...DEFAULT_EVENT, ...(map.event || {}) }, cover: map.cover?.id || null };
  },

  // Editar datos (solo organizador)
  PUT: async (req) => {
    requireAdmin(req);
    const b = (await readBody(req)).event || {};
    const event = {
      date: /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : '',
      time: /^\d{2}:\d{2}$/.test(b.time) ? b.time : '',
      place: text(b.place, 120),
      address: text(b.address, 200),
      dress: text(b.dress, 200),
      note: text(b.note, 600),
    };
    await db()`insert into settings (key, value, updated_at) values ('event', ${JSON.stringify(event)}::jsonb, now())
      on conflict (key) do update set value = excluded.value, updated_at = now()`;
    return { event };
  },

  // Cambiar la foto de portada (solo organizador)
  POST: async (req) => {
    requireAdmin(req);
    const { mime, data } = parseImage((await readBody(req)).dataUrl);
    const id = newId();
    const sql = db();
    await sql.transaction([
      sql`delete from photos where kind = 'cover'`,
      sql`insert into photos (id, kind, mime, data) values (${id}, 'cover', ${mime}, ${data})`,
      sql`insert into settings (key, value, updated_at) values ('cover', ${JSON.stringify({ id })}::jsonb, now())
        on conflict (key) do update set value = excluded.value, updated_at = now()`,
    ]);
    return { cover: id };
  },
});
