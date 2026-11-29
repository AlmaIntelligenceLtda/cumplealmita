import { useEffect, useRef, useState } from 'react';
import { ACTIONS, CHARACTERS, createStage, exportCharacterGLB } from '../three/characters.js';
import { downloadBlob, downloadDataUrl } from '../lib/storage.js';
import { sfx } from '../lib/sfx.js';

export default function Characters() {
  const mount = useRef(null);
  const api = useRef(null);
  const [sel, setSel] = useState('all');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api.current = createStage(mount.current, { onSelect: setSel });
    return () => api.current.dispose();
  }, []);

  const play = (name) => {
    sfx.pop();
    api.current.play(sel, name);
  };

  const download = async (c) => {
    setBusy(c.id);
    try {
      const blob = await exportCharacterGLB(c.id);
      downloadBlob(blob, `${c.id}-circo-de-colores.glb`);
    } catch (e) {
      alert('No se pudo exportar: ' + e.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <section id="amigos" className="section">
      <h2 className="section-title"><span>🎭</span> Los amigos del circo</h2>
      <p className="center muted">
        Toca a un personaje para que te salude, elige una acción, gira el escenario con el dedo y ¡saca una foto!
      </p>

      <div className="stage-wrap">
        <div ref={mount} className="stage" />
        <div className="stage-tent" aria-hidden />
      </div>

      <div className="chips">
        <button className={`chip ${sel === 'all' ? 'on' : ''}`} onClick={() => setSel('all')}>⭐ Todos</button>
        {CHARACTERS.map((c) => (
          <button
            key={c.id}
            className={`chip ${sel === c.id ? 'on' : ''}`}
            style={{ '--c': c.color }}
            onClick={() => setSel(c.id)}
          >
            {c.emoji} {c.name}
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
        <button className="action photo" onClick={() => downloadDataUrl(api.current.snapshot(), 'amigos-del-circo.png')}>
          <span>📸</span>Foto PNG
        </button>
      </div>

      <div className="char-cards">
        {CHARACTERS.map((c) => (
          <div key={c.id} className="char-card" style={{ '--c': c.color }}>
            <div className="char-emoji">{c.emoji}</div>
            <b>{c.name}</b>
            <span>{c.kind}</span>
            <button className="btn btn-small" disabled={busy === c.id} onClick={() => download(c)}>
              {busy === c.id ? 'Preparando…' : '⬇️ Descargar 3D (.glb)'}
            </button>
          </div>
        ))}
      </div>

      <details className="card help">
        <summary>¿Cómo uso los personajes descargados? 🤔</summary>
        <p>
          Cada archivo <b>.glb</b> es un modelo 3D con esqueleto simple (<code>Body</code>, <code>Head</code>,{' '}
          <code>ArmL</code>, <code>ArmR</code>, <code>LegL</code>, <code>LegR</code>) y con las animaciones incluidas:{' '}
          <i>{ACTIONS.map((a) => a.name).join(', ')}</i>.
        </p>
        <ul>
          <li><b>Ver al tiro:</b> arrástralo a <a className="link" href="https://gltf-viewer.donmccurdy.com/" target="_blank" rel="noreferrer">gltf-viewer</a> y elige la animación.</li>
          <li><b>Blender:</b> Archivo → Importar → glTF 2.0. Las acciones aparecen en el editor de acciones (NLA) y puedes crear nuevas moviendo los brazos, cabeza, etc.</li>
          <li><b>Web / apps:</b> funciona con three.js, &lt;model-viewer&gt;, Unity, Godot y PowerPoint 3D.</li>
          <li><b>Foto PNG:</b> sale con fondo transparente, ideal para invitaciones o stickers.</li>
        </ul>
      </details>
    </section>
  );
}
