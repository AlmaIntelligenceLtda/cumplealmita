import { useEffect, useMemo, useState } from 'react';

const COLORS = ['#E63946', '#FFD60A', '#29B6F6', '#7CC243', '#8E6CEF', '#FF8FB1', '#FF8C42'];

export default function Confetti({ count = 90 }) {
  const [alive, setAlive] = useState(true);
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.2,
        dur: 2.6 + Math.random() * 2.4,
        size: 6 + Math.random() * 8,
        color: COLORS[i % COLORS.length],
        round: Math.random() > 0.6,
        drift: (Math.random() - 0.5) * 160,
      })),
    [count]
  );
  useEffect(() => {
    const t = setTimeout(() => setAlive(false), 6500);
    return () => clearTimeout(t);
  }, []);
  if (!alive) return null;
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((p, i) => (
        <i
          key={i}
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.round ? p.size : p.size * 1.6,
            background: p.color,
            borderRadius: p.round ? '50%' : 2,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.dur}s`,
            '--drift': `${p.drift}px`,
          }}
        />
      ))}
    </div>
  );
}
