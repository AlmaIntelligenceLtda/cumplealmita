import { useEffect, useState } from 'react';
import Hero from './Hero.jsx';
import EventInfo from './EventInfo.jsx';
import Characters from './Characters.jsx';
import Gallery from './Gallery.jsx';
import Guestbook from './Guestbook.jsx';
import Rsvp from './Rsvp.jsx';
import Confetti from './Confetti.jsx';
import { AdminProvider, useAdmin, useApi } from '../lib/api.jsx';
import { sfx } from '../lib/sfx.js';

const NAV = [
  ['inicio', '🎪', 'Inicio'],
  ['fiesta', '📅', 'Fiesta'],
  ['amigos', '🎭', 'Amigos'],
  ['fotos', '📸', 'Fotos'],
  ['saludos', '💌', 'Saludos'],
  ['asistencia', '🙋', 'Asistencia'],
];

export default function Party(props) {
  return (
    <AdminProvider>
      <PartyInner {...props} />
    </AdminProvider>
  );
}

function PartyInner({ onReplayIntro }) {
  const [burst, setBurst] = useState(1);
  const ev = useApi('event', { refreshMs: 60000 });

  useEffect(() => {
    document.body.classList.add('party-bg');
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

      <Hero cover={ev.data?.cover} onChanged={ev.reload} />
      <EventInfo data={ev.data} error={ev.error} onSaved={(event) => ev.setData((d) => ({ ...d, event }))} />
      <Characters />
      <Gallery />
      <Guestbook />
      <Rsvp />

      <footer className="footer">
        <Organizer />
        <div className="row wrap center">
          <button className="btn btn-yellow" onClick={onReplayIntro}>🏎️ Ver la entrada otra vez</button>
          <button className="btn btn-pink" onClick={() => { sfx.chime(); setBurst((b) => b + 1); }}>🎉 ¡Más confeti!</button>
        </div>
        <p className="credits">Hecho con mucho cariño para Alma Amelia Ibarra Castillo 💖</p>
      </footer>
    </div>
  );
}

function Organizer() {
  const { isAdmin, login, logout } = useAdmin();
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await login(pin.trim());
      setPin('');
    } catch (e2) {
      setErr(e2.message);
    }
  };

  return (
    <div className="footer-card">
      <h3>🎩 Modo organizador</h3>
      {isAdmin ? (
        <>
          <p>Estás en modo organizador: puedes editar los datos, cambiar la portada y borrar fotos, saludos o confirmaciones.</p>
          <button className="btn btn-ghost" onClick={logout}>Salir del modo organizador</button>
        </>
      ) : (
        <form className="form row center wrap" onSubmit={submit}>
          <input type="password" inputMode="numeric" placeholder="PIN" value={pin} onChange={(e) => setPin(e.target.value)} style={{ maxWidth: 160 }} />
          <button className="btn btn-blue" type="submit">Entrar</button>
          {err && <p className="err" style={{ width: '100%' }}>{err}</p>}
        </form>
      )}
    </div>
  );
}
