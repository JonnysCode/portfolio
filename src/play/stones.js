// ─────────────────────────────────────────────────────────────────────────────
// Schifere: skipping stones from the end of the jetty. Hold to wind up, let go
// when the needle stands in the gold: flat and fast makes it dance.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { STREAM } from '../world/layout.js';
import { getHeight, isInWater } from '../world/ground.js';
import { h } from '../ui/dom.js';
import { clamp, lerp, createRng } from '../core/rng.js';
import { openStage } from './stage.js';

const HAND = new THREE.Vector3(6.4, 0.56, 18.95);
const WATER = (STREAM.waterLevel ?? -0.55) + 0.02;
/** The needle's sweet spot, and how it swings while the button is held. */
const SWEET = 0.78, SWING = 1.05;

/** Flat river pebbles (also lying in a heap on the jetty: play/index.js). */
export function pebbleGeometry(seed = 'pebble') {
  const rng = createRng(seed);
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  const a = rng.range(0, 6), b = rng.range(0, 6);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + 0.12 * Math.sin(Math.atan2(z, x) * 2 + a) + 0.06 * Math.sin(Math.atan2(z, x) * 3 + b);
    p.setXYZ(i, x * k, y * 0.34, z * k * 0.82);
  }
  g.computeVertexNormals();
  return g;
}

export function createStones(ctx) {
  const root = new THREE.Group();
  root.name = 'stones';
  const reduced = !!ctx.engine.reducedMotion;
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#7f8a90', roughness: 0.55 });
  const stone = new THREE.Mesh(pebbleGeometry('skipper'), stoneMat);
  stone.scale.setScalar(0.1);
  stone.castShadow = true;
  root.add(stone);

  // rings on the water
  const ringGeo = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
  const rings = Array.from({ length: 26 }, () => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#e9f7f4', transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false;
    root.add(m);
    return { m, t: 9, size: 1 };
  });
  let ri = 0;
  function ripple(x, z, size) {
    for (let k = 0; k < 2; k++) {
      const r = rings[ri++ % rings.length];
      r.t = -k * 0.16;
      r.size = size * (1 - k * 0.3);
      r.m.position.set(x, WATER + 0.05 + k * 0.002, z); // (over the lily pads)
    }
  }
  // drops
  const N = 90;
  const pos = new Float32Array(N * 3).fill(-99);
  const dropsGeo = new THREE.BufferGeometry();
  dropsGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const drops = new THREE.Points(dropsGeo, new THREE.PointsMaterial({ color: '#f1fbff', size: 0.05, transparent: true, opacity: 0.9, depthWrite: false }));
  drops.frustumCulled = false;
  root.add(drops);
  const dv = Array.from({ length: N }, () => null);
  let di = 0;
  function spray(x, z, n, up) {
    if (reduced) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = Math.random() * 0.8;
      const k = di++ % N;
      dv[k] = { x: Math.cos(a) * s, y: up * (0.6 + Math.random() * 0.7), z: Math.sin(a) * s };
      pos.set([x, WATER + 0.03, z], k * 3);
    }
  }
  // the aim: a dotted line of light over the water
  const aim = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3)), new THREE.PointsMaterial({ color: '#ffe2a0', size: 0.085, transparent: true, opacity: 0.8, depthWrite: false }));
  aim.frustumCulled = false;
  root.add(aim);

  const S = { phase: 'off', yaw: -0.05, power: 0, t: 0, skips: 0, v: new THREE.Vector3(), quality: 0, best: 0, throws: 0, spin: 0 };
  let stage = null;
  const needle = h('i', { class: 'stones__needle' });
  const gauge = h('div', { class: 'stones__gauge glass', 'aria-hidden': 'true' }, h('i', { class: 'stones__sweet' }), needle);

  /** Where the needle stands after t seconds of holding: up and down, quicker each time. */
  const swing = (t) => 0.5 - 0.5 * Math.cos(t * SWING * Math.PI * (1 + Math.min(1, t * 0.12)));

  function rest() {
    S.phase = 'aim';
    S.power = 0;
    stone.visible = true;
    stone.position.copy(HAND);
    stone.rotation.set(0.1, 0, 0.12);
    stoneMat.color.setHSL(0.08 + Math.random() * 0.5, 0.06, 0.42 + Math.random() * 0.2);
  }
  function wind() {
    if (S.phase !== 'aim') return;
    S.phase = 'wind';
    S.t = 0;
  }
  function release() {
    if (S.phase !== 'wind') return;
    const off = Math.abs(S.power - SWEET);
    S.quality = clamp(1 - off / 0.5, 0, 1);
    // flat & fast when it is right; a lob or a dud when it is not
    const speed = lerp(2.6, 6.1, S.power > SWEET ? S.quality * 0.5 + 0.5 : S.power / SWEET);
    S.v.set(Math.cos(S.yaw) * speed, lerp(1.4, -1.5, S.quality), Math.sin(S.yaw) * speed);
    S.skips = 0;
    // (how many times the water will carry it: a perfect throw makes nine)
    S.left = S.quality > 0.985 ? 9 : Math.floor(S.quality ** 1.7 * 8.6 + Math.random() * 0.8);
    S.phase = 'fly';
    S.throws++;
    ctx.audio?.play?.('whoosh');
    stage.say('');
  }
  function skip() {
    S.skips++;
    const k = S.skips;
    ripple(stone.position.x, stone.position.z, 0.55 + 0.28 / k);
    spray(stone.position.x, stone.position.z, 6, 1.1);
    ctx.audio?.play?.('splash', { size: 0.34 });
    ctx.audio?.play?.('knock', { pitch: 1.5 + k * 0.1, gain: 0.35 });
    stage.score(`${k}`);
  }
  function plop(onLand) {
    S.phase = 'done';
    S.t = 0;
    stone.visible = onLand;
    if (!onLand) {
      ripple(stone.position.x, stone.position.z, 1.1);
      spray(stone.position.x, stone.position.z, 16, 1.9);
      ctx.audio?.play?.('splash', { size: 0.9 });
    } else ctx.audio?.play?.('knock');
    const n = S.skips;
    const r = ctx.feats?.record('stones', n);
    S.best = r?.best ?? Math.max(S.best, n);
    stage.score(`Best ${S.best}`);
    const tail = onLand ? ' Straight up the far bank!' : '';
    stage.say(n === 0 ? 'Plop. The frog is not impressed.' : n < 3 ? `${n === 1 ? 'One skip' : 'Two skips'}. Flatter!${tail}` : n < 5 ? `${n} skips. Getting there.${tail}` : n < 8 ? `${n} skips! Schön gschiferet.${tail}` : `${n} skips! Even the ducks stop to look.${tail}`);
    if (n >= 5) ctx.feats?.award('stones', { delay: 900 });
  }

  const _d = new THREE.Vector3();
  function frame(dt, t) {
    if (S.phase === 'wind') {
      S.t += dt;
      S.power = swing(S.t);
      stone.position.set(HAND.x - 0.55 * S.power, HAND.y - 0.1 * S.power, HAND.z + 0.12 * S.power);
    } else if (S.phase === 'fly') {
      // (small steps: it is quick)
      for (let k = 0, n = Math.max(1, Math.ceil(dt / 0.008)); k < n && S.phase === 'fly'; k++) {
        const d = dt / n;
        S.v.y -= 7.5 * d;
        stone.position.addScaledVector(S.v, d);
        const { x, y, z } = stone.position;
        const wet = isInWater(x, z);
        if (!wet && y < getHeight(x, z) + 0.03 && x > 7) plop(true);
        else if (y <= WATER + 0.02 && S.v.y < 0) {
          if (S.skips < S.left) {
            skip();
            stone.position.y = WATER + 0.03;
            const q = 0.945;
            S.v.x *= q;
            S.v.z *= q;
            S.v.y = 0.92 * 0.89 ** S.skips;
          } else plop(false);
        }
      }
      S.spin += dt * 26;
      stone.rotation.set(0.12, S.spin, 0.08);
    } else if (S.phase === 'done') {
      S.t += dt;
      if (S.t > 1.15) rest();
    } else if (S.phase === 'aim' && !reduced) stone.position.y = HAND.y + Math.sin(t * 2) * 0.015;

    needle.style.transform = `translateY(${(-S.power * 158).toFixed(1)}px)`;
    gauge.classList.toggle('is-hot', S.phase === 'wind' && Math.abs(S.power - SWEET) < 0.07);
    // the aim
    aim.visible = S.phase === 'aim' || S.phase === 'wind';
    if (aim.visible) {
      const p = aim.geometry.attributes.position;
      _d.set(Math.cos(S.yaw), 0, Math.sin(S.yaw));
      for (let i = 0; i < 16; i++) {
        const s = 0.9 + i * 0.36 + ((t * 0.5) % 0.36);
        p.setXYZ(i, HAND.x + _d.x * s, lerp(HAND.y - 0.12, WATER + 0.06, Math.min(1, s / 2.6)), HAND.z + _d.z * s);
      }
      p.needsUpdate = true;
    }
    for (const r of rings) {
      r.t += dt;
      const k = r.t / 1.7;
      r.m.visible = k > 0 && k < 1;
      if (!r.m.visible) continue;
      r.m.scale.setScalar(0.06 + r.size * (1 - (1 - k) ** 2));
      r.m.material.opacity = 0.62 * (1 - k) ** 1.4;
    }
    for (let k = 0; k < N; k++) {
      const v = dv[k];
      if (!v) continue;
      v.y -= 7 * dt;
      pos[k * 3] += v.x * dt;
      pos[k * 3 + 1] += v.y * dt;
      pos[k * 3 + 2] += v.z * dt;
      if (pos[k * 3 + 1] < WATER) {
        dv[k] = null;
        pos[k * 3 + 1] = -99;
      }
    }
    dropsGeo.attributes.position.needsUpdate = true;
  }
  const steer = (x) => (S.yaw = clamp(x * 0.62 - 0.03, -0.62, 0.55));

  async function start() {
    if (stage?.open) return;
    ctx.scene.add(root);
    S.best = ctx.feats?.best('stones') ?? 0;
    const narrow = innerWidth / innerHeight < 0.8;
    rest();
    stage = await openStage(ctx, {
      icon: 'stone',
      title: 'Skipping stones',
      // (over the shoulder: along the jetty, across the pond)
      camera: { position: narrow ? [3.0, 3.3, 19.1] : [3.75, 1.95, 19.15], target: [9.2, narrow ? -0.9 : -0.2, 18.6] },
      onDown(p) {
        steer(p.ndc.x);
        wind();
      },
      onMove(p) {
        if (S.phase === 'aim' || S.phase === 'wind') steer(p.ndc.x);
      },
      onUp: release,
      onCancel: () => S.phase === 'wind' && rest(),
      onKey(key, e) {
        if (key === ' ' || key === 'Enter') return void (!e.repeat && wind());
        if (key === 'ArrowLeft' || key === 'a') steer((S.yaw + 0.03) / 0.62 - 0.07);
        if (key === 'ArrowRight' || key === 'd') steer((S.yaw + 0.03) / 0.62 + 0.07);
      },
      onKeyUp(key) {
        if (key === ' ' || key === 'Enter') release();
      },
      onFrame: frame,
      onClose() {
        S.phase = 'off';
        root.removeFromParent();
      },
    });
    stage.el.append(gauge);
    stage.score(S.best ? `Best ${S.best}` : '');
    stage.say(matchMedia('(pointer: coarse)').matches ? 'Hold anywhere to wind up, let go in the gold.' : ['Hold the mouse button (or ', h('kbd', {}, 'Space'), ') to wind up, let go in the gold.']);
  }
  return { start, S, wind, release, SWEET, get stage() { return stage; } };
}
