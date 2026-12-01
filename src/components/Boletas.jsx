import { useEffect, useRef, useState } from 'react';
import { api, privateFileUrl } from '../lib/api.jsx';
import { compressImage } from '../lib/storage.js';
import { CAT, clp, costOf, toNum } from './ComprasPanel.jsx';

/* ---------- Boletas de las compras (privadas: solo el organizador) ---------- */

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const readDataUrl = (file) =>
  new Promise((ok, ko) => {
    const fr = new FileReader();
    fr.onload = () => ok(fr.result);
    fr.onerror = ko;
    fr.readAsDataURL(file);
  });

/** Miniatura de una boleta (se descarga con el PIN; toca para verla completa). */
function ReceiptFile({ id, mime, big = false }) {
  const [url, setUrl] = useState('');
  const [err, setErr] = useState(false);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    let u = '';
    privateFileUrl(id)
      .then((x) => {
        u = x;
        if (alive) setUrl(x);
        else URL.revokeObjectURL(x);
      })
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [id]);

  if (!id) return <div className="rc-thumb empty">🧾<small>Sin archivo</small></div>;
  if (err) return <div className="rc-thumb empty">⚠️</div>;
  if (!url) return <div className="rc-thumb empty">⏳</div>;
  return (
    <a className={`rc-thumb ${big ? 'big' : ''}`} href={url} target="_blank" rel="noreferrer" title="Ver boleta completa">
      {mime === 'application/pdf' ? <span className="rc-pdf">📄<small>PDF</small></span> : <img src={url} alt="Boleta" />}
    </a>
  );
}

export default function ReceiptsView({ rec, items, onItemsChanged, flash }) {
  const [editing, setEditing] = useState(null);
  const receipts = rec.data?.receipts || [];
  const byId = Object.fromEntries(items.map((it) => [it.id, it]));
  const estOf = (ids) => (ids || []).reduce((a, id) => a + (byId[id] ? costOf(byId[id]).total : 0), 0);
  const realSpent = receipts.reduce((a, r) => a + (r.total || 0), 0);
  const withItems = receipts.filter((r) => r.item_ids?.length);
  const linkedReal = withItems.reduce((a, r) => a + (r.total || 0), 0);
  const linkedEst = withItems.reduce((a, r) => a + estOf(r.item_ids), 0);

  const remove = async (r) => {
    if (!confirm(`¿Eliminar la boleta${r.store ? ` de ${r.store}` : ''} por ${clp(r.total)}? También se borra la foto.`)) return;
    try {
      rec.setData(await api(`receipts?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' }));
      flash('🗑️ Boleta eliminada');
    } catch (e) {
      flash('❌ ' + e.message);
    }
  };

  if (editing) {
    return (
      <ReceiptEditor
        initial={editing}
        items={items}
        onCancel={() => setEditing(null)}
        onSaved={async (d, marked) => {
          rec.setData(d);
          setEditing(null);
          flash('✅ Boleta guardada');
          if (marked) onItemsChanged(await api('purchases'));
        }}
      />
    );
  }

  return (
    <div className="card">
      <h3 className="adm-h">🧾 Boletas</h3>
      <p className="muted small">
        Sácale una foto a cada boleta (o sube el PDF de la boleta electrónica), anota el monto y marca qué compraste con ella.
        Solo tú las puedes ver.
      </p>
      <div className="row center">
        <button className="btn btn-green" onClick={() => setEditing({})}>📷 Subir boleta</button>
      </div>

      {receipts.length > 0 && (
        <p className="center">
          Total en boletas: <b>{clp(realSpent)}</b>
          {linkedEst > 0 && (
            <span className="muted small">
              {' '}· los ítems con boleta se estimaron en {clp(linkedEst)} y costaron {clp(linkedReal)} ({linkedReal - linkedEst >= 0 ? '+' : ''}{clp(linkedReal - linkedEst)})
            </span>
          )}
        </p>
      )}
      {!rec.data && <p className="muted center">{rec.error || 'Cargando…'}</p>}
      {rec.data && receipts.length === 0 && <p className="muted center">Aún no hay boletas.</p>}

      <div className="rc-list">
        {receipts.map((r) => {
          const its = (r.item_ids || []).map((id) => byId[id]).filter(Boolean);
          const est = estOf(r.item_ids);
          return (
            <div key={r.id} className="rc-card">
              <ReceiptFile id={r.photo_id} mime={r.mime} />
              <div className="rc-info">
                <b className="rc-total">{clp(r.total)}</b>
                <span>
                  {r.store || 'Sin tienda'}
                  {r.date && ` · ${new Date(`${r.date}T12:00`).toLocaleDateString('es-CL', { day: 'numeric', month: 'short' })}`}
                </span>
                {its.length > 0 && <small className="muted">🛒 {its.map((it) => it.name).join(', ')}</small>}
                {est > 0 && (
                  <small className={r.total > est ? 'warn' : 'muted'}>
                    Estimado {clp(est)} → {r.total > est ? `${clp(r.total - est)} más caro` : r.total < est ? `ahorraste ${clp(est - r.total)}` : 'justo lo estimado'}
                  </small>
                )}
                {r.note && <small>📝 {r.note}</small>}
              </div>
              <div className="rc-btns">
                <button className="btn btn-small btn-ghost" onClick={() => setEditing(r)}>✏️</button>
                <button className="btn btn-small btn-ghost danger" onClick={() => remove(r)}>🗑️</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ReceiptEditor({ initial, items, onSaved, onCancel }) {
  const isNew = !initial.id;
  const [f, setF] = useState(() => ({ store: '', date: today(), note: '', item_ids: [], ...initial, total: initial.total ?? '' }));
  const [file, setFile] = useState(null); // { dataUrl, mime, name }
  const [markBought, setMarkBought] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const input = useRef(null);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const sel = new Set(f.item_ids);
  const toggleItem = (id) => set({ item_ids: sel.has(id) ? f.item_ids.filter((x) => x !== id) : [...f.item_ids, id] });
  const est = items.filter((it) => sel.has(it.id)).reduce((a, it) => a + costOf(it).total, 0);
  const total = toNum(f.total);
  // Primero los pendientes; los ya comprados al final
  const [order] = useState(() => [...items].sort((a, b) => Number(sel.has(b.id)) - Number(sel.has(a.id)) || Number(a.bought) - Number(b.bought)));

  const pick = async (e) => {
    const fl = e.target.files?.[0];
    e.target.value = '';
    if (!fl) return;
    setErr('');
    try {
      if (fl.type === 'application/pdf') {
        if (fl.size > 3e6) throw new Error('El PDF pesa más de 3 MB. Prueba con una captura de pantalla de la boleta.');
        setFile({ dataUrl: await readDataUrl(fl), mime: fl.type, name: fl.name });
      } else if (fl.type.startsWith('image/')) {
        setFile({ dataUrl: await compressImage(fl, { max: 1800, quality: 0.82 }), mime: 'image/jpeg', name: fl.name });
      } else {
        throw new Error('Sube una foto o un PDF');
      }
    } catch (er) {
      setErr(er.message || 'No se pudo leer el archivo');
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (isNew && !file && !confirm('No adjuntaste foto de la boleta. ¿Guardar solo el monto?')) return;
    setBusy(true);
    setErr('');
    try {
      const marked = markBought && f.item_ids.length > 0;
      const d = await api('receipts', { method: isNew ? 'POST' : 'PUT', body: { ...f, dataUrl: file?.dataUrl, markBought: marked } });
      await onSaved(d, marked);
    } catch (er) {
      setErr(er.message);
      setBusy(false);
    }
  };

  return (
    <form className="card form family-editor" onSubmit={save}>
      <h3 className="adm-h">{isNew ? '📷 Nueva boleta' : '✏️ Editar boleta'}</h3>

      <div className="rc-upload">
        {file ? (
          file.mime === 'application/pdf' ? (
            <div className="rc-thumb big">📄<small>{file.name}</small></div>
          ) : (
            <img className="rc-preview" src={file.dataUrl} alt="Boleta" />
          )
        ) : initial.photo_id ? (
          <ReceiptFile id={initial.photo_id} mime={initial.mime} big />
        ) : null}
        <button type="button" className="btn btn-blue" onClick={() => input.current.click()}>
          {file || initial.photo_id ? '🔁 Cambiar foto / PDF' : '📷 Foto o PDF de la boleta'}
        </button>
        <input ref={input} type="file" accept="image/*,application/pdf" hidden onChange={pick} />
      </div>

      <div className="form-grid">
        <label>Monto total pagado ($)<input inputMode="numeric" value={f.total} onChange={(e) => set({ total: e.target.value.replace(/\D/g, '') })} placeholder="Ej: 45990" /></label>
        <label>Tienda<input maxLength={80} value={f.store} onChange={(e) => set({ store: e.target.value })} placeholder="Líder, Jumbo, feria…" /></label>
        <label>Fecha<input type="date" value={f.date || ''} onChange={(e) => set({ date: e.target.value })} /></label>
        <label>Nota<input maxLength={400} value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="Opcional" /></label>
      </div>

      {items.length > 0 && (
        <>
          <h4 className="members-title">¿Qué compraste con esta boleta?</h4>
          <div className="rc-items">
            {order.map((it) => (
              <label key={it.id} className={`shop-line ${sel.has(it.id) ? 'sel' : ''}`}>
                <input type="checkbox" checked={sel.has(it.id)} onChange={() => toggleItem(it.id)} />
                <span className="shop-name">
                  {CAT[it.category]?.ico} {it.name} {it.bought && <small className="muted">· ya comprado</small>}
                </span>
                <span className="money-sub muted">{clp(costOf(it).total)}</span>
              </label>
            ))}
          </div>
          {f.item_ids.length > 0 && (
            <>
              <p className="small center">
                Estimado de lo marcado: <b>{clp(est)}</b>
                {total > 0 && est > 0 && (
                  <> · diferencia <b className={total > est ? 'warn' : ''}>{total - est >= 0 ? '+' : ''}{clp(total - est)}</b></>
                )}
              </p>
              <label className="rc-mark">
                <input type="checkbox" checked={markBought} onChange={(e) => setMarkBought(e.target.checked)} /> Marcar estos ítems como comprados
              </label>
            </>
          )}
        </>
      )}

      {err && <p className="err center">{err}</p>}
      <div className="row center">
        <button className="btn btn-green" disabled={busy}>{busy ? 'Guardando…' : '💾 Guardar boleta'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancelar</button>
      </div>
    </form>
  );
}
