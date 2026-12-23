// ─────────────────────────────────────────────────────────────────────────────
// The constellations traced in the telescope (stars.js), lit after dark: they
// hang in the mist between the great trunks, the bike beside the moon.
//   const sky = createConstellations(ctx)   sky.light(found: Set<id>)
// One mesh per figure (soft ribbons and stars, additive), only drawn by night.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { damp } from '../core/rng.js';
import { FIGURES } from './starfigures.js';

/** Where they hang, as the overview sees them, and half their size (m). */
const PLACES = {
  velo: [11.4, 15.8, -7.4, 2.75],
  mushroom: [20.6, 15.5, -5, 2.3],
  snail: [20.1, 9.9, -4.4, 2.3],
  dovetail: [-22.6, 14.6, 0.1, 2.6],
  semicolon: [10.6, 9.8, -7, 1.7],
};
const EYE = new THREE.Vector3(4, 17, 40); // the overview

function figureGeometry(f, s) {
  const pos = [], uv = [], kind = [];
  // a quad along a→b, `w` to each side; kind 0 = line, 1 = star
  const quad = (a, b, w, k) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), nx = (-dy / d) * w, ny = (dx / d) * w;
    const c = [[a[0] + nx, a[1] + ny, 0, 1], [a[0] - nx, a[1] - ny, 0, 0], [b[0] - nx, b[1] - ny, 1, 0], [b[0] + nx, b[1] + ny, 1, 1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      pos.push(c[i][0], c[i][1], 0);
      uv.push(c[i][2], c[i][3]);
      kind.push(k);
    }
  };
  const at = f.stars.map(([x, y]) => [x * s, -y * s]);
  for (const [i, j] of f.lines) {
    const [a, b] = [at[i], at[j]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(0.3, d / 4) / d;
    quad([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t], 0.075, 0);
  }
  at.forEach(([x, y], i) => {
    const r = i % 3 ? 0.5 : 0.64;
    quad([x - r, y], [x + r, y], r, 1 + i);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  return g;
}

export function createConstellations(ctx) {
  const group = new THREE.Group();
  group.name = 'constellations';
  ctx.scene.add(group);
  const lit = new Map();
  const still = ctx.engine.reducedMotion;
  const material = () =>
    new THREE.ShaderMaterial({
      uniforms: { uOn: { value: 0 }, uT: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float aKind; varying vec2 vUv; varying float vKind;
        void main() { vUv = uv; vKind = aKind; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uOn, uT; varying vec2 vUv; varying float vKind;
        void main() {
          float a; vec3 c;
          if (vKind < 0.5) {
            float y = abs(vUv.y * 2.0 - 1.0);
            a = exp(-y * y * 5.0) * 0.5 * smoothstep(vUv.x - 0.05, vUv.x + 0.05, uOn * 1.1 - 0.05);
            c = vec3(1.0, 0.82, 0.5);
          } else {
            float r = length(vUv * 2.0 - 1.0);
            float tw = 0.82 + 0.18 * sin(uT * (1.3 + fract(vKind * 0.37)) + vKind * 2.4);
            a = (exp(-r * r * 60.0) * 1.6 + exp(-r * r * 9.0) * 0.34) * tw * smoothstep(1.0, 0.8, r) * min(1.0, uOn * 2.5);
            c = vec3(0.86, 0.93, 1.0);
          }
          if (a < 0.004) discard;
          gl_FragColor = vec4(c * 1.5, a);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
  function light(found) {
    for (const f of FIGURES) {
      if (!found.has(f.id) || lit.has(f.id)) continue;
      const [x, y, z, s] = PLACES[f.id];
      const m = new THREE.Mesh(figureGeometry(f, s), material());
      m.name = `constellation:${f.id}`;
      m.position.set(x, y, z);
      m.lookAt(EYE);
      m.renderOrder = 5;
      group.add(m);
      lit.set(f.id, m);
    }
  }
  ctx.engine.addUpdate((dt, t) => {
    const night = THREE.MathUtils.smoothstep(ctx.env.night, 0.55, 0.95);
    group.visible = night > 0 && lit.size > 0;
    if (!group.visible || ctx.ui?.isModalOpen) return; // (drawn once the telescope is put down)
    for (const m of lit.values()) {
      const u = m.material.uniforms;
      u.uOn.value += (night - u.uOn.value) * (still ? 1 : damp(0.9, dt));
      if (!still) u.uT.value = t;
    }
  }, 60);
  return { light, group };
}
