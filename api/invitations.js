import { db, HttpError, readBody, requireAdmin, route, text } from './_lib.js';

/* Marcar invitaciones como enviadas / recordadas por WhatsApp (solo organizador) */
export default route({
  POST: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const id = text(b.id, 64, { required: true, field: 'id' });
    const when = b.sent !== false ? new Date().toISOString() : null;
    const [row] =
      b.kind === 'reminder'
        ? await db()`update invitations set reminded_at = ${when} where id = ${id} returning id, sent_at, reminded_at`
        : await db()`update invitations set sent_at = ${when} where id = ${id} returning id, sent_at, reminded_at`;
    if (!row) throw new HttpError(404, 'Invitación no encontrada');
    return { invitation: row };
  },
});
