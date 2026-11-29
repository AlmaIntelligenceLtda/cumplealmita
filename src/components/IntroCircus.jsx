import { useEffect, useRef, useState } from 'react';
import { createIntroScene } from '../three/introScene.js';
import { sfx } from '../lib/sfx.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TITLE_COLORS = ['#E63946', '#29B6F6', '#8E6CEF', '#7CC243', '#FF8C42', '#FF8FB1'];

export default function IntroCircus({ onEnter }) {
  const mount = useRef(null);
  const api = useRef(null);
  const [phase, setPhase] = useState('idle'); // idle | countdown | rush
  const [lights, setLights] = useState(0);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    api.current = createIntroScene(mount.current);
    return () => api.current.dispose();
  }, []);

  const start = async () => {
    if (phase !== 'idle') return;
    sfx.unlock();
    setPhase('countdown');
    for (let i = 1; i <= 3; i++) {
      setLights(i);
      sfx.beep(520, 0.2);
      await wait(700);
    }
    setLights(4);
    sfx.beep(1040, 0.5);
    setPhase('rush');
    sfx.engine(2.5);
    api.current.rush({
      onFlash: () => setFlash(true),
      onDone: () => {
        sfx.chime();
        setTimeout(onEnter, 450);
      },
    });
  };

  return (
    <div className="intro">
      <div ref={mount} className="intro-canvas" />

      <div className={`intro-ui ${phase !== 'idle' ? 'hide' : ''}`}>
        <p className="intro-kicker">¡Bienvenidos al circo de</p>
        <h1 className="intro-title">
          {[...'Alma Amelia'].map((ch, i) => (
            <span key={i} style={{ color: TITLE_COLORS[i % TITLE_COLORS.length], animationDelay: `${i * 0.08}s` }}>
              {ch === ' ' ? ' ' : ch}
            </span>
          ))}
        </h1>
        <p className="intro-sub">
          que cumple <span className="big2">2</span> añitos!
        </p>
        <button className="btn-enter" onClick={start}>
          🎪 ¡Entrar a la fiesta!
        </button>
      </div>

      {phase !== 'idle' && (
        <div className={`race-lights ${phase === 'rush' ? 'go' : ''}`}>
          <div className="lights-row">
            {[1, 2, 3].map((n) => (
              <span key={n} className={`light ${lights >= n ? 'on' : ''} ${lights === 4 ? 'green' : ''}`} />
            ))}
          </div>
          <div className="race-count">{lights === 4 ? '¡YA!' : 4 - lights}</div>
        </div>
      )}

      <div className={`flash ${flash ? 'on' : ''}`} />
      <button className="skip" onClick={onEnter}>
        Saltar intro ⏭
      </button>
    </div>
  );
}
