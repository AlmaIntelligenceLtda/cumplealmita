import { db, HttpError, int, newCode, newId, query, readBody, requireAdmin, route, text } from './_lib.js';

/* Familias, integrantes e invitaciones (solo organizador) */

function parseFamily(b) {
  const name = text(b.name, 80, { required: true, field: 'el nombre de la familia' });
  const mode = b.mode === 'individual' ? 'individual' : 'family';
  const guests = (Array.isArray(b.guests) ? b.guests : [])
    .slice(0, 40)
    .map((g, i) => ({
      id: text(g?.id, 64) || null,
      name: text(g?.name, 60),
      kind: g?.kind === 'child' ? 'child' : 'adult',
      age: g?.age === '' || g?.age == null ? null : int(g.age, 0, 120),
      phone: text(g?.phone, 25),
      position: i,
    }))
    .filter((g) => g.name);
  if (!guests.length) throw new HttpError(400, 'Agrega al menos un integrante');
  return { name, mode, phone: text(b.phone, 25), note: text(b.note, 300), guests };
}

/** Crea / elimina invitaciones para que calcen con el modo de la familia. */
async function syncInvitations(familyId, mode) {
  const sql = db();
  if (mode === 'family') {
    await sql`delete from invitations where family_id = ${familyId} and guest_id is not null`;
    await sql`insert into invitations (id, code, family_id) values (${newId()}, ${newCode()}, ${familyId})
      on conflict do nothing`;
  } else {
    await sql`delete from invitations where family_id = ${familyId} and guest_id is null`;
    const missing = await sql`select g.id from guests g
      left join invitations i on i.guest_id = g.id
      where g.family_id = ${familyId} and i.id is null`;
    for (const g of missing) {
      await sql`insert into invitations (id, code, family_id, guest_id) values (${newId()}, ${newCode()}, ${familyId}, ${g.id})
        on conflict do nothing`;
    }
  }
}

async function saveGuests(familyId, guests) {
  const sql = db();
  const keep = guests.filter((g) => g.id).map((g) => g.id);
  await sql`delete from guests where family_id = ${familyId} and not (id = any(${keep}::text[]))`;
  for (const g of guests) {
    if (g.id) {
      await sql`update guests set name = ${g.name}, kind = ${g.kind}, age = ${g.age}, phone = ${g.phone}, position = ${g.position}
        where id = ${g.id} and family_id = ${familyId}`;
    } else {
      await sql`insert into guests (id, family_id, name, kind, age, phone, position)
        values (${newId()}, ${familyId}, ${g.name}, ${g.kind}, ${g.age}, ${g.phone}, ${g.position})`;
    }
  }
}

export async function listFamilies() {
  const sql = db();
  const [families, guests, invitations] = await Promise.all([
    sql`select id, name, mode, phone, note, created_at from families order by created_at asc`,
    sql`select id, family_id, name, kind, age, phone, attending, responded_at, position from guests order by position asc`,
    sql`select id, code, family_id, guest_id, note, sent_at, reminded_at, regret_sent_at, opened_at, responded_at from invitations order by created_at asc`,
  ]);
  return families.map((f) => ({
    ...f,
    guests: guests.filter((g) => g.family_id === f.id),
    invitations: invitations.filter((i) => i.family_id === f.id),
  }));
}

export default route({
  GET: async (req) => {
    requireAdmin(req);
    return { families: await listFamilies() };
  },

  POST: async (req) => {
    requireAdmin(req);
    const f = parseFamily(await readBody(req));
    const id = newId();
    await db()`insert into families (id, name, mode, phone, note) values (${id}, ${f.name}, ${f.mode}, ${f.phone}, ${f.note})`;
    await saveGuests(id, f.guests.map((g) => ({ ...g, id: null })));
    await syncInvitations(id, f.mode);
    return { families: await listFamilies() };
  },

  PUT: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const id = text(b.id, 64, { required: true, field: 'id' });
    const f = parseFamily(b);
    const rows = await db()`update families set name = ${f.name}, mode = ${f.mode}, phone = ${f.phone}, note = ${f.note}
      where id = ${id} returning id`;
    if (!rows.length) throw new HttpError(404, 'Familia no encontrada');
    await saveGuests(id, f.guests);
    await syncInvitations(id, f.mode);
    return { families: await listFamilies() };
  },

  DELETE: async (req) => {
    requireAdmin(req);
    await db()`delete from families where id = ${text(query(req).get('id'), 64)}`;
    return { families: await listFamilies() };
  },
});
