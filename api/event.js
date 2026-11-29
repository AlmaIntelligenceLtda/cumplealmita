import { db, newId, parseImage, readBody, requireAdmin, route, text } from './_lib.js';

const DEFAULT_EVENT = {
  date: '',
  time: '16:00',
  place: '',
  address: '',
  dress: '¡Ven con ropa de muchos colores! 🌈',
  note: 'Habrá torta, juegos, globos y mucha diversión de circo.',
};

const DEFAULT_THEME = {
  attribution:
    'Plim Plim® y sus personajes son marcas registradas de sus respectivos titulares. ' +
    'Esta invitación es un homenaje familiar, sin fines comerciales, y no está afiliada, patrocinada ni aprobada por ellos.',
  credits: '',
  mascot: '',
};

async function upsert(key, value) {
  await db()`insert into settings (key, value, updated_at) values (${key}, ${JSON.stringify(value)}::jsonb, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

export default route({
  // Datos de la fiesta, portada y temática
  GET: async () => {
    const rows = await db()`select key, value from settings where key in ('event', 'cover', 'theme')`;
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return {
      event: { ...DEFAULT_EVENT, ...(map.event || {}) },
      cover: map.cover?.id || null,
      theme: { ...DEFAULT_THEME, ...(map.theme || {}) },
    };
  },

  // Editar datos o temática (solo organizador)
  PUT: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const out = {};
    if (b.event) {
      const e = b.event;
      out.event = {
        date: /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : '',
        time: /^\d{2}:\d{2}$/.test(e.time) ? e.time : '',
        place: text(e.place, 120),
        address: text(e.address, 250),
        dress: text(e.dress, 200),
        note: text(e.note, 600),
      };
      await upsert('event', out.event);
    }
    if (b.theme) {
      const t = b.theme;
      out.theme = {
        attribution: text(t.attribution, 800) || DEFAULT_THEME.attribution,
        credits: text(t.credits, 800),
        mascot: text(t.mascot, 64),
      };
      await upsert('theme', out.theme);
    }
    return out;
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
