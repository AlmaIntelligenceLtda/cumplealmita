import { useEffect, useState } from 'react';
import Hero from './Hero.jsx';
import MyRsvp from './MyRsvp.jsx';
import EventInfo from './EventInfo.jsx';
import Characters from './Characters.jsx';
import Gallery from './Gallery.jsx';
import Guestbook from './Guestbook.jsx';
import Confetti from './Confetti.jsx';
import AdminPanel from './AdminPanel.jsx';
import { AdminProvider, useAdmin } from '../lib/api.jsx';
import { sfx } from '../lib/sfx.js';

const NAV = [
  ['inicio', '🎪', 'Inicio'],
  ['mi-respuesta', '🙋', 'Mi respuesta'],
  ['fiesta', '📍', 'Fiesta'],
  ['amigos', '🎭', 'Amigos'],
  ['fotos', '📸', 'Fotos'],
  ['saludos', '💌', 'Saludos'],
];

export default function Party(props) {
  return (
    <AdminProvider>
      <PartyInner {...props} />
    </AdminProvider>
  );
}

/** Convierte URLs del texto de créditos en enlaces. */
function Linkify({ text }) {
  return text.split(/(https?:\/\/\S+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} className="link" href={part} target="_blank" rel="noreferrer noopener">{part}</a>
    ) : (
      part
    )
  );
}

function PartyInner({ site, guest, onGuestChange, onEditRsvp, onReplayIntro }) {
  const { isAdmin } = useAdmin();
  const [burst, setBurst] = useState(1);
  const [panel, setPanel] = useState(false);
  const theme = site.data?.theme;

  useEffect(() => {
    document.body.classList.add('party-bg');
    if (window.location.hash === '#organizador') setPanel(true);
    return () => document.body.classList.remove('party-bg');
  }, []);

  return (
    <div className="party">
      <Confetti key={burst} />
      <div className="valance" aria-hidden />

      <nav className="topnav">
        {NAV.map(([id, ico, label]) => (
          <a key={id} href={`#${id}`}>
            <span>{ico}</span>
            <b>{label}</b>
          </a>
        ))}
      </nav>

      <Hero cover={site.data?.cover} />
      <MyRsvp guest={guest} onGuestChange={onGuestChange} onEdit={onEditRsvp} />
      <EventInfo event={site.data?.event} error={site.error} />
      <Characters />
      <Gallery />
      <Guestbook />

      <footer className="footer">
        <div className="row wrap center">
          <button className="btn btn-yellow" onClick={onReplayIntro}>🏎️ Ver la entrada otra vez</button>
          <button className="btn btn-pink" onClick={() => { sfx.chime(); setBurst((b) => b + 1); }}>🎉 ¡Más confeti!</button>
        </div>

        <div className="legal">
          {theme?.attribution && <p>{theme.attribution}</p>}
          {theme?.credits && (
            <p className="credits-src">
              <b>Créditos y fuentes:</b> <Linkify text={theme.credits} />
            </p>
          )}
          <p>Los amigos del circo en 3D (Lulú, Tito, Leo y Bimba) son personajes originales creados para esta invitación.</p>
        </div>

        <p className="credits">Hecho con mucho cariño para Alma Amelia Ibarra Castillo 💖</p>
        <button className="org-link" onClick={() => setPanel(true)}>🎩 Organizador</button>
      </footer>

      {isAdmin && !panel && (
        <button className="fab-admin btn" onClick={() => setPanel(true)}>🎩 Panel</button>
      )}
      {panel && <AdminPanel site={site} onClose={() => setPanel(false)} />}
    </div>
  );
}
