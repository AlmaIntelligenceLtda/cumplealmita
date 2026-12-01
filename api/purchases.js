import { db, HttpError, int, newId, query, readBody, requireAdmin, route, text } from './_lib.js';

/* Compras y presupuesto del cóctel (solo organizador) */

const CATEGORIES = ['lugar', 'servicios', 'torta', 'salado', 'dulce', 'bebidas', 'decoracion', 'cotillon', 'desechables', 'otros'];

const num = (v, max = 1e6) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? Math.min(max, Math.round(n * 1000) / 1000) : 0;
};
const optNum = (v, max) => (v === '' || v == null ? null : num(v, max));
const money = (v) => int(v, 0, 100_000_000);

function parseItem(b) {
  const kind = ['recipe', 'service'].includes(b.kind) ? b.kind : 'product';
  const free = kind === 'service' && !!b.free;
  const ingredients =
    kind === 'recipe'
      ? (Array.isArray(b.ingredients) ? b.ingredients : [])
          .slice(0, 60)
          .map((x) => ({
            name: text(x?.name, 80),
            qty: num(x?.qty, 1e5),
            unit: text(x?.unit, 20),
            price: money(x?.price),
            bought: !!x?.bought,
          }))
          .filter((x) => x.name)
      : [];
  const extras =
    kind === 'service'
      ? (Array.isArray(b.extras) ? b.extras : [])
          .slice(0, 30)
          .map((x) => ({ name: text(x?.name, 80), price: money(x?.price), paid: !!x?.paid }))
          .filter((x) => x.name)
      : [];
  const unitPrice = kind === 'product' || (kind === 'service' && !free) ? money(b.unit_price) : 0;
  return {
    name: text(b.name, 100, { required: true, field: 'el nombre' }),
    category: CATEGORIES.includes(b.category) ? b.category : 'otros',
    kind,
    qty: kind === 'product' ? num(b.qty, 1e5) : 1,
    unit: text(b.unit, 20) || 'un',
    unit_price: unitPrice,
    ingredients,
    labor: kind === 'recipe' ? money(b.labor) : 0,
    yields: b.yields === '' || b.yields == null ? null : int(b.yields, 0, 100000),
    per_person: optNum(b.per_person, 1000),
    audience: ['adults', 'kids'].includes(b.audience) ? b.audience : 'all',
    store: text(b.store, 80),
    note: text(b.note, 400),
    bought: !!b.bought,
    free,
    deposit: kind === 'service' && !free ? Math.min(money(b.deposit), unitPrice) : 0,
    extras,
    contact: kind === 'service' ? text(b.contact, 200) : '',
  };
}

async function list() {
  return db()`select id, name, category, kind, qty, unit, unit_price, ingredients, labor, yields, per_person, audience,
    store, note, bought, free, deposit, extras, contact, position from purchases order by position asc, created_at asc`;
}

async function insert(it, position) {
  await db()`insert into purchases (id, name, category, kind, qty, unit, unit_price, ingredients, labor, yields, per_person, audience, store, note, bought, free, deposit, extras, contact, position)
    values (${newId()}, ${it.name}, ${it.category}, ${it.kind}, ${it.qty}, ${it.unit}, ${it.unit_price}, ${JSON.stringify(it.ingredients)}::jsonb,
      ${it.labor}, ${it.yields}, ${it.per_person}, ${it.audience}, ${it.store}, ${it.note}, ${it.bought},
      ${it.free}, ${it.deposit}, ${JSON.stringify(it.extras)}::jsonb, ${it.contact}, ${position})`;
}

/** Marca un ítem (o un ingrediente de una receta) como comprado / pendiente. */
export async function setBought(id, bought, ingredient = null) {
  const [row] = await db()`select kind, ingredients, extras from purchases where id = ${id}`;
  if (!row) return false;
  if (row.kind === 'service') {
    // ingredient = índice de un costo extra; sin índice = pago total del servicio/lugar (incluye extras)
    const ex = Array.isArray(row.extras) ? row.extras : [];
    if (ingredient != null) {
      const i = Number(ingredient);
      if (ex[i]) ex[i] = { ...ex[i], paid: bought };
      await db()`update purchases set extras = ${JSON.stringify(ex)}::jsonb where id = ${id}`;
    } else {
      const next = ex.map((x) => ({ ...x, paid: bought }));
      await db()`update purchases set extras = ${JSON.stringify(next)}::jsonb, bought = ${bought} where id = ${id}`;
    }
    return true;
  }
  const ing = Array.isArray(row.ingredients) ? row.ingredients : [];
  if (row.kind === 'recipe' && ingredient != null) {
    const i = Number(ingredient);
    if (ing[i]) ing[i] = { ...ing[i], bought };
    const all = ing.length > 0 && ing.every((x) => x.bought);
    await db()`update purchases set ingredients = ${JSON.stringify(ing)}::jsonb, bought = ${all} where id = ${id}`;
  } else if (row.kind === 'recipe') {
    const next = ing.map((x) => ({ ...x, bought }));
    await db()`update purchases set ingredients = ${JSON.stringify(next)}::jsonb, bought = ${bought} where id = ${id}`;
  } else {
    await db()`update purchases set bought = ${bought} where id = ${id}`;
  }
  return true;
}

export default route({
  GET: async (req) => {
    requireAdmin(req);
    return { items: await list() };
  },

  // Crea un ítem, o varios con { bulk: [...] } (lista base de cóctel)
  POST: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const [{ max }] = await db()`select coalesce(max(position), -1) as max from purchases`;
    const items = Array.isArray(b.bulk) ? b.bulk.slice(0, 60).map(parseItem) : [parseItem(b)];
    let pos = Number(max) + 1;
    for (const it of items) await insert(it, pos++);
    return { items: await list() };
  },

  PUT: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const id = text(b.id, 64, { required: true, field: 'id' });
    const it = parseItem(b);
    const rows = await db()`update purchases set name = ${it.name}, category = ${it.category}, kind = ${it.kind}, qty = ${it.qty},
      unit = ${it.unit}, unit_price = ${it.unit_price}, ingredients = ${JSON.stringify(it.ingredients)}::jsonb, labor = ${it.labor},
      yields = ${it.yields}, per_person = ${it.per_person}, audience = ${it.audience}, store = ${it.store}, note = ${it.note},
      bought = ${it.bought}, free = ${it.free}, deposit = ${it.deposit}, extras = ${JSON.stringify(it.extras)}::jsonb,
      contact = ${it.contact} where id = ${id} returning id`;
    if (!rows.length) throw new HttpError(404, 'Ítem no encontrado');
    return { items: await list() };
  },

  // Marca como comprado un producto o un ingrediente de una receta: { id, bought, ingredient? }
  PATCH: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const id = text(b.id, 64, { required: true, field: 'id' });
    const found = await setBought(id, !!b.bought, b.ingredient);
    if (!found) throw new HttpError(404, 'Ítem no encontrado');
    return { items: await list() };
  },

  DELETE: async (req) => {
    requireAdmin(req);
    await db()`delete from purchases where id = ${text(query(req).get('id'), 64)}`;
    return { items: await list() };
  },
});
