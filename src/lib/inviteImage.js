// Dibuja la tarjeta de invitación (imagen para WhatsApp) en un <canvas>, con la foto de Alma.
import { photoUrl } from './api.jsx';
import { dateLabel } from './guest.js';

const W = 1080;
const H = 1350;
const FONT = "'Fredoka', 'Baloo 2', system-ui, sans-serif";
const C = {
  red: '#E63946', blue: '#29B6F6', yellow: '#FFD60A', green: '#7CC243', purple: '#8E6CEF',
  pink: '#FF8FB1', orange: '#FF8C42', ink: '#2B1D52', cream: '#FFF6E3', soft: '#6B5B95',
};
const NAME_COLORS = [C.red, C.blue, C.purple, C.green, null, C.pink, C.red, C.blue, C.purple, C.green, C.orange];
const DOTS = ['#FFD0D6', '#FFE89A', '#CDEBF2'];

const loadImg = (src) =>
  new Promise((resolve) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });

/** Carga fuentes y la foto de Alma (llamar una vez antes de dibujar). */
export async function loadInviteAssets(coverId) {
  await Promise.all(['400', '600', '700'].map((w) => document.fonts.load(`${w} 60px Fredoka`).catch(() => {})));
  const photo = coverId ? await loadImg(photoUrl(coverId)) : null;
  return { photo };
}

const font = (weight, size) => `${weight} ${size}px ${FONT}`;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Texto "inflado": contorno blanco grueso + sombra suave, como letras de globo. */
function bubbleText(ctx, str, x, y, fill, { stroke = '#fff', lw = 14, shadow = 'rgba(43,29,82,0.18)', off = 10 } = {}) {
  ctx.lineJoin = 'round';
  ctx.fillStyle = shadow;
  ctx.fillText(str, x, y + off);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.strokeText(str, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}

function balloon(ctx, x, y, r, color, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // hilo
  ctx.strokeStyle = 'rgba(43,29,82,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, r * 1.2);
  ctx.bezierCurveTo(-r * 0.4, r * 1.8, r * 0.4, r * 2.3, -r * 0.1, r * 3);
  ctx.stroke();
  // globo
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-r * 0.15, r * 1.18);
  ctx.lineTo(r * 0.15, r * 1.18);
  ctx.lineTo(0, r * 1.32);
  ctx.closePath();
  ctx.fill();
  // brillo
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.38, -r * 0.45, r * 0.18, r * 0.32, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function star(ctx, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function bunting(ctx) {
  const colors = [C.red, C.yellow, C.blue, C.green, C.purple, C.pink, C.orange];
  const n = 14;
  const step = W / n;
  ctx.strokeStyle = 'rgba(43,29,82,0.3)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.quadraticCurveTo(W / 2, 58, W, 18);
  ctx.stroke();
  for (let i = 0; i < n; i++) {
    const x = i * step + step / 2;
    const t = x / W;
    const y = 18 + 4 * t * (1 - t) * 40 - 2;
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.moveTo(x - step * 0.4, y);
    ctx.lineTo(x + step * 0.4, y);
    ctx.lineTo(x, y + 56);
    ctx.closePath();
    ctx.fill();
  }
}

function photoFrame(ctx, photo, cx, cy, r) {
  // aro arcoíris
  const ring = [C.red, C.orange, C.yellow, C.green, C.blue, C.purple, C.pink];
  const seg = (Math.PI * 2) / (ring.length * 3);
  ctx.lineWidth = 26;
  for (let i = 0; i < ring.length * 3; i++) {
    ctx.strokeStyle = ring[i % ring.length];
    ctx.beginPath();
    ctx.arc(cx, cy, r + 32, i * seg, (i + 1) * seg + 0.01);
    ctx.stroke();
  }
  // sombra + borde blanco
  ctx.save();
  ctx.shadowColor = 'rgba(43,29,82,0.25)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // foto recortada en círculo (tipo "cover")
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (photo) {
    const s = Math.max((2 * r) / photo.naturalWidth, (2 * r) / photo.naturalHeight);
    const w = photo.naturalWidth * s;
    const h = photo.naturalHeight * s;
    ctx.drawImage(photo, cx - w / 2, cy - h / 2.4, w, h); // un poco hacia arriba: mejor encuadre de la cara
  } else {
    ctx.fillStyle = '#FFE9F0';
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    ctx.font = font(400, r);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🎂', cx, cy + 10);
  }
  ctx.restore();
}

/**
 * Dibuja la invitación y devuelve el canvas.
 * @param {{photo: HTMLImageElement|null}} assets  de loadInviteAssets()
 * @param {object} ev  datos del evento (date, time, place, address)
 * @param {string} [to]  destinatario ("Familia Pérez", "Tía Carla"…)
 */
export function drawInvite(assets, ev, to = '') {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Fondo crema con lunares pastel
  ctx.fillStyle = C.cream;
  ctx.fillRect(0, 0, W, H);
  let k = 0;
  for (let y = 40; y < H; y += 92) {
    for (let x = (y / 92) % 2 ? 46 : 92; x < W; x += 92) {
      ctx.fillStyle = DOTS[k++ % DOTS.length];
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  bunting(ctx);

  // Destinatario
  let y = 150;
  if (to) {
    ctx.font = font(600, 36);
    const label = `Para: ${to}`;
    const tw = Math.min(ctx.measureText(label).width, 820) + 70;
    roundRect(ctx, W / 2 - tw / 2, y - 48, tw, 66, 33);
    ctx.fillStyle = C.purple;
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(label, W / 2, y - 3, 820);
    y += 80;
  } else y += 20;

  // Encabezado
  ctx.font = font(600, 46);
  ctx.fillStyle = C.ink;
  ctx.fillText('¡Te invitamos al cumpleaños de', W / 2, y);

  // "Alma Amelia" en letras de colores
  y += 165;
  let size = 168;
  ctx.font = font(700, size);
  const name = 'Alma Amelia';
  while (ctx.measureText(name).width > W - 90) ctx.font = font(700, (size -= 4));
  const total = ctx.measureText(name).width;
  let x = W / 2 - total / 2;
  ctx.textAlign = 'left';
  [...name].forEach((ch, i) => {
    const cw = ctx.measureText(ch).width;
    if (ch !== ' ') bubbleText(ctx, ch, x, y, NAME_COLORS[i] || C.red, { lw: 16, off: 12 });
    x += cw;
  });
  ctx.textAlign = 'center';

  // Apellidos
  y += 72;
  ctx.font = font(600, 50);
  ctx.fillStyle = C.soft;
  ctx.fillText('Ibarra Castillo', W / 2, y);

  // Foto de Alma con globos alrededor
  const pr = 190;
  const pcx = W / 2;
  const pcy = y + 60 + pr + 32;
  balloon(ctx, 150, pcy - 90, 62, C.red, -0.15);
  balloon(ctx, 248, pcy - 10, 48, C.yellow, 0.1);
  balloon(ctx, 930, pcy - 90, 62, C.blue, 0.15);
  balloon(ctx, 832, pcy - 10, 48, C.green, -0.1);
  star(ctx, 110, pcy + 150, 26, C.yellow);
  star(ctx, 975, pcy + 140, 30, C.pink);
  star(ctx, 260, pcy - 190, 18, C.purple);
  star(ctx, 820, pcy - 200, 20, C.orange);
  photoFrame(ctx, assets.photo, pcx, pcy, pr);

  // "2 ¡añitos!" superpuesto abajo de la foto
  const ay = pcy + pr + 105;
  ctx.font = font(700, 230);
  ctx.textAlign = 'center';
  bubbleText(ctx, '2', W / 2 - 90, ay, C.yellow, { stroke: C.red, lw: 16, off: 12, shadow: 'rgba(230,57,70,0.25)' });
  ctx.save();
  ctx.translate(W / 2 + 120, ay - 60);
  ctx.rotate(-0.12);
  ctx.font = font(700, 84);
  bubbleText(ctx, '¡añitos!', 0, 0, C.purple, { lw: 12, off: 7 });
  ctx.restore();

  // Datos de la fiesta
  const by = ay + 40;
  const bh = H - by - 40;
  ctx.save();
  ctx.shadowColor = 'rgba(43,29,82,0.15)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, 70, by, W - 140, bh, 36);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 12]);
  ctx.strokeStyle = C.pink;
  roundRect(ctx, 86, by + 16, W - 172, bh - 32, 28);
  ctx.stroke();
  ctx.setLineDash([]);

  const when = ev?.date ? dateLabel(ev) : 'Fecha por confirmar';
  const whenTxt = when.charAt(0).toUpperCase() + when.slice(1) + (ev?.time ? ` · ${ev.time} hrs` : '');
  const where = [ev?.place, ev?.address].filter(Boolean);
  const lines = [];
  ctx.font = font(600, 38);
  for (const l of wrap(ctx, `📅  ${whenTxt}`, W - 240)) lines.push([l, 600, 38, C.ink]);
  if (where.length) {
    ctx.font = font(600, 38);
    for (const l of wrap(ctx, `📍  ${where[0]}`, W - 240)) lines.push([l, 600, 38, C.ink]);
    ctx.font = font(400, 30);
    if (where[1]) for (const l of wrap(ctx, where[1], W - 240)) lines.push([l, 400, 30, C.soft]);
  } else lines.push(['📍  Lugar por confirmar', 600, 38, C.ink]);

  const lh = (s) => s * 1.3;
  const contentH = lines.reduce((a, [, , s]) => a + lh(s), 0);
  let ly = by + (bh - contentH) / 2 + 34;
  for (const [l, w, s, col] of lines.slice(0, 5)) {
    ctx.font = font(w, s);
    ctx.fillStyle = col;
    ctx.fillText(l, W / 2, ly, W - 220);
    ly += lh(s);
  }

  return cv;
}

export const canvasToBlob = (cv, type = 'image/jpeg', q = 0.9) => new Promise((r) => cv.toBlob(r, type, q));

/** Nombre de archivo amigable. */
export const inviteFileName = (to) =>
  `invitacion-alma${to ? '-' + to.toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') : ''}.jpg`;
