// Ubicación de la fiesta: coordenadas exactas del pin → links que Google Maps y Waze entienden siempre.

/** Punto guardado del evento, o null si aún no se fija el pin. */
export function evPoint(ev) {
  const lat = Number(ev?.lat);
  const lng = Number(ev?.lng);
  return ev?.lat != null && ev?.lng != null && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

const textQuery = (ev) => [ev?.place, ev?.address].filter(Boolean).join(', ');
const ll = (p) => `${p.lat},${p.lng}`;

/** Ver el lugar en Google Maps (pin rojo). */
export function mapsLink(ev) {
  const p = evPoint(ev);
  if (p) return `https://www.google.com/maps/search/?api=1&query=${ll(p)}`;
  const q = textQuery(ev);
  return q ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}` : '';
}

/** Ruta en Google Maps hasta el lugar. */
export function mapsDirections(ev) {
  const p = evPoint(ev);
  const q = textQuery(ev);
  if (!p && !q) return '';
  return `https://www.google.com/maps/dir/?api=1&destination=${p ? ll(p) : encodeURIComponent(q)}`;
}

/** Navegar con Waze (con coordenadas va directo al punto exacto). */
export function wazeLink(ev) {
  const p = evPoint(ev);
  if (p) return `https://waze.com/ul?ll=${ll(p)}&navigate=yes&zoom=17`;
  const q = textQuery(ev);
  return q ? `https://waze.com/ul?q=${encodeURIComponent(q)}&navigate=yes` : '';
}

/** Mapa de Google embebido con el pin rojo en el punto exacto. */
export function mapEmbedSrc(ev) {
  const p = evPoint(ev);
  const q = p ? ll(p) : ev?.address || ev?.place;
  return q ? `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=${p ? 17 : 16}&hl=es&output=embed` : '';
}

/**
 * Detecta coordenadas escritas o pegadas desde Google Maps:
 * "-33.4372, -70.6506", ".../@-33.43,-70.65,17z", "...?q=-33.43,-70.65", "...!3d-33.43!4d-70.65".
 */
export function parseCoords(str) {
  const s = decodeURIComponent(String(str || ''));
  const pats = [
    /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /@(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
    /[?&](?:q|query|ll|destination|daddr)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/,
    /^\s*\(?(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)\)?\s*$/,
  ];
  for (const re of pats) {
    const m = re.exec(s);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}

/**
 * Busca una dirección (OpenStreetMap / Nominatim, gratis y sin API key).
 * Devuelve hasta 5 sugerencias [{ lat, lng, label }]. Prioriza Chile.
 */
export async function geocode(q, { signal } = {}) {
  const query = String(q || '').trim();
  if (query.length < 4) return [];
  const search = async (qq, chileOnly) => {
    const u = new URL('https://nominatim.openstreetmap.org/search');
    u.search = new URLSearchParams({ format: 'jsonv2', q: qq, limit: '5', 'accept-language': 'es', ...(chileOnly ? { countrycodes: 'cl' } : {}) });
    const r = await fetch(u, { signal });
    if (!r.ok) throw new Error('El buscador de direcciones no respondió');
    return (await r.json()).map((x) => ({ lat: Number(x.lat), lng: Number(x.lon), label: x.display_name }));
  };
  let out = await search(query, true);
  if (!out.length) out = await search(query, false);
  // Si no encuentra el número exacto, prueba solo con la calle y comuna
  if (!out.length && /\d/.test(query)) out = await search(query.replace(/\s*#?\s*\d+[a-z]?\b/i, ''), true);
  return out;
}

/** Días que faltan (0 = hoy, negativo = ya pasó, null = sin fecha). */
export function daysUntil(ev) {
  if (!ev?.date) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(`${ev.date}T00:00`) - today) / 86400000);
}

export const daysLabel = (d) => (d === 0 ? 'hoy' : d === 1 ? '1 día' : `${d} días`);
