import { useCallback, useEffect, useRef, useState } from 'react';
import { compressImage } from '../lib/storage.js';
import { api, photoUrl, useAdmin, useApi } from '../lib/api.jsx';

const TILT = [-3, 2, -1.5, 3, -2.5, 1.5];
const TAPE = ['#FFD60A', '#29B6F6', '#FF8FB1', '#7CC243', '#8E6CEF'];

export default function Gallery() {
  const { isAdmin } = useAdmin();
  const { data, setData, error } = useApi('photos');
  const photos = data?.photos || [];
  const [busy, setBusy] = useState(0);
  const [open, setOpen] = useState(-1);
  const [drag, setDrag] = useState(false);
  const input = useRef(null);

  const addFiles = async (files) => {
    const list = [...files].filter((f) => f.type.startsWith('image/'));
    setBusy(list.length);
    for (const f of list) {
      try {
        const { photo } = await api('photos', { method: 'POST', body: { dataUrl: await compressImage(f) } });
        setData((d) => ({ photos: [photo, ...(d?.photos || [])] }));
      } catch (e) {
        alert(`No se pudo subir "${f.name}": ${e.message}`);
      }
      setBusy((b) => b - 1);
    }
    setBusy(0);
  };

  const remove = async (id) => {
    if (!confirm('¿Borrar esta foto para todos?')) return;
    try {
      await api(`photos?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      setData((d) => ({ photos: d.photos.filter((x) => x.id !== id) }));
      setOpen(-1);
    } catch (e) {
      alert(e.message);
    }
  };

  const saveCaption = async (id, caption) => {
    try {
      await api('photos', { method: 'PATCH', body: { id, caption } });
    } catch (e) {
      alert(e.message);
    }
  };
  const setCaptionLocal = (id, caption) =>
    setData((d) => ({ photos: d.photos.map((x) => (x.id === id ? { ...x, caption } : x)) }));

  return (
    <section id="fotos" className="section">
      <h2 className="section-title"><span>📸</span> Álbum de fotos</h2>

      <div
        className={`dropzone ${drag ? 'drag' : ''}`}
        onClick={() => !busy && input.current.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
      >
        <div className="dz-ico">{busy ? '⏳' : '🖼️'}</div>
        <b>{busy ? `Subiendo… quedan ${busy}` : 'Toca aquí o arrastra fotos'}</b>
        <span>¡Todos los invitados verán las fotos que subas!</span>
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
      </div>

      {!data ? (
        <p className="center muted">{error ? `No se pudieron cargar las fotos: ${error}` : 'Cargando fotos…'}</p>
      ) : photos.length === 0 ? (
        <p className="center muted">Aún no hay fotos. ¡Sube la primera! 🎈</p>
      ) : (
        <div className="polaroids">
          {photos.map((p, i) => (
            <figure key={p.id} className="polaroid" style={{ '--tilt': `${TILT[i % TILT.length]}deg`, '--tape': TAPE[i % TAPE.length] }}>
              <img src={photoUrl(p.id)} alt={p.caption || 'Foto del cumple'} loading="lazy" onClick={() => setOpen(i)} />
              {isAdmin ? (
                <input
                  className="caption"
                  placeholder="Escribe algo…"
                  value={p.caption}
                  maxLength={140}
                  onChange={(e) => setCaptionLocal(p.id, e.target.value)}
                  onBlur={(e) => saveCaption(p.id, e.target.value)}
                />
              ) : (
                <p className="caption">{p.caption || ' '}</p>
              )}
              {isAdmin && <button className="del" title="Borrar" onClick={() => remove(p.id)}>✕</button>}
            </figure>
          ))}
        </div>
      )}

      {open >= 0 && photos[open] && (
        <Lightbox photos={photos} index={open} setIndex={setOpen} onDelete={isAdmin ? remove : null} />
      )}
    </section>
  );
}

function Lightbox({ photos, index, setIndex, onDelete }) {
  const p = photos[index];
  const go = useCallback((d) => setIndex((i) => (i + d + photos.length) % photos.length), [photos.length, setIndex]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setIndex(-1);
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, setIndex]);

  return (
    <div className="lightbox" onClick={() => setIndex(-1)}>
      <div className="lb-inner" onClick={(e) => e.stopPropagation()}>
        <img src={photoUrl(p.id)} alt={p.caption} />
        {p.caption && <p className="lb-cap">{p.caption}</p>}
        <div className="row center wrap">
          <button className="btn btn-small" onClick={() => go(-1)}>◀</button>
          <a className="btn btn-small btn-blue" href={photoUrl(p.id, true)} style={{ textDecoration: 'none' }}>⬇️ Descargar</a>
          {onDelete && <button className="btn btn-small btn-ghost" onClick={() => onDelete(p.id)}>🗑️ Borrar</button>}
          <button className="btn btn-small" onClick={() => go(1)}>▶</button>
        </div>
      </div>
      <button className="lb-close" onClick={() => setIndex(-1)}>✕</button>
    </div>
  );
}
