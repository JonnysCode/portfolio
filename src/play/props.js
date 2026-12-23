// The little things the games start from: a chopping block with a board in a
// notch, marked out for its dovetails, and a stack of flat stones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getHeight } from '../world/ground.js';
import { createRng } from '../core/rng.js';

const _c = new THREE.Color();
const paint = (geo, color) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count, col = new Float32Array(n * 3);
  _c.set(color);
  for (let i = 0; i < n; i++) _c.toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
};
const mesh = (ctx, parts) => {
  const m = new THREE.Mesh(mergeGeometries(parts), ctx.materials.standard('#ffffff', { vertexColors: true, roughness: 0.88 }));
  m.castShadow = m.receiveShadow = true;
  return m;
};
/** A flat shape from [x, y] points, `d` thick. */
const slab = (pts, d) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), { depth: d, bevelEnabled: false });

export function makeDovetailStump(ctx, at) {
  const group = new THREE.Group();
  group.name = 'dovetail-block';
  const stump = ctx.props.makeStump({ radius: 0.36, height: 0.44, seed: 'dovetail', mushrooms: false });
  const s = stump.group ?? stump;
  const top = new THREE.Box3().setFromObject(s).max.y - 0.02;
  group.add(s);
  const parts = [];
  // a finished corner: walnut pins through ash tails
  const W = 0.46, H = 0.3, D = 0.045, b = 0.075, l = 0.014;
  const tails = [[0, 0], [W, 0], [W, H - b]];
  const edges = [0.04, 0.16, 0.19, 0.27, 0.3, 0.42];
  for (let i = edges.length - 1; i > 0; i -= 2) tails.push([edges[i] - l, H - b], [edges[i], H], [edges[i - 1], H], [edges[i - 1] + l, H - b]);
  tails.push([0, H - b]);
  parts.push(paint(slab(tails, D).translate(-W / 2, 0, 0), '#d8b483'));
  let x = 0;
  for (let i = 0; i <= edges.length; i += 2) {
    const a = i === 0 ? null : edges[i - 1], c = edges[i] ?? null;
    parts.push(paint(slab([[a === null ? 0 : a - l, H - b], [c === null ? W : c + l, H - b], [c ?? W, H], [a ?? 0, H]], D * 0.98).translate(-W / 2, 0, 0.0005), '#6a452c'));
    x = c;
  }
  parts.push(paint(new THREE.BoxGeometry(W, b, 0.34).translate(0, H - b / 2, -0.17), '#6a452c'));
  const corner = mesh(ctx, parts);
  corner.position.set(-0.03, top, 0.1);
  corner.rotation.y = -0.18;
  group.add(corner);
  // the saw, resting against it: brass back, steel blade, beech handle
  const saw = mesh(ctx, [
    paint(new THREE.BoxGeometry(0.34, 0.085, 0.004).translate(0, 0.045, 0), '#c3ccd0'),
    paint(new THREE.BoxGeometry(0.35, 0.02, 0.014).translate(0, 0.093, 0), '#d8a441'),
    paint(new THREE.TorusGeometry(0.042, 0.015, 8, 16).scale(0.8, 1.15, 1).translate(0.215, 0.055, 0), '#a5683a'),
  ]);
  saw.position.set(0.05, top + 0.006, 0.235);
  saw.rotation.set(-0.42, -0.1, 0);
  group.add(saw);
  group.position.set(at.x, getHeight(at.x, at.z) - 0.02, at.z);
  group.rotation.y = at.yaw;
  return group;
}

export function makePebbles(ctx, at) {
  const rng = createRng('pebbles');
  const parts = [];
  const pebble = (r, x, y, z) => {
    const g = new THREE.SphereGeometry(r, 12, 8).scale(1, 0.32, rng.range(0.75, 0.95));
    return paint(g.rotateY(rng.range(0, 6)).translate(x, y, z), rng.pick(['#8d979b', '#6f7a80', '#a59c8e', '#7e8a86', '#b3aca0']));
  };
  let y = 0;
  for (const r of [0.13, 0.115, 0.1, 0.082, 0.062]) {
    y += r * 0.3;
    parts.push(pebble(r, rng.jitter(0.012), y, rng.jitter(0.012)));
    y += r * 0.29;
  }
  parts.push(pebble(0.1, 0.23, 0.032, 0.05), pebble(0.085, 0.15, 0.028, -0.17), pebble(0.09, -0.2, 0.03, 0.08));
  const m = mesh(ctx, parts);
  m.name = 'skipping-stones';
  m.position.set(at.x, at.y, at.z);
  return m;
}
