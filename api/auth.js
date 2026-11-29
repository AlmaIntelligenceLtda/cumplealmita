import { requireAdmin, route } from './_lib.js';

// Verifica el PIN de organizador (se envía en el header x-admin-pin)
export default route({
  POST: async (req) => {
    requireAdmin(req);
    return { ok: true };
  },
});
