// ─────────────────────────────────────────────────────────────────────────────
// Postcards from the glen: whatever the lens sees right now, printed on card
// with a stamp, a postmark and your own line in the naturalist's hand.
// ─────────────────────────────────────────────────────────────────────────────
import './games.css';
import { h } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { SPOT_BY_ID } from '../world/layout.js';
import { createRng } from '../core/rng.js';

const W = 1800, H = 1200, M = 54, FOOT = 168;

/** One clean frame of the glen (no markers), as an image. */
async function snapshot(ctx) {
  const it = ctx.interactions;
  it?.setMarkersHidden?.(true);
  try {
    ctx.engine.step(1 / 60);
    // (the drawing buffer is only readable in the same task it was drawn in)
    const src = ctx.engine.renderer.domElement;
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    c.getContext('2d').drawImage(src, 0, 0);
    return c;
  } finally {
    it?.setMarkersHidden?.(false);
  }
}

function drawStamp(g, x, y, w, hh, night) {
  g.save();
  g.translate(x, y);
  g.rotate(0.035);
  g.shadowColor = 'rgba(40,24,8,.35)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 3;
  g.fillStyle = '#fbf4e2';
  g.beginPath();
  // perforated edge
  const r = 6, n = Math.round(w / 17), m = Math.round(hh / 17);
  g.rect(0, 0, w, hh);
  g.fill();
  g.shadowColor = 'transparent';
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i <= n; i++) for (const yy of [0, hh]) g.beginPath(), g.arc((i / n) * w, yy, r, 0, 7), g.fill();
  for (let i = 0; i <= m; i++) for (const xx of [0, w]) g.beginPath(), g.arc(xx, (i / m) * hh, r, 0, 7), g.fill();
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = '#efe2c4';
  g.fillRect(-8, -8, w + 16, hh + 16);
  g.globalCompositeOperation = 'source-over';
  const p = 13;
  const sky = g.createLinearGradient(0, p, 0, hh);
  sky.addColorStop(0, night ? '#1d3350' : '#9cc4c0');
  sky.addColorStop(1, night ? '#3c5a6e' : '#e4ebc8');
  g.fillStyle = sky;
  g.fillRect(p, p, w - 2 * p, hh - 2 * p);
  g.save();
  g.beginPath();
  g.rect(p, p, w - 2 * p, hh - 2 * p);
  g.clip();
  g.fillStyle = '#5c7a34';
  g.beginPath();
  g.ellipse(w / 2, hh - 4, w * 0.8, hh * 0.24, 0, 0, 7);
  g.fill();
  // the toadstool
  g.fillStyle = '#f6ecd6';
  g.beginPath();
  g.moveTo(w * 0.42, hh * 0.5);
  g.lineTo(w * 0.38, hh * 0.84);
  g.quadraticCurveTo(w / 2, hh * 0.9, w * 0.62, hh * 0.84);
  g.lineTo(w * 0.58, hh * 0.5);
  g.fill();
  g.fillStyle = '#b8402c';
  g.beginPath();
  g.moveTo(w * 0.17, hh * 0.54);
  g.bezierCurveTo(w * 0.16, hh * 0.2, w * 0.84, hh * 0.2, w * 0.83, hh * 0.54);
  g.quadraticCurveTo(w / 2, hh * 0.62, w * 0.17, hh * 0.54);
  g.fill();
  g.fillStyle = '#fff6e2';
  for (const [a, b, c] of [[0.34, 0.41, 0.05], [0.52, 0.34, 0.06], [0.68, 0.44, 0.045], [0.46, 0.5, 0.035], [0.25, 0.5, 0.03]]) g.beginPath(), g.ellipse(w * a, hh * b, w * c * 1.2, w * c, 0, 0, 7), g.fill();
  g.restore();
  g.fillStyle = night ? '#f5e6bd' : '#3b2a1b';
  g.font = '700 25px "Fraunces Woodland", Georgia, serif';
  g.textAlign = 'left';
  g.fillText('100', p + 9, p + 27);
  g.font = '700 13px "Nunito Woodland", sans-serif';
  g.save();
  g.translate(w - p - 7, hh - p - 8);
  g.rotate(-Math.PI / 2);
  g.fillText('SCHNECKENPOST', 0, 0);
  g.restore();
  g.restore();
}

function drawPostmark(g, x, y, place) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.2);
  g.strokeStyle = g.fillStyle = 'rgba(52,40,34,.72)';
  g.lineWidth = 3.4;
  g.beginPath();
  g.arc(0, 0, 73, 0, 7);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.arc(0, 0, 47, 0, 7);
  g.stroke();
  g.font = '700 17px "Nunito Woodland", sans-serif';
  g.textAlign = 'center';
  const text = place.toUpperCase();
  const span = Math.min(2.6, text.length * 0.19);
  [...text].forEach((ch, i) => {
    g.save();
    g.rotate(-span / 2 + (text.length > 1 ? (i / (text.length - 1)) * span : 0));
    g.fillText(ch, 0, -54);
    g.restore();
  });
  const d = new Date();
  g.font = '700 21px "Nunito Woodland", sans-serif';
  g.fillText(`${d.getDate()}.${d.getMonth() + 1}.${String(d.getFullYear()).slice(2)}`, 0, 7);
  g.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    for (let k = 0; k <= 30; k++) g.lineTo(-88 - k * 8, -34 + i * 17 + Math.sin(k * 0.55) * 5);
    g.stroke();
  }
  g.restore();
}

function compose(ctx, photo, line) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#f7eedb';
  g.fillRect(0, 0, W, H);
  const rng = createRng('postcard');
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = `rgba(${rng.chance(0.5) ? '110,78,40' : '255,252,240'},${rng.range(0.02, 0.09)})`;
    g.fillRect(rng.range(0, W), rng.range(0, H), rng.range(1, 3), rng.range(1, 3));
  }
  // the photo, cover-fitted (a phone's tall frame is cropped a little above the middle)
  const w = W - 2 * M, hh = H - M - FOOT;
  const s = Math.max(w / photo.width, hh / photo.height);
  const sw = w / s, sh = hh / s;
  g.save();
  g.beginPath();
  g.rect(M, M, w, hh);
  g.clip();
  g.imageSmoothingQuality = 'high';
  g.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) * 0.46, sw, sh, M, M, w, hh);
  const v = g.createLinearGradient(0, M + hh - 210, 0, M + hh);
  v.addColorStop(0, 'rgba(20,14,6,0)');
  v.addColorStop(1, 'rgba(20,14,6,.28)');
  g.fillStyle = v;
  g.fillRect(M, M, w, hh);
  g.restore();
  g.strokeStyle = 'rgba(96,66,32,.45)';
  g.lineWidth = 2;
  g.strokeRect(M - 1, M - 1, w + 2, hh + 2);

  const spot = SPOT_BY_ID[ctx.cameraRig?.spot];
  const place = spot && spot.id !== 'glen' ? spot.title.replace(/^Jonny.s /, '') : 'Woodland';
  // the line, in ink
  g.fillStyle = '#3b2a1f';
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  let size = 88;
  do g.font = `600 ${size}px "Caveat Woodland", cursive`;
  while (g.measureText(line).width > W - 2 * M - 40 && (size -= 4) > 34);
  g.fillText(line, M + 8, H - 70);
  g.font = '600 25px "Nunito Woodland", sans-serif';
  g.fillStyle = '#7d6446';
  g.fillText(`${ctx.content.profile.name}’s Woodland · ${location.host || 'the glen'}`, M + 10, H - 26);
  drawStamp(g, W - M - 200, M + 34, 158, 192, !!ctx.env?.isNight);
  drawPostmark(g, W - M - 236, M + 214, place);
  return c;
}

export async function openPostcard(ctx) {
  const ui = ctx.ui;
  if (ui.isModalOpen) ui.closeModal('nav');
  const photo = await snapshot(ctx);
  ctx.audio?.play?.('shutter');
  try {
    await Promise.all([document.fonts.load('600 88px "Caveat Woodland"'), document.fonts.load('700 25px "Fraunces Woodland"'), document.fonts.load('700 17px "Nunito Woodland"')]);
  } catch {
    /* fallback fonts */
  }
  const img = h('img', { class: 'postcard__img', alt: 'Your postcard from the glen' });
  const input = h('input', { type: 'text', maxlength: 60, value: ctx.season?.winter ? 'Warm wishes from a snowy glen!' : ctx.env?.isNight ? 'Good night from the glen!' : 'Greetings from the glen!', oninput: () => redraw() });
  let blob = null, url = '', timer = 0;
  function render() {
    const c = compose(ctx, photo, input.value.trim() || 'Greetings!');
    return new Promise((res) =>
      c.toBlob((b) => {
        blob = b;
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(b);
        img.src = url;
        res();
      }, 'image/jpeg', 0.92),
    );
  }
  const redraw = () => {
    clearTimeout(timer);
    timer = setTimeout(render, 160);
  };
  await render();
  const name = 'postcard-from-the-woodland.jpg';
  const award = () => ctx.feats?.award('postcard', { delay: 500 });
  const save = h('button', { class: 'stamp-btn is-primary', type: 'button', onclick: async () => {
    await render();
    h('a', { href: url, download: name }).click();
    award();
  } }, h('span', { html: icon('camera') }), 'Save the postcard');
  const file = () => new File([blob], name, { type: 'image/jpeg' });
  const canShare = !!navigator.canShare?.({ files: [file()] });
  const share = canShare && h('button', { class: 'stamp-btn', type: 'button', onclick: () => navigator.share({ files: [file()], title: 'A postcard from the woodland', url: location.href }).then(award, () => {}) }, h('span', { html: icon('mail') }), 'Send it');
  ui.openModal('postcard', [
    h('div', { class: 'help__kicker' }, 'Schneckenpost'),
    h('h2', { id: 'modal-title', class: 'help__title' }, 'A postcard from here'),
    img,
    h('div', { class: 'postcard__form' }, h('label', {}, 'Write a line', input), save, share),
  ], { wide: true, onClose: () => setTimeout(() => url && URL.revokeObjectURL(url), 4000) });
  return { img };
}
