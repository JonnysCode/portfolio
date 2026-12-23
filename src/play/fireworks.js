// Fireworks over the glen: rockets with a trail that open into soft peonies.
// One additive Points pool, made on first use, removed when the last ember dies.
import * as THREE from 'three';
import { getHeight } from '../world/ground.js';

const N = 1500;
const COLORS = [['#ffd36a', '#fff3c9'], ['#ff7a5c', '#ffd0a8'], ['#8ff0cf', '#e8fff6'], ['#a9c3ff', '#ffffff'], ['#ffa3d1', '#ffe6f3']];

let show = null;
export function fireworks(ctx, x = 0, z = 0, { shells = 9 } = {}) {
  if (ctx.engine.reducedMotion) return;
  show ??= create(ctx);
  show.launch(x, z, shells);
}

function create(ctx) {
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N);
  const vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 }, uK: { value: 1.6 } },
    vertexShader: /* glsl */ `
      attribute vec4 aColor; attribute float aSize; uniform float uPx; varying vec4 vC;
      void main() {
        vC = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aColor.a <= 0.0 ? 0.0 : clamp(aSize * 190.0 / max(0.5, -mv.z), 2.0, 34.0) * uPx;
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vC; uniform float uK;
      void main() {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        float a = (exp(-r * r * 7.0) + exp(-r * r * 40.0)) * vC.a;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vC.rgb * uK, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'fireworks';
  points.frustumCulled = false;
  points.renderOrder = 8;
  points.visible = false;
  ctx.scene.add(points);
  const c = new THREE.Color();
  let head = 0;
  function emit(x, y, z, vx, vy, vz, color, l, s) {
    const i = head;
    head = (head + 1) % N;
    pos.set([x, y, z], i * 3);
    vel.set([vx, vy, vz], i * 3);
    c.set(color);
    col.set([c.r, c.g, c.b, 1], i * 4);
    size[i] = s;
    life[i] = max[i] = l;
  }
  const rockets = [];
  let queue = [];
  function open(r) {
    const pair = COLORS[r.k % COLORS.length];
    const n = 120, v = 3.4 + (r.k % 3) * 0.7;
    ctx.audio?.play?.('firework');
    const ring = r.k % 4 === 3;
    for (let i = 0; i < n; i++) {
      // (a Fibonacci sphere: an even peony; every fourth shell is a ring)
      const u = ring ? 0 : 1 - (2 * (i + 0.5)) / n, a = i * 2.39996;
      const q = Math.sqrt(1 - u * u), k = v * (0.9 + Math.random() * 0.2);
      emit(r.x, r.y, r.z, Math.cos(a) * q * k, u * k + 0.4, Math.sin(a) * q * k, pair[i % 3 === 0 ? 1 : 0], 1.5 + Math.random() * 0.8, 0.9 + Math.random() * 0.7);
    }
  }
  ctx.engine.addUpdate((dt) => {
    if (!points.visible) return;
    queue = queue.filter((q) => {
      q.t -= dt;
      if (q.t > 0) return true;
      ctx.audio?.play?.('whoosh');
      rockets.push({ ...q, y: getHeight(q.x, q.z) + 1, vy: 13 + Math.random() * 2.5 });
      return false;
    });
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.vy -= 8.5 * dt;
      r.y += r.vy * dt;
      emit(r.x, r.y, r.z, (Math.random() - 0.5) * 0.4, -1.2, (Math.random() - 0.5) * 0.4, '#ffdf9a', 0.5, 0.5);
      if (r.vy < 1.2) {
        open(r);
        rockets.splice(i, 1);
      }
    }
    let alive = queue.length + rockets.length;
    const drag = Math.exp(-1.35 * dt);
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue;
      alive++;
      life[i] -= dt;
      for (let k = 0; k < 3; k++) {
        vel[i * 3 + k] *= drag;
        pos[i * 3 + k] += vel[i * 3 + k] * dt;
      }
      vel[i * 3 + 1] -= 1.7 * dt;
      const f = Math.max(0, life[i] / max[i]);
      col[i * 4 + 3] = life[i] <= 0 ? 0 : f * f * (0.75 + 0.25 * Math.sin(life[i] * 40 + i));
    }
    mat.uniforms.uPx.value = ctx.engine.renderer.getPixelRatio() || 1;
    mat.uniforms.uK.value = 1.9 - 0.6 * (ctx.env?.night ?? 0);
    for (const k of ['position', 'aColor', 'aSize']) geo.attributes[k].needsUpdate = true;
    if (!alive) points.visible = false;
  }, 41);
  return {
    launch(x, z, shells) {
      for (let i = 0; i < shells; i++) {
        const a = Math.random() * Math.PI * 2, d = 5 + Math.random() * 7;
        queue.push({ t: 0.2 + i * 0.55 + Math.random() * 0.25, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, k: Math.floor(Math.random() * 20) });
      }
      points.visible = true;
    },
  };
}
