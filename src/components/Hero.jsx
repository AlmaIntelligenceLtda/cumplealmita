import { useRef, useState } from 'react';
import { compressImage } from '../lib/storage.js';
import { api, photoUrl, useAdmin } from '../lib/api.jsx';

const COLORS = ['#E63946', '#29B6F6', '#8E6CEF', '#7CC243', '#FF8C42', '#FF8FB1'];
const BALLOONS = ['#E63946', '#FFD60A', '#29B6F6', '#7CC243', '#8E6CEF', '#FF8FB1'];

export default function Hero({ cover, onChanged }) {
  const { isAdmin } = useAdmin();
  const [busy, setBusy] = useState(false);
  const input = useRef(null);

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setBusy(true);
    try {
      await api('event', { method: 'POST', body: { dataUrl: await compressImage(f, 800, 0.82) } });
      await onChanged();
    } catch (err) {
      alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <header id="inicio" className="hero">
      <div className="bunting" aria-hidden>
        {Array.from({ length: 18 }).map((_, i) => (
          <span key={i} style={{ borderTopColor: BALLOONS[i % BALLOONS.length] }} />
        ))}
      </div>

      <div className="hero-balloons left" aria-hidden>
        {BALLOONS.slice(0, 3).map((c, i) => <i key={c} style={{ '--c': c, '--d': `${i * 0.6}s` }} />)}
      </div>
      <div className="hero-balloons right" aria-hidden>
        {BALLOONS.slice(3).map((c, i) => <i key={c} style={{ '--c': c, '--d': `${i * 0.5 + 0.3}s` }} />)}
      </div>

      <button
        className="cover"
        onClick={() => isAdmin && input.current.click()}
        style={{ cursor: isAdmin ? 'pointer' : 'default' }}
        title={isAdmin ? 'Cambiar foto de Alma' : 'Alma Amelia'}
      >
        {cover ? (
          <img src={photoUrl(cover)} alt="Alma Amelia" />
        ) : (
          <span className="cover-empty">{isAdmin ? <>📷<br />Sube una foto<br />de Alma</> : <span style={{ fontSize: 80 }}>🎪</span>}</span>
        )}
        {isAdmin && <span className="cover-edit">{busy ? '⏳' : '✏️'}</span>}
      </button>
      <input ref={input} type="file" accept="image/*" hidden onChange={onFile} />

      <p className="hero-kicker">¡Bienvenidos al circo de colores de</p>
      <h1 className="hero-name">
        {[...'Alma Amelia'].map((ch, i) => (
          <span key={i} style={{ color: COLORS[i % COLORS.length], animationDelay: `${i * 0.1}s` }}>
            {ch === ' ' ? ' ' : ch}
          </span>
        ))}
      </h1>
      <p className="hero-last">Ibarra Castillo</p>
      <div className="hero-age">
        <span className="age-num">2</span>
        <span className="age-txt">¡añitos!</span>
      </div>
    </header>
  );
}
