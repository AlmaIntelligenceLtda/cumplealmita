import { useCallback, useEffect, useState } from 'react';
import { photoUrl, useApi } from '../lib/api.jsx';

const TILT = [-3, 2, -1.5, 3, -2.5, 1.5];
const TAPE = ['#FFD60A', '#29B6F6', '#FF8FB1', '#7CC243', '#8E6CEF'];

export default function Gallery() {
  const { data, error } = useApi('photos?kind=gallery');
  const photos = data?.photos || [];
  const [open, setOpen] = useState(-1);

  return (
    <section id="fotos" className="section">
      <h2 className="section-title"><span>📸</span> Álbum de fotos</h2>

      {!data ? (
        <p className="center muted">{error ? `No se pudieron cargar las fotos: ${error}` : 'Cargando fotos…'}</p>
      ) : photos.length === 0 ? (
        <p className="center muted">¡Muy pronto subiremos fotos de Alma y de la fiesta! 📸🎈</p>
      ) : (
        <div className="polaroids">
          {photos.map((p, i) => (
            <figure key={p.id} className="polaroid" style={{ '--tilt': `${TILT[i % TILT.length]}deg`, '--tape': TAPE[i % TAPE.length] }}>
              <img src={photoUrl(p.id)} alt={p.caption || 'Foto del cumple'} loading="lazy" onClick={() => setOpen(i)} />
              <p className="caption">{p.caption || ' '}</p>
            </figure>
          ))}
        </div>
      )}

      {open >= 0 && photos[open] && <Lightbox photos={photos} index={open} setIndex={setOpen} />}
    </section>
  );
}

function Lightbox({ photos, index, setIndex }) {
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
        <img src={photoUrl(p.id)} alt={p.caption} onContextMenu={(e) => e.preventDefault()} />
        {p.caption && <p className="lb-cap">{p.caption}</p>}
        {photos.length > 1 && (
          <div className="row center">
            <button className="btn btn-small" onClick={() => go(-1)}>◀</button>
            <span className="lb-count">{index + 1} / {photos.length}</span>
            <button className="btn btn-small" onClick={() => go(1)}>▶</button>
          </div>
        )}
      </div>
      <button className="lb-close" onClick={() => setIndex(-1)}>✕</button>
    </div>
  );
}
