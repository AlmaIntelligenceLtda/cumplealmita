import { useEffect, useState } from 'react';
import MapEmbed from './MapEmbed.jsx';
import { evPoint, mapsDirections, wazeLink } from '../lib/location.js';

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export function Countdown({ target }) {
  const now = useNow();
  if (!target) return <p className="muted center">La fecha se anunciará pronto ⏳</p>;
  const diff = target - now;
  if (diff <= 0) {
    return <div className="countdown-done">{diff > -6 * 3600e3 ? '🎉 ¡Es HOY! ¡A celebrar! 🎉' : '💖 ¡Gracias por celebrar con nosotros!'}</div>;
  }
  const parts = [
    ['días', Math.floor(diff / 86400e3)],
    ['horas', Math.floor(diff / 3600e3) % 24],
    ['min', Math.floor(diff / 60e3) % 60],
    ['seg', Math.floor(diff / 1e3) % 60],
  ];
  return (
    <div className="countdown">
      {parts.map(([label, v], i) => (
        <div key={label} className={`cd-box c${i}`}>
          <b>{String(v).padStart(2, '0')}</b>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

/** Enlace a Google Calendar (se abre en el navegador, no descarga nada). */
export function calendarLink(ev) {
  const [y, m, d] = ev.date.split('-').map(Number);
  const [hh, mm] = (ev.time || '16:00').split(':').map(Number);
  const fmt = (dt) =>
    `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, '0')}${String(dt.getDate()).padStart(2, '0')}` +
    `T${String(dt.getHours()).padStart(2, '0')}${String(dt.getMinutes()).padStart(2, '0')}00`;
  const start = new Date(y, m - 1, d, hh, mm);
  const end = new Date(y, m - 1, d, hh + 4, mm);
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: 'Cumpleaños de Alma Amelia 🎪',
    dates: `${fmt(start)}/${fmt(end)}`,
    ctz: 'America/Santiago',
    location: [ev.place, ev.address].filter(Boolean).join(', '),
    details: `${ev.note || ''}\n${window.location.origin}`,
  });
  return `https://calendar.google.com/calendar/render?${p}`;
}

export default function EventInfo({ event: ev, error }) {
  if (!ev) {
    return (
      <section id="fiesta" className="section">
        <h2 className="section-title"><span>📅</span> La gran función</h2>
        <p className="center muted">{error ? `No se pudo cargar: ${error}` : 'Cargando…'}</p>
      </section>
    );
  }

  const target = ev.date ? new Date(`${ev.date}T${ev.time || '00:00'}`).getTime() : null;
  const dateLabel = ev.date
    ? new Date(`${ev.date}T12:00`).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : 'Fecha por confirmar';
  const mapQuery = evPoint(ev) || ev.address || ev.place;

  return (
    <section id="fiesta" className="section">
      <h2 className="section-title"><span>📅</span> La gran función</h2>
      <Countdown target={target} />

      <div className="info-grid">
        <div className="info-card c-red"><i>🗓️</i><b>Cuándo</b><p className="cap">{dateLabel}</p><p>{ev.time ? `${ev.time} hrs` : ''}</p></div>
        <div className="info-card c-blue"><i>📍</i><b>Dónde</b><p>{ev.place || 'Lugar por confirmar'}</p>{ev.address && <p className="muted">{ev.address}</p>}</div>
        <div className="info-card c-green"><i>👗</i><b>Vestimenta</b><p>{ev.dress}</p></div>
        <div className="info-card c-purple"><i>🎈</i><b>Detalles</b><p>{ev.note}</p></div>
      </div>

      {mapQuery && (
        <div className="map-wrap">
          <MapEmbed ev={ev} />
          <div className="row center wrap">
            <a className="btn btn-blue" href={mapsDirections(ev)} target="_blank" rel="noreferrer">🗺️ Cómo llegar (Google Maps)</a>
            <a className="btn btn-purple" href={wazeLink(ev)} target="_blank" rel="noreferrer">🚗 Abrir en Waze</a>
            {ev.date && <a className="btn btn-green" href={calendarLink(ev)} target="_blank" rel="noreferrer">📆 Agendar en Google Calendar</a>}
          </div>
        </div>
      )}
      {!mapQuery && ev.date && (
        <div className="row center">
          <a className="btn btn-green" href={calendarLink(ev)} target="_blank" rel="noreferrer">📆 Agendar en Google Calendar</a>
        </div>
      )}
    </section>
  );
}
