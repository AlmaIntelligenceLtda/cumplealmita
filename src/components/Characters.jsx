import { useEffect, useRef, useState } from 'react';
import { ACTIONS, CHARACTERS, createStage } from '../three/characters.js';
import { sfx } from '../lib/sfx.js';

export default function Characters() {
  const mount = useRef(null);
  const api = useRef(null);
  const [sel, setSel] = useState('all');

  useEffect(() => {
    api.current = createStage(mount.current, { onSelect: setSel });
    return () => api.current.dispose();
  }, []);

  const play = (name) => {
    sfx.pop();
    api.current.play(sel, name);
  };

  return (
    <section id="amigos" className="section">
      <h2 className="section-title"><span>🎭</span> Los amigos del circo</h2>
      <p className="center muted">Toca a un personaje para que te salude, elige una acción y gira el escenario con el dedo.</p>

      <div className="stage-wrap">
        <div ref={mount} className="stage" />
        <div className="stage-tent" aria-hidden />
      </div>

      <div className="chips">
        <button className={`chip ${sel === 'all' ? 'on' : ''}`} onClick={() => setSel('all')}>⭐ Todos</button>
        {CHARACTERS.map((c) => (
          <button key={c.id} className={`chip ${sel === c.id ? 'on' : ''}`} style={{ '--c': c.color }} onClick={() => setSel(c.id)}>
            {c.emoji} {c.name} <small>{c.kind}</small>
          </button>
        ))}
      </div>

      <div className="actions">
        {ACTIONS.map((a) => (
          <button key={a.name} className="action" onClick={() => play(a.name)}>
            <span>{a.emoji}</span>
            {a.name}
          </button>
        ))}
      </div>
    </section>
  );
}
