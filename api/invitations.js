import { db, HttpError, readBody, requireAdmin, route, text } from './_lib.js';

/* Marcar invitaciones como enviadas por WhatsApp (solo organizador) */
export default route({
  POST: async (req) => {
    requireAdmin(req);
    const b = await readBody(req);
    const id = text(b.id, 64, { required: true, field: 'id' });
    const sent = b.sent !== false;
    const [row] = await db()`update invitations set sent_at = ${sent ? new Date().toISOString() : null}
      where id = ${id} returning id, sent_at`;
    if (!row) throw new HttpError(404, 'Invitación no encontrada');
    return { invitation: row };
  },
});
