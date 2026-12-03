import { db, HttpError, newId, parseImage, query, readBody, requireAdmin, route, text } from './_lib.js';

const DEFAULT_EVENT = {
  date: '',
  time: '16:00',
  place: '',
  address: '',
  lat: null, // coordenadas exactas del pin (para Google Maps / Waze)
  lng: null,
  dress: '¡Ven con ropa de muchos colores! 🌈',
  note: 'Habrá torta, juegos, globos y mucha diversión de circo.',
};

const DEFAULT_THEME = {
  owner: 'Smilehood',
  website: '',
  attribution:
    'Plim Plim® – Un Héroe del Corazón, sus personajes, nombres e imágenes son marcas registradas y propiedad de sus titulares. ' +
    'Se usan en esta invitación como homenaje familiar, sin fines comerciales.',
  credits: '',
  mascot: '',
};

const DEFAULT_WHATSAPP = {
  template:
    '¡Hola {nombre}! 🎪🎈\n' +
    'Plim Plim y sus amigos te invitan al cumpleaños de *Alma Amelia*, ¡que cumple 2 añitos!\n\n' +
    '📅 {fecha}\n📍 {lugar}\n\n' +
    'Abre tu invitación y confírmanos tu asistencia aquí 👉 {link}',
  reminder:
    '¡Hola {nombre}! 🎈\n' +
    '¡Faltan {dias} para el cumpleaños de *Alma Amelia*! 🎂🎪\n\n' +
    '{confirmacion}\n\n' +
    '📅 {fecha}\n📍 {lugar}\n\n' +
    '🗺️ Google Maps: {maps}\n🚗 Waze: {waze}',
  regret:
    '¡Hola {nombre}! 💛\n' +
    'Nos dio pena saber que no podrán acompañarnos en el cumpleaños de *Alma Amelia* 🎈\n\n' +
    'Gracias por avisarnos. Alma siempre estará feliz de verlos y conocerlos, ¡las puertas están abiertas para cuando quieran! 🤗',
};

/** Imagen para quienes no vienen: una propia subida por el organizador (image) o la generada con estos textos. */
const DEFAULT_REGRET = {
  image: null,
  title: '¡Te vamos a extrañar!',
  text: 'Lamentamos que no puedas venir. Alma siempre estará feliz de conocerte y compartir contigo 💛',
};

const coord = (v, max) => {
  const n = Number(v);
  return v !== null && v !== '' && Number.isFinite(n) && Math.abs(n) <= max ? Math.round(n * 1e6) / 1e6 : null;
};

async function upsert(key, value) {
  await db()`insert into settings (key, value, updated_at) values (${key}, ${JSON.stringify(value)}::jsonb, now())
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
}

/** Sigue un link corto de Google Maps (maps.app.goo.gl) hasta el link largo, que trae las coordenadas. */
async function resolveMapsLink(raw) {
  let url = String(raw || '').trim();
  if (!/^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//.test(url)) throw new HttpError(400, 'Solo links cortos de Google Maps');
  for (let i = 0; i < 5; i++) {
    const r = await fetch(url, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (cumple-alma)' } });
    const next = r.headers.get('location');
    if (!next) break;
    url = new URL(next, url).toString();
    if (/google\.[a-z.]+\/maps/.test(url) && /@-?\d|[?&](q|ll|query)=-?\d|!3d-?\d/.test(url)) break;
  }
  return { url };
}

export default route({
  GET: async (req) => {
    const link = query(req).get('resolve');
    if (link) {
      requireAdmin(req);
      return resolveMapsLink(link);
    }
    const rows = await db()`select key, value from settings where key in ('event', 'cover', 'theme', 'whatsapp', 'regret')`;
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return {
      event: { ...DEFAULT_EVENT, ...(map.event || {}) },
      cover: map.cover?.id || null,
      theme: { ...DEFAULT_THEME, ...(map.theme || {}) },
      whatsapp: { ...DEFAULT_WHATSAPP, ...(map.whatsapp || {}) },
      regret: { ...DEFAULT_REGRET, ...(map.regret || {}) },
    };
  },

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
        lat: coord(e.lat, 90),
        lng: coord(e.lng, 180),
        dress: text(e.dress, 200),
        note: text(e.note, 600),
      };
      await upsert('event', out.event);
    }
    if (b.theme) {
      const t = b.theme;
      const website = text(t.website, 200);
      out.theme = {
        owner: text(t.owner, 120),
        website: website && !/^https?:\/\//i.test(website) ? `https://${website}` : website,
        attribution: text(t.attribution, 800) || DEFAULT_THEME.attribution,
        credits: text(t.credits, 800),
        mascot: text(t.mascot, 64),
      };
      await upsert('theme', out.theme);
    }
    if (b.whatsapp) {
      out.whatsapp = {
        template: text(b.whatsapp.template, 1500) || DEFAULT_WHATSAPP.template,
        reminder: text(b.whatsapp.reminder, 1500) || DEFAULT_WHATSAPP.reminder,
        regret: text(b.whatsapp.regret, 1500) || DEFAULT_WHATSAPP.regret,
      };
      await upsert('whatsapp', out.whatsapp);
    }
    if (b.regret) {
      const sql = db();
      const [cur] = await sql`select value from settings where key = 'regret'`;
      let image = cur?.value?.image || null;
      if (b.regret.image === null && image) {
        await sql`delete from photos where id = ${image} and kind = 'regret'`;
        image = null;
      }
      out.regret = {
        image,
        title: text(b.regret.title, 80) || DEFAULT_REGRET.title,
        text: text(b.regret.text, 300) || DEFAULT_REGRET.text,
      };
      await upsert('regret', out.regret);
    }
    return out;
  },

  // Foto de portada de Alma, o imagen propia para los que no vienen (kind: 'regret') (solo organizador)
  POST: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const { mime, data } = parseImage(b.dataUrl);
    const id = newId();
    const sql = db();
    if (b.kind === 'regret') {
      const [cur] = await sql`select value from settings where key = 'regret'`;
      const regret = { ...DEFAULT_REGRET, ...(cur?.value || {}), image: id };
      await sql.transaction([
        sql`delete from photos where kind = 'regret'`,
        sql`insert into photos (id, kind, mime, data) values (${id}, 'regret', ${mime}, ${data})`,
        sql`insert into settings (key, value, updated_at) values ('regret', ${JSON.stringify(regret)}::jsonb, now())
          on conflict (key) do update set value = excluded.value, updated_at = now()`,
      ]);
      return { regret };
    }
    await sql.transaction([
      sql`delete from photos where kind = 'cover'`,
      sql`insert into photos (id, kind, mime, data) values (${id}, 'cover', ${mime}, ${data})`,
      sql`insert into settings (key, value, updated_at) values ('cover', ${JSON.stringify({ id })}::jsonb, now())
        on conflict (key) do update set value = excluded.value, updated_at = now()`,
    ]);
    return { cover: id };
  },
});
