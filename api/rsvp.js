import { db, hashToken, HttpError, int, isAdmin, newId, newToken, query, readBody, requireAdmin, route, text } from './_lib.js';

function parse(b) {
  const role = text(b.role, 30, { required: true, field: 'quién eres (mamá, papá u otro)' });
  const name = text(b.name, 60, { required: true, field: 'tu nombre' });
  const attending = b.attending !== false;
  const children = (Array.isArray(b.children) ? b.children : [])
    .slice(0, 10)
    .map((c) => ({ name: text(c?.name, 40), age: int(c?.age, 0, 18) }))
    .filter((c) => c.name);
  return {
    role,
    name,
    attending,
    adults: attending ? int(b.adults, 1, 20) : 0,
    children,
    kids: attending ? children.length : 0,
    phone: text(b.phone, 25),
    note: text(b.note, 300),
  };
}

const guestToken = (req) => String(req.headers['x-guest-token'] || '');

export default route({
  // Admin: lista completa. Invitado: solo su propia respuesta (?id= + header x-guest-token)
  GET: async (req) => {
    const id = query(req).get('id');
    if (id) {
      const [row] = await db()`select id, name, role, phone, attending, adults, kids, children, note, created_at, updated_at
        from rsvp where id = ${text(id, 64)} and token_hash = ${hashToken(guestToken(req))}`;
      if (!row) throw new HttpError(404, 'Respuesta no encontrada');
      return { rsvp: row };
    }
    requireAdmin(req);
    return {
      rsvp: await db()`select id, name, role, phone, attending, adults, kids, children, note, created_at, updated_at
        from rsvp order by created_at asc limit 2000`,
    };
  },

  POST: async (req) => {
    const r = parse(await readBody(req));
    const token = newToken();
    const [row] = await db()`insert into rsvp (id, name, role, phone, attending, adults, kids, children, note, token_hash)
      values (${newId()}, ${r.name}, ${r.role}, ${r.phone}, ${r.attending}, ${r.adults}, ${r.kids},
              ${JSON.stringify(r.children)}::jsonb, ${r.note}, ${hashToken(token)})
      returning id, name, role, phone, attending, adults, kids, children, note, created_at, updated_at`;
    return { rsvp: row, token };
  },

  // El invitado edita su respuesta con su token (o el organizador con su PIN)
  PATCH: async (req) => {
    const b = await readBody(req);
    const id = text(b.id, 64, { required: true, field: 'id' });
    const r = parse(b);
    const admin = isAdmin(req);
    const tokenHash = hashToken(guestToken(req));
    const [row] = await db()`update rsvp set name = ${r.name}, role = ${r.role}, phone = ${r.phone},
        attending = ${r.attending}, adults = ${r.adults}, kids = ${r.kids},
        children = ${JSON.stringify(r.children)}::jsonb, note = ${r.note}, updated_at = now()
      where id = ${id} and (${admin} or token_hash = ${tokenHash})
      returning id, name, role, phone, attending, adults, kids, children, note, created_at, updated_at`;
    if (!row) throw new HttpError(404, 'Respuesta no encontrada');
    return { rsvp: row };
  },

  DELETE: async (req) => {
    requireAdmin(req);
    await db()`delete from rsvp where id = ${text(query(req).get('id'), 64)}`;
    return { ok: true };
  },
});
