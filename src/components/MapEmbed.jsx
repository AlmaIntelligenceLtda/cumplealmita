import { mapEmbedSrc } from '../lib/location.js';

/** Mapa de Google embebido con pin rojo en la ubicación de la fiesta (no necesita API key). */
export default function MapEmbed({ ev, height = 340 }) {
  const src = mapEmbedSrc(ev);
  if (!src) return null;
  return (
    <iframe
      className="map"
      title={`Mapa: ${ev.place || ev.address}`}
      src={src}
      style={{ height }}
      loading="lazy"
      referrerPolicy="no-referrer-when-downgrade"
      allowFullScreen
    />
  );
}
