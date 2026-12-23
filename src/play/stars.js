// ─────────────────────────────────────────────────────────────────────────────
// Through the loft's telescope: five constellations nobody has drawn yet. Join
// the bright stars (tap one after the other, or drag); a line that belongs
// stays. A finished figure gets its picture and its name, and from then on it
// stands in the night sky over the glen (constellations.js).
// Keys: arrows pick a star, Enter starts and ends a line.
// ─────────────────────────────────────────────────────────────────────────────
import './games.css';
import { h } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { createRng } from '../core/rng.js';
import { FIGURES, STARS_KEY, foundStars } from './starfigures.js';

const SIZE = 520, R = SIZE / 2, SPAN = 190; // px; SPAN = one unit of a figure
const GOLD = '#ffd98a';

export function openStars(ctx) {
  const { ui } = ctx;
  const reduced = !!ctx.engine?.reducedMotion;
  const play = (n, o) => ctx.audio?.play?.(n, o);
  const found = foundStars();
  const canvas = h('canvas', { class: 'game__canvas stars__view', width: SIZE * 2, height: SIZE * 2, tabindex: '0', role: 'application', 'aria-label': 'The eyepiece of the telescope. Arrow keys pick a star, Enter starts and ends a line.' });
  const g = canvas.getContext('2d');
  g.scale(2, 2);
  const riddle = h('p', { class: 'stars__riddle' });
  const status = h('p', { class: 'game__status', role: 'status' });
  const dots = FIGURES.map((f, i) => h('button', { class: 'stars__dot', type: 'button', onclick: () => show(i) }));
  const body = [
    h('div', { class: 'help__kicker' }, 'On the Code Loft, after dark'),
    h('h2', { id: 'modal-title', class: 'help__title' }, 'Join the stars'),
    riddle,
    canvas,
    status,
    h('div', { class: 'stars__dots' }, dots),
  ];

  // the sky is the same for everybody, every night
  const skies = FIGURES.map((f) => {
    const rng = createRng(`sky-${f.id}`);
    return {
      stars: [...f.stars, ...f.extra].map(([x, y], i) => ({ x: R + x * SPAN, y: R + y * SPAN, r: rng.range(3.1, 4.3), p: rng.range(0, 7), fig: i < f.stars.length })),
      dust: [...Array(150)].map(() => {
        const a = rng.range(0, 7), d = Math.sqrt(rng.range(0, 1)) * R;
        return { x: R + Math.cos(a) * d, y: R + Math.sin(a) * d, r: rng.range(0.4, 1.35), a: rng.range(0.25, 0.8), p: rng.range(0, 7) };
      }),
      haze: [...Array(6)].map(() => [rng.range(0, SIZE), rng.range(0, SIZE), rng.range(80, 190), rng.pick(['60,90,170', '110,80,170', '50,120,150'])]),
      done: new Set(),
    };
  });
  const S = { i: 0, from: -1, over: -1, x: 0, y: 0, drag: false, art: 0, swing: 1, dir: 1, wrong: null, misses: 0, t: 0, hint: 0 };
  const fig = () => FIGURES[S.i], sky = () => skies[S.i];
  FIGURES.forEach((f, i) => found.has(f.id) && f.lines.forEach((_, k) => skies[i].done.add(k)));

  function tellDots() {
    dots.forEach((d, i) => {
      const f = FIGURES[i], has = found.has(f.id);
      d.className = `stars__dot${has ? ' is-found' : ''}${i === S.i ? ' is-on' : ''}`;
      d.setAttribute('aria-label', has ? f.name : `Patch of sky ${i + 1}, not traced yet`);
      d.setAttribute('aria-pressed', String(i === S.i));
      d.innerHTML = has ? icon('sparkle') : '';
    });
  }
  function show(i) {
    S.dir = i >= S.i ? 1 : -1;
    S.i = i;
    S.from = S.over = -1;
    S.swing = reduced ? 1 : 0;
    S.misses = S.hint = 0;
    S.art = found.has(fig().id) ? 1 : 0;
    tell();
  }
  function tell() {
    const has = found.has(fig().id);
    riddle.textContent = has ? fig().name : `“${fig().riddle}”`;
    status.textContent = has ? fig().found : `${fig().lines.length === 1 ? 'One line joins' : `${fig().lines.length} lines join`} the right stars.`;
    tellDots();
  }

  // ── joining ───────────────────────────────────────────────────────────────
  const at = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * SIZE, y: ((e.clientY - r.top) / r.height) * SIZE };
  };
  function near(p, reach = 34) {
    let best = -1, bd = reach;
    sky().stars.forEach((s, i) => {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }
  function join(a, b) {
    if (a === b || a < 0 || b < 0) return;
    const k = fig().lines.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a));
    if (k < 0) {
      S.wrong = { a, b, t: 1 };
      S.misses++;
      play('note', { midi: 50, decay: 0.25 });
      if (S.misses % 4 === 0) S.hint = 2.4;
      return;
    }
    if (sky().done.has(k)) return;
    sky().done.add(k);
    play('note', { midi: 74 + [0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, sky().done.size - 1)], decay: 1.1 });
    const left = fig().lines.length - sky().done.size;
    if (left) return void (status.textContent = `${left} more.`);
    found.add(fig().id);
    try {
      localStorage.setItem(STARS_KEY, JSON.stringify([...found]));
    } catch {
      /* private mode: kept for this visit */
    }
    S.from = -1;
    play('chime');
    tell();
    ctx.play?.lightStars?.(found);
    if (found.size === FIGURES.length) {
      status.textContent = `${fig().found} That was the last one: look up when you are back in the glen.`;
      ctx.feats?.award('stars', { delay: 1400 });
    }
  }
  const busy = () => S.swing < 1 || found.has(fig().id);
  canvas.addEventListener('pointerdown', (e) => {
    if (busy()) return;
    const p = at(e), i = near(p);
    Object.assign(S, p);
    if (i < 0) return void (S.from = -1);
    e.preventDefault();
    canvas.setPointerCapture?.(e.pointerId);
    if (S.from >= 0 && S.from !== i) {
      join(S.from, i);
      S.from = busy() ? -1 : i;
    } else S.from = i;
    S.drag = true;
    play('click');
  });
  canvas.addEventListener('pointermove', (e) => {
    Object.assign(S, at(e));
    S.over = busy() ? -1 : near(S);
    canvas.style.cursor = S.over >= 0 ? 'pointer' : 'default';
    // (drawing on without lifting: every star passed takes the line along)
    if (S.drag && S.from >= 0 && S.over >= 0 && S.over !== S.from && Math.hypot(sky().stars[S.over].x - S.x, sky().stars[S.over].y - S.y) < 20) {
      const to = S.over;
      join(S.from, to);
      S.from = busy() ? -1 : to;
    }
  });
  const lift = () => (S.drag = false);
  canvas.addEventListener('pointerup', lift);
  canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', () => !S.drag && (S.over = -1));
  canvas.addEventListener('keydown', (e) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (way && !busy()) {
      const c = sky().stars[S.over] ?? { x: R, y: R };
      let best = S.over, bd = Infinity;
      sky().stars.forEach((s, i) => {
        const dx = s.x - c.x, dy = s.y - c.y, along = dx * way[0] + dy * way[1], off = Math.abs(dx * way[1]) + Math.abs(dy * way[0]);
        if (i !== S.over && along > 4 && along + off * 1.6 < bd) {
          bd = along + off * 1.6;
          best = i;
        }
      });
      S.over = best;
      if (best >= 0) Object.assign(S, { x: sky().stars[best].x, y: sky().stars[best].y });
    } else if ((e.key === 'Enter' || e.key === ' ') && !busy() && S.over >= 0) {
      if (S.from >= 0) join(S.from, S.over);
      S.from = busy() ? -1 : S.over;
    } else if (!way) return;
    e.preventDefault();
    e.stopPropagation();
  });

  // ── drawing ───────────────────────────────────────────────────────────────
  const line = (a, b, color, w, alpha) => {
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / d, uy = (b.y - a.y) / d, gap = Math.min(9, d / 3);
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(a.x + ux * gap, a.y + uy * gap);
    g.lineTo(b.x - ux * gap, b.y - uy * gap);
    g.stroke();
  };
  const glow = document.createElement('canvas');
  glow.width = glow.height = 64;
  {
    const c = glow.getContext('2d'), r = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.18, 'rgba(230,240,255,0.75)');
    r.addColorStop(0.45, 'rgba(170,200,255,0.18)');
    r.addColorStop(1, 'rgba(170,200,255,0)');
    c.fillStyle = r;
    c.fillRect(0, 0, 64, 64);
  }
  let last = performance.now(), raf = 0;
  function draw(now) {
    raf = canvas.isConnected ? requestAnimationFrame(draw) : 0;
    const dt = Math.min(0.2, (now - last) / 1000);
    last = now;
    S.t += dt;
    S.swing = Math.min(1, S.swing + dt / 0.55);
    S.hint = Math.max(0, S.hint - dt);
    if (S.wrong && (S.wrong.t -= dt * 2.2) <= 0) S.wrong = null;
    if (found.has(fig().id)) S.art = Math.min(1, S.art + dt / (reduced ? 0.01 : 1.6));
    const { stars, dust, haze, done } = sky();
    const e = 1 - (1 - S.swing) ** 3;
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#0a1230';
    g.fillRect(0, 0, SIZE, SIZE);
    g.save();
    g.translate((1 - e) * S.dir * SIZE * 0.9, 0);
    for (const [x, y, r, c] of haze) {
      const q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgba(${c},0.22)`);
      q.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = q;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.fillStyle = '#dfe9ff';
    for (const s of dust) {
      g.globalAlpha = s.a * (reduced ? 1 : 0.75 + 0.25 * Math.sin(S.t * 1.7 + s.p));
      g.beginPath();
      g.arc(s.x, s.y, s.r, 0, 7);
      g.fill();
    }
    // the picture behind a finished figure
    if (S.art > 0) {
      g.save();
      g.translate(R, R);
      g.scale(SPAN, SPAN);
      g.globalAlpha = S.art * 0.55;
      g.strokeStyle = '#9fc4ff';
      g.lineWidth = 2.2 / SPAN;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      fig().art(g);
      g.stroke();
      g.restore();
    }
    g.lineCap = 'round';
    fig().lines.forEach(([a, b], k) => {
      if (done.has(k)) line(stars[a], stars[b], GOLD, 2.6, 0.95);
      else if (S.hint > 0 && k === fig().lines.findIndex((_, q) => !done.has(q))) line(stars[a], stars[b], '#bcd4ff', 2, 0.55 * Math.sin((S.hint / 2.4) * Math.PI));
    });
    if (S.wrong) line(stars[S.wrong.a], stars[S.wrong.b], '#ff9c86', 2.2, S.wrong.t * 0.8);
    if (S.from >= 0) line(stars[S.from], S.over >= 0 && S.over !== S.from ? stars[S.over] : S, '#bcd4ff', 1.8, 0.7);
    g.globalCompositeOperation = 'lighter';
    stars.forEach((s, i) => {
      const tw = reduced ? 1 : 0.88 + 0.12 * Math.sin(S.t * 2.3 + s.p);
      const big = i === S.over || i === S.from ? 1.5 : 1;
      const d = s.r * 9 * tw * big;
      g.globalAlpha = found.has(fig().id) && !s.fig ? 0.45 : 1;
      g.drawImage(glow, s.x - d / 2, s.y - d / 2, d, d);
      if (i === S.from) {
        g.globalAlpha = 0.9;
        g.strokeStyle = GOLD;
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(s.x, s.y, 15, 0, 7);
        g.stroke();
      }
    });
    g.restore();
    // the rim of the eyepiece
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    const v = g.createRadialGradient(R, R, R * 0.72, R, R, R);
    v.addColorStop(0, 'rgba(4,6,16,0)');
    v.addColorStop(1, 'rgba(4,6,16,0.92)');
    g.fillStyle = v;
    g.fillRect(0, 0, SIZE, SIZE);
  }

  ui.openModal('stars', body, { onClose: () => cancelAnimationFrame(raf) });
  show(Math.max(0, FIGURES.findIndex((f) => !found.has(f.id))));
  S.swing = 1;
  raf = requestAnimationFrame(draw);
  return { state: S, join, show, found };
}
