// ─────────────────────────────────────────────────────────────────────────────
// The fairy ring sings: five bell mushrooms sprout in its heart. They hum a
// phrase, you answer; each round adds the next bar of a tune everybody knows.
// Once the tune is home they make up their own, one note longer every round.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getHeight } from '../world/ground.js';
import { clamp, damp } from '../core/rng.js';
import { openStage } from './stage.js';

const SHROOMS = [
  { color: '#e2553a', midi: 67, s: 1.12 },
  { color: '#f0a63a', midi: 69, s: 1.04 },
  { color: '#8fbf52', midi: 71, s: 0.97 },
  { color: '#4fb3bd', midi: 72, s: 0.9 },
  { color: '#9a7bd8', midi: 74, s: 0.84 },
];
/** Bruder Jakob, bar by bar. */
const TUNE = [[0, 1, 2, 0], [0, 1, 2, 0], [2, 3, 4], [2, 3, 4]];
const TUNE_BEAT = [[1, 1, 1, 1], [1, 1, 1, 1], [1, 1, 2], [1, 1, 2]];

function capGeometry() {
  const pts = [[0, 0.2], [0.06, 0.196], [0.12, 0.17], [0.165, 0.12], [0.186, 0.05], [0.19, 0.012], [0.178, 0], [0.14, 0.014], [0.04, 0.03], [0, 0.03]];
  return new THREE.LatheGeometry(pts.reverse().map((p) => new THREE.Vector2(...p)), 26);
}

export function createMelody(ctx) {
  const ring = ctx.forest?.fairyRing;
  const ui = ctx.ui;
  const root = new THREE.Group();
  root.name = 'melody';
  const cap = capGeometry();
  const dots = mergeGeometries([[0.4, 0.75, 0.03], [1.7, 0.95, 0.024], [2.9, 0.7, 0.028], [4.2, 0.98, 0.022], [5.3, 0.72, 0.03], [0.9, 0.35, 0.02], [3.6, 0.38, 0.022]].map(([a, e, r]) => {
    const R = 0.183;
    const g = new THREE.SphereGeometry(r, 8, 6).scale(1, 0.5, 1);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e))));
    return g.translate(Math.cos(a) * Math.cos(e) * R, 0.02 + Math.sin(e) * R * 0.97, Math.sin(a) * Math.cos(e) * R);
  }));
  const stem = new THREE.CylinderGeometry(0.036, 0.056, 0.3, 12).translate(0, -0.13, 0);
  const cream = new THREE.MeshStandardMaterial({ color: '#f4ead2', roughness: 0.8 });
  const items = SHROOMS.map((s, i) => {
    const a = (i - 2) * 0.31;
    const g = new THREE.Group();
    const x = Math.sin(a) * 1.75, z = 1.35 - Math.cos(a) * 1.75;
    g.position.set(ring.x + x * 0.88, 0, ring.z + z + 0.25);
    g.position.y = getHeight(g.position.x, g.position.z);
    const head = new THREE.Group();
    head.position.y = 0.27;
    const mat = new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.42, emissive: s.color, emissiveIntensity: 0.08 });
    head.add(new THREE.Mesh(cap, mat), new THREE.Mesh(dots, cream), new THREE.Mesh(stem, cream));
    head.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.29, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.05;
    hit.userData.i = i;
    head.add(hit);
    g.add(head);
    root.add(g);
    return { ...s, i, g, head, mat, hit, grow: 0, v: 0, sq: 0, sqv: 0, glow: 0 };
  });

  // notes that rise from a struck cap
  const N = 40;
  const nPos = new Float32Array(N * 3).fill(-99), nCol = new Float32Array(N * 3);
  const nGeo = new THREE.BufferGeometry();
  nGeo.setAttribute('position', new THREE.BufferAttribute(nPos, 3));
  nGeo.setAttribute('color', new THREE.BufferAttribute(nCol, 3));
  const tex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(23, 48, 12, 9, -0.35, 0, 7);
    g.fill();
    g.fillRect(31, 10, 5, 38);
    g.beginPath();
    g.moveTo(31, 10);
    g.quadraticCurveTo(52, 18, 48, 36);
    g.quadraticCurveTo(46, 24, 31, 24);
    g.fill();
    return new THREE.CanvasTexture(c);
  })();
  const notes = new THREE.Points(nGeo, new THREE.PointsMaterial({ size: 0.26, map: tex, vertexColors: true, transparent: true, alphaTest: 0.05, depthWrite: false }));
  notes.frustumCulled = false;
  root.add(notes);
  const live = [];
  let ni = 0;

  const S = { phase: 'off', seq: [], beats: [], at: 0, wait: 0, i: 0, round: 0, mode: 'tune', lives: 0 };
  let stage = null;
  const _c = new THREE.Color();

  function strike(i, quiet = false) {
    const m = items[i];
    m.sqv -= 4.6;
    m.glow = 1;
    if (!quiet) ctx.audio?.play?.('note', { midi: m.midi });
    if (ctx.engine.reducedMotion) return;
    const k = ni++ % N;
    live[k] = { t: 0, x: m.g.position.x, y: m.g.position.y + 0.55, z: m.g.position.z, w: Math.random() * 6 };
    _c.set(m.color).lerp(new THREE.Color('#ffffff'), 0.35).toArray(nCol, k * 3);
    nGeo.attributes.color.needsUpdate = true;
  }

  function listen(delay = 0.7) {
    S.phase = 'listen';
    S.i = 0;
    S.wait = delay;
    stage.say('Listen…');
    stage.score(S.mode === 'tune' ? `Bar ${S.round} of ${TUNE.length}` : `${S.seq.length} notes`);
  }
  function next() {
    S.round++;
    if (S.mode === 'tune') {
      S.seq = TUNE.slice(0, S.round).flat();
      S.beats = TUNE_BEAT.slice(0, S.round).flat();
    } else {
      S.seq.push(Math.floor(Math.random() * 5));
      S.beats = S.seq.map(() => 0.9);
    }
    listen(S.round === 1 ? 1.1 : 0.9);
  }
  function won() {
    S.phase = 'party';
    S.wait = 3.4;
    S.i = 0;
    ctx.audio?.play?.('fanfare');
    stage.say('Bruder Jakob! The whole ring sings along.');
    ctx.play?.fireworks?.(ring.x, ring.z);
    ctx.feats?.award('melody', { delay: 1400 });
  }
  function answer(i) {
    if (S.phase === 'free') return strike(i);
    if (S.phase !== 'answer') return;
    strike(i, true);
    if (i !== S.seq[S.i]) {
      ctx.audio?.play?.('wrong');
      if (S.mode === 'endless') {
        const len = Math.max(0, S.seq.length - 1);
        const r = ctx.feats?.record('melody', len);
        stage.say(`${len} in a row${r?.isBest && len ? ', your best yet' : r?.best ? ` (best: ${r.best})` : ''}. They hum a new one…`);
        S.seq = [];
        S.round = 0;
        S.phase = 'pause';
        S.wait = 2.6;
      } else {
        stage.say('Almost. Once more…');
        S.phase = 'again';
        S.wait = 1.3;
      }
      return;
    }
    ctx.audio?.play?.('note', { midi: items[i].midi });
    S.i++;
    if (S.i < S.seq.length) return;
    if (S.mode === 'tune' && S.round >= TUNE.length) return won();
    stage.say(S.mode === 'tune' && S.round === 2 ? 'You know this one, don’t you?' : ['Lovely.', 'Just so.', 'Schön!', 'They like you.'][S.round % 4]);
    S.phase = 'pause';
    S.wait = 1.1;
  }

  function frame(dt, t, landed) {
    for (const m of items) {
      // sprouting: one after another, with a little overshoot
      const want = stage?.open && landed ? 1 : stage?.open ? 0.001 : 0;
      m.delay = want === 1 ? (m.delay ?? m.i * 0.13) - dt : m.i * 0.13;
      if (want !== 1 || m.delay <= 0) {
        m.v += ((want - m.grow) * 120 - m.v * 11) * dt;
        m.grow = Math.max(0.001, m.grow + m.v * dt);
      }
      m.sqv += (-m.sq * 260 - m.sqv * 13) * dt;
      m.sq = clamp(m.sq + m.sqv * dt, -0.4, 0.4);
      m.glow *= 1 - damp(3.2, dt);
      const k = m.grow * m.s * 1.18;
      m.g.scale.set(k * (1 - m.sq * 0.55), k * (1 + m.sq), k * (1 - m.sq * 0.55));
      m.head.rotation.z = Math.sin(t * 1.3 + m.i * 1.1) * 0.05;
      m.mat.emissiveIntensity = 0.06 + (ctx.env?.night ?? 0) * 0.35 + m.glow * 1.5;
    }
    for (let k = 0; k < N; k++) {
      const n = live[k];
      if (!n) continue;
      n.t += dt;
      if (n.t > 1.7) {
        live[k] = null;
        nPos[k * 3 + 1] = -99;
      } else {
        nPos[k * 3] = n.x + Math.sin(n.t * 3 + n.w) * 0.09;
        nPos[k * 3 + 1] = n.y + n.t * 0.62;
        nPos[k * 3 + 2] = n.z;
      }
    }
    nGeo.attributes.position.needsUpdate = true;
    if (!stage?.open || !landed || S.phase === 'off') return;
    S.wait -= dt;
    if (S.phase === 'listen' && S.wait <= 0) {
      if (S.i < S.seq.length) {
        strike(S.seq[S.i]);
        S.wait = 0.46 * S.beats[S.i];
        S.i++;
      } else {
        S.phase = 'answer';
        S.i = 0;
        stage.say(['Your turn. ', matchMedia('(pointer: coarse)').matches ? 'Tap the mushrooms.' : 'Click the mushrooms, or use 1 to 5.']);
      }
    } else if (S.phase === 'pause' && S.wait <= 0) next();
    else if (S.phase === 'again' && S.wait <= 0) listen(0.2);
    else if (S.phase === 'party') {
      // the last chorus: everybody
      const k = Math.floor((3.4 - S.wait) / 0.24);
      if (k !== S.i && k < 14) {
        S.i = k;
        strike((k * 2) % 5, true);
      }
      if (S.wait <= 0) {
        S.mode = 'endless';
        S.seq = [];
        S.round = 0;
        stage.say('Now they make up their own. How long can you follow?');
        S.phase = 'pause';
        S.wait = 2.6;
      }
    }
  }

  async function start() {
    if (stage?.open || !ring) return;
    ctx.scene.add(root);
    for (const m of items) Object.assign(m, { grow: 0.001, v: 0, delay: undefined });
    const narrow = innerWidth / innerHeight < 0.8;
    S.mode = ctx.feats?.has('melody') ? 'endless' : 'tune';
    Object.assign(S, { phase: 'pause', seq: [], round: 0, wait: 0.9 });
    stage = await openStage(ctx, {
      icon: 'note',
      title: 'The ring sings',
      camera: { position: [ring.x, ring.y + (narrow ? 3.3 : 2.05), ring.z + (narrow ? 5.6 : 3.75)], target: [ring.x, ring.y + (narrow ? 0.1 : 0.32), ring.z - 0.25] },
      onDown(p) {
        const hit = p.ray.intersectObjects(items.map((m) => m.hit), false)[0];
        if (hit) answer(hit.object.userData.i);
      },
      onMove(p) {
        stage.surface.style.cursor = p.ray.intersectObjects(items.map((m) => m.hit), false).length ? 'pointer' : 'default';
      },
      onKey(key, e) {
        const i = Number(key) - 1;
        if (i >= 0 && i < 5 && !e.repeat) answer(i);
      },
      onFrame: frame,
      onClose() {
        S.phase = 'off';
        root.removeFromParent();
      },
    });
    stage.say('The ring clears its throat…');
  }
  return { start, S, items, answer, get stage() { return stage; } };
}
