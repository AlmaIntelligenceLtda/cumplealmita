export const ROLE_OPTIONS = [
  { id: 'mama', label: 'Mamá', emoji: '👩', color: '#FF8FB1' },
  { id: 'papa', label: 'Papá', emoji: '👨', color: '#29B6F6' },
  { id: 'otro', label: 'Otro familiar', emoji: '🧑‍🤝‍🧑', color: '#7CC243' },
];

export const roleLabel = (role) => (role === 'mama' ? 'Mamá' : role === 'papa' ? 'Papá' : role || 'Invitado');

export function joinNames(names) {
  if (names.length <= 1) return names[0] || '';
  return `${names.slice(0, -1).join(', ')} y ${names.at(-1)}`;
}

export const ageLabel = (a) => (a === 0 ? 'bebé' : a === 1 ? '1 año' : `${a} años`);

/** "Javiera (Mamá de Tomás y Sofía)" */
export function guestTitle(r) {
  const kids = (r.children || []).map((c) => c.name);
  const rl = roleLabel(r.role);
  return kids.length ? `${r.name} (${rl} de ${joinNames(kids)})` : `${r.name} (${rl})`;
}

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
