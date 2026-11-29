import { useEffect } from 'react';
import { api, clearGuest } from '../lib/api.jsx';
import { ageLabel, joinNames, plural, roleLabel } from '../lib/guest.js';

export default function MyRsvp({ guest, onGuestChange, onEdit }) {
  // Sincroniza con el servidor (por si el organizador la modificó o eliminó)
  useEffect(() => {
    if (!guest?.id) return;
    api(`rsvp?id=${encodeURIComponent(guest.id)}`)
      .then(({ rsvp }) => onGuestChange({ ...guest, rsvp }))
      .catch((e) => {
        if (e.status === 404) {
          clearGuest();
          onGuestChange(null);
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest?.id]);

  const r = guest?.rsvp;

  return (
    <section id="mi-respuesta" className="section">
      <div className={`myrsvp ${r ? (r.attending ? 'yes' : 'no') : 'pending'}`}>
        {!r ? (
          <>
            <div className="myrsvp-ico">🎟️</div>
            <div className="myrsvp-txt">
              <h3>¿Vienes al circo?</h3>
              <p>Confirma tu asistencia en menos de un minuto 🎈</p>
            </div>
            <button className="btn btn-big" onClick={onEdit}>¡Confirmar asistencia!</button>
          </>
        ) : (
          <>
            <div className="myrsvp-ico">{r.attending ? '🥳' : '💖'}</div>
            <div className="myrsvp-txt">
              <h3>¡Hola, {r.name.split(' ')[0]}! <small>({roleLabel(r.role)})</small></h3>
              {r.attending ? (
                <p>
                  ✅ Confirmaste: {plural(r.adults, 'adulto', 'adultos')}
                  {r.children.length > 0 && <> y {joinNames(r.children.map((c) => `${c.name} (${ageLabel(c.age)})`))}</>}.
                </p>
              ) : (
                <p>Nos avisaste que no podrás venir. ¡Te vamos a extrañar!</p>
              )}
            </div>
            <button className="btn btn-ghost" onClick={onEdit}>✏️ Cambiar mi respuesta</button>
          </>
        )}
      </div>
    </section>
  );
}
