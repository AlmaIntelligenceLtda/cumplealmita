import { useEffect, useState } from 'react';
import { downloadBlob } from '../lib/storage.js';
import { api, useAdmin } from '../lib/api.jsx';

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function Countdown({ target }) {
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

function makeIcs(ev) {
  const [y, m, d] = ev.date.split('-');
  const [hh = '16', mm = '00'] = (ev.time || '16:00').split(':');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const esc = (s) => (s || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//cumple-alma//ES', 'BEGIN:VEVENT',
    `UID:cumple-alma-${y}${m}${d}@cumple-alma`, `DTSTAMP:${stamp}`,
    `DTSTART:${y}${m}${d}T${hh}${mm}00`, 'DURATION:PT4H',
    'SUMMARY:Cumpleaños de Alma Amelia 🎪',
    `LOCATION:${esc([ev.place, ev.address].filter(Boolean).join(', '))}`,
    `DESCRIPTION:${esc(ev.note)}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

export default function EventInfo({ data, error, onSaved }) {
  const { isAdmin } = useAdmin();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const ev = data?.event;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const r = await api('event', { method: 'PUT', body: { event: draft } });
      onSaved(r.event);
      setEditing(false);
    } catch (err) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };
  const field = (k) => ({ value: draft[k] || '', onChange: (e) => setDraft({ ...draft, [k]: e.target.value }) });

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

  return (
    <section id="fiesta" className="section">
      <h2 className="section-title"><span>📅</span> La gran función</h2>
      <Countdown target={target} />

      {!editing ? (
        <div className="info-grid">
          <div className="info-card c-red"><i>🗓️</i><b>Cuándo</b><p className="cap">{dateLabel}</p><p>{ev.time ? `${ev.time} hrs` : ''}</p></div>
          <div className="info-card c-blue">
            <i>📍</i><b>Dónde</b><p>{ev.place || 'Lugar por confirmar'}</p>
            {ev.address && (
              <a className="link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.address)}`}>
                {ev.address} ↗
              </a>
            )}
          </div>
          <div className="info-card c-green"><i>👗</i><b>Vestimenta</b><p>{ev.dress}</p></div>
          <div className="info-card c-purple"><i>🎈</i><b>Detalles</b><p>{ev.note}</p></div>
        </div>
      ) : (
        <form className="card form" onSubmit={save}>
          <div className="form-grid">
            <label>Fecha<input type="date" {...field('date')} /></label>
            <label>Hora<input type="time" {...field('time')} /></label>
            <label>Lugar<input placeholder="Ej: Casa de los abuelos" {...field('place')} /></label>
            <label>Dirección<input placeholder="Calle 123, Comuna" {...field('address')} /></label>
            <label className="full">Vestimenta<input {...field('dress')} /></label>
            <label className="full">Detalles<textarea rows={3} {...field('note')} /></label>
          </div>
          <div className="row center">
            <button className="btn btn-green" type="submit" disabled={saving}>{saving ? 'Guardando…' : '💾 Guardar'}</button>
            <button className="btn btn-ghost" type="button" onClick={() => setEditing(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {!editing && (
        <div className="row center wrap">
          {isAdmin && <button className="btn btn-ghost" onClick={() => { setDraft(ev); setEditing(true); }}>✏️ Editar datos</button>}
          {ev.date && (
            <button className="btn btn-blue" onClick={() => downloadBlob(new Blob([makeIcs(ev)], { type: 'text/calendar' }), 'cumple-alma.ics')}>
              📆 Agregar al calendario
            </button>
          )}
        </div>
      )}
    </section>
  );
}
