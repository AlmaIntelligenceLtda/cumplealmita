import { useState } from 'react';
import { api, photoUrl } from '../lib/api.jsx';
import { sfx } from '../lib/sfx.js';
import { ageLabel, guestTitle, joinNames, plural, roleLabel, ROLE_OPTIONS } from '../lib/guest.js';
import Confetti from './Confetti.jsx';

const BALLOONS = ['#E63946', '#FFD60A', '#29B6F6', '#7CC243', '#8E6CEF', '#FF8FB1'];
const EMPTY = { role: '', roleLabel: '', name: '', attending: true, adults: 1, children: [], phone: '', note: '', greeting: '' };

function fromExisting(r) {
  if (!r) return { ...EMPTY };
  const known = r.role === 'mama' || r.role === 'papa';
  return {
    ...EMPTY,
    role: known ? r.role : 'otro',
    roleLabel: known ? '' : r.role,
    name: r.name,
    attending: r.attending,
    adults: r.adults || 1,
    children: (r.children || []).map((c) => ({ ...c })),
    phone: r.phone || '',
    note: r.note || '',
  };
}

function Stepper({ value, onChange, min = 0, max = 20 }) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label="menos">−</button>
      <b>{value}</b>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} aria-label="más">+</button>
    </div>
  );
}

export default function Onboarding({ site, existing, onDone }) {
  const editing = !!existing?.rsvp;
  const [d, setD] = useState(() => fromExisting(existing?.rsvp));
  const [step, setStep] = useState(editing ? 1 : 0);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null);

  const set = (patch) => setD((x) => ({ ...x, ...patch }));
  const steps = ['welcome', 'who', 'attend', ...(d.attending ? ['kids'] : []), 'extra', 'done'];
  const cur = steps[Math.min(step, steps.length - 1)];
  const mascot = site?.theme?.mascot;
  const role = d.role === 'otro' ? d.roleLabel.trim() : d.role;
  const kidsNamed = d.children.filter((c) => c.name.trim());

  const go = (delta) => {
    setErr('');
    sfx.pop();
    setStep((s) => Math.max(0, Math.min(steps.length - 1, s + delta)));
  };

  const validate = () => {
    if (cur === 'who') {
      if (!d.role) return 'Elige si eres mamá, papá u otro familiar 😊';
      if (d.role === 'otro' && !d.roleLabel.trim()) return 'Cuéntanos qué eres (abuela, tío, madrina…)';
      if (!d.name.trim()) return 'Escribe tu nombre';
    }
    return '';
  };
  const next = () => {
    const v = validate();
    if (v) return setErr(v);
    go(1);
  };

  const submit = async () => {
    setSaving(true);
    setErr('');
    try {
      const payload = {
        role,
        name: d.name,
        attending: d.attending,
        adults: d.adults,
        children: d.attending ? kidsNamed : [],
        phone: d.phone,
        note: d.note,
      };
      let rsvp;
      let token = existing?.token;
      if (editing) {
        ({ rsvp } = await api('rsvp', { method: 'PATCH', body: { id: existing.rsvp.id, ...payload } }));
      } else {
        const r = await api('rsvp', { method: 'POST', body: payload });
        rsvp = r.rsvp;
        token = r.token;
      }
      if (d.greeting.trim()) {
        await api('messages', {
          method: 'POST',
          body: { name: guestTitle(rsvp).slice(0, 40), text: d.greeting, color: '#FFD60A', sticker: '🎈' },
        }).catch(() => {});
      }
      setResult({ id: rsvp.id, token, rsvp });
      sfx.chime();
      setStep(steps.length - 1);
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  const bubble = {
    welcome: '¡Hola, hola! 🎪 Bienvenido al circo de Alma Amelia, que cumple 2 añitos. ¡Cuéntanos quién viene a la fiesta!',
    who: '¿Quién eres? 🤗',
    attend: `¡Qué alegría, ${d.name.split(' ')[0] || 'amigo'}! ¿Vienes a la fiesta?`,
    kids: '¿Con qué peques vienes? 🧸',
    extra: '¡Ya casi! Un último detalle ✨',
    done: d.attending ? '¡Yupiii! ¡Nos vemos en la gran función! 🎉' : '¡Gracias por avisarnos! Te vamos a extrañar 💖',
  }[cur];

  const progress = steps.length - 1;

  return (
    <div className="onb">
      {cur === 'done' && <Confetti count={120} />}
      <div className="valance fixed" aria-hidden />

      <div className="ob-host">
        {mascot ? (
          <img src={photoUrl(mascot)} alt="Anfitrión de la fiesta" />
        ) : (
          <div className="ob-host-fallback">🎪</div>
        )}
        <div className="ob-bubble" key={cur}>{bubble}</div>
      </div>

      {cur !== 'welcome' && cur !== 'done' && (
        <div className="ob-progress" aria-hidden>
          {Array.from({ length: progress - 1 }).map((_, i) => (
            <i key={i} className={i < step ? 'on' : ''} style={{ '--c': BALLOONS[i % BALLOONS.length] }} />
          ))}
        </div>
      )}

      <div className="ob-card form" key={`card-${cur}`}>
        {cur === 'welcome' && (
          <div className="center">
            <p className="ob-kicker">Estás invitado al cumpleaños de</p>
            <h1 className="ob-name">Alma Amelia</h1>
            <p className="ob-age"><span>2</span> añitos</p>
            <p className="badge-theme">🎪 Fiesta temática Plim Plim®</p>
            <button className="btn btn-big" onClick={() => go(1)}>¡Confirmar mi asistencia! 🎈</button>
          </div>
        )}

        {cur === 'who' && (
          <>
            <h2 className="ob-title">¿Tú eres…?</h2>
            <div className="ob-roles">
              {ROLE_OPTIONS.map((o) => (
                <button
                  type="button"
                  key={o.id}
                  className={`ob-role ${d.role === o.id ? 'on' : ''}`}
                  style={{ '--c': o.color }}
                  onClick={() => { sfx.pop(); set({ role: o.id }); }}
                >
                  <span>{o.emoji}</span>
                  {o.label}
                </button>
              ))}
            </div>
            {d.role === 'otro' && (
              <label className="ob-field">
                ¿Qué eres de los peques?
                <input autoFocus maxLength={30} value={d.roleLabel} onChange={(e) => set({ roleLabel: e.target.value })} placeholder="Abuela, tío, madrina, amiga…" />
              </label>
            )}
            <label className="ob-field">
              Tu nombre
              <input maxLength={60} value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ej: Javiera Soto" onKeyDown={(e) => e.key === 'Enter' && next()} />
            </label>
          </>
        )}

        {cur === 'attend' && (
          <>
            <h2 className="ob-title">¿Vienes a la fiesta?</h2>
            <div className="ob-yesno">
              <button type="button" className={`yes ${d.attending ? 'on' : ''}`} onClick={() => { sfx.pop(); set({ attending: true }); }}>
                <span>🥳</span>¡Sí, ahí estaré!
              </button>
              <button type="button" className={`no ${!d.attending ? 'on' : ''}`} onClick={() => { sfx.pop(); set({ attending: false }); }}>
                <span>😢</span>No podré ir
              </button>
            </div>
            {d.attending && (
              <div className="ob-line">
                <span>¿Cuántos <b>adultos</b> vienen en total (contándote)?</span>
                <Stepper value={d.adults} min={1} onChange={(adults) => set({ adults })} />
              </div>
            )}
          </>
        )}

        {cur === 'kids' && (
          <>
            <h2 className="ob-title">Tus peques 🧒👧</h2>
            {d.children.length === 0 && <p className="center muted">Si vienes sin niños, solo presiona “Siguiente”.</p>}
            <div className="kids">
              {d.children.map((c, i) => (
                <div className="kid-row" key={i} style={{ '--c': BALLOONS[i % BALLOONS.length] }}>
                  <span className="kid-ico">{i % 2 ? '👧' : '🧒'}</span>
                  <input
                    maxLength={40}
                    value={c.name}
                    placeholder="Nombre"
                    autoFocus={!c.name}
                    onChange={(e) => set({ children: d.children.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
                  />
                  <div className="kid-age">
                    <Stepper value={c.age} max={18} onChange={(age) => set({ children: d.children.map((x, j) => (j === i ? { ...x, age } : x)) })} />
                    <small>{ageLabel(c.age)}</small>
                  </div>
                  <button type="button" className="kid-del" onClick={() => set({ children: d.children.filter((_, j) => j !== i) })} aria-label="Quitar">✕</button>
                </div>
              ))}
            </div>
            {d.children.length < 10 && (
              <button type="button" className="btn btn-yellow add-kid" onClick={() => { sfx.pop(); set({ children: [...d.children, { name: '', age: 2 }] }); }}>
                ➕ Agregar hijo/a
              </button>
            )}
          </>
        )}

        {cur === 'extra' && (
          <>
            <h2 className="ob-title">Último detalle</h2>
            {d.attending && (
              <label className="ob-field">
                Teléfono / WhatsApp <small>(opcional, por si hay cambios)</small>
                <input inputMode="tel" maxLength={25} value={d.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+56 9 1234 5678" />
              </label>
            )}
            {d.attending && (
              <label className="ob-field">
                ¿Alguna alergia o comentario? <small>(opcional)</small>
                <input maxLength={300} value={d.note} onChange={(e) => set({ note: e.target.value })} placeholder="Ej: Sofía es alérgica al maní" />
              </label>
            )}
            {!editing && (
              <label className="ob-field">
                Un saludito para Alma 💌 <small>(opcional, lo verán todos)</small>
                <textarea rows={3} maxLength={400} value={d.greeting} onChange={(e) => set({ greeting: e.target.value })} placeholder="¡Feliz cumple, Alma! 🎉" />
              </label>
            )}
            <div className="ob-summary">
              <b>{d.name}</b> · {roleLabel(role)}
              <br />
              {d.attending ? (
                <>
                  ✅ Viene · {plural(d.adults, 'adulto', 'adultos')}
                  {kidsNamed.length > 0 && <> · {joinNames(kidsNamed.map((c) => `${c.name} (${ageLabel(c.age)})`))}</>}
                </>
              ) : (
                '😢 No podrá asistir'
              )}
            </div>
          </>
        )}

        {cur === 'done' && result && (
          <div className="center">
            <div className="ob-done-ico">{result.rsvp.attending ? '🎉' : '💖'}</div>
            <h2 className="ob-title">¡Gracias, {result.rsvp.name.split(' ')[0]}!</h2>
            <p>{guestTitle(result.rsvp)}</p>
            {result.rsvp.attending && (
              <p className="ob-summary">
                Te esperamos con {plural(result.rsvp.adults, 'adulto', 'adultos')}
                {result.rsvp.children.length > 0 && <> y {plural(result.rsvp.children.length, 'peque', 'peques')}</>} 🎈
              </p>
            )}
            <button className="btn btn-big" onClick={() => onDone(result)}>Ver la invitación 🎪</button>
          </div>
        )}

        {err && <p className="err center">{err}</p>}

        {cur !== 'welcome' && cur !== 'done' && (
          <div className="ob-nav">
            <button type="button" className="btn btn-ghost" onClick={() => go(-1)} disabled={step <= (editing ? 1 : 0)}>← Atrás</button>
            {cur === 'extra' ? (
              <button type="button" className="btn btn-green" onClick={submit} disabled={saving}>
                {saving ? 'Enviando…' : editing ? '💾 Guardar cambios' : '✅ ¡Confirmar!'}
              </button>
            ) : (
              <button type="button" className="btn" onClick={next}>Siguiente →</button>
            )}
          </div>
        )}
      </div>

      {cur !== 'done' && (
        <button className="ob-skip" onClick={() => onDone(null)}>
          {editing ? 'Cancelar y volver a la invitación' : 'Solo quiero ver la invitación'}
        </button>
      )}

      {site?.theme?.attribution && <p className="ob-legal">{site.theme.attribution}</p>}
    </div>
  );
}
