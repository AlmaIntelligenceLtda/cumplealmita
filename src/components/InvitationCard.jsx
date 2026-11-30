import { useEffect, useState } from 'react';
import { api, photoUrl, useApi } from '../lib/api.jsx';
import { ageLabel, dateLabel, plural, tally } from '../lib/guest.js';
import { sfx } from '../lib/sfx.js';
import MapEmbed from './MapEmbed.jsx';
import { evPoint, mapsDirections, wazeLink } from '../lib/location.js';
import { calendarLink, Countdown } from './EventInfo.jsx';
import ThemeCredits from './ThemeCredits.jsx';
import Confetti from './Confetti.jsx';

const NAME_COLORS = ['#E63946', '#29B6F6', '#8E6CEF', '#7CC243', '#FF8C42', '#FF8FB1'];

export default function InvitationCard({ site, invite, error, onUpdated, onEnterParty }) {
  const themeImgs = useApi('photos?kind=theme', { refreshMs: 0 });
  const [answers, setAnswers] = useState({});
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!invite) return;
    setAnswers(Object.fromEntries(invite.guests.map((g) => [g.id, g.attending])));
    setNote(invite.note || '');
  }, [invite]);

  if (error || (!invite && !site)) {
    return (
      <div className="inv-screen">
        <div className="valance fixed" aria-hidden />
        <article className="inv-card center">
          <div style={{ fontSize: 70 }}>{error ? '🤔' : '🎪'}</div>
          <h2>{error || 'Cargando tu invitación…'}</h2>
          {error && <p className="muted">Revisa que el link esté completo o pídele uno nuevo a los papás de Alma.</p>}
          {error && <button className="btn" onClick={onEnterParty}>Ver la fiesta 🎈</button>}
        </article>
      </div>
    );
  }
  if (!invite || !site) {
    return (
      <div className="inv-screen">
        <div className="valance fixed" aria-hidden />
        <article className="inv-card center"><div className="ob-done-ico">🎪</div><h2>Abriendo tu invitación…</h2></article>
      </div>
    );
  }

  const ev = site.event;
  const theme = site.theme;
  const imgs = themeImgs.data?.photos || [];
  const mascot = imgs.find((p) => p.id === theme.mascot) || imgs[0];
  const friends = imgs.filter((p) => p.id !== mascot?.id).slice(0, 4);
  const family = invite.type === 'family';
  const mapQuery = evPoint(ev) || ev.address || ev.place;
  const allAnswered = invite.guests.every((g) => typeof answers[g.id] === 'boolean');
  const single = invite.guests.length === 1;

  const submit = async () => {
    if (!allAnswered) return setErr(single ? 'Cuéntanos si vienes 😊' : 'Marca si viene o no cada persona 😊');
    setSaving(true);
    setErr('');
    try {
      const { invitation } = await api('invite', {
        method: 'POST',
        body: { code: invite.code, note, answers: invite.guests.map((g) => ({ id: g.id, attending: answers[g.id] })) },
      });
      onUpdated(invitation);
      sfx.chime();
      setDone(true);
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  const t = tally(invite.guests.map((g) => ({ ...g, attending: answers[g.id] })));

  return (
    <div className="inv-screen">
      {done && <Confetti count={140} />}
      <div className="valance fixed" aria-hidden />

      <article className="inv-card">
        {/* Plim Plim y sus amigos */}
        <div className="inv-hosts">
          {friends.slice(0, 2).map((p, i) => <img key={p.id} className="inv-friend" src={photoUrl(p.id)} alt={p.caption || ''} style={{ animationDelay: `${i * 0.5}s` }} />)}
          {mascot ? <img className="inv-mascot" src={photoUrl(mascot.id)} alt={mascot.caption || 'Plim Plim'} /> : <div className="inv-mascot fallback">🎪</div>}
          {friends.slice(2, 4).map((p, i) => <img key={p.id} className="inv-friend" src={photoUrl(p.id)} alt={p.caption || ''} style={{ animationDelay: `${i * 0.5 + 0.25}s` }} />)}
        </div>
        <p className="inv-ribbon">¡Plim Plim y sus amigos {family ? 'los' : 'te'} invitan!</p>

        <h1 className="inv-to">¡{invite.title}!</h1>
        <p className="inv-lead">{family ? 'Están invitados' : 'Estás invitado/a'} al cumpleaños de</p>

        <div className="inv-alma">
          <div className="cover inv-cover">
            {site.cover ? <img src={photoUrl(site.cover)} alt="Alma Amelia" /> : <span className="cover-empty"><span style={{ fontSize: 70 }}>🎂</span></span>}
          </div>
          <div>
            <h2 className="inv-name">
              {[...'Alma Amelia'].map((ch, i) => (
                <span key={i} style={{ color: NAME_COLORS[i % NAME_COLORS.length] }}>{ch === ' ' ? ' ' : ch}</span>
              ))}
            </h2>
            <p className="inv-last">Ibarra Castillo</p>
            <p className="inv-age"><span>2</span> añitos</p>
          </div>
        </div>

        <Countdown target={ev.date ? new Date(`${ev.date}T${ev.time || '00:00'}`).getTime() : null} />

        <ul className="inv-details">
          <li><i>📅</i><div><b className="cap">{dateLabel(ev)}</b>{ev.time && <span>{ev.time} hrs</span>}</div></li>
          <li><i>📍</i><div><b>{ev.place || 'Lugar por confirmar'}</b>{ev.address && <span>{ev.address}</span>}</div></li>
          {ev.dress && <li><i>👗</i><div><b>Vestimenta</b><span>{ev.dress}</span></div></li>}
          {ev.note && <li><i>🎈</i><div><b>Detalles</b><span>{ev.note}</span></div></li>}
        </ul>

        {mapQuery && (
          <div className="inv-map">
            <MapEmbed ev={ev} height={280} />
            <div className="row center wrap">
              <a className="btn btn-small btn-blue" href={mapsDirections(ev)} target="_blank" rel="noreferrer">🗺️ Cómo llegar</a>
              <a className="btn btn-small btn-purple" href={wazeLink(ev)} target="_blank" rel="noreferrer">🚗 Waze</a>
              {ev.date && <a className="btn btn-small btn-green" href={calendarLink(ev)} target="_blank" rel="noreferrer">📆 Agendar</a>}
            </div>
          </div>
        )}

        {/* Confirmación */}
        <section className="inv-rsvp form">
          {done ? (
            <div className="center">
              <div className="ob-done-ico">{t.yes ? '🎉' : '💖'}</div>
              <h3>{t.yes ? '¡Gracias! ¡Nos vemos en la fiesta!' : '¡Gracias por avisarnos! Los vamos a extrañar'}</h3>
              {t.yes > 0 && <p>Confirmaste {plural(t.yes, 'persona', 'personas')} 🎈</p>}
              <button className="btn btn-big" onClick={onEnterParty}>Entrar a la fiesta 🎪</button>
              <button className="ob-skip dark" onClick={() => setDone(false)}>Cambiar mi respuesta</button>
            </div>
          ) : (
            <>
              <h3 className="inv-rsvp-title">{single ? '¿Vienes a la fiesta?' : '¿Quiénes vienen?'}</h3>
              {invite.responded_at && (
                <p className="inv-already">✅ Ya respondiste. Si algo cambió, puedes actualizarlo aquí.</p>
              )}
              <div className="inv-people">
                {invite.guests.map((g) => (
                  <div key={g.id} className="inv-person">
                    <span className="inv-person-name">
                      {g.kind === 'child' ? '🧒' : '🧑'} {g.name}
                      {g.kind === 'child' && g.age != null && <small> · {ageLabel(g.age)}</small>}
                    </span>
                    <div className="yn">
                      <button type="button" className={answers[g.id] === true ? 'on yes' : ''} onClick={() => { sfx.pop(); setAnswers({ ...answers, [g.id]: true }); }}>✅ Sí</button>
                      <button type="button" className={answers[g.id] === false ? 'on no' : ''} onClick={() => { sfx.pop(); setAnswers({ ...answers, [g.id]: false }); }}>❌ No</button>
                    </div>
                  </div>
                ))}
              </div>
              {!single && (
                <button type="button" className="btn btn-small btn-yellow all-yes" onClick={() => setAnswers(Object.fromEntries(invite.guests.map((g) => [g.id, true])))}>
                  🙌 ¡Vamos todos!
                </button>
              )}
              <label className="ob-field">
                Alergias o comentarios <small>(opcional)</small>
                <input maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej: alergia al maní" />
              </label>
              {err && <p className="err center">{err}</p>}
              <div className="row center">
                <button className="btn btn-big btn-green" onClick={submit} disabled={saving}>
                  {saving ? 'Enviando…' : invite.responded_at ? '💾 Actualizar respuesta' : '✅ Confirmar asistencia'}
                </button>
              </div>
            </>
          )}
        </section>

        <ThemeCredits theme={theme} className="legal inv-legal" />
      </article>

      {!done && <button className="ob-skip" onClick={onEnterParty}>Ver la fiesta 🎈</button>}
    </div>
  );
}
