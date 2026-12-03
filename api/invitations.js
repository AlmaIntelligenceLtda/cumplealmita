import { db, HttpError, readBody, requireAdmin, route, text } from './_lib.js';

/* Marcar invitaciones como enviadas / recordadas / "lamentamos" por WhatsApp (solo organizador) */
export default route({
  POST: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const id = text(b.id, 64, { required: true, field: 'id' });
    const when = b.sent !== false ? new Date().toISOString() : null;
    const sql = db();
    const [row] =
      b.kind === 'reminder'
        ? await sql`update invitations set reminded_at = ${when} where id = ${id} returning id, sent_at, reminded_at, regret_sent_at`
        : b.kind === 'regret'
          ? await sql`update invitations set regret_sent_at = ${when} where id = ${id} returning id, sent_at, reminded_at, regret_sent_at`
          : await sql`update invitations set sent_at = ${when} where id = ${id} returning id, sent_at, reminded_at, regret_sent_at`;
    if (!row) throw new HttpError(404, 'Invitación no encontrada');
    return { invitation: row };
  },
});
