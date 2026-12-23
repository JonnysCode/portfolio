// ─────────────────────────────────────────────────────────────────────────────
// Cut a dovetail: four saw cuts, one chance each. The saw sways over the pencil
// line; press (Space / tap) when it is dead on. Then the joint goes together
// and shows every tenth of a millimetre you missed.
// Verdicts after the old joiners' saying "Sitzt, passt, wackelt und hat Luft".
// ─────────────────────────────────────────────────────────────────────────────
import './games.css';
import { h } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { createRng } from '../core/rng.js';

const W = 760, H = 460;
const BOARD = { x: 170, w: 420, top: 128, base: 268, bottom: 470 };
const PX_PER_MM = 9; // error scale
/** The four cuts: x at the top edge, lean of the line (1:6). */
const LEAN = (BOARD.base - BOARD.top) / 6;
const CUTS = [
  { x: BOARD.x + 78, lean: -1 },
  { x: BOARD.x + 176, lean: 1 },
  { x: BOARD.x + 244, lean: -1 },
  { x: BOARD.x + 342, lean: 1 },
];
const VERDICTS = [
  { max: 0.32, word: 'Sitzt!', text: 'Dead on the line. No glue needed, just a mallet and some respect.', feat: true },
  { max: 0.75, word: 'Passt.', text: 'A drop of glue and this drawer outlives us all.' },
  { max: 1.5, word: 'Wackelt.', text: 'Shavings and glue, and nobody has to know.' },
  { max: Infinity, word: '…und hat Luft.', text: 'That is firewood. Very well-shaped firewood.' },
];

export function openDovetail(ctx) {
  const ui = ctx.ui;
  const reduced = !!ctx.engine?.reducedMotion;
  const play = (n, o) => ctx.audio?.play?.(n, o);
  const canvas = h('canvas', { class: 'game__canvas', width: W * 2, height: H * 2, role: 'img', 'aria-label': 'A board in the vise with four pencil lines to saw' });
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  const status = h('p', { class: 'game__status', role: 'status' }, '');
  const cutBtn = h('button', { class: 'stamp-btn is-primary', type: 'button', onclick: () => press() }, 'Saw!');
  const again = h('button', { class: 'stamp-btn', type: 'button', hidden: true, onclick: () => reset() }, 'New board');
  const learn = h('a', { class: 'stamp-btn', href: 'https://zinke.app/learn/cutting-dovetails/', target: '_blank', rel: 'noopener', hidden: true }, h('span', { html: icon('link') }), 'How to cut a real one');
  const body = [
    h('div', { class: 'help__kicker' }, 'At the Hobelbank'),
    h('h2', { id: 'modal-title', class: 'help__title' }, 'Cut a dovetail'),
    h('p', { class: 'game__lead' }, matchMedia('(pointer: coarse)').matches ? 'Four cuts. Tap when the saw sits on the pencil line.' : ['Four cuts. Press ', h('kbd', {}, 'Space'), ' or click when the saw sits on the pencil line.']),
    canvas,
    status,
    h('div', { class: 'game__row' }, cutBtn, again, learn),
  ];

  const wood = board('#d9b98a', '#a97c48', 'tails', BOARD.w, 360);
  const dark = board('#8a5f41', '#5b3a26', 'pins', BOARD.w + 40, 200);
  const S = { phase: 'aim', i: 0, t: 0, cut: 0, err: [], dust: [], join: 0, shake: 0, done: false };

  /** A strip of planed wood with cathedral grain. */
  function board(light, line, seed, w, hh) {
    const c = document.createElement('canvas');
    c.width = w * 2;
    c.height = hh * 2;
    const b = c.getContext('2d');
    b.scale(2, 2);
    const rng = createRng(seed);
    const gr = b.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, light);
    gr.addColorStop(0.5, light);
    gr.addColorStop(1, light);
    b.fillStyle = gr;
    b.fillRect(0, 0, w, hh);
    b.strokeStyle = line;
    const cx = w * rng.range(0.4, 0.6);
    for (let i = 0; i < 46; i++) {
      const d = (i / 46) ** 1.15 * w * 0.62 + rng.jitter(2);
      b.globalAlpha = rng.range(0.12, 0.4) * (i % 4 ? 0.7 : 1.2);
      b.lineWidth = rng.range(0.5, 1.7);
      for (const s of [-1, 1]) {
        b.beginPath();
        for (let y = -10; y <= hh + 10; y += 10) {
          const pinch = 1 - 0.42 * Math.exp(-(((y - hh * 0.32) / (hh * 0.3)) ** 2)) * (1 - i / 50);
          b.lineTo(cx + s * d * pinch + Math.sin(y * 0.021 + i) * 1.6, y);
        }
        b.stroke();
      }
    }
    b.globalAlpha = 0.16;
    b.fillStyle = line;
    for (let i = 0; i < 900; i++) b.fillRect(rng.range(0, w), rng.range(0, hh), 0.7, rng.range(2, 9));
    b.globalAlpha = 1;
    return c;
  }

  const lineAt = (c, y, off = 0) => c.x + off + (c.lean * LEAN * (y - BOARD.top)) / (BOARD.base - BOARD.top);
  /** The swing of the saw round the line (px): wider and quicker from cut to cut. */
  const sway = () => {
    const k = S.i;
    return Math.sin(S.t * (1.9 + k * 0.42)) * (30 + k * 5) + Math.sin(S.t * (3.1 + k * 0.6) + 1) * 7;
  };

  function press() {
    if (S.phase !== 'aim') return;
    S.err[S.i] = sway();
    S.phase = 'saw';
    S.cut = 0;
    S.strokes = 0;
  }
  function reset() {
    Object.assign(S, { phase: 'aim', i: 0, t: Math.random() * 6, cut: 0, err: [], dust: [], join: 0, done: false });
    again.hidden = learn.hidden = true;
    cutBtn.hidden = false;
    status.className = 'game__status';
    say();
  }
  function say() {
    status.textContent = S.phase === 'join' ? 'Now the moment of truth…' : `Cut ${Math.min(4, S.i + 1)} of 4`;
  }
  function finish() {
    const mm = S.err.map((e) => Math.abs(e) / PX_PER_MM);
    const avg = mm.reduce((a, b) => a + b, 0) / mm.length;
    const v = VERDICTS.find((q) => avg <= q.max);
    const r = ctx.feats?.record('dovetail', Math.round(avg * 100) / 100, (a, b) => a < b);
    status.className = 'game__status is-verdict';
    status.replaceChildren(h('b', {}, v.word), ` ${v.text} `, h('small', {}, `Off by ${avg.toFixed(2)} mm on average${r?.isBest && r.previous !== undefined ? ', your best yet' : r?.isBest === false ? ` (best: ${r.best.toFixed(2)} mm)` : ''}.`));
    if (v.feat) {
      play('fanfare');
      ctx.feats?.award('dovetail', { delay: 900 });
    } else play(v.max > 1.6 ? 'wrong' : 'knock');
    cutBtn.hidden = true;
    again.hidden = learn.hidden = false;
    again.focus({ preventScroll: true });
  }

  function tailPath(ctx2, y0, y1, grow = 0) {
    // two tails: between cuts 0/1 and 2/3, as sawn
    for (const [a, b] of [[0, 1], [2, 3]]) {
      ctx2.moveTo(lineAt(CUTS[a], y0, S.err[a] - grow), y0);
      ctx2.lineTo(lineAt(CUTS[b], y0, S.err[b] + grow), y0);
      ctx2.lineTo(lineAt(CUTS[b], y1, S.err[b] + grow), y1);
      ctx2.lineTo(lineAt(CUTS[a], y1, S.err[a] - grow), y1);
      ctx2.closePath();
    }
  }

  function draw() {
    // bench, vise
    g.fillStyle = '#3a281b';
    g.fillRect(0, 0, W, H);
    const bg = g.createRadialGradient(W / 2, 150, 60, W / 2, 200, 470);
    bg.addColorStop(0, '#7a5a3a');
    bg.addColorStop(1, '#2c1d13');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    const { x, w, top, base } = BOARD;
    const joined = S.phase === 'join' || S.done;
    const drop = joined ? 14 : 0;
    g.save();
    g.translate(0, drop);
    // the tail board
    g.save();
    g.shadowColor = 'rgba(0,0,0,.45)';
    g.shadowBlur = 18;
    g.shadowOffsetY = 6;
    g.beginPath();
    if (!joined) g.rect(x, top, w, H);
    else {
      tailPath(g, top, base + 1);
      g.rect(x, base, w, H);
    }
    g.fillStyle = '#d9b98a';
    g.fill();
    g.restore();
    g.save();
    g.beginPath();
    if (!joined) g.rect(x, top, w, H);
    else {
      tailPath(g, top, base + 1);
      g.rect(x, base, w, H);
    }
    g.clip();
    g.drawImage(wood, x, top, w, 360);
    const sh = g.createLinearGradient(x, 0, x + w, 0);
    sh.addColorStop(0, 'rgba(60,34,12,.28)');
    sh.addColorStop(0.12, 'rgba(60,34,12,0)');
    sh.addColorStop(0.88, 'rgba(255,240,210,0)');
    sh.addColorStop(1, 'rgba(60,34,12,.22)');
    g.fillStyle = sh;
    g.fillRect(x, top, w, H);
    g.fillStyle = 'rgba(255,246,222,.5)';
    g.fillRect(x, top, w, 2.5);
    g.restore();

    // pencil: the baseline and the four slopes
    g.strokeStyle = 'rgba(52,44,40,.75)';
    g.lineWidth = 1.2;
    if (!joined) {
      g.beginPath();
      g.moveTo(x, base);
      g.lineTo(x + w, base);
      g.stroke();
      CUTS.forEach((c, i) => {
        g.globalAlpha = i === S.i ? 1 : 0.55;
        g.beginPath();
        g.moveTo(lineAt(c, top), top);
        g.lineTo(lineAt(c, base), base);
        g.stroke();
      });
      g.globalAlpha = 0.5;
      // the waste, hatched
      g.lineWidth = 0.9;
      for (const [a, b] of [[null, CUTS[0]], [CUTS[1], CUTS[2]], [CUTS[3], null]]) {
        g.save();
        g.beginPath();
        g.moveTo(a ? lineAt(a, top) : x, top);
        g.lineTo(b ? lineAt(b, top) : x + w, top);
        g.lineTo(b ? lineAt(b, base) : x + w, base);
        g.lineTo(a ? lineAt(a, base) : x, base);
        g.clip();
        g.beginPath();
        for (let k = -200; k < 700; k += 15) {
          g.moveTo(x + k, base);
          g.lineTo(x + k + 60, top);
        }
        g.globalAlpha = 0.28;
        g.stroke();
        g.restore();
      }
      g.globalAlpha = 1;
      // kerfs
      CUTS.forEach((c, i) => {
        if (S.err[i] === undefined) return;
        const k = i < S.i ? 1 : S.cut;
        const y1 = top + (base - top) * k;
        g.strokeStyle = '#24160c';
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(lineAt(c, top, S.err[i]), top);
        g.lineTo(lineAt(c, y1, S.err[i]), y1);
        g.stroke();
      });
    }

    // the pin board slides home (its pins are perfect: every gap is yours)
    if (joined) {
      const e = S.done ? 1 : 1 - (1 - S.join) ** 3;
      const y = -190 * (1 - e);
      g.save();
      g.translate(0, y);
      g.beginPath();
      const pins = [[null, CUTS[0]], [CUTS[1], CUTS[2]], [CUTS[3], null]];
      const X0 = x, X1 = x + w;
      for (const [a, b] of pins) {
        g.moveTo(a ? lineAt(a, top) : X0, top);
        g.lineTo(b ? lineAt(b, top) : X1, top);
        g.lineTo(b ? lineAt(b, base) : X1, base);
        g.lineTo(a ? lineAt(a, base) : X0, base);
        g.closePath();
      }
      g.save();
      g.clip();
      g.drawImage(dark, x - 20, top - 20, w + 40, 200);
      g.fillStyle = 'rgba(255,230,190,.12)';
      g.fillRect(x, top, w, 3);
      g.restore();
      g.restore();
      if (S.done) {
        // where a cut went wide the pin crushed in; where it went short there is air
        CUTS.forEach((c, i) => {
          const e2 = S.err[i] * -c.lean; // > 0: the tail is too narrow here → a gap
          if (Math.abs(e2) < 1.2) return;
          g.beginPath();
          g.moveTo(lineAt(c, top), top);
          g.lineTo(lineAt(c, top, S.err[i]), top);
          g.lineTo(lineAt(c, base, S.err[i]), base);
          g.lineTo(lineAt(c, base), base);
          g.closePath();
          g.fillStyle = e2 > 0 ? '#120a05' : 'rgba(120,60,20,.55)';
          g.fill();
        });
      }
    }
    g.restore();

    // the vise's jaw in front
    const jaw = g.createLinearGradient(0, 372, 0, H);
    jaw.addColorStop(0, '#a5794c');
    jaw.addColorStop(0.08, '#8a6038');
    jaw.addColorStop(1, '#54361f');
    g.fillStyle = jaw;
    g.fillRect(60, 372, W - 120, H);
    g.fillStyle = 'rgba(255,232,190,.35)';
    g.fillRect(60, 372, W - 120, 1.5);

    // dust
    for (const d of S.dust) {
      g.globalAlpha = Math.max(0, Math.min(1, d.l * 1.6));
      g.fillStyle = '#ecd2a4';
      g.fillRect(d.x, d.y, d.s, d.s);
    }
    g.globalAlpha = 1;

    // the saw: brass back, beech handle
    if (!joined) {
      const c = CUTS[S.i];
      const off = S.phase === 'saw' ? S.err[S.i] : sway();
      const depth = S.phase === 'saw' ? S.cut * (base - top) : -9;
      const stroke = S.phase === 'saw' && !reduced ? Math.sin(S.t * 26) * 5 : 0;
      const a = -Math.atan((c.lean * LEAN) / (base - top));
      g.save();
      g.translate(lineAt(c, top + depth, off), top + depth);
      g.rotate(a);
      // seen end-on from the front: blade edge, back, handle above
      g.translate(0, stroke * 0.4);
      const bl = g.createLinearGradient(-2, 0, 2, 0);
      bl.addColorStop(0, '#9aa3a8');
      bl.addColorStop(0.5, '#e9eef0');
      bl.addColorStop(1, '#7d868b');
      g.fillStyle = bl;
      g.fillRect(-1.5, -78, 3, 80);
      const br = g.createLinearGradient(-6, 0, 6, 0);
      br.addColorStop(0, '#8c6420');
      br.addColorStop(0.4, '#f0cf78');
      br.addColorStop(1, '#93691f');
      g.fillStyle = br;
      g.beginPath();
      g.roundRect(-6, -98, 12, 24, 3);
      g.fill();
      const ha = g.createLinearGradient(-15, 0, 15, 0);
      ha.addColorStop(0, '#6d3f22');
      ha.addColorStop(0.45, '#c98a55');
      ha.addColorStop(1, '#6d3f22');
      g.fillStyle = ha;
      g.beginPath();
      g.roundRect(-14, -136, 28, 42, 12);
      g.fill();
      g.restore();
    }
  }

  let last = performance.now(), raf = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    tick(dt);
  }
  function tick(dt) {
    S.t += dt;
    if (S.phase === 'saw') {
      S.cut = Math.min(1, S.cut + dt / 0.85);
      const n = Math.floor(S.cut * 6);
      if (n !== S.strokes) {
        S.strokes = n;
        play('saw', { dur: 0.13 });
        const c = CUTS[S.i], y = BOARD.top + S.cut * (BOARD.base - BOARD.top);
        for (let i = 0; i < 16; i++) S.dust.push({ x: lineAt(c, y, S.err[S.i]) + (Math.random() - 0.5) * 6, y, vx: (Math.random() - 0.5) * 90, vy: -20 - Math.random() * 60, s: 1 + Math.random() * 2, l: 0.9 });
      }
      if (S.cut >= 1) {
        S.i++;
        S.phase = S.i >= CUTS.length ? 'join' : 'aim';
        S.join = 0;
        if (S.phase === 'join') play('knock', { pitch: 1.3 });
        say();
      }
    } else if (S.phase === 'join' && !S.done) {
      S.join = Math.min(1, S.join + dt / (reduced ? 0.05 : 0.9));
      if (S.join >= 1) {
        S.done = true;
        play('knock', { pitch: 0.8 });
        finish();
      }
    }
    S.dust = S.dust.filter((d) => {
      d.l -= dt;
      d.vy += 420 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      return d.l > 0;
    });
    draw();
  }
  const onKey = (e) => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    if (S.phase === 'aim' && !(e.target instanceof HTMLAnchorElement)) {
      e.preventDefault();
      if (!e.repeat) press();
    }
  };
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    press();
  });
  window.addEventListener('keydown', onKey, true);
  ui.openModal('dovetail', body, {
    wide: true,
    onClose: () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey, true);
    },
  });
  reset();
  raf = requestAnimationFrame(loop);
  return { S, press, tick, sway, reset };
}
