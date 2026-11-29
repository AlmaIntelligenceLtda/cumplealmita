import { useState } from 'react';
import { api, useAdmin, useApi } from '../lib/api.jsx';
import { sfx } from '../lib/sfx.js';

const EMPTY = { name: '', adults: 1, kids: 0, note: '' };

export default function Rsvp() {
  const { isAdmin } = useAdmin();
  const { data, setData, error } = useApi('rsvp');
  const list = data?.rsvp || [];
  const [form, setForm] = useState(EMPTY);
  const [sent, setSent] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSending(true);
    try {
      const { rsvp } = await api('rsvp', { method: 'POST', body: form });
      setData((d) => ({ rsvp: [...(d?.rsvp || []), rsvp] }));
      sfx.chime();
      setSent(rsvp.name);
      setForm(EMPTY);
    } catch (err) {
      alert(err.message);
    } finally {
      setSending(false);
    }
  };

  const remove = async (r) => {
    if (!confirm(`¿Quitar a ${r.name}?`)) return;
    try {
      await api(`rsvp?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' });
      setData((d) => ({ rsvp: d.rsvp.filter((x) => x.id !== r.id) }));
    } catch (err) {
      alert(err.message);
    }
  };

  const totals = list.reduce((t, r) => ({ adults: t.adults + r.adults, kids: t.kids + r.kids }), { adults: 0, kids: 0 });

  return (
    <section id="asistencia" className="section">
      <h2 className="section-title"><span>🙋</span> ¿Vienes al circo?</h2>

      {sent ? (
        <div className="card center">
          <p style={{ fontSize: 22, margin: 0 }}>🎉 ¡Gracias, <b>{sent}</b>! Te esperamos en la gran función.</p>
          <button className="btn btn-ghost" style={{ marginTop: 12 }} onClick={() => setSent('')}>Confirmar otra familia</button>
        </div>
      ) : (
        <form className="card form" onSubmit={submit}>
          <div className="form-grid four">
            <label className="span2">Familia / nombre<input value={form.name} maxLength={60} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Familia Pérez" /></label>
            <label>Adultos<input type="number" min="0" max="50" value={form.adults} onChange={(e) => setForm({ ...form, adults: e.target.value })} /></label>
            <label>Niños<input type="number" min="0" max="50" value={form.kids} onChange={(e) => setForm({ ...form, kids: e.target.value })} /></label>
            <label className="full">Comentario (alergias, etc.)<input value={form.note} maxLength={200} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
          </div>
          <div className="row center"><button className="btn btn-green" type="submit" disabled={sending}>{sending ? 'Enviando…' : '✅ Confirmar asistencia'}</button></div>
        </form>
      )}

      {!data && error && <p className="center muted">No se pudo cargar: {error}</p>}
      <div className="totals">
        <div className="tot c0"><b>{list.length}</b><span>familias</span></div>
        <div className="tot c1"><b>{totals.adults}</b><span>adultos</span></div>
        <div className="tot c2"><b>{totals.kids}</b><span>niños</span></div>
        <div className="tot c3"><b>{totals.adults + totals.kids}</b><span>en total</span></div>
      </div>

      {isAdmin && list.length > 0 && (
        <ul className="rsvp-list">
          {list.map((r) => (
            <li key={r.id}>
              <b>{r.name}</b>
              <span>👨‍👩 {r.adults} · 🧒 {r.kids}</span>
              {r.note && <em>{r.note}</em>}
              <button className="del" onClick={() => remove(r)}>✕</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
