import { photoUrl, useApi } from '../lib/api.jsx';

const COLORS = ['#E63946', '#29B6F6', '#8E6CEF', '#7CC243', '#FF8C42', '#FF8FB1'];
const BALLOONS = ['#E63946', '#FFD60A', '#29B6F6', '#7CC243', '#8E6CEF', '#FF8FB1'];

export default function Hero({ cover, mascotId }) {
  const theme = useApi('photos?kind=theme', { refreshMs: 60000 });
  const stickers = theme.data?.photos || [];
  const mascot = stickers.find((p) => p.id === mascotId) || stickers[0];
  const friends = stickers.filter((p) => p.id !== mascot?.id).slice(0, 6);

  return (
    <header id="inicio" className="hero">
      <div className="bunting" aria-hidden>
        {Array.from({ length: 18 }).map((_, i) => (
          <span key={i} style={{ borderTopColor: BALLOONS[i % BALLOONS.length] }} />
        ))}
      </div>

      {stickers.length === 0 && (
        <>
          <div className="hero-balloons left" aria-hidden>
            {BALLOONS.slice(0, 3).map((c, i) => <i key={c} style={{ '--c': c, '--d': `${i * 0.6}s` }} />)}
          </div>
          <div className="hero-balloons right" aria-hidden>
            {BALLOONS.slice(3).map((c, i) => <i key={c} style={{ '--c': c, '--d': `${i * 0.5 + 0.3}s` }} />)}
          </div>
        </>
      )}

      <div className="hero-main">
        <div className="hero-friends">
          {friends.map((p, i) => (
            <img key={p.id} src={photoUrl(p.id)} alt={p.caption || 'Amigo de Plim Plim'} style={{ animationDelay: `${i * 0.5}s` }} />
          ))}
        </div>

        <div className="hero-center">
          <div className="cover">
            {cover ? <img src={photoUrl(cover)} alt="Alma Amelia" /> : <span className="cover-empty"><span style={{ fontSize: 80 }}>🎪</span></span>}
          </div>
          <p className="badge-theme">🎪 Fiesta temática Plim Plim®</p>
          <p className="hero-kicker">¡Te invitamos al cumpleaños de</p>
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
        </div>

        <div className="hero-host">
          {mascot && (
            <>
              <p className="hero-speech">¡Bienvenidos al cumpleaños de Alma! 🎉</p>
              <img src={photoUrl(mascot.id)} alt={mascot.caption || 'Plim Plim'} />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
