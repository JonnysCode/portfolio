// ─────────────────────────────────────────────────────────────────────────────
// Riding the loaner bike — the glen from a villager's height.
//
//   const ride = createRide(ctx, { bike, home })   (lazy: src/play/index.js loads this on first use)
//   ride.start() / ride.stop()      ride.active
//
// Arcade physics on the baked ground: throttle, brake, steer and lean, slopes
// pull, water drags, the bridge and the jetty are ramps, toadstools are springs.
// The world's colliders keep the bike out of trunks and walls. The camera
// follows on a soft leash and pulls in when something would get between.
// Riding up to a piece offers to look at it: its page opens, the bike waits.
//
// Keys: W A S D / arrows, Space hop, B bell, L lap, Enter look closer, Esc off.
// Touch: a thumb stick on the left, hop and bell on the right.
// Gamepad: left stick or triggers, A hop, B off, X look closer, Y lap, shoulders bell.
//
// A lap is recorded (ghost.js): the next one is raced against it, and its link
// lets somebody else race it.
// ─────────────────────────────────────────────────────────────────────────────
import './ride.css';
import * as THREE from 'three';
import { getHeight, isInWater } from '../world/ground.js';
import { PATHS, STREAM, SPOTS } from '../world/layout.js';
import { damp } from '../core/rng.js';
import { h, isTypingTarget } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { ACORNS, TOADSTOOLS, LAP, MEDALS } from './acorns.js';
import { createGhost, raceLink, recorder, unpack } from './ghost.js';
import { goldenAcorn, toadstool, hoop, createSparks } from './rideProps.js';

const ACORN_KEY = 'woodland:acorns';
const GHOST_KEY = 'woodland:ghost';
const G = 12.5;
const V_MAX = 6.4;
const RADIUS = 0.3;
const WL = STREAM.waterLevel;
const EDGE = 29.5; // the ride ends where the deep forest begins
const TAU = Math.PI * 2;
const SIZE = 1.55; // of a golden acorn
const clamp = THREE.MathUtils.clamp;

// ── the bridge and the jetty: decks to ride on ───────────────────────────────
const BA = PATHS.bridge[PATHS.bridge.length - 1], BB = PATHS.farBank[0];
const BC = { x: (BA.x + BB.x) / 2, z: (BA.z + BB.z) / 2 };
const BL = Math.hypot(BB.x - BA.x, BB.z - BA.z);
const BU = { x: (BB.x - BA.x) / BL, z: (BB.z - BA.z) / BL };
const deckHeight = (x) => 0.05 + 1.25 * Math.pow(Math.cos((Math.min(1, Math.abs(x) / 3.5) * Math.PI) / 2), 1.1);
const JETTY = { x0: 3.5, x1: 6.75, z: 18.7, deck: 0.14, half: 0.55 };
const _f = { y: 0, kind: 'ground' };

const LINES = {
  Ruedi: ['Obacht, Gegenverkehr!', 'The post always has right of way.', 'Nice wheels. Mine has only one foot.'],
  Mechanic: ['That bell needs a drop of oil.', 'Bring it back in one piece!', 'Air in the tyres? Good. Off you go.'],
  designer: ['Lovely colour on that frame!', 'Mind the model table!'],
  jonny: ['Hoi! Watch out for the shavings.', 'That one is a loaner. Mine is on the stand.', 'Careful, fresh glue!'],
  '': ['Hoi!', 'Grüezi!', 'Guete Fahrt!', 'Wheee!'],
};

export function createRide(ctx, { bike: parked, sign, home }) {
  const { scene, camera, engine } = ctx;
  const ui = ctx.ui;
  const rig = ctx.cameraRig;
  const reduced = !!engine.reducedMotion;
  const touch = matchMedia('(pointer: coarse)').matches;
  const play = (name, opts) => ctx.audio?.play?.(name, opts);

  // ── the rider and the bike ────────────────────────────────────────────────
  const root = new THREE.Group();
  root.name = 'ride';
  const leaner = new THREE.Group();
  root.add(leaner);
  scene.add(root);
  root.visible = false;
  let bike = parked;
  const looks = () =>
    allAcorns()
      ? { hat: 'acorn', shirt: '#e2b04e', scarf: true, scarfColor: '#7a2617' }
      : { hat: 'mushroom', shirt: '#f1e4c8', scarf: true, scarfColor: '#c9563d' };
  let rider = null;
  const seat = new THREE.Vector3();
  function dressUp() {
    rider?.group.removeFromParent();
    rider = ctx.props.makePerson({ seed: 'visitor', name: 'visitor', skin: '#e3b08a', hair: 'short', hairColor: '#5a3a26', pants: '#3b4a5c', shoes: '#7a2617', holding: null, scale: 0.82, action: 'cycle', ...looks() });
    rider.group.rotation.y = Math.PI / 2;
    seat.copy(bike.dims.saddle);
    rider.group.position.set(seat.x + 0.01, seat.y + 0.02, 0);
    leaner.add(rider.group);
  }

  // ── acorns, springs, hoops, sparks ────────────────────────────────────────
  const extras = new THREE.Group();
  extras.name = 'ride-extras';
  scene.add(extras);
  const sparks = createSparks(ctx);
  extras.add(sparks.points);
  const found = new Set();
  try {
    for (const i of JSON.parse(localStorage.getItem(ACORN_KEY)) ?? []) if (ACORNS[i]) found.add(i);
  } catch {
    /* a fresh start */
  }
  function allAcorns() {
    return found.size >= ACORNS.length;
  }
  const acorns = ACORNS.map((a, i) => {
    const mesh = goldenAcorn(ctx);
    const y = floorAt(a.x, a.z, 99).y + a.up;
    mesh.position.set(a.x, y, a.z);
    mesh.scale.setScalar(SIZE);
    extras.add(mesh);
    return { ...a, i, y, mesh, taken: 0 };
  });
  const springs = TOADSTOOLS.map((s) => {
    const mesh = toadstool(ctx, s.s);
    const y = getHeight(s.x, s.z);
    mesh.position.set(s.x, y - 0.03, s.z);
    mesh.rotation.y = s.x * 7;
    extras.add(mesh);
    return { ...s, y, r: 0.62 * s.s, top: y + 0.46 * s.s, mesh, squash: 0 };
  });
  const hoops = LAP.map((p, i) => {
    const n = LAP[(i + 1) % LAP.length], q = LAP[(i + LAP.length - 1) % LAP.length];
    const mesh = hoop(ctx, i === 0);
    const f = floorAt(p.x, p.z, 99);
    mesh.position.set(p.x, f.y - 0.14, p.z);
    mesh.rotation.y = Math.atan2(-(n.z - q.z), n.x - q.x);
    mesh.visible = false;
    extras.add(mesh);
    return { ...p, y: f.y, mesh };
  });

  // ── solid things the shared colliders do not know (low: hop over them) ────
  const lows = [];
  for (const s of ctx.forest?.stumps ?? []) lows.push({ x: s.x, z: s.z, r: s.r * 0.9, top: getHeight(s.x, s.z) + s.top });
  for (const s of ctx.forest?.logs ?? []) {
    const n = Math.max(1, Math.round(s.len / (s.r * 1.2)));
    for (let k = 0; k <= n; k++) {
      const d = (k / n - 0.5) * s.len * 0.92;
      const x = s.x + Math.cos(s.yaw) * d, z = s.z - Math.sin(s.yaw) * d;
      lows.push({ x, z, r: s.r * 0.95, top: getHeight(x, z) + s.r * 1.8 });
    }
  }
  for (const s of ctx.forest?.mossyRocks ?? []) if (s.r > 0.45) lows.push({ x: s.x, z: s.z, r: s.r * 0.72, top: getHeight(s.x, s.z) + s.r * 0.8 });
  const near = lows.filter((s) => Math.hypot(s.x, s.z) < EDGE + 3);

  // ── state ─────────────────────────────────────────────────────────────────
  const S = {
    active: false, paused: false, x: home.x, y: 0, z: home.z, yaw: home.yaw, v: 0, vy: 0, steer: 0, lean: 0, pitch: 0,
    air: 0, surface: 'ground', crank: 0, spin: 0, wet: 0, jettyT: 9, blend: 0, look: 0, lookV: 0, bellT: 0, snailT: 9, idle: 0, floor: 0,
  };
  const input = { fwd: 0, turn: 0, hop: false };
  const keys = new Set();
  const stick = { x: 0, y: 0, on: false };
  const _p = { x: 0, z: 0 };
  const _c = { y: 0, kind: '' };
  let snail;

  function bridgeLocal(x, z) {
    const dx = x - BC.x, dz = z - BC.z;
    return { lx: dx * BU.x + dz * BU.z, lz: -dx * BU.z + dz * BU.x };
  }
  /** What carries the wheels at (x, z) for a bike at height y. */
  function floorAt(x, z, y, out = _f) {
    const g = getHeight(x, z);
    out.y = g;
    out.kind = 'ground';
    const b = bridgeLocal(x, z);
    if (Math.abs(b.lx) < 3.45 && Math.abs(b.lz) < 1.05) {
      const d = deckHeight(b.lx);
      if (y > d - 0.45 && d > g) {
        out.y = d;
        out.kind = 'bridge';
        return out;
      }
    }
    if (x > JETTY.x0 - 0.1 && x < JETTY.x1 && Math.abs(z - JETTY.z) < JETTY.half + 0.1 && y > JETTY.deck - 0.45) {
      out.y = JETTY.deck;
      out.kind = 'jetty';
      return out;
    }
    if (g < WL - 0.04 && isInWater(x, z, 0.8)) {
      out.y = Math.max(g, WL - 0.3);
      out.kind = 'water';
    }
    return out;
  }

  // ── the HUD of the ride ───────────────────────────────────────────────────
  const count = h('b', {}, '0/12');
  const acornChip = h('button', { class: 'ride-chip glass', type: 'button', title: 'Golden acorns', onclick: () => hint() }, h('span', { html: icon('acorn') }), count);
  const lapText = h('b', {}, 'Lap');
  const lapChip = h('button', { class: 'ride-chip glass', type: 'button', title: 'A lap of the glen (L)', onclick: () => (lap.on ? endLap(false) : startLap()) }, h('span', { html: icon('flag') }), lapText);
  const split = h('span', { class: 'ride-split', 'aria-hidden': 'true' });
  const offChip = h('button', { class: 'ride-chip glass', type: 'button', title: 'Hop off (Esc)', onclick: () => stop() }, h('span', { html: icon('close') }), 'Hop off');
  const nearText = h('span', { class: 'ride-near__text' }, '');
  const nearChip = h('button', { class: 'ride-near glass', type: 'button', onclick: () => lookCloser() }, touch ? h('span', { class: 'ride-near__key', html: icon('sparkle') }) : h('kbd', {}, '↵'), nearText);
  const keysHint = h('p', { class: 'ride-keys' }, ...[['W A S D', 'ride'], ['Space', 'hop'], ['B', 'bell'], ['L', 'lap'], ['Esc', 'hop off']].flatMap(([k, t]) => [h('kbd', {}, k), h('span', {}, t)]));
  const knob = h('span', { class: 'ride-stick__knob' });
  const stickEl = h('div', { class: 'ride-stick glass', 'aria-hidden': 'true' }, knob);
  const hopBtn = h('button', { class: 'ride-btn glass is-hop', type: 'button', 'aria-label': 'Hop', html: icon('arrowUp') });
  const bellBtn = h('button', { class: 'ride-btn glass', type: 'button', 'aria-label': 'Ring the bell', html: icon('bell') });
  const hud = h('div', { class: `ride-hud${touch ? ' is-touch' : ''}`, hidden: true }, h('div', { class: 'ride-hud__top' }, acornChip, lapChip, offChip), split, nearChip, touch ? [stickEl, h('div', { class: 'ride-btns' }, bellBtn, hopBtn)] : keysHint);
  ui.root.append(hud);
  const down = (el, fn) => el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fn();
  });
  down(hopBtn, () => (input.hop = true));
  down(bellBtn, () => ring());
  function stickMove(e) {
    const r = stickEl.getBoundingClientRect();
    const R = r.width / 2;
    let x = (e.clientX - r.left - R) / (R * 0.72), y = (e.clientY - r.top - R) / (R * 0.72);
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    stick.x = x;
    stick.y = y;
    knob.style.transform = `translate(${x * R * 0.55}px, ${y * R * 0.55}px)`;
  }
  stickEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    stick.on = true;
    stickEl.setPointerCapture(e.pointerId);
    stickMove(e);
  });
  stickEl.addEventListener('pointermove', (e) => stick.on && stickMove(e));
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
    stickEl.addEventListener(ev, () => {
      stick.on = false;
      stick.x = stick.y = 0;
      knob.style.transform = '';
    });

  function syncCount(pop = false) {
    count.textContent = `${found.size}/${ACORNS.length}`;
    acornChip.setAttribute('aria-label', `${found.size} of ${ACORNS.length} golden acorns found`);
    if (!pop) return;
    acornChip.classList.remove('is-pop');
    void acornChip.offsetWidth;
    acornChip.classList.add('is-pop');
  }
  /** A nudge towards the nearest acorn still out there. */
  function hint() {
    const left = acorns.filter((a) => !found.has(a.i)).sort((p, q) => Math.hypot(p.x - S.x, p.z - S.z) - Math.hypot(q.x - S.x, q.z - S.z));
    if (!left.length) return ui.toast('All twelve. The squirrels are speechless.', 3600, { icon: 'acorn', cls: 'is-gold' });
    ui.toast(`Rumour has it there is one ${left[0].hint}.`, 4800, { icon: 'acorn' });
  }

  // ── keys (captured before the page's own shortcuts while riding) ──────────
  const MAP = { w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' };
  function onKeyDown(e) {
    if (!S.active || S.paused || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
    const k = e.key.toLowerCase();
    const dir = MAP[k];
    let used = true;
    if (dir) keys.add(dir);
    else if (k === ' ') {
      if (e.target instanceof HTMLButtonElement) e.target.blur();
      if (!e.repeat) input.hop = true;
    } else if (k === 'b') ring();
    else if (k === 'l') lap.on ? endLap(false) : startLap();
    else if ((k === 'enter' || k === 'e') && candidate && !(e.target instanceof HTMLButtonElement)) lookCloser();
    else if (k === 'escape') stop();
    else used = false;
    if (used) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  function onKeyUp(e) {
    const dir = MAP[e.key.toLowerCase()];
    if (dir) keys.delete(dir);
  }
  const letGo = () => keys.clear();

  // ── a gamepad ─────────────────────────────────────────────────────────────
  const gp = { fwd: 0, turn: 0, was: [] };
  const dead = (v) => (Math.abs(v) < 0.16 ? 0 : v);
  function pad() {
    gp.fwd = gp.turn = 0;
    const p = [...(navigator.getGamepads?.() ?? [])].find((q) => q?.connected && q.mapping === 'standard');
    if (!p) return;
    const on = (i) => p.buttons[i]?.value ?? 0;
    const hit = (i) => on(i) > 0.5 && !gp.was[i];
    if (!S.paused) {
      gp.fwd = clamp(on(7) - on(6) + on(12) - on(13) - dead(p.axes[1] ?? 0), -1, 1);
      gp.turn = clamp(dead(p.axes[0] ?? 0) + on(15) - on(14), -1, 1);
      if (hit(0)) input.hop = true;
      if (hit(4) || hit(5)) ring();
      if (hit(2)) lookCloser();
      if (hit(3)) lap.on ? endLap(false) : startLap();
      if (hit(1)) setTimeout(stop);
    } else if (hit(1)) ui.isModalOpen ? ui.closeModal('user') : ui.closePanel();
    gp.was = p.buttons.map((b) => b.value > 0.5);
  }

  // ── the bell: villagers answer ────────────────────────────────────────────
  let people = null;
  const greeted = new Set();
  function villagers() {
    if (people) return people;
    people = [];
    scene.traverse((o) => {
      const p = o.userData.person;
      if (p && p !== rider) people.push({ p, o, name: o.name === 'jonny' ? 'jonny' : (p.name ?? ''), n: 0, back: 0, was: null });
    });
    return people;
  }
  const _w = new THREE.Vector3();
  function ring() {
    if (S.bellT > 0) return;
    S.bellT = 0.35;
    play('bikebell');
    let best = null, bd = Infinity;
    for (const v of villagers()) {
      v.o.getWorldPosition(_w);
      const far = Math.hypot(_w.x - S.x, _w.z - S.z);
      // (somebody who has not answered yet goes first: neighbours take turns)
      const d = far + (greeted.has(v.o.uuid) ? 4 : 0);
      if (far < 6.5 && d < bd && Math.abs(_w.y - S.y) < 3.2) {
        bd = d;
        best = v;
      }
    }
    if (!best) return;
    const lines = LINES[best.name] ?? LINES[''];
    ui.speech(lines[best.n++ % lines.length], best.o);
    if (!best.back) {
      best.was = best.p.action;
      best.p.setAction(best.was === 'sit' || best.was === 'ride' ? best.was : 'wave');
    }
    best.back = 2.4;
    greeted.add(best.o.uuid);
    if (greeted.size >= villagers().filter((v) => inReach(v)).length) ctx.feats?.award('bell', { delay: 1200 });
  }
  function inReach(v) {
    v.o.getWorldPosition(_w);
    return _w.y - getHeight(_w.x, _w.z) < 3.2;
  }

  // ── a lap of the glen ─────────────────────────────────────────────────────
  const lap = { on: false, next: 0, t: 0, count: 0, tape: null, rival: null };
  let mine = null; // the visitor's best lap, as a ghost
  try {
    mine = unpack(localStorage.getItem(GHOST_KEY));
  } catch {
    /* no ghost yet */
  }
  let ghost = null;
  /** Who to race: the lap from a link until it is beaten, then one's own best. */
  const rival = () => {
    const guest = ctx.play?.challenge;
    return guest && !(mine && mine.t < guest.t) ? guest : mine;
  };
  function share(code, t) {
    const url = raceLink(code), text = `I rode a lap of ${ctx.content.profile.name}’s Woodland in ${fmt(t)}. Catch my ghost!`;
    if (touch && navigator.share) return navigator.share({ title: text, text, url }).catch(() => {});
    const done = () => ui.toast('Link copied. Whoever opens it races your ghost.', 4200, { icon: 'link' });
    return navigator.clipboard?.writeText ? navigator.clipboard.writeText(url).then(done, () => ui.toast(url, 9000, { icon: 'link' })) : ui.toast(url, 9000, { icon: 'link' });
  }
  const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  function startLap() {
    lap.on = true;
    lap.next = 0;
    lap.t = 0;
    lap.count = 0;
    lap.tape = recorder();
    lap.rival = rival();
    if (lap.rival) ghost ??= createGhost(ctx, leaner); // (now: later there is a clock running)
    ghost?.hide();
    split.classList.remove('is-on');
    for (const o of hoops) o.mesh.visible = true;
    const best = ctx.feats?.best('lap');
    const foe = lap.rival && (lap.rival === mine ? 'Your best lap rides along as a ghost' : 'The ghost from the link rides along');
    ui.toast(`Through the flower hoops, in order. The clock starts at the first one. ${foe ? `${foe}: ${fmt(lap.rival.t)}.` : best ? `Best: ${fmt(best)}.` : ''}`, 5600, { icon: 'flag' });
    lapText.textContent = '0:00.0';
    lapChip.classList.add('is-on');
  }
  function endLap(done) {
    lap.on = false;
    for (const o of hoops) o.mesh.visible = false;
    lapChip.classList.remove('is-on');
    if (!done) ghost?.hide();
    const t = lap.t;
    if (done) {
      const medal = MEDALS.find((m) => t <= m.s);
      const r = ctx.feats?.record('lap', Math.round(t * 10) / 10, (a, b) => a < b);
      play('fanfare');
      burst(S.x, S.y + 1.2, S.z, ['#ffe08a', '#c9563d', '#bff3df'], 40, 3.4);
      const code = lap.tape.pack(t), foe = lap.rival;
      const word = foe && foe !== mine ? (t < foe.t ? ' You beat the ghost from the link!' : ` The ghost was ${(t - foe.t).toFixed(1)} s ahead.`) : r?.isBest ? ' A new best.' : ` Best so far: ${fmt(r?.best ?? t)}.`;
      ui.toast(`${fmt(t)}${medal ? ` — ${medal.name}!` : ''}${word}`, code ? 11000 : 6500, { icon: 'flag', cls: 'is-gold', action: code && { label: 'Challenge a friend', onClick: () => share(code, t) } });
      ctx.feats?.award('lap', { delay: 1600 });
      if (foe && t < foe.t) ctx.feats?.award('ghost', { delay: 2600 });
      const me = (!mine || t < mine.t) && unpack(code);
      if (me) {
        mine = me;
        try {
          localStorage.setItem(GHOST_KEY, code);
        } catch {
          /* private mode: kept for this visit */
        }
      }
    }
    const best = ctx.feats?.best('lap');
    lapText.textContent = best ? fmt(best) : 'Lap';
  }
  function updateLap(dt, t) {
    if (!lap.on) return;
    if (lap.count > 0) {
      lap.t += dt;
      lapText.textContent = fmt(lap.t);
      lap.tape.add(lap.t, S.x, S.y, S.z, S.yaw);
    }
    hoops.forEach((o, i) => {
      const next = i === lap.next;
      const want = next ? 1.12 + 0.05 * Math.sin(t * 6) : 0.86;
      o.mesh.scale.setScalar(o.mesh.scale.x + (want - o.mesh.scale.x) * damp(8, dt));
      o.mesh.userData.setLit(next ? 1 : 0.12);
    });
    const g = hoops[lap.next];
    if (Math.hypot(g.x - S.x, g.z - S.z) < 1.35 && Math.abs(S.y - g.y) < 2.4) {
      play('note', { midi: 72 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, lap.count)], decay: 0.5 });
      burst(g.x, g.y + 1, g.z, ['#ffe08a', '#fff8e6'], 14, 2.2);
      if (lap.count === 0) {
        lap.tape.add(0, S.x, S.y, S.z, S.yaw);
        if (lap.rival) ghost.show(lap.rival === mine ? '#b9e4ff' : '#ffd98a');
      } else if (lap.rival) {
        const d = lap.t - lap.rival.splits[lap.count];
        split.textContent = `${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(1)}`;
        split.className = `ride-split is-${d < 0 ? 'ahead' : 'behind'}`;
        void split.offsetWidth;
        split.classList.add('is-on');
      }
      lap.count++;
      if (lap.count > LAP.length) return endLap(true);
      lap.next = lap.count % LAP.length;
    }
  }

  // ── sparks: dust, splashes, confetti ──────────────────────────────────────
  function burst(x, y, z, colors, n = 14, speed = 1.8, opts = {}) {
    if (reduced) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, u = Math.random();
      const k = speed * (0.4 + 0.6 * Math.random());
      sparks.emit(x, y, z, Math.cos(a) * k * (1 - u * 0.6), k * (0.4 + u), Math.sin(a) * k * (1 - u * 0.6), colors[i % colors.length], opts);
    }
  }

  // ── taking an acorn ───────────────────────────────────────────────────────
  function take(a) {
    found.add(a.i);
    a.taken = 0.0001;
    try {
      localStorage.setItem(ACORN_KEY, JSON.stringify([...found]));
    } catch {
      /* this visit only */
    }
    play('acorn', { n: found.size });
    burst(a.x, a.y, a.z, ['#ffe08a', '#ffc24a', '#fff8e6'], 22, 2.4);
    syncCount(true);
    const left = ACORNS.length - found.size;
    if (left > 0) ui.toast(found.size === 1 ? `A golden acorn! ${left} more are hidden in the glen.` : `Golden acorn: ${found.size} of ${ACORNS.length}`, 2800, { icon: 'acorn', cls: 'is-gold' });
    else finale();
  }
  function finale() {
    ctx.feats?.award('acorns', { delay: 2600 });
    play('fanfare');
    ui.toast('All twelve golden acorns! The squirrels gild your bike and lend you a hat.', 8000, { icon: 'acorn', cls: 'is-gold' });
    gild();
    ctx.play?.fireworks?.(S.x, S.z);
  }
  /** The reward: a golden bike and an acorn hat, for good. */
  function gild() {
    if (!allAcorns() || bike.golden) return;
    const old = bike;
    bike = ctx.play.makeLoaner({ golden: true });
    ctx.play.swapParked(bike);
    if (old.group.parent === leaner) {
      old.group.removeFromParent();
      leaner.add(bike.group);
      bike.group.position.set(0, 0, 0);
      bike.group.rotation.set(0, 0, 0);
      dressUp();
    }
  }

  // ── what is near enough to look at ────────────────────────────────────────
  let candidate = null;
  let candT = 0;
  function findCandidate() {
    let best = null, bd = 2.7;
    for (const hs of ctx.interactions.hotspots) {
      if (hs === ctx.play.loanerHotspot || !hs.enabled || !(hs.entryId || hs.kind === 'secret')) continue;
      if (hs.night && !ctx.env?.isNight) continue;
      hs.object.getWorldPosition(_w);
      const d = Math.hypot(_w.x - S.x, _w.z - S.z);
      const dy = _w.y - S.y;
      if (d < bd && dy < 2.6 && dy > -1.5) {
        bd = d;
        best = hs;
      }
    }
    if (best === candidate) return;
    candidate = best;
    if (best) nearText.textContent = best.entryId ? `Look at “${best.label ?? ctx.content.entries[best.entryId]?.title}”` : 'Look closer…';
    nearChip.classList.toggle('is-on', !!best);
  }
  function lookCloser() {
    const hs = candidate;
    if (!hs) return;
    keys.clear();
    S.v = 0;
    ctx.interactions.activate(hs);
  }

  // ── the ride itself ───────────────────────────────────────────────────────
  function step(dt) {
    pad();
    const fwd = clamp((keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0) - stick.y + gp.fwd, -1, 1);
    const turn = clamp((keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0) + stick.x * Math.abs(stick.x) * 1.1 + gp.turn, -1, 1);
    const grounded = S.air <= 0;
    S.idle = fwd || turn || S.air ? 0 : S.idle + dt;

    // throttle & brake
    const wet = S.surface === 'water';
    const top = V_MAX * (wet ? 0.45 : 1);
    if (grounded) {
      if (fwd > 0) S.v += (S.v < 0 ? 14 : 7.5 * (1 - Math.max(0, S.v) / top)) * fwd * dt;
      else if (fwd < 0) S.v += (S.v > 0.2 ? 13 : 5 * (1 - Math.min(1, -S.v / 1.8))) * fwd * dt;
      S.v -= S.v * (fwd ? 0.18 : 0.75) * dt;
      if (wet) S.v -= S.v * 2.2 * dt;
      S.v -= Math.sin(S.pitch) * 6.5 * dt;
      if (!fwd && Math.abs(S.v) < 0.25 && Math.abs(S.pitch) < 0.12) S.v *= Math.exp(-6 * dt);
    }
    // steer: tight when slow, wide when fast; the bike leans into it
    S.steer += (turn - S.steer) * damp(8, dt);
    const speed = Math.abs(S.v);
    const rate = (0.9 + 1.7 * Math.min(1, speed / 2.2)) * (1 - 0.35 * Math.min(1, speed / V_MAX)) * (grounded ? 1 : 0.45);
    S.yaw -= S.steer * rate * dt * (S.v < -0.1 ? -1 : 1);
    const wantLean = grounded ? S.steer * Math.min(1, speed / 3) * 0.42 : S.steer * 0.2;
    S.lean += (wantLean - S.lean) * damp(7, dt);

    // move, then let the world push back
    const cx = Math.cos(S.yaw), cz = -Math.sin(S.yaw);
    const ox = S.x, oz = S.z;
    _p.x = S.x + cx * S.v * dt;
    _p.z = S.z + cz * S.v * dt;
    const wantX = _p.x, wantZ = _p.z;
    ctx.colliders.resolve(_p, RADIUS);
    for (const s of near) {
      if (S.y > s.top - 0.06) continue;
      const dx = _p.x - s.x, dz = _p.z - s.z, m = s.r + RADIUS;
      const d2 = dx * dx + dz * dz;
      if (d2 >= m * m) continue;
      const d = Math.sqrt(d2) || 1e-4;
      _p.x = s.x + (dx / d) * m;
      _p.z = s.z + (dz / d) * m;
    }
    // the Schneckenpost has right of way
    snail ??= scene.getObjectByName('ambient:schneckenpost') ?? null;
    if (snail) {
      snail.getWorldPosition(_w);
      const dx = _p.x - _w.x, dz = _p.z - _w.z, d = Math.hypot(dx, dz) || 1e-4, m = 1.15;
      if (d < m && Math.abs(_w.y - S.y) < 1.6) {
        _p.x = _w.x + (dx / d) * m;
        _p.z = _w.z + (dz / d) * m;
        if (S.snailT > 6) {
          S.snailT = 0;
          ui.speech('Obacht! The post has right of way.', snail);
        }
      }
    }
    // the bridge: rails on both sides, solid from below
    {
      const b = bridgeLocal(_p.x, _p.z);
      if (Math.abs(b.lx) < 3.2 && Math.abs(b.lz) < 1.35) {
        const d = deckHeight(b.lx);
        const onDeck = S.y > d - 0.45;
        const side = Math.sign(b.lz) || 1;
        let lz = b.lz;
        if (onDeck && Math.abs(b.lx) < 2.9 && S.y < d + 0.75) lz = clamp(lz, -0.74, 0.74);
        else if (!onDeck) lz = side * 1.35;
        if (lz !== b.lz) {
          _p.x += -BU.z * (lz - b.lz);
          _p.z += BU.x * (lz - b.lz);
        }
      }
    }
    // the edge of the glen
    const er = Math.hypot(_p.x, _p.z * 1.05);
    if (er > EDGE) {
      _p.x *= EDGE / er;
      _p.z *= EDGE / er;
      if (!S.edgeTold) {
        S.edgeTold = true;
        ui.toast('Beyond here the forest gets deep. Better turn round.', 3600, { icon: 'leaf' });
      }
    } else if (er < EDGE - 4) S.edgeTold = false;
    const push = Math.hypot(_p.x - wantX, _p.z - wantZ);
    if (push > 1e-4) {
      const moved = (_p.x - ox) * cx + (_p.z - oz) * cz;
      const got = dt > 0 ? moved / dt : 0;
      if (speed > 2.6 && Math.abs(got) < speed * 0.45) {
        play('knock', { pitch: 0.7, gain: 0.8 });
        burst(_p.x + cx * 0.4, S.y + 0.4, _p.z + cz * 0.4, ['#c9b78a', '#8fa35a'], 8, 1.4, { gravity: 3 });
        S.v = -Math.sign(S.v) * 0.9;
      } else S.v = clamp(got, -speed, speed);
    }
    S.x = _p.x;
    S.z = _p.z;

    // up and down
    const f = floorAt(S.x, S.z, S.y + 0.1);
    const groundRate = dt > 0 ? clamp((f.y - S.floor) / dt, -4.5, 4.5) : 0;
    S.floor = f.y;
    if (input.hop && grounded) {
      S.vy = Math.max(S.vy, 0) * 0.5 + (wet ? 2.6 : 4.1);
      S.air = 0.001;
      play('pop');
    }
    input.hop = false;
    S.vy -= G * dt;
    S.y += S.vy * dt;
    const landed = S.y <= f.y;
    if (landed || (S.air <= 0 && S.vy <= 0.2 && S.y - f.y < 0.07)) {
      const impact = -S.vy;
      if (S.air > 0.12 && f.kind === 'water') {
        play('splash', { size: clamp(impact / 5, 0.5, 1.6) });
        burst(S.x, WL + 0.05, S.z, ['#dff2ee', '#a9d6d2', '#ffffff'], Math.round(14 + impact * 5), 1.4 + impact * 0.35, { gravity: 9 });
        if (S.jettyT < 2.2) ctx.feats?.award('cannonball', { delay: 700 });
      } else if (S.air > 0.35) {
        play('knock', { pitch: 0.55, gain: clamp(impact / 7, 0.2, 0.8) });
        burst(S.x, f.y + 0.08, S.z, ['#c9b78a', '#a99468'], 10, 1.2, { gravity: 2.5 });
      }
      S.y = f.y;
      // (over a crest the wheels leave the ground by themselves)
      S.vy = Math.max(0, groundRate);
      S.air = 0;
    } else S.air += dt;
    if (S.surface !== 'water' && f.kind === 'water' && S.air <= 0 && speed > 0.8) {
      play('splash', { size: 0.45 });
      burst(S.x, WL + 0.05, S.z, ['#dff2ee', '#a9d6d2'], 10, 1.3, { gravity: 9 });
    }
    S.jettyT = f.kind === 'jetty' ? 0 : S.jettyT + dt;
    if (S.air <= 0) S.surface = f.kind;
    if (S.surface === 'water' && S.air <= 0 && speed > 1 && Math.random() < dt * 14) sparks.emit(S.x - cx * 0.4, WL + 0.03, S.z - cz * 0.4, -cx * 0.6, 1.1, -cz * 0.6, '#dff2ee', { gravity: 8 });
    if (S.surface === 'ground' && S.air <= 0 && speed > 4.6 && Math.random() < dt * 9) sparks.emit(S.x - cx * 0.45, S.y + 0.05, S.z - cz * 0.45, -cx * 0.5, 0.5, -cz * 0.5, '#c9b78a', { gravity: 1.2, size: 0.8 });

    // springs
    for (const s of springs) {
      const d = Math.hypot(S.x - s.x, S.z - s.z);
      if (d < s.r && S.y < s.top + 0.08 && S.vy < 1.5) {
        S.y = Math.max(S.y, s.top - 0.1);
        S.vy = 7.4;
        S.air = 0.05;
        S.v = Math.max(S.v, 1.4);
        s.squash = 1;
        play('boing', { pitch: 0.9 + Math.random() * 0.25 });
        burst(s.x, s.top, s.z, ['#fff6e2', '#e8876a'], 12, 1.8, { gravity: 3 });
      }
      if (s.squash > 0.001) {
        s.squash *= Math.exp(-3.2 * dt);
        const w = s.squash * Math.cos((1 - s.squash) * 22);
        s.mesh.scale.set(1 + w * 0.18, 1 - w * 0.34, 1 + w * 0.18);
      }
    }

    // pitch: both wheels on the ground, the nose follows the flight in the air
    const wb = bike.dims.wheelbase * 0.5;
    let pitch;
    if (S.air <= 0) {
      const a = floorAt(S.x + cx * wb, S.z + cz * wb, S.y + 0.1).y, b = floorAt(S.x - cx * wb, S.z - cz * wb, S.y + 0.1).y;
      pitch = clamp(Math.atan2(a - b, wb * 2), -0.6, 0.6);
    } else pitch = clamp(Math.atan2(S.vy, Math.max(2.5, speed)) * 0.45, -0.5, 0.5);
    S.pitch += (pitch - S.pitch) * damp(S.air > 0 ? 5 : 14, dt);

    // legs and wheels
    const pedalling = fwd > 0.05 && S.air <= 0;
    S.crank += ((pedalling ? 3.2 + speed * 1.15 : 0) - S.crank) * damp(6, dt);
    S.phase = (S.phase ?? 0) + S.crank * dt;
    bike.setSpin(S.v / bike.dims.wheelRadius, S.crank);
    bike.update(dt);
    rider.setPhase(S.phase, S.air > 0.15 ? 1 : 0);

    // acorns
    for (const a of acorns) {
      if (found.has(a.i)) continue;
      const dy = a.y - (S.y + 0.65);
      if (Math.hypot(a.x - S.x, a.z - S.z) < 0.85 && Math.abs(dy) < 0.95) take(a);
    }
    if (S.bellT > 0) S.bellT -= dt;
    S.snailT += dt;
  }

  // ── the camera on its leash ───────────────────────────────────────────────
  const camPos = new THREE.Vector3(), camAt = new THREE.Vector3(), want = new THREE.Vector3(), wantAt = new THREE.Vector3(), from = new THREE.Vector3(), fromAt = new THREE.Vector3(), probe = new THREE.Vector3(), foc = new THREE.Vector3();
  let camYaw = 0, reach = 1, fov0 = 40;
  rig.lensScale = 1;
  function placeCamera(dt, snap = false) {
    let d = S.yaw - camYaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    camYaw += snap ? d : d * damp(S.air > 0 ? 2 : 3.4, dt);
    S.look += (S.lookV - S.look) * damp(8, dt);
    if (!dragging) S.lookV *= Math.exp(-1.6 * dt * (Math.abs(S.v) > 0.5 ? 1 : 0.15));
    const a = camYaw + S.look;
    const portrait = camera.aspect < 0.9;
    const dist = portrait ? 6.2 : 5.3, up = portrait ? 2.7 : 2.3;
    const fx = Math.cos(a), fz = -Math.sin(a);
    wantAt.set(S.x + fx * 1.1, S.y + 1.05, S.z + fz * 1.1);
    // pull in when a trunk, a cap or a wall would sit between the lens and the rider
    let free = 1;
    for (let k = 1; k <= 7; k++) {
      const s = k / 7;
      probe.set(S.x - fx * dist * s, S.y + 0.7 + (up - 0.7) * s, S.z - fz * dist * s);
      if (rig.obstacles.penetration(probe, { ground: false }) > 0.12) {
        free = Math.max(0.3, (k - 1.2) / 7);
        break;
      }
    }
    reach += (free - reach) * damp(free < reach ? 14 : 2.2, dt);
    if (snap) reach = free;
    want.set(S.x - fx * dist * reach, S.y + 0.7 + (up - 0.7) * (0.55 + 0.45 * reach), S.z - fz * dist * reach);
    want.y = Math.max(want.y, floorAt(want.x, want.z, 99, _c).y + 0.6, WL + 0.6);
    if (snap) {
      camPos.copy(want);
      camAt.copy(wantAt);
    } else {
      const k = damp(9, dt);
      camPos.x += (want.x - camPos.x) * k;
      camPos.z += (want.z - camPos.z) * k;
      camPos.y += (want.y - camPos.y) * damp(5, dt);
      camAt.lerp(wantAt, damp(12, dt));
    }
    // (hopping on: glide from wherever the camera was)
    const b = S.blend;
    const e = b * b * (3 - 2 * b);
    probe.lerpVectors(from, camPos, e);
    want.lerpVectors(fromAt, camAt, e);
    foc.set(S.x, S.y + 0.7, S.z);
    rig.lensScale = 1 - 0.72 * e; // (a wider depth of field: you want to see where you are going)
    rig.setOverride(probe, want, foc);
    const fov = fov0 + ((portrait ? 62 : 50 + Math.min(1, Math.abs(S.v) / V_MAX) * (reduced ? 0 : 5)) - fov0) * e;
    if (Math.abs(camera.fov - fov) > 0.02) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }
  let dragging = false;
  const g = ctx.interactions.gestures;
  g?.on('dragstart', () => (dragging = true));
  g?.on('dragend', () => (dragging = false));
  g?.on('drag', ({ dx }) => {
    if (S.active && !S.paused) S.lookV = clamp(S.lookV - dx * 0.006, -2.6, 2.6);
  });

  function pose() {
    root.position.set(S.x, S.y, S.z);
    root.rotation.set(0, S.yaw, 0);
    leaner.rotation.set(S.lean, 0, S.pitch, 'ZXY');
  }

  function takeCamera() {
    from.copy(camera.position);
    camera.getWorldDirection(fromAt);
    fromAt.multiplyScalar(Math.max(3, camera.position.distanceTo(root.position))).add(camera.position);
    fov0 = camera.fov;
    S.blend = 0;
  }

  // ── the loop (before the camera rig, order 80) ────────────────────────────
  let clock = 0;
  let homeT = 0; // (the ghost finishes its lap after the rider has)
  engine.addUpdate((dt, t) => {
    const show = S.active;
    for (const a of acorns) {
      if (a.taken > 0 && a.taken < 1) {
        a.taken = Math.min(1, a.taken + dt * 2.4);
        a.mesh.position.y = a.y + a.taken * 1.1;
        a.mesh.scale.setScalar(SIZE * Math.max(0.001, 1 - a.taken * a.taken));
      } else {
        a.mesh.visible = show && !found.has(a.i);
        if (!a.mesh.visible) continue;
        a.mesh.position.y = a.y + (reduced ? 0 : Math.sin(t * 2 + a.i) * 0.06);
      }
      a.mesh.rotation.y = t * 1.6 + a.i;
      if (show && !found.has(a.i) && Math.random() < dt * 1.6 && Math.hypot(a.x - S.x, a.z - S.z) < 16)
        sparks.emit(a.x + (Math.random() - 0.5) * 0.35, a.y + (Math.random() - 0.5) * 0.3, a.z + (Math.random() - 0.5) * 0.35, 0, 0.18, 0, '#ffe08a', { gravity: -0.1, life: 1.1 });
    }
    sparks.update(dt);
    if (people) for (const v of people) if (v.back > 0 && (v.back -= dt) <= 0) {
      v.back = 0;
      v.p.setAction(v.was);
    }
    if (!S.active) return;
    // a page or a card is open: the bike waits, the camera belongs to the page
    const reading = ui.isPanelOpen || ui.isModalOpen || ctx.play?.busy;
    if (reading !== S.paused) {
      S.paused = reading;
      keys.clear();
      hud.classList.toggle('is-paused', reading);
      if (reading) {
        rig.lensScale = 1;
        rig.clearOverride();
        rider.setAction('ride');
      } else {
        takeCamera();
        rider.setAction('cycle');
      }
    }
    if (S.paused) {
      pad();
      if (ui.isModalOpen && !ui.isPanelOpen) rig.setOverride(camera.position, camAt, foc);
      return;
    }
    // small steps: a slow frame never tunnels through a wall
    let left = Math.min(dt, 0.12);
    while (left > 1e-5) {
      const s = Math.min(left, 1 / 60);
      step(s);
      left -= s;
    }
    updateLap(dt, t);
    if (ghost?.group.visible) ghost.place(lap.rival, lap.on ? lap.t : (homeT += dt), S);
    if (lap.on) homeT = lap.t;
    pose();
    S.blend = Math.min(1, S.blend + dt / (reduced ? 0.01 : 1.3));
    placeCamera(dt);
    ctx.interactions.near = S; // (✦ markers follow the rider)
    clock += dt;
    if (clock - candT > 0.15) {
      candT = clock;
      findCandidate();
    }
  }, 40);

  // ── hop on / hop off ──────────────────────────────────────────────────────
  async function start() {
    if (S.active || !rig) return;
    if (ui.isPanelOpen) ui.closePanel?.();
    ctx.audio?.unlock?.();
    if (allAcorns() && !bike.golden) gild();
    S.x = home.x;
    S.z = home.z;
    S.yaw = home.yaw;
    S.v = S.vy = S.air = S.steer = S.lean = S.pitch = S.look = S.lookV = 0;
    S.floor = S.y = floorAt(S.x, S.z, 1).y;
    S.paused = false;
    camYaw = S.yaw;
    const far = Math.hypot(camera.position.x - S.x, camera.position.z - S.z) > 26 || rig.spot === 'code' || rig.spot === 'bikes' || rig.spot === 'interior';
    if (far) await ui.fade(true);
    leaner.add(bike.group);
    bike.group.position.set(0, 0, 0);
    bike.group.rotation.set(0, 0, 0);
    dressUp();
    root.visible = true;
    pose();
    S.active = true;
    ctx.riding = true;
    ui.root.classList.add('is-riding');
    hud.hidden = false;
    syncCount();
    endLap(false);
    takeCamera();
    placeCamera(1 / 60, true);
    if (far) {
      S.blend = 1;
      placeCamera(1 / 60, true);
      ui.fade(false);
    }
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('blur', letGo);
    play('bikebell');
    ctx.play?.onRideChange?.(true);
    const first = ctx.feats?.award('ride', { quiet: true });
    if (first || found.size === 0) ui.toast(touch ? 'The thumb stick rides, the arrow hops. Golden acorns are hidden all over the glen.' : 'WASD or the arrows ride, Space hops. Golden acorns are hidden all over the glen.', 6500, { icon: 'bikes' });
  }

  function stop({ goTo } = {}) {
    if (!S.active) return;
    S.active = false;
    ctx.riding = false;
    ctx.interactions.near = null;
    keys.clear();
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
    window.removeEventListener('blur', letGo);
    endLap(false);
    hud.hidden = true;
    hud.classList.remove('is-paused');
    candidate = null;
    nearChip.classList.remove('is-on');
    ui.root.classList.remove('is-riding');
    root.visible = false;
    ctx.play?.park?.(bike);
    ctx.play?.onRideChange?.(false);
    // back to the place we are nearest to
    let best = 'glen', bd = 13;
    for (const s of SPOTS) {
      if (s.id === 'glen') continue;
      const d = Math.hypot(s.focus[0] - S.x, s.focus[2] - S.z) + (s.id === 'code' ? 4 : 0);
      if (d < bd) {
        bd = d;
        best = s.id;
      }
    }
    rig.lensScale = 1;
    rig.clearOverride();
    if (goTo !== null) rig.goTo(goTo ?? best);
  }

  const api = {
    start,
    stop,
    get active() {
      return S.active;
    },
    /** (debug) */
    state: S,
    keys,
    acorns,
    found,
    lap,
    startLap,
    get ghost() {
      return ghost;
    },
    floorAt: (x, z, y = 99) => ({ ...floorAt(x, z, y) }),
    blockers: near,
    teleport(x, z, yaw = S.yaw) {
      S.x = x;
      S.z = z;
      S.yaw = yaw;
      S.v = S.vy = 0;
      S.floor = S.y = floorAt(x, z, 1.4).y;
      S.air = 0;
      S.blend = 1;
      camYaw = yaw;
      pose();
      placeCamera(1 / 60, true);
    },
  };
  return api;
}
