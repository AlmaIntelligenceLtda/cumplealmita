export function joinNames(names) {
  if (names.length <= 1) return names[0] || '';
  return `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
}

export const ageLabel = (a) => (a == null || a === '' ? '' : a === 0 ? 'bebé' : a === 1 ? '1 año' : `${a} años`);

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Fecha larga en español: "sábado 15 de enero de 2027" */
export const dateLabel = (ev) =>
  ev?.date
    ? new Date(`${ev.date}T12:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : 'Fecha por confirmar';

export const placeLabel = (ev) => [ev?.place, ev?.address].filter(Boolean).join(' — ') || 'Lugar por confirmar';

export const inviteLink = (code) => `${window.location.origin}/i/${code}`;

/** Normaliza un teléfono para wa.me (Chile por defecto: 9XXXXXXXX → 569XXXXXXXX). */
export function waPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 9 && d.startsWith('9')) d = `56${d}`;
  if (d.length === 8) d = `569${d}`;
  return d.length >= 10 ? d : '';
}

export function fillTemplate(tpl, vars) {
  return tpl.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

/** Resumen de una lista de integrantes con su estado. */
export function tally(guests) {
  const t = { adults: 0, kids: 0, yes: 0, yesAdults: 0, yesKids: 0, no: 0, pending: 0 };
  for (const g of guests) {
    if (g.kind === 'child') t.kids++;
    else t.adults++;
    if (g.attending === true) {
      t.yes++;
      if (g.kind === 'child') t.yesKids++;
      else t.yesAdults++;
    } else if (g.attending === false) t.no++;
    else t.pending++;
  }
  return t;
}
