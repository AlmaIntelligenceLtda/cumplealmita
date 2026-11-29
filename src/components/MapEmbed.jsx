/** Mapa de Google embebido (no necesita API key). */
export default function MapEmbed({ query, height = 340 }) {
  if (!query) return null;
  return (
    <iframe
      className="map"
      title={`Mapa: ${query}`}
      src={`https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=16&hl=es&output=embed`}
      style={{ height }}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
    />
  );
}

export const mapsDirections = (q) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
export const wazeLink = (q) => `https://waze.com/ul?q=${encodeURIComponent(q)}&navigate=yes`;
