// ─────────────────────────────────────────────────────────────────────────────
// Things that only exist for the ride: golden acorns, springy toadstools, the
// flower hoops of the lap, and one pool of soft sparks (dust, drops, confetti).
// Everything is vertex-coloured on two shared materials (no new shader programs
// besides the sparks).
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _c = new THREE.Color();
function tint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  if (typeof color === 'function') {
    for (let i = 0; i < n; i++) color(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i), _c).toArray(col, i * 3);
  } else {
    _c.set(color);
    for (let i = 0; i < n; i++) _c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

let acornGeo = null;
export function goldenAcorn(ctx) {
  if (!acornGeo) {
    const nut = new THREE.LatheGeometry([[0, -0.2], [0.02, -0.19], [0.075, -0.13], [0.115, -0.03], [0.12, 0.05], [0.105, 0.1]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
    const cap = new THREE.SphereGeometry(0.142, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1).translate(0, 0.06, 0);
    // (a scaly cup: every other ring of vertices a touch further out)
    const p = cap.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = 1 + 0.035 * ((i + Math.floor(i / 19)) % 2);
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    cap.computeVertexNormals();
    const rim = new THREE.TorusGeometry(0.13, 0.017, 6, 20).rotateX(Math.PI / 2).translate(0, 0.062, 0);
    const stem = new THREE.CylinderGeometry(0.013, 0.02, 0.08, 6).translate(0.008, 0.19, 0).rotateZ(-0.12);
    acornGeo = mergeGeometries([tint(nut, '#ffcf52'), tint(cap, '#d8902a'), tint(rim, '#eaa93a'), tint(stem, '#b87422')]);
  }
  const mat = ctx.materials.standard('#ffffff', { vertexColors: true, metalness: 0.85, roughness: 0.32 }).clone();
  mat.emissive = new THREE.Color('#ff9a1a');
  mat.emissiveIntensity = 0.34;
  goldenAcorn.mat ??= mat;
  const m = new THREE.Mesh(acornGeo, goldenAcorn.mat);
  m.name = 'golden-acorn';
  m.castShadow = true;
  m.rotation.z = 0.12;
  return m;
}

let stoolGeo = null;
/** A fat, springy fly agaric (origin on the ground, top of the cap ≈ 0.46). */
export function toadstool(ctx, s = 1) {
  if (!stoolGeo) {
    const parts = [];
    const prof = [[0.6, 0.2], [0.63, 0.235], [0.6, 0.29], [0.5, 0.37], [0.34, 0.435], [0.16, 0.465], [0, 0.47]];
    const cap = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 26);
    parts.push(tint(cap, (x, y, z, c) => c.set('#c23a22').lerp(new THREE.Color('#e0633a'), THREE.MathUtils.smoothstep(y, 0.24, 0.47))));
    parts.push(tint(new THREE.RingGeometry(0.12, 0.6, 26, 1).rotateX(Math.PI / 2).translate(0, 0.21, 0), '#efe0c0'));
    parts.push(tint(new THREE.CylinderGeometry(0.17, 0.24, 0.24, 14).translate(0, 0.11, 0), (x, y, z, c) => c.set('#f3e9d2').lerp(new THREE.Color('#b9a67e'), THREE.MathUtils.smoothstep(-y, -0.1, 0.02))));
    const at = (r, a, sz) => {
      // a flake on the cap: height from the profile
      let y = 0.47;
      for (let i = 0; i < prof.length - 1; i++) {
        const [x0, y0] = prof[i], [x1, y1] = prof[i + 1];
        if (r <= x0 && r >= x1) y = y0 + ((y1 - y0) * (x0 - r)) / (x0 - x1 || 1);
      }
      const g = new THREE.IcosahedronGeometry(sz, 1).scale(1, 0.4, 1);
      g.rotateZ(-r * 0.9);
      g.translate(r, y, 0);
      g.rotateY(a);
      parts.push(tint(g, '#fbf3df'));
    };
    at(0.05, 0.3, 0.075);
    for (let i = 0; i < 6; i++) at(0.29 + 0.02 * (i % 2), i * 1.047 + 0.2, 0.05 + 0.014 * ((i * 7) % 3));
    for (let i = 0; i < 10; i++) at(0.49 + 0.03 * (i % 2), i * 0.628, 0.03 + 0.01 * ((i * 5) % 3));
    for (const g of parts) g.deleteAttribute('uv');
    stoolGeo = mergeGeometries(parts);
  }
  const m = new THREE.Mesh(stoolGeo, ctx.materials.standard('#ffffff', { vertexColors: true, roughness: 0.88 }));
  m.name = 'springy-toadstool';
  m.castShadow = m.receiveShadow = true;
  const holder = new THREE.Group();
  holder.add(m);
  m.scale.setScalar(s);
  return holder;
}

const FLOWERS = ['#f4c84a', '#f7f0dd', '#e8876a', '#d78bb0', '#8fb7e0'];
/** A flower hoop to ride through (origin on the ground, opening along +X). */
export function hoop(ctx, isStart = false) {
  const R = 1.25;
  const parts = [];
  const arc = new THREE.TorusGeometry(R, 0.05, 7, 40, Math.PI * 1.28).rotateZ(-Math.PI * 0.14).translate(0, 0.52, 0);
  parts.push(tint(arc, (x, y, z, c) => c.set('#5c7a34').lerp(new THREE.Color('#7b5232'), Math.abs(Math.sin(x * 9 + y * 7)) * 0.45)));
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI * 0.12 + (i / 25) * Math.PI * 1.24;
    const x = Math.cos(a) * R, y = Math.sin(a) * R + 0.52;
    const o = ((i * 37) % 10) / 10 - 0.5;
    if (i % 2 === 0) {
      const col = isStart ? (i % 4 ? '#fbf6e8' : '#c23a22') : FLOWERS[(i / 2) % FLOWERS.length];
      for (let k = 0; k < 5; k++) {
        const g = new THREE.SphereGeometry(0.052, 6, 4).scale(1, 1, 0.45).translate(Math.cos((k / 5) * 6.283) * 0.058, Math.sin((k / 5) * 6.283) * 0.058, 0);
        parts.push(tint(g.translate(x, y, 0.06 * Math.sign(o || 1)), col));
      }
      parts.push(tint(new THREE.SphereGeometry(0.035, 6, 4).translate(x, y, 0.075 * Math.sign(o || 1)), '#e2a832'));
    } else {
      const g = new THREE.SphereGeometry(0.09, 6, 4).scale(1, 0.28, 0.6).rotateZ(a + o).translate(x + o * 0.08, y, o * 0.12);
      parts.push(tint(g, i % 3 ? '#6f8f3a' : '#87a548'));
    }
  }
  for (const g of parts) g.deleteAttribute('uv');
  const mat = ctx.materials.standard('#ffffff', { vertexColors: true, roughness: 0.88 }).clone();
  mat.emissive = new THREE.Color('#ffcf70');
  mat.emissiveIntensity = 0;
  const m = new THREE.Mesh(mergeGeometries(parts), mat);
  m.castShadow = true;
  m.rotation.y = Math.PI / 2;
  const holder = new THREE.Group();
  holder.name = 'lap-hoop';
  holder.add(m);
  holder.userData.setLit = (k) => {
    mat.emissiveIntensity += (k * 0.5 - mat.emissiveIntensity) * 0.15;
  };
  return holder;
}

const N = 220;
/** One pool of soft round sparks. emit(x, y, z, vx, vy, vz, color, { gravity, size, life }) */
export function createSparks(ctx) {
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 4), size = new Float32Array(N);
  const vel = new Float32Array(N * 3), life = new Float32Array(N), max = new Float32Array(N), grav = new Float32Array(N);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uPx: { value: 1 }, uK: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec4 aColor; attribute float aSize; uniform float uPx; uniform float uK; varying vec4 vC;
      void main() {
        vC = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aColor.a <= 0.0 ? 0.0 : clamp(aSize * 62.0 / max(0.5, -mv.z), 1.5, 26.0) * uPx;
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vC; uniform float uK;
      void main() {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        float a = smoothstep(1.0, 0.25, r) * vC.a;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vC.rgb * uK, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.name = 'ride-sparks';
  points.frustumCulled = false;
  points.renderOrder = 7;
  points.visible = false;
  let head = 0, alive = 0;
  return {
    points,
    emit(x, y, z, vx, vy, vz, color, { gravity = 5, size: s = 1, life: l = 0.75 } = {}) {
      const i = head;
      head = (head + 1) % N;
      pos.set([x, y, z], i * 3);
      vel.set([vx, vy, vz], i * 3);
      _c.set(color);
      col.set([_c.r, _c.g, _c.b, 1], i * 4);
      size[i] = s * (0.75 + Math.random() * 0.6);
      life[i] = max[i] = l * (0.7 + Math.random() * 0.6);
      grav[i] = gravity;
      alive = Math.max(alive, l * 1.4);
      points.visible = true;
    },
    update(dt) {
      if (!points.visible) return;
      alive -= dt;
      const night = ctx.env?.night ?? 0;
      mat.uniforms.uPx.value = ctx.engine.renderer.getPixelRatio() || 1;
      mat.uniforms.uK.value = 1.25 - 0.45 * night;
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        vel[i * 3 + 1] -= grav[i] * dt;
        for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt;
        col[i * 4 + 3] = life[i] <= 0 ? 0 : Math.min(1, (life[i] / max[i]) * 1.8);
      }
      for (const k of ['position', 'aColor', 'aSize']) geo.attributes[k].needsUpdate = true;
      if (alive <= -0.5) points.visible = false;
    },
  };
}
