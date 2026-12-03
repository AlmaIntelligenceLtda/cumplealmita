// Dibuja la tarjeta de invitación (imagen para WhatsApp) en un <canvas>, con la foto de Alma.
import { photoUrl } from './api.jsx';
import { dateLabel } from './guest.js';
import { evPoint } from './location.js';

const W = 1080;
const H = 1350;
const FONT = "'Fredoka', 'Baloo 2', system-ui, sans-serif";
const C = {
  red: '#E63946', blue: '#29B6F6', yellow: '#FFD60A', green: '#7CC243', purple: '#8E6CEF',
  pink: '#FF8FB1', orange: '#FF8C42', ink: '#2B1D52', cream: '#FFF6E3', soft: '#6B5B95',
};
const NAME_COLORS = [C.red, C.blue, C.purple, C.green, null, C.pink, C.red, C.blue, C.purple, C.green, C.orange];
const DOTS = ['#FFD0D6', '#FFE89A', '#CDEBF2'];

const loadImg = (src, cors = false) =>
  new Promise((resolve) => {
    const i = new Image();
    if (cors) i.crossOrigin = 'anonymous';
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = src;
  });

/** Carga fuentes y la foto de Alma (y el mapa si se pasa el evento). Llamar una vez antes de dibujar. */
export async function loadInviteAssets(coverId, ev = null) {
  await Promise.all(['400', '600', '700'].map((w) => document.fonts.load(`${w} 60px Fredoka`).catch(() => {})));
  const [photo, map] = await Promise.all([coverId ? loadImg(photoUrl(coverId)) : null, ev ? loadMap(evPoint(ev)) : null]);
  return { photo, map };
}

/** Arma un mapa (mosaico de OpenStreetMap) centrado en el punto de la fiesta. */
const MAP_W = 940;
const MAP_H = 440;
async function loadMap(pt, z = 17) {
  if (!pt) return null;
  const n = 2 ** z;
  const px = ((pt.lng + 180) / 360) * n * 256;
  const rad = (pt.lat * Math.PI) / 180;
  const py = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n * 256;
  const x0 = px - MAP_W / 2;
  const y0 = py - MAP_H / 2;
  const tiles = [];
  for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + MAP_W) / 256); tx++) {
    for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + MAP_H) / 256); ty++) {
      tiles.push(loadImg(`https://tile.openstreetmap.org/${z}/${((tx % n) + n) % n}/${ty}.png`, true).then((img) => ({ img, tx, ty })));
    }
  }
  const loaded = await Promise.all(tiles);
  if (loaded.some((t) => !t.img)) return null;
  const cv = document.createElement('canvas');
  cv.width = MAP_W;
  cv.height = MAP_H;
  const ctx = cv.getContext('2d');
  for (const { img, tx, ty } of loaded) ctx.drawImage(img, tx * 256 - x0, ty * 256 - y0);
  return cv;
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
  background(ctx);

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

function redPin(ctx, x, y, s = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-6, -14, -24, -26, -24, -46);
  ctx.arc(0, -46, 24, Math.PI, 0);
  ctx.bezierCurveTo(24, -26, 6, -14, 0, 0);
  ctx.fillStyle = '#E53935';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#8E1B1B';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = '#7A1212';
  ctx.beginPath();
  ctx.arc(0, -46, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function background(ctx) {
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
}

/**
 * Recordatorio días antes: "¡Faltan N días!", estado de confirmación y mapa con el pin rojo.
 * @param {number} days  días que faltan
 * @param {boolean} pending  true si aún no confirman
 */
export function drawReminder(assets, ev, to, days, pending) {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.textAlign = 'center';
  background(ctx);

  // Destinatario
  ctx.font = font(600, 36);
  const label = `Para: ${to}`;
  const tw = Math.min(ctx.measureText(label).width, 820) + 70;
  roundRect(ctx, W / 2 - tw / 2, 102, tw, 66, 33);
  ctx.fillStyle = C.purple;
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(label, W / 2, 147, 820);

  // Título
  const title = days <= 0 ? '¡Hoy es el cumple!' : days === 1 ? '¡Mañana es el cumple!' : `¡Faltan ${days} días!`;
  let size = 120;
  ctx.font = font(700, size);
  while (ctx.measureText(title).width > W - 120) ctx.font = font(700, (size -= 4));
  bubbleText(ctx, title, W / 2, 300, C.red, { lw: 16, off: 10 });

  // Foto de Alma + nombre
  photoFrame(ctx, assets.photo, 205, 468, 84);
  ctx.textAlign = 'left';
  ctx.font = font(600, 40);
  ctx.fillStyle = C.ink;
  ctx.fillText('para el cumpleaños de', 350, 440);
  ctx.font = font(700, 74);
  let x = 350;
  [...'Alma Amelia'].forEach((ch, i) => {
    if (ch !== ' ') bubbleText(ctx, ch, x, 518, NAME_COLORS[i] || C.red, { lw: 10, off: 6 });
    x += ctx.measureText(ch).width;
  });
  ctx.textAlign = 'center';

  // Estado de confirmación
  const sy = 590;
  roundRect(ctx, 70, sy, W - 140, 92, 46);
  ctx.fillStyle = pending ? C.yellow : C.green;
  ctx.fill();
  ctx.font = font(700, 40);
  ctx.fillStyle = pending ? C.ink : '#fff';
  ctx.fillText(pending ? '⏳ ¡Aún no confirmas! Avísanos hoy 🙏' : '✅ ¡Asistencia confirmada! Te esperamos', W / 2, sy + 60, W - 200);

  // Mapa con pin rojo
  const my = 715;
  const mx = (W - MAP_W) / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(43,29,82,0.2)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, mx - 10, my - 10, MAP_W + 20, MAP_H + 20, 34);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRect(ctx, mx, my, MAP_W, MAP_H, 26);
  ctx.clip();
  if (assets.map) {
    ctx.drawImage(assets.map, mx, my);
    redPin(ctx, mx + MAP_W / 2, my + MAP_H / 2, 1.5);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(mx + MAP_W - 180, my + MAP_H - 28, 180, 28);
    ctx.font = font(400, 18);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#555';
    ctx.fillText('© OpenStreetMap', mx + MAP_W - 24, my + MAP_H - 8);
    ctx.textAlign = 'center';
  } else {
    ctx.fillStyle = '#E3F4FD';
    ctx.fillRect(mx, my, MAP_W, MAP_H);
    redPin(ctx, W / 2, my + MAP_H / 2 + 20, 2);
    ctx.font = font(600, 34);
    ctx.fillStyle = C.ink;
    ctx.fillText('Toca el link del mensaje para ver el mapa', W / 2, my + MAP_H - 50);
  }
  ctx.restore();

  // Datos
  const when = ev?.date ? dateLabel(ev) : 'Fecha por confirmar';
  const whenTxt = when.charAt(0).toUpperCase() + when.slice(1) + (ev?.time ? ` · ${ev.time} hrs` : '');
  let y = my + MAP_H + 66;
  ctx.font = font(600, 36);
  ctx.fillStyle = C.ink;
  ctx.fillText(`📅  ${whenTxt}`, W / 2, y, W - 120);
  y += 48;
  ctx.fillText(`📍  ${ev?.place || ev?.address || 'Lugar por confirmar'}`, W / 2, y, W - 120);
  if (ev?.place && ev?.address) {
    y += 40;
    ctx.font = font(400, 30);
    ctx.fillStyle = C.soft;
    ctx.fillText(ev.address, W / 2, y, W - 120);
  }
  return cv;
}

/**
 * Para quienes avisaron que no vienen: foto grande de Alma, título y un mensaje cariñoso (configurables).
 * @param {{title: string, text: string}} cfg
 */
export function drawRegret(assets, to, cfg) {
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.textAlign = 'center';
  background(ctx);

  // Destinatario
  ctx.font = font(600, 36);
  const label = `Para: ${to}`;
  const tw = Math.min(ctx.measureText(label).width, 820) + 70;
  roundRect(ctx, W / 2 - tw / 2, 102, tw, 66, 33);
  ctx.fillStyle = C.purple;
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(label, W / 2, 147, 820);

  // Foto de Alma
  photoFrame(ctx, assets.photo, W / 2, 470, 230);

  // Título (hasta 2 líneas)
  let size = 104;
  ctx.font = font(700, size);
  let lines = wrap(ctx, cfg.title, W - 140);
  while ((lines.length > 2 || lines.some((l) => ctx.measureText(l).width > W - 140)) && size > 56) {
    ctx.font = font(700, (size -= 4));
    lines = wrap(ctx, cfg.title, W - 140);
  }
  let y = 860;
  for (const l of lines.slice(0, 2)) {
    bubbleText(ctx, l, W / 2, y, C.red, { lw: 16, off: 10 });
    y += size * 1.08;
  }

  // Mensaje en una tarjeta blanca
  ctx.font = font(600, 42);
  const body = wrap(ctx, cfg.text, W - 220).slice(0, 5);
  const boxH = body.length * 56 + 60;
  const by = Math.min(y - 20, H - boxH - 130);
  ctx.save();
  ctx.shadowColor = 'rgba(43,29,82,0.15)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, 80, by, W - 160, boxH, 40);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = C.ink;
  body.forEach((l, i) => ctx.fillText(l, W / 2, by + 74 + i * 56, W - 220));

  // Firma
  ctx.font = font(700, 62);
  const sign = 'Alma Amelia';
  let x = W / 2 - ctx.measureText(sign).width / 2;
  ctx.textAlign = 'left';
  [...sign].forEach((ch, i) => {
    if (ch !== ' ') bubbleText(ctx, ch, x, H - 56, NAME_COLORS[i] || C.red, { lw: 10, off: 6 });
    x += ctx.measureText(ch).width;
  });
  ctx.textAlign = 'center';
  ctx.font = font(400, 54);
  ctx.fillText('💛', W / 2 - 250, H - 60);
  ctx.fillText('💛', W / 2 + 250, H - 60);
  return cv;
}

export const canvasToBlob = (cv, type = 'image/jpeg', q = 0.9) => new Promise((r) => cv.toBlob(r, type, q));

/** Nombre de archivo amigable. */
export const inviteFileName = (to, prefix = 'invitacion-alma') =>
  `${prefix}${to ? '-' + to.toLowerCase().normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') : ''}.jpg`;
