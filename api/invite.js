import { db, HttpError, isAdmin, query, readBody, route, text } from './_lib.js';

/* Invitación personal pública: /api/invite?code=XXXX */

async function load(code) {
  const sql = db();
  const [inv] = await sql`select i.id, i.code, i.family_id, i.guest_id, i.note, i.opened_at, i.responded_at,
      f.name as family_name, f.mode
    from invitations i join families f on f.id = i.family_id
    where i.code = ${code}`;
  if (!inv) throw new HttpError(404, 'Esta invitación no existe o fue eliminada');
  const guests = inv.guest_id
    ? await sql`select id, name, kind, age, attending, responded_at from guests where id = ${inv.guest_id}`
    : await sql`select id, name, kind, age, attending, responded_at from guests where family_id = ${inv.family_id} order by position`;
  const title = inv.guest_id ? guests[0]?.name || inv.family_name : inv.family_name;
  return {
    id: inv.id,
    code: inv.code,
    type: inv.guest_id ? 'individual' : 'family',
    title,
    family: inv.family_name,
    note: inv.note,
    responded_at: inv.responded_at,
    guests,
  };
}

export default route({
  GET: async (req) => {
    const code = text(query(req).get('code'), 32, { required: true, field: 'el código' });
    const invitation = await load(code);
    // Registra la primera apertura (no cuenta si la abre el organizador)
    if (!isAdmin(req)) await db()`update invitations set opened_at = now() where id = ${invitation.id} and opened_at is null`;
    return { invitation };
  },

  // Confirmar asistencia: solo de las personas incluidas en esta invitación
  POST: async (req) => {
    const b = await readBody(req);
    const code = text(b.code, 32, { required: true, field: 'el código' });
    const inv = await load(code);
    const allowed = new Set(inv.guests.map((g) => g.id));
    const answers = (Array.isArray(b.answers) ? b.answers : []).filter((a) => allowed.has(a?.id) && typeof a.attending === 'boolean');
    if (answers.length !== allowed.size) throw new HttpError(400, 'Indica si viene o no cada persona 😊');
    const sql = db();
    for (const a of answers) {
      await sql`update guests set attending = ${a.attending}, responded_at = now() where id = ${a.id}`;
    }
    await sql`update invitations set note = ${text(b.note, 300)}, responded_at = now(), opened_at = coalesce(opened_at, now())
      where id = ${inv.id}`;
    return { invitation: await load(code) };
  },
});
