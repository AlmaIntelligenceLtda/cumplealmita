import { useState } from 'react';
import { api, useAdmin, useApi } from '../lib/api.jsx';
import { sfx } from '../lib/sfx.js';

const COLORS = ['#FFD60A', '#29B6F6', '#FF8FB1', '#7CC243', '#8E6CEF', '#FF8C42'];
const STICKERS = ['🎈', '🎂', '🎁', '🌈', '⭐', '🦄', '🧸', '💖', '🎪', '🍭'];

export default function Guestbook() {
  const { isAdmin } = useAdmin();
  const { data, setData, error } = useApi('messages');
  const msgs = data?.messages || [];
  const [form, setForm] = useState({ name: '', text: '', color: COLORS[0], sticker: STICKERS[0] });
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.text.trim()) return;
    setSending(true);
    try {
      const { message } = await api('messages', { method: 'POST', body: form });
      setData((d) => ({ messages: [message, ...(d?.messages || [])] }));
      sfx.chime();
      setForm({ ...form, text: '' });
    } catch (err) {
      alert(err.message);
    } finally {
      setSending(false);
    }
  };

  const remove = async (id) => {
    if (!confirm('¿Borrar este saludo?')) return;
    try {
      await api(`messages?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      setData((d) => ({ messages: d.messages.filter((m) => m.id !== id) }));
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <section id="saludos" className="section">
      <h2 className="section-title"><span>💌</span> Saludos para Alma</h2>

      <form className="card form" onSubmit={submit}>
        <div className="form-grid">
          <label>Tu nombre<input value={form.name} maxLength={40} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Tía Pepa" /></label>
          <label>
            Color
            <div className="swatches">
              {COLORS.map((c) => (
                <button type="button" key={c} className={`sw ${form.color === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setForm({ ...form, color: c })} />
              ))}
            </div>
          </label>
          <label className="full">
            Sticker
            <div className="stickers">
              {STICKERS.map((s) => (
                <button type="button" key={s} className={`st ${form.sticker === s ? 'on' : ''}`} onClick={() => setForm({ ...form, sticker: s })}>{s}</button>
              ))}
            </div>
          </label>
          <label className="full">Mensaje<textarea rows={3} maxLength={400} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="¡Feliz cumple, Alma! 🎉" /></label>
        </div>
        <div className="row center"><button className="btn btn-pink" type="submit" disabled={sending}>{sending ? 'Enviando…' : '💌 Dejar saludo'}</button></div>
      </form>

      {!data && <p className="center muted">{error ? `No se pudieron cargar: ${error}` : 'Cargando saludos…'}</p>}
      <div className="notes">
        {msgs.map((m, i) => (
          <div key={m.id} className="note" style={{ '--c': m.color, '--tilt': `${(i % 5) - 2}deg` }}>
            <span className="note-st">{m.sticker}</span>
            <p>{m.text}</p>
            <b>— {m.name}</b>
            {isAdmin && <button className="del" onClick={() => remove(m.id)}>✕</button>}
          </div>
        ))}
      </div>
    </section>
  );
}
