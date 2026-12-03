import { useEffect, useMemo, useRef, useState } from 'react';
import { api, photoUrl, refreshAll, useAdmin, useApi } from '../lib/api.jsx';
import { compressImage } from '../lib/storage.js';
import { ageLabel, dateLabel, fillTemplate, inviteLink, joinNames, placeLabel, plural, tally, waPhone } from '../lib/guest.js';
import LocationPicker from './LocationPicker.jsx';
import { daysLabel, daysUntil, evPoint, geocode, mapsLink, parseCoords, wazeLink } from '../lib/location.js';
import SendInvite from './SendInvite.jsx';
import { drawRegret, loadInviteAssets } from '../lib/inviteImage.js';
import TabCompras from './ComprasPanel.jsx';

const TABS = [
  ['invitados', '👨‍👩‍👧', 'Invitados'],
  ['difusion', '💬', 'Difusión'],
  ['compras', '🛒', 'Compras'],
  ['fiesta', '📅', 'Fiesta'],
  ['ubicacion', '📍', 'Ubicación'],
  ['fotos', '📸', 'Fotos'],
  ['tematica', '🎪', 'Plim Plim®'],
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
    <div className="admin-overlay">
      <div className="admin">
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
              {site.data && tab !== 'difusion' && <ReminderBanner ev={site.data.event} onGo={() => setTab('difusion')} />}
              {!site.data ? (
                <p className="muted center">Cargando…</p>
              ) : (
                <>
                  {tab === 'invitados' && <TabInvitados site={site} />}
                  {tab === 'difusion' && <TabDifusion site={site} />}
                  {tab === 'compras' && <TabCompras />}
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
    t.current = setTimeout(() => setMsg(''), 3500);
  };
  return [msg, flash];
}
const Flash = ({ msg }) => (msg ? <p className={`flash-msg ${msg.startsWith('❌') ? 'bad' : ''}`}>{msg}</p> : null);

async function saveSettings(site, key, patch) {
  await api('event', { method: 'PUT', body: { [key]: { ...site.data[key], ...patch } } });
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

/** Aplana familias → lista de invitaciones con destinatario y teléfono resueltos. */
function flattenInvites(families) {
  const out = [];
  for (const f of families) {
    for (const inv of f.invitations) {
      const guest = inv.guest_id ? f.guests.find((g) => g.id === inv.guest_id) : null;
      const covered = guest ? [guest] : f.guests;
      out.push({
        inv,
        family: f,
        guest,
        covered,
        name: guest ? guest.name : f.name,
        phone: guest ? guest.phone || f.phone : f.phone,
      });
    }
  }
  return out;
}

function whatsappText(site, item) {
  const ev = site.data.event;
  return fillTemplate(site.data.whatsapp.template, {
    nombre: item.guest ? item.name.split(' ')[0] : item.name,
    link: inviteLink(item.inv.code),
    fecha: `${dateLabel(ev)}${ev.time ? `, ${ev.time} hrs` : ''}`,
    lugar: placeLabel(ev),
  });
}

/** Estado de confirmación de una invitación (familia o persona). */
function rsvpState(item) {
  const c = item.covered;
  const yes = c.filter((g) => g.attending === true);
  return {
    pending: c.some((g) => g.attending == null),
    allNo: c.length > 0 && c.every((g) => g.attending === false),
    yes,
  };
}

function reminderText(site, item, days, tpl = site.data.whatsapp.reminder) {
  const ev = site.data.event;
  const st = rsvpState(item);
  const family = !item.guest;
  const link = inviteLink(item.inv.code);
  const confirmacion = st.pending
    ? (family
        ? '🙏 *Aún no nos confirman cuántos vienen.* Estamos cerrando la lista para la comida, la torta y las sorpresas, ¡y no queremos que falte ni sobre nada!'
        : '🙏 *Aún no nos confirmas si vienes.* Estamos cerrando la lista para la comida, la torta y las sorpresas, ¡y no queremos que falte ni sobre nada!') +
      `\n👉 Confirma aquí en un minuto: ${link}`
    : `✅ ¡Gracias por confirmar! Tenemos anotados a: *${joinNames(st.yes.map((g) => g.name.split(' ')[0]))}* 🎉\nSi algo cambia, avísanos aquí 👉 ${link}`;
  return fillTemplate(tpl, {
    nombre: item.guest ? item.name.split(' ')[0] : item.name,
    dias: daysLabel(Math.max(0, days ?? 0)),
    fecha: `${dateLabel(ev)}${ev.time ? `, ${ev.time} hrs` : ''}`,
    lugar: placeLabel(ev),
    maps: mapsLink(ev) || '(ubicación por confirmar)',
    waze: wazeLink(ev) || '(ubicación por confirmar)',
    link,
    confirmacion,
  });
}

/** Mensaje para quienes avisaron que no vienen. */
function regretText(site, item, tpl = site.data.whatsapp.regret) {
  const ev = site.data.event;
  return fillTemplate(tpl, {
    nombre: item.guest ? item.name.split(' ')[0] : item.name,
    fecha: `${dateLabel(ev)}${ev.time ? `, ${ev.time} hrs` : ''}`,
    lugar: placeLabel(ev),
    link: inviteLink(item.inv.code),
  });
}

/** Botón "Enviar": abre la ventana con la imagen (invitación, recordatorio o "te extrañaremos") y las opciones de WhatsApp. */
function useInviteSender(site, onMarked) {
  const [state, setState] = useState(null); // { item, reminder, regret }
  const send = (it, reminder = null, regret = false) => {
    if (!waPhone(it.phone)) return alert(`${it.name} no tiene un WhatsApp válido. Agrégalo en la pestaña Invitados.`);
    setState({ item: it, reminder, regret });
  };
  let modal = null;
  if (state) {
    const { item, reminder, regret } = state;
    const text = regret ? regretText(site, item) : reminder ? reminderText(site, item, reminder.days) : whatsappText(site, item);
    modal = (
      <SendInvite
        site={site}
        item={item}
        text={text}
        reminder={reminder}
        regret={regret}
        waUrl={`https://wa.me/${waPhone(item.phone)}?text=${encodeURIComponent(text)}`}
        onMarked={onMarked}
        onClose={() => setState(null)}
      />
    );
  }
  return [send, modal];
}

function InviteStatus({ inv }) {
  return (
    <span className="inv-status">
      <span className={`st-chip ${inv.sent_at ? 'on' : ''}`}>{inv.sent_at ? '📤 Enviada' : '✉️ Sin enviar'}</span>
      {inv.reminded_at && <span className="st-chip on">⏰ Recordada</span>}
      {inv.opened_at && <span className="st-chip on blue">👀 Abierta</span>}
      {inv.responded_at && <span className="st-chip on green">✅ Respondió</span>}
    </span>
  );
}

const statusIcon = (g) => (g.attending === true ? '✅' : g.attending === false ? '❌' : '⏳');

/* ---------- Invitados (familias) ---------- */
function TabInvitados({ site }) {
  const { data, setData, error } = useApi('families', { refreshMs: 20000 });
  const [editing, setEditing] = useState(null); // null | {} (nueva) | familia
  const [q, setQ] = useState('');
  const [view, setView] = useState(null); // lista de nombres al tocar un total
  const [msg, flash] = useFlash();
  const families = data?.families || [];
  const all = families.flatMap((f) => f.guests);
  const t = tally(all);
  const shown = families.filter((f) => !q || `${f.name} ${f.guests.map((g) => g.name).join(' ')}`.toLowerCase().includes(q.toLowerCase()));

  const markSent = (id, row) =>
    setData((d) => ({ families: d.families.map((f) => ({ ...f, invitations: f.invitations.map((i) => (i.id === id ? { ...i, ...row } : i)) })) }));
  const [sendInvite, sendModal] = useInviteSender(site, markSent);

  const remove = async (f) => {
    if (!confirm(`¿Eliminar a ${f.name} y sus invitaciones? Los links enviados dejarán de funcionar.`)) return;
    try {
      setData(await api(`families?id=${encodeURIComponent(f.id)}`, { method: 'DELETE' }));
      flash('🗑️ Familia eliminada');
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  const copy = async (text, label = '📋 Copiado') => {
    try {
      await navigator.clipboard.writeText(text);
      flash(label);
    } catch {
      flash('❌ No se pudo copiar');
    }
  };

  const copySummary = () => {
    const line = (g) => `${statusIcon(g)} ${g.name}${g.kind === 'child' ? ` (niño/a${g.age != null ? `, ${ageLabel(g.age)}` : ''})` : ''}`;
    const txt =
      `🎪 Cumple de Alma — Confirmados: ${t.yesAdults} adultos y ${t.yesKids} niños · No vienen: ${t.no} · Sin respuesta: ${t.pending}\n\n` +
      families.map((f) => `*${f.name}*\n${f.guests.map(line).join('\n')}${f.invitations.some((i) => i.note) ? `\n📝 ${f.invitations.map((i) => i.note).filter(Boolean).join(' / ')}` : ''}`).join('\n\n');
    copy(txt, '📋 Resumen copiado. Pégalo en WhatsApp o donde quieras.');
  };

  if (editing) {
    return (
      <FamilyEditor
        initial={editing}
        onCancel={() => setEditing(null)}
        onSaved={(d) => { setData(d); setEditing(null); flash('✅ Familia guardada'); }}
      />
    );
  }

  return (
    <div>
      {sendModal}
      <div className="totals five">
        {[['all', 'c4', all.length, 'invitados'], ['yesAdults', 'c2', t.yesAdults, 'adultos vienen'], ['yesKids', 'c1', t.yesKids, 'niños vienen'], ['no', 'c0', t.no, 'no vienen'], ['pending', 'c3', t.pending, 'sin respuesta']].map(([id, c, n, l]) => (
          <button key={id} type="button" className={`tot ${c} tot-btn ${view === id ? 'on' : ''}`} onClick={() => setView(view === id ? null : id)} title="Ver la lista de nombres">
            <b>{n}</b><span>{l}</span>
          </button>
        ))}
      </div>
      {view ? (
        <GuestList families={families} view={view} setView={setView} copy={copy} />
      ) : (
        families.length > 0 && <p className="muted small center">👆 Toca un número para ver la lista con los nombres.</p>
      )}

      <div className="row wrap center">
        <button className="btn btn-green" onClick={() => setEditing({})}>➕ Nueva familia</button>
        <input className="search" placeholder="🔍 Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-small btn-ghost" onClick={copySummary} disabled={!families.length}>📋 Copiar resumen</button>
      </div>
      <Flash msg={msg} />

      {!data && <p className="muted center">{error || 'Cargando…'}</p>}
      {data && families.length === 0 && (
        <div className="empty-state">
          <div>👨‍👩‍👧‍👦</div>
          <p>Aún no hay invitados. Crea la primera familia y agrega a sus integrantes.</p>
        </div>
      )}

      <div className="family-list">
        {shown.map((f) => {
          const items = flattenInvites([f]);
          const ft = tally(f.guests);
          return (
            <div key={f.id} className="family-card">
              <div className="family-head">
                <div>
                  <h4>{f.name}</h4>
                  <span className={`mode-chip ${f.mode}`}>{f.mode === 'family' ? '👨‍👩‍👧 Invitación familiar' : '✉️ Invitaciones individuales'}</span>
                  <span className="muted small"> · {plural(ft.adults, 'adulto', 'adultos')}, {plural(ft.kids, 'niño', 'niños')}</span>
                </div>
                <div className="family-actions">
                  <button className="btn btn-small btn-ghost" onClick={() => setEditing(f)}>✏️ Editar</button>
                  <button className="btn btn-small btn-ghost danger" onClick={() => remove(f)}>🗑️</button>
                </div>
              </div>

              <ul className="members">
                {f.guests.map((g) => (
                  <li key={g.id} className={g.attending === true ? 'yes' : g.attending === false ? 'no' : ''}>
                    <span>{statusIcon(g)}</span> {g.name}
                    {g.kind === 'child' && <small> · 🧒 {ageLabel(g.age) || 'niño/a'}</small>}
                  </li>
                ))}
              </ul>
              {f.note && <p className="muted small">🗒️ {f.note}</p>}

              <div className="inv-rows">
                {items.map((it) => (
                  <div key={it.inv.id} className="inv-row">
                    <div className="inv-row-info">
                      <b>🎟️ {it.name}</b>
                      <span className={waPhone(it.phone) ? 'muted small' : 'warn small'}>{waPhone(it.phone) ? `📱 ${it.phone}` : '⚠️ Sin WhatsApp'}</span>
                      <InviteStatus inv={it.inv} />
                      {it.inv.note && <span className="small">📝 {it.inv.note}</span>}
                    </div>
                    <div className="inv-row-btns">
                      <button className="btn btn-small btn-green" disabled={!waPhone(it.phone)} onClick={() => sendInvite(it)}>
                        💬 {it.inv.sent_at ? 'Reenviar' : 'Enviar'}
                      </button>
                      <button className="btn btn-small btn-ghost" onClick={() => copy(inviteLink(it.inv.code), '🔗 Link copiado')}>🔗</button>
                      <a className="btn btn-small btn-ghost" href={inviteLink(it.inv.code)} target="_blank" rel="noreferrer" title="Ver invitación">👀</a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Lista de nombres por estado (al tocar un total) ---------- */
const GUEST_VIEWS = [
  ['all', '👥 Todos', () => true],
  ['yes', '✅ Vienen', (g) => g.attending === true],
  ['yesAdults', '🧑 Adultos que vienen', (g) => g.attending === true && g.kind !== 'child'],
  ['yesKids', '🧒 Niños que vienen', (g) => g.attending === true && g.kind === 'child'],
  ['no', '❌ No vienen', (g) => g.attending === false],
  ['pending', '⏳ Sin respuesta', (g) => g.attending == null],
];

function GuestList({ families, view, setView, copy }) {
  const [, label, test] = GUEST_VIEWS.find(([id]) => id === view);
  const rows = families.flatMap((f) => f.guests.filter(test).map((g) => ({ ...g, family: f.name })));
  const kidInfo = (g) => (g.kind === 'child' ? `niño/a${g.age != null ? `, ${ageLabel(g.age)}` : ''}` : '');
  const nk = rows.filter((g) => g.kind === 'child').length;

  const copyList = () =>
    copy(
      `🎪 Cumple de Alma — ${label.replace(/^\S+\s/, '')} (${rows.length})\n\n` +
        rows.map((g, i) => `${i + 1}. ${view === 'all' || view === 'yes' ? statusIcon(g) + ' ' : ''}${g.name}${kidInfo(g) ? ` (${kidInfo(g)})` : ''} — ${g.family}`).join('\n'),
      '📋 Lista copiada'
    );

  return (
    <div className="card guest-view">
      <div className="guest-view-head">
        <h3 className="adm-h">{label} <span className="muted">({rows.length})</span></h3>
        <button className="admin-x" onClick={() => setView(null)} aria-label="Cerrar lista">✕</button>
      </div>
      <div className="row wrap center" style={{ marginTop: 0 }}>
        {GUEST_VIEWS.map(([id, l, fn]) => (
          <button key={id} className={`chip ${view === id ? 'on' : ''}`} style={{ '--c': '#2b1d52' }} onClick={() => setView(id)}>
            {l} ({families.reduce((a, f) => a + f.guests.filter(fn).length, 0)})
          </button>
        ))}
      </div>
      {rows.length === 0 ? (
        <p className="muted center">Nadie por aquí.</p>
      ) : (
        <>
          <p className="muted small center">{plural(rows.length - nk, 'adulto', 'adultos')} y {plural(nk, 'niño', 'niños')}</p>
          <ol className="guest-names">
            {rows.map((g) => (
              <li key={g.id} className={g.attending === true ? 'yes' : g.attending === false ? 'no' : ''}>
                <span className="gn-ico">{statusIcon(g)}</span>
                <span className="gn-name">
                  <b>{g.name}</b>
                  {kidInfo(g) && <small> · 🧒 {kidInfo(g)}</small>}
                </span>
                <span className="gn-fam muted small">{g.family}</span>
              </li>
            ))}
          </ol>
          <div className="row center"><button className="btn btn-small btn-ghost" onClick={copyList}>📋 Copiar esta lista</button></div>
        </>
      )}
    </div>
  );
}

const emptyGuest = (kind = 'adult') => ({ id: null, name: '', kind, age: kind === 'child' ? 2 : '', phone: '' });

function FamilyEditor({ initial, onSaved, onCancel }) {
  const isNew = !initial.id;
  const [f, setF] = useState(() =>
    isNew
      ? { name: 'Familia ', mode: 'family', phone: '', note: '', guests: [emptyGuest('adult'), emptyGuest('adult'), emptyGuest('child')] }
      : { ...initial, guests: initial.guests.map((g) => ({ ...g, age: g.age ?? '' })) }
  );
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const setGuest = (i, patch) => set({ guests: f.guests.map((g, j) => (j === i ? { ...g, ...patch } : g)) });
  const modeChanged = !isNew && f.mode !== initial.mode;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr('');
    try {
      const body = { ...f, guests: f.guests.filter((g) => g.name.trim()) };
      onSaved(await api('families', { method: isNew ? 'POST' : 'PUT', body }));
    } catch (er) {
      setErr(er.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card form family-editor" onSubmit={save}>
      <h3 className="adm-h">{isNew ? '➕ Nueva familia' : `✏️ Editar ${initial.name}`}</h3>

      <label>Nombre de la familia o grupo<input autoFocus maxLength={80} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Familia Pérez González" /></label>

      <div className="mode-pick">
        <button type="button" className={f.mode === 'family' ? 'on' : ''} onClick={() => set({ mode: 'family' })}>
          <span>👨‍👩‍👧</span><b>Invitación familiar</b><small>Un solo link para toda la familia</small>
        </button>
        <button type="button" className={f.mode === 'individual' ? 'on' : ''} onClick={() => set({ mode: 'individual' })}>
          <span>✉️</span><b>Invitaciones individuales</b><small>Un link para cada integrante</small>
        </button>
      </div>
      {modeChanged && <p className="warn small">⚠️ Al cambiar el tipo se generan links nuevos; los que ya enviaste dejarán de funcionar.</p>}

      <label>
        {f.mode === 'family' ? 'WhatsApp de la familia' : 'WhatsApp de respaldo (si un integrante no tiene el suyo)'}
        <input inputMode="tel" maxLength={25} value={f.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+56 9 1234 5678" />
      </label>

      <h4 className="members-title">Integrantes</h4>
      <div className="member-rows">
        {f.guests.map((g, i) => (
          <div key={g.id || `n${i}`} className={`member-row ${g.kind}`}>
            <div className="kind-toggle">
              <button type="button" className={g.kind === 'adult' ? 'on' : ''} onClick={() => setGuest(i, { kind: 'adult', age: '' })}>🧑 Adulto</button>
              <button type="button" className={g.kind === 'child' ? 'on' : ''} onClick={() => setGuest(i, { kind: 'child', age: g.age === '' ? 2 : g.age })}>🧒 Niño/a</button>
            </div>
            <input className="m-name" maxLength={60} value={g.name} placeholder="Nombre" onChange={(e) => setGuest(i, { name: e.target.value })} />
            {g.kind === 'child' && (
              <label className="m-age">Edad<input type="number" min="0" max="18" value={g.age} onChange={(e) => setGuest(i, { age: e.target.value === '' ? '' : Number(e.target.value) })} /></label>
            )}
            {f.mode === 'individual' && (
              <input className="m-phone" inputMode="tel" maxLength={25} value={g.phone} placeholder="WhatsApp (opcional)" onChange={(e) => setGuest(i, { phone: e.target.value })} />
            )}
            <button type="button" className="kid-del" onClick={() => set({ guests: f.guests.filter((_, j) => j !== i) })} aria-label="Quitar">✕</button>
          </div>
        ))}
      </div>
      <div className="row center wrap">
        <button type="button" className="btn btn-small btn-blue" onClick={() => set({ guests: [...f.guests, emptyGuest('adult')] })}>➕ Adulto</button>
        <button type="button" className="btn btn-small btn-yellow" onClick={() => set({ guests: [...f.guests, emptyGuest('child')] })}>➕ Niño/a</button>
      </div>

      <label style={{ marginTop: 14 }}>Nota interna (solo la ves tú)<input maxLength={300} value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="Ej: compañeros del jardín" /></label>

      {err && <p className="err center">{err}</p>}
      <div className="row center">
        <button className="btn btn-green" disabled={saving}>{saving ? 'Guardando…' : '💾 Guardar familia'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}

/* ---------- Difusión por WhatsApp ---------- */
function TabDifusion({ site }) {
  const { data, setData } = useApi('families', { refreshMs: 20000 });
  const [tpl, setTpl] = useState(site.data.whatsapp.template);
  const [filter, setFilter] = useState('pendientes');
  const [msg, flash] = useFlash();
  const items = useMemo(() => flattenInvites(data?.families || []), [data]);
  const sent = items.filter((i) => i.inv.sent_at).length;
  const next = items.find((i) => !i.inv.sent_at && waPhone(i.phone));
  const noPhone = items.filter((i) => !waPhone(i.phone)).length;
  const shown = items.filter((i) => (filter === 'pendientes' ? !i.inv.sent_at : filter === 'enviadas' ? i.inv.sent_at : true));
  const preview = items[0] || null;

  const markSent = (id, row) =>
    setData((d) => ({ families: d.families.map((f) => ({ ...f, invitations: f.invitations.map((i) => (i.id === id ? { ...i, ...row } : i)) })) }));

  const [send, sendModal] = useInviteSender(site, markSent);
  const unmark = async (it, kind = 'invite') => {
    try {
      const { invitation } = await api('invitations', { method: 'POST', body: { id: it.inv.id, sent: false, kind } });
      markSent(it.inv.id, invitation);
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  const saveTpl = async () => {
    try {
      await saveSettings(site, 'whatsapp', { template: tpl });
      flash('✅ Mensaje guardado');
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  const previewText = preview
    ? fillTemplate(tpl, {
        nombre: preview.guest ? preview.name.split(' ')[0] : preview.name,
        link: inviteLink(preview.inv.code),
        fecha: `${dateLabel(site.data.event)}${site.data.event.time ? `, ${site.data.event.time} hrs` : ''}`,
        lugar: placeLabel(site.data.event),
      })
    : '';

  return (
    <>
      {sendModal}
      <ReminderCard site={site} items={items} send={send} unmark={unmark} />
      <RegretCard site={site} items={items} send={send} unmark={unmark} />

      <div className="card">
        <h3 className="adm-h">💬 Difusión por WhatsApp</h3>
        <p className="muted">
          Se envía <b>una invitación a la vez</b>: al tocar “Enviar” se prepara la <b>imagen de la invitación con la foto de Alma</b>
          y se abre WhatsApp con el mensaje y el link personal listos; solo envías y vuelves aquí para la siguiente.
        </p>
        <div className="progress">
          <div className="progress-bar"><i style={{ width: `${items.length ? (sent / items.length) * 100 : 0}%` }} /></div>
          <b>{sent} de {items.length} enviadas</b>
          {noPhone > 0 && <span className="warn small"> · ⚠️ {noPhone} sin WhatsApp</span>}
        </div>
        <div className="row center">
          <button className="btn btn-big btn-green" disabled={!next} onClick={() => send(next)}>
            {next ? `📤 Enviar a la siguiente: ${next.name}` : items.length ? '🎉 ¡Todas enviadas!' : 'Primero crea invitados'}
          </button>
        </div>
        <Flash msg={msg} />
      </div>

      <div className="card">
        <div className="row wrap center" style={{ marginTop: 0 }}>
          {[['pendientes', `✉️ Pendientes (${items.length - sent})`], ['enviadas', `📤 Enviadas (${sent})`], ['todas', `Todas (${items.length})`]].map(([id, l]) => (
            <button key={id} className={`chip ${filter === id ? 'on' : ''}`} style={{ '--c': '#2b1d52' }} onClick={() => setFilter(id)}>{l}</button>
          ))}
        </div>
        {shown.length === 0 && <p className="muted center">Nada por aquí.</p>}
        <div className="inv-rows">
          {shown.map((it) => (
            <div key={it.inv.id} className="inv-row">
              <div className="inv-row-info">
                <b>🎟️ {it.name}</b>
                {it.guest && <span className="muted small">de {it.family.name}</span>}
                <span className={waPhone(it.phone) ? 'muted small' : 'warn small'}>{waPhone(it.phone) ? `📱 ${it.phone}` : '⚠️ Sin WhatsApp'}</span>
                <InviteStatus inv={it.inv} />
              </div>
              <div className="inv-row-btns">
                <button className="btn btn-small btn-green" disabled={!waPhone(it.phone)} onClick={() => send(it)}>💬 {it.inv.sent_at ? 'Reenviar' : 'Enviar'}</button>
                {it.inv.sent_at && <button className="btn btn-small btn-ghost" title="Marcar como no enviada" onClick={() => unmark(it)}>↺</button>}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card form">
        <h3 className="adm-h">✍️ Mensaje</h3>
        <p className="muted small">
          Usa <code>{'{nombre}'}</code>, <code>{'{fecha}'}</code>, <code>{'{lugar}'}</code> y <code>{'{link}'}</code>; se reemplazan para cada invitado.
          Texto entre *asteriscos* sale en negrita en WhatsApp.
        </p>
        <textarea rows={8} maxLength={1500} value={tpl} onChange={(e) => setTpl(e.target.value)} />
        {previewText && (
          <div className="wa-preview">
            <small>Vista previa ({preview.name}):</small>
            <div className="wa-bubble">{previewText}</div>
          </div>
        )}
        <div className="row center"><button className="btn btn-green" onClick={saveTpl}>💾 Guardar mensaje</button></div>
      </div>
    </>
  );
}

/* ---------- Recordatorio de confirmación (desde 3 días antes) ---------- */
const REMIND_FROM = 3;

function ReminderBanner({ ev, onGo }) {
  const days = daysUntil(ev);
  if (days == null || days < 0 || days > REMIND_FROM) return null;
  return (
    <div className="remind-banner">
      <span>⏰ {days === 0 ? '¡Hoy es el cumple!' : `¡Faltan ${daysLabel(days)}!`} Envía el recordatorio a quienes aún no confirman.</span>
      <button className="btn btn-small btn-yellow" onClick={onGo}>Ir al recordatorio →</button>
    </div>
  );
}

function ReminderCard({ site, items, send, unmark }) {
  const ev = site.data.event;
  const days = daysUntil(ev);
  const [filter, setFilter] = useState('pendientes');
  const [tpl, setTpl] = useState(site.data.whatsapp.reminder);
  const [msg, flash] = useFlash();
  const active = days != null && days >= 0 && days <= REMIND_FROM;
  const opens = ev.date ? new Date(new Date(`${ev.date}T12:00`).getTime() - REMIND_FROM * 86400000) : null;

  // Solo invitaciones donde alguien podría venir (si todos dijeron que no, no se molesta)
  const list = items.map((it) => ({ ...it, st: rsvpState(it) })).filter((it) => !it.st.allNo);
  const pend = list.filter((it) => it.st.pending);
  const conf = list.filter((it) => !it.st.pending);
  const groups = { pendientes: pend, confirmados: conf, todas: list };
  const shown = groups[filter];
  const next = pend.find((it) => !it.inv.reminded_at && waPhone(it.phone));
  const remindedPend = pend.filter((it) => it.inv.reminded_at).length;
  const pendPeople = pend.reduce((a, it) => a + it.covered.filter((g) => g.attending == null).length, 0);

  const go = (it) => send(it, { days: Math.max(0, days ?? REMIND_FROM), pending: rsvpState(it).pending });

  const saveTpl = async () => {
    try {
      await saveSettings(site, 'whatsapp', { reminder: tpl });
      flash('✅ Mensaje de recordatorio guardado');
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  const sample = pend[0] || list[0];

  return (
    <div className={`card remind-card ${active ? 'on' : ''}`}>
      <h3 className="adm-h">⏰ Recordatorio de confirmación + ubicación</h3>
      {days == null ? (
        <p className="warn">Primero define la fecha de la fiesta en la pestaña <b>Fiesta</b>.</p>
      ) : days < 0 ? (
        <p className="muted">La fiesta ya pasó 🎉</p>
      ) : active ? (
        <p>
          <b>{days === 0 ? '¡Es hoy!' : `¡Faltan ${daysLabel(days)}!`}</b> Insiste a cada familia que no ha confirmado para cerrar la lista y no comprar de más.
          El mensaje lleva una imagen con el <b>mapa y el pin rojo</b>, y los links de Google Maps y Waze.
        </p>
      ) : (
        <p className="muted">
          Faltan {daysLabel(days)}. El recordatorio se recomienda desde el <b className="cap">{opens.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}</b> (3 días antes),
          pero puedes enviarlo cuando quieras.
        </p>
      )}
      {!evPoint(ev) && <p className="warn small">⚠️ La ubicación no tiene pin: fíjalo en la pestaña <b>Ubicación</b> para que Waze y Google Maps lleguen al lugar exacto.</p>}

      <div className="totals three">
        <div className="tot c0"><b>{pend.length}</b><span>sin confirmar ({pendPeople} personas)</span></div>
        <div className="tot c3"><b>{remindedPend}</b><span>ya recordadas</span></div>
        <div className="tot c2"><b>{conf.length}</b><span>confirmadas</span></div>
      </div>

      <div className="row center">
        <button className="btn btn-big btn-yellow" disabled={!next} onClick={() => go(next)}>
          {next ? `⏰ Recordar a la siguiente: ${next.name}` : pend.length ? '✅ Todas las pendientes ya fueron recordadas' : '🎉 ¡Todos confirmaron!'}
        </button>
      </div>

      <div className="row wrap center">
        {[['pendientes', `⏳ Sin confirmar (${pend.length})`], ['confirmados', `✅ Confirmadas (${conf.length})`], ['todas', `Todas (${list.length})`]].map(([id, l]) => (
          <button key={id} className={`chip ${filter === id ? 'on' : ''}`} style={{ '--c': '#2b1d52' }} onClick={() => setFilter(id)}>{l}</button>
        ))}
      </div>
      {filter === 'confirmados' && <p className="muted small center">A los confirmados también puedes mandarles el recordatorio con la ubicación (opcional).</p>}
      {shown.length === 0 && <p className="muted center">Nada por aquí.</p>}
      <div className="inv-rows">
        {shown.map((it) => (
          <div key={it.inv.id} className="inv-row">
            <div className="inv-row-info">
              <b>{it.st.pending ? '⏳' : '✅'} {it.name}</b>
              <span className="muted small">
                {it.st.pending
                  ? `${it.covered.filter((g) => g.attending == null).length} de ${it.covered.length} sin responder`
                  : `${it.st.yes.length} ${it.st.yes.length === 1 ? 'viene' : 'vienen'}`}
              </span>
              <span className={waPhone(it.phone) ? 'muted small' : 'warn small'}>{waPhone(it.phone) ? `📱 ${it.phone}` : '⚠️ Sin WhatsApp'}</span>
              {it.inv.reminded_at && <span className="st-chip on">⏰ Recordada {new Date(it.inv.reminded_at).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}</span>}
            </div>
            <div className="inv-row-btns">
              <button className="btn btn-small btn-yellow" disabled={!waPhone(it.phone)} onClick={() => go(it)}>⏰ {it.inv.reminded_at ? 'Recordar otra vez' : 'Recordar'}</button>
              {it.inv.reminded_at && <button className="btn btn-small btn-ghost" title="Marcar como no recordada" onClick={() => unmark(it, 'reminder')}>↺</button>}
            </div>
          </div>
        ))}
      </div>

      <details className="remind-tpl">
        <summary>✍️ Editar mensaje del recordatorio</summary>
        <p className="muted small">
          Usa <code>{'{nombre}'}</code>, <code>{'{dias}'}</code>, <code>{'{fecha}'}</code>, <code>{'{lugar}'}</code>, <code>{'{maps}'}</code>, <code>{'{waze}'}</code>, <code>{'{link}'}</code> y <code>{'{confirmacion}'}</code>
          (este último cambia solo: a quienes no confirman les pide confirmar; a los confirmados les agradece).
        </p>
        <textarea rows={9} maxLength={1500} value={tpl} onChange={(e) => setTpl(e.target.value)} />
        {sample && (
          <div className="wa-preview">
            <small>Vista previa ({sample.name}):</small>
            <div className="wa-bubble">{reminderText(site, sample, days, tpl)}</div>
          </div>
        )}
        <div className="row center"><button className="btn btn-green" onClick={saveTpl}>💾 Guardar mensaje</button></div>
      </details>
      <Flash msg={msg} />
    </div>
  );
}

/* ---------- Fiesta ---------- */
/* ---------- Mensaje para quienes no vienen ---------- */
function RegretPreview({ site, cfg, to }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    let alive = true;
    if (cfg.image) {
      setUrl(photoUrl(cfg.image));
      return;
    }
    (async () => {
      const assets = await loadInviteAssets(site.data.cover);
      if (alive) setUrl(drawRegret(assets, to, cfg).toDataURL('image/jpeg', 0.8));
    })();
    return () => { alive = false; };
  }, [site.data.cover, cfg.image, cfg.title, cfg.text, to]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="regret-preview">{url ? <img src={url} alt="Vista previa de la imagen" /> : <p className="muted">Preparando…</p>}</div>;
}

function RegretCard({ site, items, send, unmark }) {
  const saved = site.data.regret;
  const [cfg, setCfg] = useState({ title: saved.title, text: saved.text });
  const [tpl, setTpl] = useState(site.data.whatsapp.regret);
  const [filter, setFilter] = useState('pendientes');
  const [busy, setBusy] = useState(false);
  const [msg, flash] = useFlash();
  const input = useRef(null);

  // Invitaciones donde todos avisaron que no vienen
  const list = items.filter((it) => rsvpState(it).allNo);
  const pend = list.filter((it) => !it.inv.regret_sent_at);
  const done = list.filter((it) => it.inv.regret_sent_at);
  const shown = { pendientes: pend, enviados: done, todos: list }[filter];
  const next = pend.find((it) => waPhone(it.phone));
  const sample = list[0];
  const go = (it) => send(it, null, true);

  const save = async () => {
    try {
      await api('event', { method: 'PUT', body: { regret: cfg, whatsapp: { ...site.data.whatsapp, regret: tpl } } });
      await site.reload();
      flash('✅ Imagen y mensaje guardados');
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  const upload = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      await api('event', { method: 'POST', body: { kind: 'regret', dataUrl: await compressImage(f, { max: 1350, quality: 0.85 }) } });
      await site.reload();
      flash('✅ Imagen propia subida: se enviará esa');
    } catch (er) {
      flash('❌ ' + er.message);
    } finally {
      setBusy(false);
    }
  };

  const removeImage = async () => {
    if (!confirm('¿Quitar tu imagen y volver a la imagen generada con la foto de Alma?')) return;
    try {
      await api('event', { method: 'PUT', body: { regret: { ...cfg, image: null } } });
      await site.reload();
      flash('✅ Se usará la imagen generada');
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  return (
    <div className="card">
      <h3 className="adm-h">💛 Para los que no vienen</h3>
      <p className="muted">
        Manda a quienes avisaron que <b>no pueden ir</b> una imagen cariñosa (“lamentamos que no puedas venir, Alma siempre estará feliz de conocerte…”).
        Puedes usar la imagen generada con la foto de Alma o <b>subir tu propia imagen</b>.
      </p>

      <div className="totals three">
        <div className="tot c0"><b>{list.length}</b><span>no vienen</span></div>
        <div className="tot c3"><b>{pend.length}</b><span>por enviar</span></div>
        <div className="tot c2"><b>{done.length}</b><span>enviados</span></div>
      </div>

      <div className="row center">
        <button className="btn btn-big btn-pink" disabled={!next} onClick={() => go(next)}>
          {next ? `💛 Enviar a la siguiente: ${next.name}` : list.length ? (pend.length ? '⚠️ Las pendientes no tienen WhatsApp' : '✅ ¡Todos recibieron su mensaje!') : 'Nadie ha dicho que no 🎉'}
        </button>
      </div>

      {list.length > 0 && (
        <>
          <div className="row wrap center">
            {[['pendientes', `💌 Por enviar (${pend.length})`], ['enviados', `📤 Enviados (${done.length})`], ['todos', `Todos (${list.length})`]].map(([id, l]) => (
              <button key={id} className={`chip ${filter === id ? 'on' : ''}`} style={{ '--c': '#2b1d52' }} onClick={() => setFilter(id)}>{l}</button>
            ))}
          </div>
          {shown.length === 0 && <p className="muted center">Nada por aquí.</p>}
          <div className="inv-rows">
            {shown.map((it) => (
              <div key={it.inv.id} className="inv-row">
                <div className="inv-row-info">
                  <b>❌ {it.name}</b>
                  {it.guest && <span className="muted small">de {it.family.name}</span>}
                  {!it.guest && <span className="muted small">{joinNames(it.covered.map((g) => g.name.split(' ')[0]))}</span>}
                  <span className={waPhone(it.phone) ? 'muted small' : 'warn small'}>{waPhone(it.phone) ? `📱 ${it.phone}` : '⚠️ Sin WhatsApp'}</span>
                  {it.inv.regret_sent_at && <span className="st-chip on">💛 Enviado {new Date(it.inv.regret_sent_at).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}</span>}
                </div>
                <div className="inv-row-btns">
                  <button className="btn btn-small btn-pink" disabled={!waPhone(it.phone)} onClick={() => go(it)}>💛 {it.inv.regret_sent_at ? 'Enviar otra vez' : 'Enviar'}</button>
                  {it.inv.regret_sent_at && <button className="btn btn-small btn-ghost" title="Marcar como no enviado" onClick={() => unmark(it, 'regret')}>↺</button>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <details className="remind-tpl">
        <summary>🖼️ Configurar imagen y mensaje</summary>
        <div className="regret-config">
          <RegretPreview site={site} cfg={{ ...cfg, image: saved.image }} to={sample?.name || 'Familia Pérez'} />
          <div className="form">
            <div className="row wrap center" style={{ marginTop: 0 }}>
              <button type="button" className="btn btn-small btn-blue" disabled={busy} onClick={() => input.current.click()}>
                {busy ? 'Subiendo…' : saved.image ? '🔄 Cambiar mi imagen' : '📷 Subir mi propia imagen'}
              </button>
              {saved.image && <button type="button" className="btn btn-small btn-ghost" onClick={removeImage}>✕ Usar la imagen generada</button>}
              <input ref={input} type="file" accept="image/*" hidden onChange={upload} />
            </div>
            {saved.image ? (
              <p className="muted small">Se enviará <b>tu imagen</b> tal cual, a todos por igual.</p>
            ) : (
              <>
                <p className="muted small">Imagen generada con la foto de Alma y el nombre de cada invitado. Personaliza los textos:</p>
                <label>Título<input maxLength={80} value={cfg.title} onChange={(e) => setCfg({ ...cfg, title: e.target.value })} /></label>
                <label>Texto<textarea rows={3} maxLength={300} value={cfg.text} onChange={(e) => setCfg({ ...cfg, text: e.target.value })} /></label>
              </>
            )}
            <label>
              Mensaje de WhatsApp
              <textarea rows={6} maxLength={1500} value={tpl} onChange={(e) => setTpl(e.target.value)} />
            </label>
            <p className="muted small">Usa <code>{'{nombre}'}</code>, <code>{'{fecha}'}</code>, <code>{'{lugar}'}</code> y <code>{'{link}'}</code>.</p>
            {sample && (
              <div className="wa-preview">
                <small>Vista previa ({sample.name}):</small>
                <div className="wa-bubble">{regretText(site, sample, tpl)}</div>
              </div>
            )}
            <div className="row center"><button type="button" className="btn btn-green" onClick={save}>💾 Guardar</button></div>
          </div>
        </div>
      </details>
      <Flash msg={msg} />
    </div>
  );
}

function TabFiesta({ site }) {
  const [d, setD] = useState(site.data.event);
  const [msg, flash] = useFlash();
  const [saving, setSaving] = useState(false);
  const field = (k) => ({ value: d[k] || '', onChange: (e) => setD({ ...d, [k]: e.target.value }) });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings(site, 'event', { date: d.date, time: d.time, dress: d.dress, note: d.note });
      flash('✅ Datos guardados');
    } catch (er) {
      flash('❌ ' + er.message);
    } finally {
      setSaving(false);
    }
  };

  return (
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
  );
}

/* ---------- Ubicación ---------- */
function TabUbicacion({ site }) {
  const ev = site.data.event;
  const [d, setD] = useState({ place: ev.place, address: ev.address });
  const [point, setPoint] = useState(evPoint(ev));
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchMsg, setSearchMsg] = useState('');
  const [paste, setPaste] = useState('');
  const [msg, flash] = useFlash();
  const typed = useRef(false);

  // Detecta la dirección automáticamente mientras se escribe (y pone el pin rojo)
  useEffect(() => {
    if (!typed.current) return;
    const q = [d.address, d.address ? '' : d.place].filter(Boolean).join(' ').trim();
    if (q.length < 6) return;
    const coords = parseCoords(q);
    if (coords) {
      setPoint(coords);
      setResults([]);
      setSearchMsg('📌 Coordenadas detectadas.');
      return;
    }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const r = await geocode(q, { signal: ctl.signal });
        setResults(r);
        if (r[0]) {
          setPoint({ lat: r[0].lat, lng: r[0].lng });
          setSearchMsg('📌 Pin ubicado automáticamente. Revisa que esté en la puerta correcta; si no, arrástralo o elige otra sugerencia.');
        } else setSearchMsg('🤔 No encontramos esa dirección. Agrega la comuna, pega el link de Google Maps o toca el mapa para poner el pin.');
      } catch (e) {
        if (e.name !== 'AbortError') setSearchMsg('❌ ' + e.message);
      } finally {
        setSearching(false);
      }
    }, 900);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [d.address, d.place]);

  const edit = (k) => (e) => {
    typed.current = true;
    setD({ ...d, [k]: e.target.value });
  };

  const onPaste = async (v) => {
    setPaste(v);
    let c = parseCoords(v);
    if (!c && /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//.test(v.trim())) {
      setSearchMsg('🔎 Leyendo el link de Google Maps…');
      try {
        const { url } = await api(`event?resolve=${encodeURIComponent(v.trim())}`);
        c = parseCoords(url);
        // Algunos links cortos llevan solo el nombre del lugar: lo buscamos
        const name = !c && (/\/place\/([^/@]+)/.exec(url)?.[1] || new URL(url).searchParams.get('q'));
        if (name) c = (await geocode(decodeURIComponent(name).replace(/\+/g, ' ')))[0] || null;
      } catch {
        c = null;
      }
    }
    if (c) {
      setPoint(c);
      setSearchMsg('📌 Ubicación tomada del link/coordenadas. Revisa el pin y guarda.');
    } else if (v.trim()) setSearchMsg('🤔 No pudimos sacar la ubicación de ese texto. En Google Maps mantén presionado el lugar y copia las coordenadas que aparecen.');
  };

  const save = async (e) => {
    e.preventDefault();
    if (!point && !confirm('No hay pin en el mapa: Waze y Google Maps podrían no encontrar el lugar. ¿Guardar igual?')) return;
    try {
      await saveSettings(site, 'event', { ...d, lat: point?.lat ?? null, lng: point?.lng ?? null });
      flash('✅ Ubicación guardada. Las invitaciones ya muestran el pin rojo y los links exactos.');
    } catch (er) {
      flash('❌ ' + er.message);
    }
  };

  const draft = { ...ev, ...d, lat: point?.lat ?? null, lng: point?.lng ?? null };

  return (
    <form className="card form" onSubmit={save}>
      <h3 className="adm-h">📍 Ubicación de la fiesta</h3>
      <div className="form-grid">
        <label>Nombre del lugar<input maxLength={120} value={d.place} onChange={edit('place')} placeholder="Ej: Casa de los abuelos / Salón Mágico" /></label>
        <label>
          Dirección
          <input maxLength={250} value={d.address} onChange={edit('address')} placeholder="Ej: Av. Siempre Viva 742, Puente Alto" />
        </label>
      </div>
      <p className="muted small">
        Escribe calle, número y comuna: el pin rojo se ubica solo. {searching && <b>Buscando…</b>}
      </p>

      {results.length > 1 && (
        <div className="loc-results">
          <small className="muted">¿No es ahí? Elige otra coincidencia:</small>
          {results.map((r, i) => (
            <button type="button" key={i} className={`loc-res ${point && Math.abs(point.lat - r.lat) < 1e-6 && Math.abs(point.lng - r.lng) < 1e-6 ? 'on' : ''}`} onClick={() => setPoint({ lat: r.lat, lng: r.lng })}>
              📍 {r.label}
            </button>
          ))}
        </div>
      )}

      <LocationPicker point={point} onChange={(p) => { setPoint(p); setSearchMsg('📌 Pin ajustado a mano.'); }} />
      <p className={`small ${point ? 'muted' : 'warn'}`} style={{ marginTop: 6 }}>
        {searchMsg || (point ? '📌 Arrastra el pin rojo o toca el mapa para ajustar la entrada exacta.' : '⚠️ Aún no hay pin: escribe la dirección o toca el mapa.')}
        {point && <span className="loc-coords"> · {point.lat.toFixed(6)}, {point.lng.toFixed(6)}</span>}
      </p>

      <details className="loc-paste">
        <summary>¿Tienes el link de Google Maps o coordenadas? Pégalo aquí</summary>
        <input value={paste} onChange={(e) => onPaste(e.target.value)} placeholder="https://www.google.com/maps/place/…/@-33.43,-70.65,17z  ó  -33.4372, -70.6506" />
      </details>

      {point && (
        <div className="row center wrap">
          <a className="btn btn-small btn-blue" href={mapsLink(draft)} target="_blank" rel="noreferrer">🧪 Probar en Google Maps</a>
          <a className="btn btn-small btn-purple" href={wazeLink(draft)} target="_blank" rel="noreferrer">🧪 Probar en Waze</a>
        </div>
      )}
      <div className="row center"><button className="btn btn-green">💾 Guardar ubicación</button></div>
      <Flash msg={msg} />
    </form>
  );
}

/* ---------- Gestor de imágenes ---------- */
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
        <span>{png ? 'Las PNG con fondo transparente se ven mejor' : 'Puedes elegir varias a la vez'}</span>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>
      <Flash msg={msg} />
      {data && photos.length === 0 && <p className="muted center">{emptyText}</p>}
      <div className={`adm-photos ${png ? 'theme' : ''}`}>
        {photos.map((p) => (
          <div key={p.id} className="adm-photo">
            <img src={photoUrl(p.id)} alt="" loading="lazy" />
            <input className="caption" placeholder={png ? 'Nombre del personaje…' : 'Texto…'} maxLength={140} value={p.caption}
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

/* ---------- Temática Plim Plim® ---------- */
function TabTematica({ site }) {
  const theme = site.data.theme;
  const [d, setD] = useState({ owner: theme.owner, website: theme.website, attribution: theme.attribution, credits: theme.credits });
  const [msg, flash] = useFlash();
  const [coverBusy, setCoverBusy] = useState(false);
  const coverInput = useRef(null);

  const saveTexts = async (e) => {
    e.preventDefault();
    try {
      await saveSettings(site, 'theme', d);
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
      await saveSettings(site, 'theme', { mascot: theme.mascot === id ? '' : id });
    } catch (er) {
      flash('❌ ' + er.message);
    }
  };

  return (
    <>
      <div className="card">
        <h3 className="adm-h">👧 Foto de Alma</h3>
        <div className="row wrap center">
          <div className="cover small">
            {site.data.cover ? <img src={photoUrl(site.data.cover)} alt="Portada" /> : <span className="cover-empty">Sin foto</span>}
          </div>
          <button className="btn btn-pink" onClick={() => coverInput.current.click()} disabled={coverBusy}>
            {coverBusy ? 'Subiendo…' : '📷 Cambiar foto de Alma'}
          </button>
          <input ref={coverInput} type="file" accept="image/*" hidden onChange={onCover} />
        </div>
      </div>

      <div className="card">
        <h3 className="adm-h">🎪 Plim Plim y sus amigos</h3>
        <p className="muted">
          Sube las imágenes oficiales de Plim Plim y sus amigos (PNG con fondo transparente). La marcada con ⭐ va al centro de cada
          tarjeta de invitación; las demás la acompañan y flotan en la portada.
        </p>
        <PhotoManager
          kind="theme"
          png
          emptyText="Aún no hay imágenes de Plim Plim."
          renderExtra={(p) => (
            <button className={`mascot-btn ${theme.mascot === p.id ? 'on' : ''}`} onClick={() => toggleMascot(p.id)}>
              {theme.mascot === p.id ? '⭐ Principal' : '☆ Usar como principal'}
            </button>
          )}
        />
      </div>

      <form className="card form" onSubmit={saveTexts}>
        <h3 className="adm-h">®️ Copyright y fuentes</h3>
        <p className="muted small">Se muestra en cada tarjeta de invitación y al pie de la página.</p>
        <div className="form-grid">
          <label>Titular de la marca (©)<input maxLength={120} value={d.owner} onChange={(e) => setD({ ...d, owner: e.target.value })} placeholder="Smilehood" /></label>
          <label>Sitio web oficial<input maxLength={200} value={d.website} onChange={(e) => setD({ ...d, website: e.target.value })} placeholder="https://…" /></label>
          <label className="full">Aviso de marca registrada<textarea rows={3} maxLength={800} value={d.attribution} onChange={(e) => setD({ ...d, attribution: e.target.value })} /></label>
          <label className="full">
            Créditos y fuentes de las imágenes (los links se vuelven clickeables)
            <textarea rows={3} maxLength={800} value={d.credits} onChange={(e) => setD({ ...d, credits: e.target.value })} placeholder="Ej: Imágenes oficiales de Plim Plim® tomadas de https://…" />
          </label>
        </div>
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
