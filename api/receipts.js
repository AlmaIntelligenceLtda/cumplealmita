import { db, HttpError, int, newId, query, readBody, requireAdmin, route, text } from './_lib.js';
import { setBought } from './purchases.js';

/* Boletas de las compras (solo organizador). La imagen/PDF va en la tabla photos con kind = 'receipt'. */

const FILE = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/;

function parseFile(dataUrl) {
  const m = FILE.exec(String(dataUrl || ''));
  if (!m) throw new HttpError(400, 'Sube una foto (JPG/PNG) o un PDF');
  if (m[2].length > 4e6) throw new HttpError(413, 'El archivo es demasiado grande (máx. ~3 MB)');
  return { mime: m[1], data: m[2] };
}

function parseMeta(b) {
  return {
    total: int(b.total, 0, 100_000_000),
    store: text(b.store, 80),
    date: /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : null,
    note: text(b.note, 400),
    item_ids: (Array.isArray(b.item_ids) ? b.item_ids : []).slice(0, 100).map((x) => text(x, 64)).filter(Boolean),
  };
}

async function list() {
  return db()`select r.id, r.photo_id, p.mime, r.total, r.store, to_char(r.date, 'YYYY-MM-DD') as date, r.note, r.item_ids, r.created_at
    from receipts r left join photos p on p.id = r.photo_id
    order by r.date desc nulls last, r.created_at desc`;
}

async function markItems(ids) {
  for (const id of ids) await setBought(id, true);
}

export default route({
  GET: async (req) => {
    requireAdmin(req);
    return { receipts: await list() };
  },

  // { dataUrl?, total, store, date, note, item_ids, markBought }
  POST: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const m = parseMeta(b);
    let photoId = null;
    if (b.dataUrl) {
      const { mime, data } = parseFile(b.dataUrl);
      photoId = newId();
      await db()`insert into photos (id, kind, mime, data) values (${photoId}, 'receipt', ${mime}, ${data})`;
    }
    await db()`insert into receipts (id, photo_id, total, store, date, note, item_ids)
      values (${newId()}, ${photoId}, ${m.total}, ${m.store}, ${m.date}, ${m.note}, ${m.item_ids})`;
    if (b.markBought) await markItems(m.item_ids);
    return { receipts: await list() };
  },

  PUT: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const id = text(b.id, 64, { required: true, field: 'id' });
    const m = parseMeta(b);
    const rows = await db()`update receipts set total = ${m.total}, store = ${m.store}, date = ${m.date}, note = ${m.note},
      item_ids = ${m.item_ids} where id = ${id} returning photo_id`;
    if (!rows.length) throw new HttpError(404, 'Boleta no encontrada');
    if (b.dataUrl) {
      const { mime, data } = parseFile(b.dataUrl);
      const photoId = newId();
      await db()`insert into photos (id, kind, mime, data) values (${photoId}, 'receipt', ${mime}, ${data})`;
      await db()`update receipts set photo_id = ${photoId} where id = ${id}`;
      if (rows[0].photo_id) await db()`delete from photos where id = ${rows[0].photo_id} and kind = 'receipt'`;
    }
    if (b.markBought) await markItems(m.item_ids);
    return { receipts: await list() };
  },

  DELETE: async (req) => {
    requireAdmin(req);
    const id = text(query(req).get('id'), 64, { required: true, field: 'id' });
    const [row] = await db()`delete from receipts where id = ${id} returning photo_id`;
    if (row?.photo_id) await db()`delete from photos where id = ${row.photo_id} and kind = 'receipt'`;
    return { receipts: await list() };
  },
});
