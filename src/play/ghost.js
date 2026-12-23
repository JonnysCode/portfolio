// ─────────────────────────────────────────────────────────────────────────────
// The ghost of a lap: the path of a ride, small enough to fit in a link.
//
//   recorder()               → { add(t, x, y, z, yaw), pack(t) }     five samples a second
//   unpack(code)             → lap | null   (links are written by strangers: every number is checked)
//   lap = { code, t, at(t, out), splits }   splits[i] = seconds at the i-th hoop
//   raceLink(code)           → https://…/#race=<code>      raceFrom(hash) → lap | null
//   createGhost(ctx, parts)  → { group, show(color), place(lap, t, eye), hide() }   the see-through rider
//
// The code (base64url): version, time in 1/100 s, the start (x y z, 2 cm steps),
// then per sample the way moved (3 × int8) and the heading (1 byte).
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAP } from './acorns.js';

const VERSION = 1;
const EVERY = 0.2; // s between samples
const UNIT = 0.02; // m
const HEAD = 9;
const LONGEST = 120, SHORTEST = 8; // s
const REACH = 34; // m from the middle of the glen
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;

export function recorder() {
  const pts = [];
  let now = null;
  return {
    add(t, x, y, z, yaw) {
      now = [x, y, z, yaw];
      if (t >= pts.length * EVERY && t <= LONGEST) pts.push([x, y, z, yaw]);
    },
    pack(t) {
      if (t > LONGEST || t < SHORTEST || pts.length < 2) return null;
      // the finish lies between two samples: carry on to the next one in a straight line
      const last = pts[pts.length - 1], rest = t - (pts.length - 1) * EVERY;
      if (rest > 0.02) pts.push(now.map((v, k) => (k === 3 ? v : last[k] + (v - last[k]) * Math.min(4, EVERY / rest))));
      const b = new Uint8Array(HEAD + (pts.length - 1) * 4), v = new DataView(b.buffer);
      v.setUint8(0, VERSION);
      v.setUint16(1, Math.round(t * 100));
      const at = pts[0].slice(0, 3).map((c) => Math.round(c / UNIT));
      at.forEach((c, k) => v.setInt16(3 + k * 2, c));
      for (let i = 1; i < pts.length; i++) {
        const o = HEAD + (i - 1) * 4;
        for (let k = 0; k < 3; k++) {
          const d = clamp(Math.round(pts[i][k] / UNIT) - at[k], -127, 127);
          at[k] += d; // (from where the last step really ended: nothing adds up)
          v.setInt8(o + k, d);
        }
        v.setUint8(o + 3, Math.round((((pts[i][3] % TAU) + TAU) % TAU) / TAU * 256) & 255);
      }
      return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    },
  };
}

export function unpack(code) {
  if (typeof code !== 'string' || code.length > 3300 || !/^[\w-]+$/.test(code)) return null;
  let b;
  try {
    b = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
  if (b.length < HEAD + 4 || (b.length - HEAD) % 4 || b[0] !== VERSION) return null;
  const v = new DataView(b.buffer);
  const t = v.getUint16(1) / 100, n = (b.length - HEAD) / 4 + 1;
  if (t < SHORTEST || t > LONGEST || Math.abs((n - 1) * EVERY - t) > EVERY * 1.5) return null;
  const at = [0, 1, 2].map((k) => v.getInt16(3 + k * 2));
  const xyz = new Float32Array(n * 3), yaw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = HEAD + (i - 1) * 4;
    for (let k = 0; k < 3; k++) xyz[i * 3 + k] = (i ? (at[k] += v.getInt8(o + k)) : at[k]) * UNIT;
    if (Math.hypot(xyz[i * 3], xyz[i * 3 + 2]) > REACH || Math.abs(xyz[i * 3 + 1]) > 14) return null;
    if (i) {
      const a = (v.getUint8(o + 3) / 256) * TAU, prev = i > 1 ? yaw[i - 1] : a;
      yaw[i] = prev + ((((a - prev) % TAU) + TAU * 1.5) % TAU) - Math.PI;
    }
  }
  yaw[0] = yaw[1];
  const spline = (k, i, f) => {
    const p = (j) => xyz[clamp(j, 0, n - 1) * 3 + k];
    const a = p(i - 1), q = p(i), c = p(i + 1), d = p(i + 2);
    return q + 0.5 * f * (c - a + f * (2 * a - 5 * q + 4 * c - d + f * (3 * (q - c) + d - a)));
  };
  const lap = {
    code,
    t,
    at(time, out) {
      const s = clamp(time / EVERY, 0, n - 1), i = Math.min(n - 2, Math.floor(s)), f = s - i;
      out.x = spline(0, i, f);
      out.y = spline(1, i, f);
      out.z = spline(2, i, f);
      const turn = yaw[i + 1] - yaw[i];
      out.yaw = yaw[i] + turn * f;
      out.lean = clamp(-turn / EVERY * 0.16, -0.42, 0.42);
      return out;
    },
    splits: [0],
  };
  // when it came through each hoop: a "lap" that skips one is none
  const p = {};
  let time = 0;
  for (let i = 1; i <= LAP.length; i++) {
    const g = LAP[i % LAP.length];
    for (; time <= t + 0.3; time += 0.05) {
      lap.at(time, p);
      if (Math.hypot(p.x - g.x, p.z - g.z) < 1.9) break;
    }
    if (time > t + 0.3) return null;
    lap.splits.push(i === LAP.length ? t : time);
  }
  return lap;
}

export const raceLink = (code) => `${location.origin}${location.pathname}#race=${code}`;
export const raceFrom = (hash) => unpack(/^#race=([\w-]+)$/.exec(hash ?? '')?.[1]);

/** A pale, see-through cast of the bike and its rider in one draw (two passes: only its front shows). */
export function createGhost(ctx, source) {
  const group = new THREE.Group();
  group.name = 'lap-ghost';
  group.visible = false;
  const leaner = new THREE.Group();
  group.add(leaner);
  source.updateWorldMatrix(true, true);
  const back = source.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  const parts = [];
  source.traverseVisible((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position?.array?.length) return;
    const count = o.isInstancedMesh ? o.count : 1;
    for (let i = 0; i < count; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', o.geometry.attributes.position.clone());
      if (o.geometry.index) g.setIndex(o.geometry.index.clone());
      const flat = g.index ? g.toNonIndexed() : g;
      m.copy(o.matrixWorld);
      if (o.isInstancedMesh) m.multiply(new THREE.Matrix4().fromArray(o.instanceMatrix.array, i * 16));
      parts.push(flat.applyMatrix4(m.premultiply(back)));
    }
  });
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const depth = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false }));
  const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth });
  // brighter towards the edges, like something that is only half there
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vRim;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvec3 gn = normalize(normalMatrix * normal);\nvRim = 1.0 - abs(dot(gn, normalize(-mvPosition.xyz)));');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vRim;')
      .replace('#include <opaque_fragment>', 'diffuseColor.a *= 0.3 + 0.7 * vRim * vRim;\noutgoingLight *= 0.8 + 0.9 * vRim;\n#include <opaque_fragment>');
  };
  const skin = new THREE.Mesh(geo, mat);
  depth.renderOrder = 6;
  skin.renderOrder = 7;
  depth.frustumCulled = skin.frustumCulled = false;
  leaner.add(depth, skin);
  ctx.scene.add(group);
  const p = {};
  return {
    group,
    show(color) {
      mat.color.set(color);
      group.visible = true;
    },
    /** Put it where it was `t` seconds into its lap; it thins out right in front of the rider and once it is home. */
    place(lap, t, eye) {
      lap.at(t, p);
      group.position.set(p.x, p.y, p.z);
      group.rotation.y = p.yaw;
      leaner.rotation.x = p.lean;
      const near = THREE.MathUtils.smoothstep(Math.hypot(p.x - eye.x, p.z - eye.z), 0.5, 2.2);
      mat.opacity = 0.85 * (0.25 + 0.75 * near) * clamp(1 - (t - lap.t) / 1.2, 0, 1);
      depth.visible = near > 0.5 && t < lap.t;
      if (t > lap.t + 1.2) group.visible = false;
    },
    hide: () => (group.visible = false),
  };
}
