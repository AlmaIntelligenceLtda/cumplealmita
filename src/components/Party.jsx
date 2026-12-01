import { useEffect, useState } from 'react';
import Hero from './Hero.jsx';
import EventInfo from './EventInfo.jsx';
import Characters from './Characters.jsx';
import Gallery from './Gallery.jsx';
import Guestbook from './Guestbook.jsx';
import Confetti from './Confetti.jsx';
import AdminPanel from './AdminPanel.jsx';
import ThemeCredits from './ThemeCredits.jsx';
import { AdminProvider, useAdmin } from '../lib/api.jsx';
import { joinNames, tally } from '../lib/guest.js';
import { sfx } from '../lib/sfx.js';

export default function Party(props) {
  return (
    <AdminProvider>
      <PartyInner {...props} />
    </AdminProvider>
  );
}

function MyInvitation({ invite, onOpen }) {
  const names = (v) => invite.guests.filter((g) => g.attending === v).map((g) => g.name.split(' ')[0]);
  const t = tally(invite.guests);
  const status = t.pending === invite.guests.length ? 'pending' : t.yes ? 'yes' : 'no';
  return (
    <section id="mi-invitacion" className="section">
      <div className={`myrsvp ${status}`}>
        <div className="myrsvp-ico">{status === 'pending' ? '🎟️' : status === 'yes' ? '🥳' : '💖'}</div>
        <div className="myrsvp-txt">
          <h3>Invitación para {invite.title}</h3>
          {status === 'pending' ? (
            <p>Aún no nos cuentan si vienen. ¡Confirma en un toque! 🎈</p>
          ) : (
            <p>
              {t.yes > 0 && <>✅ Vienen: {joinNames(names(true))}. </>}
              {t.no > 0 && <>❌ No vienen: {joinNames(names(false))}. </>}
              {t.pending > 0 && <>⏳ Falta: {joinNames(names(null))}.</>}
            </p>
          )}
        </div>
        <button className={`btn ${status === 'pending' ? 'btn-big' : 'btn-ghost'}`} onClick={onOpen}>
          {status === 'pending' ? '¡Confirmar asistencia!' : '🎟️ Ver mi invitación'}
        </button>
      </div>
    </section>
  );
}

function PartyInner({ site, invite, onOpenInvite, onReplayIntro }) {
  const { isAdmin } = useAdmin();
  const [burst, setBurst] = useState(1);
  const [panel, setPanel] = useState(false);

  useEffect(() => {
    document.body.classList.add('party-bg');
    if (window.location.hash === '#organizador') setPanel(true);
    return () => document.body.classList.remove('party-bg');
  }, []);

  const nav = [
    ['inicio', '🎪', 'Inicio'],
    ...(invite ? [['mi-invitacion', '🎟️', 'Mi invitación']] : []),
    ['fiesta', '📍', 'Fiesta'],
    ['amigos', '🎭', 'Amigos'],
    ['fotos', '📸', 'Fotos'],
    ['saludos', '💌', 'Saludos'],
  ];

  return (
    <div className="party">
      <Confetti key={burst} />
      <div className="valance" aria-hidden />

      <nav className="topnav">
        {nav.map(([id, ico, label]) => (
          <a key={id} href={`#${id}`}>
            <span>{ico}</span>
            <b>{label}</b>
          </a>
        ))}
      </nav>

      <Hero cover={site.data?.cover} mascotId={site.data?.theme?.mascot} />
      {invite && <MyInvitation invite={invite} onOpen={onOpenInvite} />}
      <EventInfo event={site.data?.event} error={site.error} />
      <Characters />
      <Gallery />
      <Guestbook />

      <footer className="footer">
        <div className="row wrap center">
          <button className="btn btn-yellow" onClick={onReplayIntro}>🏎️ Ver la entrada otra vez</button>
          <button className="btn btn-pink" onClick={() => { sfx.chime(); setBurst((b) => b + 1); }}>🎉 ¡Más confeti!</button>
        </div>

        <ThemeCredits theme={site.data?.theme} />
        <p className="legal">Los amigos del circo en 3D (Lulú, Tito, Leo y Bimba) son personajes originales creados para esta invitación.</p>

        <p className="credits">Hecho con mucho cariño para Alma Amelia Ibarra Castillo 💖</p>
        <button className="org-link" onClick={() => setPanel(true)}>🎩 Organizador</button>
      </footer>

      {isAdmin && !panel && <button className="fab-admin btn" onClick={() => setPanel(true)}>🎩 Panel</button>}
      {panel && <AdminPanel site={site} onClose={() => setPanel(false)} />}
    </div>
  );
}
