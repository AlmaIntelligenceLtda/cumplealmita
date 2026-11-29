import { useEffect, useRef, useState } from 'react';
import { api, photoUrl, refreshAll, useAdmin, useApi } from '../lib/api.jsx';
import { compressImage } from '../lib/storage.js';
import { ageLabel, guestTitle, plural, roleLabel } from '../lib/guest.js';
import MapEmbed from './MapEmbed.jsx';

const TABS = [
  ['invitados', '🙋', 'Invitados'],
  ['fiesta', '📅', 'Fiesta'],
  ['ubicacion', '📍', 'Ubicación'],
  ['fotos', '📸', 'Fotos'],
  ['tematica', '🎪', 'Temática'],
  ['saludos', '💌', 'Saludos'],
];

export default function AdminPanel({ site, onClose }) {
  const { isAdmin, login, logout } = useAdmin();
  const [tab, setTab] = useState('invitados');

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className="admin-overlay" onClick={onClose}>
      <div className="admin" onClick={(e) => e.stopPropagation()}>
        <header className="admin-head">
          <h2>🎩 Panel del organizador</h2>
          <button className="admin-x" onClick={onClose} aria-label="Cerrar">✕</button>
        </header>

        {!isAdmin ? (
          <Login login={login} />
        ) : (
          <>
            <nav className="admin-tabs">
              {TABS.map(([id, ico, label]) => (
                <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
                  {ico} {label}
                </button>
              ))}
            </nav>
            <div className="admin-body">
              {!site.data ? (
                <p className="muted center">Cargando…</p>
              ) : (
                <>
                  {tab === 'invitados' && <TabInvitados />}
                  {tab === 'fiesta' && <TabFiesta site={site} />}
                  {tab === 'ubicacion' && <TabUbicacion site={site} />}
                  {tab === 'fotos' && <TabFotos />}
                  {tab === 'tematica' && <TabTematica site={site} />}
                  {tab === 'saludos' && <TabSaludos />}
                </>
              )}
            </div>
            <footer className="admin-foot">
              <button className="btn btn-ghost btn-small" onClick={() => { logout(); onClose(); }}>Cerrar sesión de organizador</button>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- helpers ---------- */
function useFlash() {
  const [msg, setMsg] = useState('');
  const t = useRef();
  const flash = (m) => {
    setMsg(m);
    clearTimeout(t.current);
    t.current = setTimeout(() => setMsg(''), 3000);
  };
  return [msg, flash];
}
const Flash = ({ msg }) => (msg ? <p className={`flash-msg ${msg.startsWith('❌') ? 'bad' : ''}`}>{msg}</p> : null);

async function saveEvent(site, patch) {
  await api('event', { method: 'PUT', body: { event: { ...site.data.event, ...patch } } });
  await site.reload();
}
async function saveTheme(site, patch) {
  await api('event', { method: 'PUT', body: { theme: { ...site.data.theme, ...patch } } });
  await site.reload();
}

function Login({ login }) {
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      await login(pin.trim());
    } catch (e2) {
      setErr(e2.message);
    }
  };
  return (
    <form className="admin-login form" onSubmit={submit}>
      <div style={{ fontSize: 60 }}>🔐</div>
      <p>Ingresa el PIN de organizador para administrar la invitación.</p>
      <input autoFocus type="password" inputMode="numeric" placeholder="PIN" value={pin} onChange={(e) => setPin(e.target.value)} />
      <button className="btn btn-blue" type="submit">Entrar</button>
      {err && <p className="err">{err}</p>}
    </form>
  );
}

/* ---------- Invitados ---------- */
function TabInvitados() {
  const { data, setData, error, reload } = useApi('rsvp', { refreshMs: 20000 });
  const [filter, setFilter] = useState('si');
  const [msg, flash] = useFlash();
  const list = data?.rsvp || [];
  const yes = list.filter((r) => r.attending);
  const no = list.filter((r) => !r.attending);
  const t = {
    fam: yes.length,
    adults: yes.reduce((s, r) => s + r.adults, 0),
    kids: yes.reduce((s, r) => s + r.kids, 0),
  };
  const shown = filter === 'si' ? yes : filter === 'no' ? no : list;

  const remove = async (r) => {
    if (!confirm(`¿Eliminar la respuesta de ${r.name}?`)) return;
    try {
      await api(`rsvp?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' });
      setData((d) => ({ rsvp: d.rsvp.filter((x) => x.id !== r.id) }));
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  const copy = async () => {
    const line = (r) =>
      `• ${guestTitle(r)} — ${plural(r.adults, 'adulto', 'adultos')}` +
      (r.children.length ? `; niños: ${r.children.map((c) => `${c.name} (${ageLabel(c.age)})`).join(', ')}` : '') +
      (r.phone ? `; tel: ${r.phone}` : '') +
      (r.note ? `; nota: ${r.note}` : '');
    const txt =
      `🎪 Cumple de Alma — ${t.fam} familias, ${t.adults} adultos, ${t.kids} niños\n\n✅ VIENEN\n` +
      yes.map(line).join('\n') +
      (no.length ? `\n\n😢 NO VIENEN\n${no.map((r) => `• ${guestTitle(r)}`).join('\n')}` : '');
    try {
      await navigator.clipboard.writeText(txt);
      flash('📋 ¡Lista copiada! Pégala en WhatsApp o donde quieras.');
    } catch {
      flash('❌ No se pudo copiar');
    }
  };

  return (
    <div>
      <div className="totals">
        <div className="tot c0"><b>{t.fam}</b><span>familias</span></div>
        <div className="tot c1"><b>{t.adults}</b><span>adultos</span></div>
        <div className="tot c2"><b>{t.kids}</b><span>niños</span></div>
        <div className="tot c3"><b>{t.adults + t.kids}</b><span>personas</span></div>
      </div>

      <div className="row wrap center">
        {[['si', `✅ Vienen (${yes.length})`], ['no', `😢 No vienen (${no.length})`], ['todos', `Todos (${list.length})`]].map(([id, l]) => (
          <button key={id} className={`chip ${filter === id ? 'on' : ''}`} style={{ '--c': '#2b1d52' }} onClick={() => setFilter(id)}>{l}</button>
        ))}
        <button className="btn btn-small btn-blue" onClick={copy} disabled={!list.length}>📋 Copiar lista</button>
        <button className="btn btn-small btn-ghost" onClick={reload}>🔄</button>
      </div>
      <Flash msg={msg} />

      {!data && <p className="muted center">{error || 'Cargando…'}</p>}
      {data && shown.length === 0 && <p className="muted center">Aún no hay respuestas aquí.</p>}

      <div className="guest-list">
        {shown.map((r) => (
          <div key={r.id} className={`guest-card ${r.attending ? '' : 'no'}`}>
            <div className="guest-top">
              <b>{r.name}</b>
              <span className="role-chip">{roleLabel(r.role)}</span>
              <span className={`status ${r.attending ? 'yes' : 'no'}`}>{r.attending ? 'Viene' : 'No viene'}</span>
            </div>
            {r.attending && (
              <p>
                👨‍👩 {plural(r.adults, 'adulto', 'adultos')}
                {r.children.length > 0 && <> · 🧒 {r.children.map((c) => `${c.name} (${ageLabel(c.age)})`).join(', ')}</>}
              </p>
            )}
            {r.note && <p className="muted">📝 {r.note}</p>}
            {r.phone && (
              <p>
                📱 <a className="link" href={`https://wa.me/${r.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">{r.phone}</a>
              </p>
            )}
            <small className="muted">{new Date(r.updated_at || r.created_at).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' })}</small>
            <button className="del" onClick={() => remove(r)} title="Eliminar">✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- Fiesta ---------- */
function TabFiesta({ site }) {
  const [d, setD] = useState(site.data.event);
  const [msg, flash] = useFlash();
  const [saving, setSaving] = useState(false);
  const field = (k) => ({ value: d[k] || '', onChange: (e) => setD({ ...d, [k]: e.target.value }) });
  const link = window.location.origin;
  const invite = `🎪 ¡Estás invitado al cumpleaños de Alma Amelia! Cumple 2 añitos 🎈\nConfirma tu asistencia aquí 👉 ${link}`;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveEvent(site, { date: d.date, time: d.time, dress: d.dress, note: d.note });
      flash('✅ Datos guardados');
    } catch (er) {
      flash('❌ ' + er.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <form className="card form" onSubmit={save}>
        <h3 className="adm-h">📅 Datos de la fiesta</h3>
        <div className="form-grid">
          <label>Fecha<input type="date" {...field('date')} /></label>
          <label>Hora<input type="time" {...field('time')} /></label>
          <label className="full">Vestimenta<input maxLength={200} {...field('dress')} /></label>
          <label className="full">Detalles<textarea rows={3} maxLength={600} {...field('note')} /></label>
        </div>
        <div className="row center"><button className="btn btn-green" disabled={saving}>{saving ? 'Guardando…' : '💾 Guardar'}</button></div>
        <Flash msg={msg} />
      </form>

      <div className="card share-box">
        <h3 className="adm-h">📣 Compartir la invitación</h3>
        <p className="muted">Envía este link a las familias. Al abrirlo verán la entrada al circo y podrán confirmar.</p>
        <div className="row wrap center">
          <code className="share-link">{link}</code>
          <button className="btn btn-small btn-ghost" onClick={() => navigator.clipboard.writeText(link).then(() => flash('📋 Link copiado'))}>Copiar link</button>
          <a className="btn btn-small btn-green" href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noreferrer">💬 Enviar por WhatsApp</a>
        </div>
      </div>
    </>
  );
}

/* ---------- Ubicación ---------- */
function TabUbicacion({ site }) {
  const ev = site.data.event;
  const [d, setD] = useState({ place: ev.place, address: ev.address });
  const [preview, setPreview] = useState(ev.address || ev.place);
  const [msg, flash] = useFlash();

  const save = async (e) => {
    e.preventDefault();
    try {
      await saveEvent(site, d);
      setPreview(d.address || d.place);
      flash('✅ Ubicación guardada. ¡Ya se ve en el mapa de la invitación!');
    } catch (er) {
      flash('❌ ' + er.message);
    }
  };

  return (
    <form className="card form" onSubmit={save}>
      <h3 className="adm-h">📍 Ubicación de la fiesta</h3>
      <div className="form-grid">
        <label>Nombre del lugar<input maxLength={120} value={d.place} onChange={(e) => setD({ ...d, place: e.target.value })} placeholder="Ej: Casa de los abuelos / Salón Mágico" /></label>
        <label>
          Dirección exacta
          <input maxLength={250} value={d.address} onChange={(e) => setD({ ...d, address: e.target.value })} onBlur={() => setPreview(d.address || d.place)} placeholder="Av. Siempre Viva 742, Providencia, Santiago" />
        </label>
      </div>
      <p className="muted small">Tip: escribe calle, número y comuna. También puedes pegar coordenadas (ej: <code>-33.4372, -70.6506</code>).</p>
      <div className="row center wrap">
        <button type="button" className="btn btn-small btn-ghost" onClick={() => setPreview(d.address || d.place)}>👀 Ver en el mapa</button>
        <button className="btn btn-green">💾 Guardar ubicación</button>
      </div>
      <Flash msg={msg} />
      <div style={{ marginTop: 14 }}>
        {preview ? <MapEmbed query={preview} height={300} /> : <p className="muted center">Escribe una dirección para ver el mapa.</p>}
      </div>
    </form>
  );
}

/* ---------- Gestor de imágenes (fotos y temática) ---------- */
function PhotoManager({ kind, png = false, renderExtra, emptyText }) {
  const { data, setData } = useApi(`photos?kind=${kind}`, { refreshMs: 0 });
  const [busy, setBusy] = useState(0);
  const [msg, flash] = useFlash();
  const input = useRef(null);
  const photos = data?.photos || [];

  const add = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    setBusy(list.length);
    for (const f of list) {
      try {
        const dataUrl = await compressImage(f, png ? { max: 900, png: true } : {});
        const { photo } = await api('photos', { method: 'POST', body: { dataUrl, kind } });
        setData((d) => ({ photos: [photo, ...(d?.photos || [])] }));
      } catch (e) {
        flash(`❌ ${f.name}: ${e.message}`);
      }
      setBusy((b) => b - 1);
    }
    setBusy(0);
    refreshAll();
  };

  const del = async (id) => {
    if (!confirm('¿Eliminar esta imagen de la invitación?')) return;
    try {
      await api(`photos?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      setData((d) => ({ photos: d.photos.filter((p) => p.id !== id) }));
      refreshAll();
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  const setCaption = (id, caption) => setData((d) => ({ photos: d.photos.map((p) => (p.id === id ? { ...p, caption } : p)) }));
  const saveCaption = async (id, caption) => {
    try {
      await api('photos', { method: 'PATCH', body: { id, caption } });
      refreshAll();
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  return (
    <>
      <div className="dropzone" onClick={() => !busy && input.current.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}>
        <div className="dz-ico">{busy ? '⏳' : '➕'}</div>
        <b>{busy ? `Subiendo… quedan ${busy}` : 'Toca aquí o arrastra imágenes'}</b>
        <span>{png ? 'PNG con fondo transparente se ven mejor' : 'Puedes elegir varias a la vez'}</span>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>
      <Flash msg={msg} />
      {data && photos.length === 0 && <p className="muted center">{emptyText}</p>}
      <div className={`adm-photos ${png ? 'theme' : ''}`}>
        {photos.map((p) => (
          <div key={p.id} className="adm-photo">
            <img src={photoUrl(p.id)} alt="" loading="lazy" />
            <input className="caption" placeholder="Texto…" maxLength={140} value={p.caption}
              onChange={(e) => setCaption(p.id, e.target.value)} onBlur={(e) => saveCaption(p.id, e.target.value)} />
            {renderExtra?.(p)}
            <button className="del" onClick={() => del(p.id)} title="Eliminar">✕</button>
          </div>
        ))}
      </div>
    </>
  );
}

function TabFotos() {
  return (
    <div className="card">
      <h3 className="adm-h">📸 Álbum de fotos</h3>
      <p className="muted">Las fotos aparecen al instante en la invitación. Escribe un texto bajo cada una si quieres.</p>
      <PhotoManager kind="gallery" emptyText="Aún no hay fotos en el álbum." />
    </div>
  );
}

/* ---------- Temática ---------- */
function TabTematica({ site }) {
  const theme = site.data.theme;
  const [d, setD] = useState({ attribution: theme.attribution, credits: theme.credits });
  const [msg, flash] = useFlash();
  const [coverBusy, setCoverBusy] = useState(false);
  const coverInput = useRef(null);

  const saveTexts = async (e) => {
    e.preventDefault();
    try {
      await saveTheme(site, d);
      flash('✅ Guardado');
    } catch (er) {
      flash('❌ ' + er.message);
    }
  };

  const onCover = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setCoverBusy(true);
    try {
      await api('event', { method: 'POST', body: { dataUrl: await compressImage(f, { max: 900, quality: 0.85 }) } });
      await site.reload();
      flash('✅ Foto de portada actualizada');
    } catch (er) {
      flash('❌ ' + er.message);
    } finally {
      setCoverBusy(false);
    }
  };

  const toggleMascot = async (id) => {
    try {
      await saveTheme(site, { mascot: theme.mascot === id ? '' : id });
    } catch (er) {
      flash('❌ ' + er.message);
    }
  };

  return (
    <>
      <div className="card">
        <h3 className="adm-h">👧 Foto de portada de Alma</h3>
        <div className="row wrap center">
          <div className="cover small">
            {site.data.cover ? <img src={photoUrl(site.data.cover)} alt="Portada" /> : <span className="cover-empty">Sin foto</span>}
          </div>
          <button className="btn btn-pink" onClick={() => coverInput.current.click()} disabled={coverBusy}>
            {coverBusy ? 'Subiendo…' : '📷 Cambiar foto de portada'}
          </button>
          <input ref={coverInput} type="file" accept="image/*" hidden onChange={onCover} />
        </div>
      </div>

      <div className="card">
        <h3 className="adm-h">🎪 Imágenes de la temática Plim Plim®</h3>
        <p className="muted">
          Sube aquí las imágenes oficiales de la temática que tengas. Aparecen flotando en la portada, y la que marques con
          ⭐ será el <b>anfitrión</b> que saluda a los invitados al confirmar.
        </p>
        <PhotoManager
          kind="theme"
          png
          emptyText="Aún no hay imágenes de la temática."
          renderExtra={(p) => (
            <button className={`mascot-btn ${theme.mascot === p.id ? 'on' : ''}`} onClick={() => toggleMascot(p.id)}>
              {theme.mascot === p.id ? '⭐ Anfitrión' : '☆ Usar como anfitrión'}
            </button>
          )}
        />
      </div>

      <form className="card form" onSubmit={saveTexts}>
        <h3 className="adm-h">®️ Marca registrada y fuentes</h3>
        <label>
          Aviso de marca registrada (se muestra en la invitación y al confirmar)
          <textarea rows={4} maxLength={800} value={d.attribution} onChange={(e) => setD({ ...d, attribution: e.target.value })} />
        </label>
        <label style={{ marginTop: 12 }}>
          Créditos y fuentes de las imágenes (los links se vuelven clickeables)
          <textarea rows={3} maxLength={800} value={d.credits} onChange={(e) => setD({ ...d, credits: e.target.value })} placeholder="Ej: Imágenes de Plim Plim® tomadas de https://… — sitio oficial" />
        </label>
        <div className="row center"><button className="btn btn-green">💾 Guardar</button></div>
        <Flash msg={msg} />
      </form>
    </>
  );
}

/* ---------- Saludos ---------- */
function TabSaludos() {
  const { data, setData } = useApi('messages', { refreshMs: 20000 });
  const [msg, flash] = useFlash();
  const msgs = data?.messages || [];

  const del = async (id) => {
    if (!confirm('¿Eliminar este saludo?')) return;
    try {
      await api(`messages?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      setData((d) => ({ messages: d.messages.filter((m) => m.id !== id) }));
      refreshAll();
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  return (
    <div className="card">
      <h3 className="adm-h">💌 Saludos ({msgs.length})</h3>
      <Flash msg={msg} />
      {data && msgs.length === 0 && <p className="muted center">Aún no hay saludos.</p>}
      <div className="guest-list">
        {msgs.map((m) => (
          <div key={m.id} className="guest-card" style={{ borderLeftColor: m.color }}>
            <div className="guest-top"><b>{m.sticker} {m.name}</b></div>
            <p>{m.text}</p>
            <small className="muted">{new Date(m.created_at).toLocaleString('es-CL', { dateStyle: 'medium', timeStyle: 'short' })}</small>
            <button className="del" onClick={() => del(m.id)} title="Eliminar">✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}
