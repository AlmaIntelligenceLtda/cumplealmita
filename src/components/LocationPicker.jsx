import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const SANTIAGO = { lat: -33.4489, lng: -70.6693 };

// Pin rojo clásico (SVG) — mismo look que Google Maps
const redPin = L.divIcon({
  className: 'red-pin',
  html: `<svg viewBox="0 0 32 46" width="38" height="54" aria-hidden="true">
    <path d="M16 1C7.7 1 1 7.6 1 15.8 1 27 16 45 16 45s15-18 15-29.2C31 7.6 24.3 1 16 1z" fill="#E53935" stroke="#8E1B1B" stroke-width="1.5"/>
    <circle cx="16" cy="16" r="5.6" fill="#7A1212"/></svg>`,
  iconSize: [38, 54],
  iconAnchor: [19, 53],
});

/**
 * Mapa interactivo (OpenStreetMap) con un pin rojo arrastrable.
 * Tocar el mapa o arrastrar el pin cambia el punto exacto.
 */
export default function LocationPicker({ point, onChange, height = 340 }) {
  const box = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const cb = useRef(onChange);
  cb.current = onChange;

  useEffect(() => {
    const m = L.map(box.current, { scrollWheelZoom: false, zoomControl: true }).setView(point || SANTIAGO, point ? 17 : 11);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(m);
    m.on('click', (e) => cb.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    map.current = m;
    return () => {
      m.remove();
      map.current = null;
      marker.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!point) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (!marker.current) {
      marker.current = L.marker(point, { icon: redPin, draggable: true, autoPan: true }).addTo(m);
      marker.current.on('dragend', () => {
        const p = marker.current.getLatLng();
        cb.current({ lat: p.lat, lng: p.lng });
      });
    } else marker.current.setLatLng(point);
    if (!m.getBounds().pad(-0.2).contains(point)) m.setView(point, Math.max(m.getZoom(), 17));
  }, [point?.lat, point?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={box} className="loc-map" style={{ height }} />;
}
