// ─────────────────────────────────────────────────────────────────────────────
// ZINKE — the furniture app (zinke.app) as a thing you can touch: a little side
// table with a drawer that comes apart along its real joints and goes together
// again. It stands twice in the glen, because Zinke belongs to both trades:
//
//   • on a slab of oak beside the path in front of the Schreinerei
//   • small, floating over a brass ring on the Code Loft's deck
//
// The joinery is real geometry: tenons on every apron and rail, mortises in the
// legs, draw-bore pegs, and a drawer with through dovetails (tails on the sides,
// pins on the front). One merged mesh per table; each part is a vertex range
// that slides along its own path (CPU, only while it moves — a few thousand
// vertices), so a table costs one draw call however many parts it has.
//
//   ctx.exhibits.zinke = { set(p), release(), get value(), get held(), onChange(fn) }
//     p = 0 assembled … 1 fully apart. set() takes the wheel (the slider on the
//     journal page), release() hands it back to the idle breathing.
//
// Hotspots: 'zinke' twice (areas 'woodworking' and 'code').
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getHeight } from '../world/ground.js';
import { SPECIES, board, rbox, uvBox, prepare, paint, paintBy } from './schreinerei/kit.js';

const TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => x * x * (3 - 2 * x);

// ── the piece (its own units: 1 = one glen unit; a side table 550 mm high) ───
const T = { w: 0.68, d: 0.46, h: 0.58, top: 0.034, leg: 0.052, inset: 0.028, apron: 0.12, rail: 0.02, tenon: 0.032, stock: 0.022 };

/**
 * Every part: its geometry and the path it leaves on — steps of
 * [dx, dy, dz, from, to]: the move happens while p runs from `from` to `to`.
 */
function buildParts(rng) {
  const parts = [];
  const oak = SPECIES.oak, walnut = SPECIES.walnut;
  const dark = '#3a2a1c', cut = '#c9a676';
  const add = (name, geos, steps) => parts.push({ name, geos: Array.isArray(geos) ? geos : [geos], steps });
  const wood = (g, color) => paint(g, color);
  /** a part in long grain with its tenons left lighter (freshly cut) */
  const box = (w, h, d, at, along, color, r = 0.004) => wood(board(w, h, d, { along, rng, r, straight: true }), color).translate(...at);

  const X = T.w / 2 - T.inset - T.leg / 2, Z = T.d / 2 - T.inset - T.leg / 2;
  const legH = T.h - T.top;
  const APART = { x: 0.2, z: 0.15 };

  // the top: three glued boards, a soft edge
  {
    const g = [];
    const n = 3, bw = T.d / n;
    for (let k = 0; k < n; k++) g.push(box(T.w, T.top, bw - 0.0015, [0, T.h - T.top / 2, -T.d / 2 + bw * (k + 0.5)], 'x', k === 1 ? '#a5835c' : oak, 0.007));
    add('top', g, [[0, 0.3, 0, 0.16, 0.56]]);
  }

  // the legs: tapered on the two inner faces, with their mortises
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const g = board(T.leg, legH, T.leg, { along: 'y', rng, r: 0.004, segs: 6 });
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = clamp01((legH / 2 - 0.15 - p.getY(i)) / (legH - 0.15));
        // (inner faces run in towards the foot; the outer ones stay plumb)
        if (p.getX(i) * -sx > 0) p.setX(i, p.getX(i) * (1 - 0.62 * k));
        if (p.getZ(i) * -sz > 0) p.setZ(i, p.getZ(i) * (1 - 0.62 * k));
      }
      g.computeVertexNormals();
      const geos = [wood(g, oak).translate(sx * X, legH / 2, sz * Z)];
      // mortises: dark, a hair proud of the cheek (only seen once the tenon is out)
      const mort = (w, h, d, at) => geos.push(wood(uvBox(new THREE.BoxGeometry(w, h, d), 'y'), dark).translate(...at));
      const yA = legH - T.apron / 2;
      mort(0.014, T.apron - 0.036, 0.0016, [sx * X, yA, sz * (Z - T.leg / 2)]); // side apron
      if (sz < 0) mort(0.0016, T.apron - 0.036, 0.014, [sx * (X - T.leg / 2), yA, sz * Z]); // back apron
      else {
        mort(0.0016, 0.013, 0.03, [sx * (X - T.leg / 2), legH - T.rail / 2, sz * Z]);
        mort(0.0016, 0.013, 0.03, [sx * (X - T.leg / 2), legH - T.apron + T.rail / 2, sz * Z]);
      }
      add('leg', geos, [
        [sx * APART.x, 0, 0, 0.34, 0.74],
        [0, 0, sz * APART.z, 0.6, 1],
      ]);
      // draw-bore pegs, driven in from outside
      for (const dy of [-0.026, 0.026]) {
        const peg = paint(uvBox(new THREE.CylinderGeometry(0.0068, 0.0058, 0.046, 7), 'y'), walnut).rotateZ(Math.PI / 2);
        add('peg', peg.translate(sx * (X + T.leg / 2 - 0.0205), yA + dy, sz * (Z + 0.0)), [
          [sx * 0.085, 0, 0, 0.24, 0.42],
          [sx * APART.x, 0, 0, 0.34, 0.74],
          [0, 0, sz * APART.z, 0.6, 1],
        ]);
      }
    }

  /** an apron or rail along an axis, shoulder to shoulder, with a tenon at each end */
  const spanX = 2 * X - T.leg, spanZ = 2 * Z - T.leg;
  const rail = (axis, len, h, th, at, tH, tT) => {
    const along = axis;
    const body = axis === 'x' ? box(len, h, th, at, along, oak) : box(th, h, len, at, along, oak);
    const out = [body];
    for (const s of [-1, 1]) {
      const c = [at[0], at[1], at[2]];
      c[axis === 'x' ? 0 : 2] += s * (len / 2 + T.tenon / 2 - 0.001);
      out.push(axis === 'x' ? box(T.tenon, tH, tT, c, along, cut, 0.0015) : box(tT, tH, T.tenon, c, along, cut, 0.0015));
    }
    return out;
  };
  const yA = legH - T.apron / 2;
  for (const sx of [-1, 1]) add('side apron', rail('z', spanZ, T.apron, T.stock, [sx * X, yA, 0], T.apron - 0.036, 0.013), [[sx * APART.x, 0, 0, 0.34, 0.74]]);
  add('back apron', rail('x', spanX, T.apron, T.stock, [0, yA, -Z], T.apron - 0.036, 0.013), [[0, 0, -APART.z, 0.6, 1]]);
  add('upper rail', rail('x', spanX, T.rail, 0.042, [0, legH - T.rail / 2, Z], 0.012, 0.03), [[0, 0, APART.z, 0.6, 1]]);
  add('lower rail', rail('x', spanX, T.rail, 0.042, [0, legH - T.apron + T.rail / 2, Z], 0.012, 0.03), [[0, 0, APART.z, 0.6, 1]]);

  // ── the drawer, through-dovetailed ────────────────────────────────────────
  const D = { w: spanX - 0.006, h: T.apron - 2 * T.rail - 0.004, front: 0.02, side: 0.013, len: 0.3 };
  const y0 = legH - T.apron + T.rail + 0.002; // its underside
  const zF = Z + 0.021 - D.front; // the inside face of the drawer front
  const OUT = 0.3; // how far the whole drawer comes out first
  const pull = [0, 0, OUT, 0, 0.3];
  // tails (y, z): three, flaring towards the front; the pins are what is left
  const nT = 3, pitch = D.h / nT, flare = 0.0042, half = pitch * 0.31;
  const tails = Array.from({ length: nT }, (_, i) => pitch * (i + 0.5));
  // a side seen square on: shape x = along the drawer (towards the front), y = up
  const sideShape = new THREE.Shape();
  sideShape.moveTo(0, 0);
  sideShape.lineTo(D.len, 0);
  for (const c of tails) {
    sideShape.lineTo(D.len, c - half);
    sideShape.lineTo(D.len + D.front, c - half - flare);
    sideShape.lineTo(D.len + D.front, c + half + flare);
    sideShape.lineTo(D.len, c + half);
  }
  sideShape.lineTo(D.len, D.h);
  sideShape.lineTo(0, D.h);
  sideShape.closePath();
  const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
  // shape space (x, y, depth) → the drawer: shape x runs along +z, depth along x
  const place = (g, x, z) => g.rotateY(-Math.PI / 2).translate(x, y0, z);
  const ash = SPECIES.ash;
  for (const s of [-1, 1]) {
    const g = place(extrude(sideShape, D.side), s > 0 ? D.w / 2 : -D.w / 2 + D.side, zF - D.len);
    paintBy(uvBox(g, 'z', undefined, [s * 0.7, 0.3], { endGrain: true }), (nx, ny, nz, x, y, z) => (z > zF - 0.0005 ? '#d9c49a' : ash));
    add('drawer side', g, [pull, [s * 0.1, 0, 0, 0.3, 0.6]]);
  }
  // the front: the body between the sides, and the pins at both ends (through the full thickness)
  {
    const g = [box(D.w - 2 * D.side, D.h, D.front, [0, y0 + D.h / 2, zF + D.front / 2], 'x', walnut, 0.002)];
    const edges = [0, ...tails.flatMap((c) => [c - half, c + half]), D.h];
    for (let i = 0; i < edges.length; i += 2) {
      const a = edges[i], b = edges[i + 1];
      const pin = new THREE.Shape();
      const lo = i === 0 ? 0 : flare, hi = i === edges.length - 2 ? 0 : flare;
      pin.moveTo(0, a);
      pin.lineTo(D.front, a + lo);
      pin.lineTo(D.front, b - hi);
      pin.lineTo(0, b);
      pin.closePath();
      for (const s of [-1, 1]) {
        const p = place(extrude(pin, D.side), s > 0 ? D.w / 2 : -D.w / 2 + D.side, zF);
        g.push(paint(uvBox(p, 'x', undefined, [0.2, 0.6], { endGrain: true }), '#6d5140'));
      }
    }
    add('drawer front', g, [pull, [0, 0, 0.14, 0.3, 0.6]]);
    // a turned knob
    const knob = new THREE.LatheGeometry([[0, 0.034], [0.012, 0.033], [0.0165, 0.026], [0.013, 0.018], [0.006, 0.012], [0.006, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 12).rotateX(Math.PI / 2);
    add('knob', paint(uvBox(knob, 'z', undefined, [0, 0], { endGrain: false }), '#c9a15c').translate(0, y0 + D.h / 2, zF + D.front), [pull, [0, 0, 0.14, 0.3, 0.6], [0, 0, 0.09, 0.5, 0.72]]);
  }
  add('drawer back', box(D.w - 2 * D.side, D.h - 0.014, 0.011, [0, y0 + D.h / 2 + 0.003, zF - D.len + 0.012], 'x', ash, 0.0015), [pull, [0, 0, -0.07, 0.3, 0.6]]);
  add('drawer bottom', box(D.w - 2 * D.side - 0.002, 0.006, D.len - 0.012, [0, y0 + 0.01, zF - D.len / 2], 'x', '#c9b993', 0.001), [pull, [0, -0.085, 0, 0.3, 0.6]]);
  return parts;
}

/** The whole table as one mesh with a `pose(p)` (0 together … 1 apart). */
function makeTable(material, rng) {
  const parts = buildParts(rng);
  const geos = [];
  const ranges = [];
  let start = 0;
  for (const part of parts) {
    let count = 0;
    for (const g of part.geos) {
      prepare(g, true);
      geos.push(g);
      count += g.attributes.position.count;
    }
    ranges.push({ start, count, steps: part.steps, off: [0, 0, 0] });
    start += count;
  }
  const geo = mergeGeometries(geos, false);
  geo.userData.keepCpu = true;
  const pos = geo.attributes.position;
  pos.setUsage(THREE.DynamicDrawUsage);
  const base = pos.array.slice();
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'zinke-table';
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.userData.keepCpu = true;
  // (one generous sphere for both poses: no recomputing while it moves)
  const bound = () => {
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, T.h * 0.62, 0.12), 0.72);
    geo.boundingBox = new THREE.Box3(new THREE.Vector3(-0.42, 0, -0.32), new THREE.Vector3(0.42, T.h + 0.12, 0.42));
  };
  bound();

  // dashed guide lines from every part back to its place
  const guides = [];
  const lineOf = (i, a) => ranges[i] && guides.push({ r: ranges[i], a });
  const centre = new THREE.Vector3();
  ranges.forEach((r, i) => {
    if (['knob', 'drawer bottom'].includes(parts[i].name)) return;
    centre.set(0, 0, 0);
    for (let k = 0; k < r.count; k++) centre.add(new THREE.Vector3().fromArray(base, (r.start + k) * 3));
    lineOf(i, centre.divideScalar(r.count).clone());
  });
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(guides.length * 6), 3).setUsage(THREE.DynamicDrawUsage));
  lg.setAttribute('lineDistance', new THREE.BufferAttribute(new Float32Array(guides.length * 2), 1).setUsage(THREE.DynamicDrawUsage));
  lg.boundingSphere = geo.boundingSphere;
  lg.userData.keepCpu = true;
  const lineMat = new THREE.LineDashedMaterial({ color: '#f5f0e7', dashSize: 0.018, gapSize: 0.014, transparent: true, opacity: 0, depthWrite: false });
  const lines = new THREE.LineSegments(lg, lineMat);
  lines.name = 'zinke-guides';
  lines.visible = false;
  mesh.add(lines);

  let posed = -1;
  function pose(p) {
    if (Math.abs(p - posed) < 1e-4) return false;
    posed = p;
    const arr = pos.array;
    for (const r of ranges) {
      let x = 0, y = 0, z = 0;
      for (const [dx, dy, dz, a, b] of r.steps) {
        const k = smooth(clamp01((p - a) / (b - a)));
        x += dx * k;
        y += dy * k;
        z += dz * k;
      }
      const o = r.off;
      if (x === o[0] && y === o[1] && z === o[2] && p !== 0) continue;
      o[0] = x;
      o[1] = y;
      o[2] = z;
      for (let i = r.start * 3, e = (r.start + r.count) * 3; i < e; i += 3) {
        arr[i] = base[i] + x;
        arr[i + 1] = base[i + 1] + y;
        arr[i + 2] = base[i + 2] + z;
      }
    }
    pos.needsUpdate = true;
    lines.visible = p > 0.02;
    if (lines.visible) {
      lineMat.opacity = 0.7 * smooth(clamp01(p * 3));
      const la = lg.attributes.position.array, ld = lg.attributes.lineDistance.array;
      guides.forEach(({ r, a }, i) => {
        a.toArray(la, i * 6);
        la[i * 6 + 3] = a.x + r.off[0];
        la[i * 6 + 4] = a.y + r.off[1];
        la[i * 6 + 5] = a.z + r.off[2];
        ld[i * 2] = 0;
        ld[i * 2 + 1] = Math.hypot(...r.off);
      });
      lg.attributes.position.needsUpdate = lg.attributes.lineDistance.needsUpdate = true;
    }
    return true;
  }
  pose(0);
  return { mesh, pose, parts: parts.length, get value() { return posed; } };
}

/** A dimension line with its little pill ("550 mm"), like in the app's 3D view. */
function makeDimension(text) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  g.strokeStyle = '#f5f0e7';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(64, 6);
  g.lineTo(64, 250);
  g.moveTo(44, 6);
  g.lineTo(84, 6);
  g.moveTo(44, 250);
  g.lineTo(84, 250);
  g.stroke();
  g.fillStyle = '#f5f0e7';
  g.beginPath();
  g.roundRect?.(6, 104, 116, 48, 12);
  g.fill();
  g.fillStyle = '#1c2230';
  g.font = '700 27px Nunito, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 129);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, color: '#d8d2c4' });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(T.h / 2, T.h), mat);
  m.name = 'zinke-dimension';
  m.position.set(T.w / 2 + 0.09, T.h / 2, T.d / 2 - 0.02);
  m.castShadow = m.receiveShadow = false;
  return m;
}

export default async function build(ctx) {
  const root = new THREE.Group();
  root.name = 'zinke';
  ctx.scene.add(root);
  const reduced = !!ctx.engine?.reducedMotion;
  const wood = ctx.materials.surface('wood', { color: '#bdbdbd', vertexColors: true });
  const tier = ctx.quality?.tier ?? 'high';
  const stands = [];

  function stand({ area, position, yaw, scale, plinth, lift, focus, small }) {
    const g = new THREE.Group();
    g.name = `zinke-${area}`;
    g.position.copy(position);
    g.rotation.y = yaw;
    root.add(g);
    if (plinth) for (const m of plinth) g.add(m);
    const turn = new THREE.Group();
    turn.position.y = lift;
    turn.scale.setScalar(scale);
    g.add(turn);
    const table = makeTable(wood, ctx.rng(`zinke-${area}`));
    if (small || ctx.quality?.shadows === false) table.mesh.castShadow = false;
    turn.add(table.mesh);
    const dim = makeDimension('550 mm');
    turn.add(dim);
    ctx.interactions?.add?.(g, { entryId: 'zinke', area, focus, approach: false, markerHeight: lift + (T.h + 0.34) * scale });
    stands.push({ area, g, turn, table, dim, lift, phase: stands.length * 3.1, small });
    return g;
  }

  // ── in front of the Schreinerei: a slab of oak in the grass by the path ──
  {
    const x = -2.45, z = 3.3;
    const y = getHeight(x, z);
    const slabH = 0.17, R = 0.6;
    const slab = new THREE.CylinderGeometry(R, R * 1.05, slabH + 0.1, tier === 'low' ? 14 : 26, 2);
    const p = slab.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + 0.045 * Math.sin(a * 3 + 1.2) + 0.03 * Math.sin(a * 7);
      if (Math.hypot(p.getX(i), p.getZ(i)) > R * 0.5) p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k * 0.94);
    }
    slab.computeVertexNormals();
    paintBy(uvBox(slab, 'y'), (nx, ny) => (ny > 0.7 ? '#967550' : '#54422f'));
    slab.translate(0, slabH / 2 - 0.05, 0);
    prepare(slab, true);
    // the bark ring round the top and a few growth rings
    const rings = [slab];
    for (const [r, w, c] of [[0.955, 0.012, '#4a3a2a'], [0.7, 0.004, '#8b6b48'], [0.48, 0.004, '#8b6b48'], [0.27, 0.0035, '#8b6b48']]) {
      rings.push(prepare(paint(new THREE.TorusGeometry(R * r, w, 3, 30).rotateX(Math.PI / 2).scale(1, 0.4, 0.94).translate(0, slabH, 0), c), true));
    }
    const slabMesh = new THREE.Mesh(mergeGeometries(rings, false), wood);
    slabMesh.name = 'zinke-slab';
    slabMesh.castShadow = slabMesh.receiveShadow = true;
    const sign = ctx.props.makeSign({ style: 'post', text: 'Zinke', width: 0.46, height: 0.155, boardY: 0.17, wood: 'ash', seed: 'zinke-sign' });
    sign.position.set(-0.34, 0, 0.62);
    sign.rotation.set(-0.1, -0.3, 0.03);
    stand({
      area: 'woodworking', position: new THREE.Vector3(x, y, z), yaw: 0.52, scale: 1.22, lift: slabH, plinth: [slabMesh, sign],
      focus: { distance: 2.2, radius: 0.72, lift: 0.34, polar: 1.24 },
    });
    ctx.colliders?.addCircle?.(x, z, 0.62, 'zinke-slab');
  }

  // ── on the Code Loft's deck: the same table, floating over a brass ring ──
  if (ctx.sites.loft || ctx.layout?.OAK) {
    const L = ctx.layout.OAK.loft;
    const pos = new THREE.Vector3(5.4, L.y, -2.85);
    const bits = [];
    const foot = uvBox(new THREE.CylinderGeometry(0.25, 0.29, 0.2, tier === 'low' ? 12 : 20), 'y');
    bits.push(prepare(paintBy(foot, (nx, ny) => (ny > 0.7 ? '#a5835c' : '#5c4334')).translate(0, 0.1, 0), true));
    bits.push(prepare(paint(new THREE.TorusGeometry(0.205, 0.011, 6, 34).rotateX(Math.PI / 2).translate(0, 0.205, 0), '#c9a15c'), true));
    bits.push(prepare(paint(rbox(0.1, 0.012, 0.07, 0.003), '#23262b').rotateX(0.5).translate(0, 0.215, 0.235), true));
    const footMesh = new THREE.Mesh(mergeGeometries(bits, false), wood);
    footMesh.name = 'zinke-foot';
    footMesh.castShadow = false;
    footMesh.receiveShadow = true;
    // the soft cone of light it floats in
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.2, 0.62, 28, 1, true).translate(0, 0.52, 0), makeBeam());
    cone.name = 'zinke-beam';
    cone.renderOrder = 3;
    cone.raycast = () => {};
    stand({
      area: 'code', position: pos, yaw: 0.75, scale: 0.78, lift: 0.34, plinth: [footMesh, cone], small: true,
      focus: { distance: 1.9, radius: 0.5, lift: 0.3, polar: 1.2 },
    });
  }

  // ── who moves it: the idle breathing, an open page, or the slider ─────────
  const listeners = new Set();
  let value = 0;
  let manual = null; // the slider's hand on it
  let clock = 0;
  let wasApart = false;
  const CYCLE = 17;
  const api = {
    set(p) {
      manual = clamp01(p);
    },
    release() {
      manual = null;
    },
    get value() {
      return value;
    },
    /** Whether somebody's hand is on the slider. */
    get held() {
      return manual !== null;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  (ctx.exhibits ??= {}).zinke = api;

  const v = new THREE.Vector3();
  return {
    budget: { high: 14000, medium: 14000, low: 14000 },
    stands,
    update(dt, t) {
      const open = ctx.ui?.isPanelOpen && ctx.ui.currentEntryId === 'zinke';
      // where nobody looks nothing moves (and the vertices stay where they are)
      const cam = ctx.camera.position;
      let near = null;
      for (const s of stands) {
        s.near = s.g.getWorldPosition(v).distanceTo(cam) < 19;
        if (s.near) near = s;
      }
      if (!near && manual == null) return;
      let want;
      if (manual != null) want = manual;
      else if (reduced) want = open ? 1 : 0;
      else if (open) {
        clock = 5; // (it closes a moment after the page does)
        want = 1;
      } else {
        clock = (clock + dt) % CYCLE;
        want = clock > 4 && clock < 10.5 ? 1 : 0;
      }
      const speed = manual != null ? 6 : 0.42;
      const prev = value;
      if (manual != null) value += (want - value) * (1 - Math.exp(-dt * 14));
      else value = want > value ? Math.min(want, value + dt * speed) : Math.max(want, value - dt * speed * 1.25);
      if (Math.abs(value - want) < 1e-4) value = want;
      for (const s of stands) {
        if (!s.near && !(manual != null)) continue;
        s.table.pose(value);
        const k = 1 - smooth(clamp01(value * 4));
        s.dim.visible = k > 0.02;
        s.dim.material.opacity = k * 0.92;
        // apart: it lifts off its stand and turns a little, so every joint shows
        const lift = smooth(clamp01(value * 1.6));
        const bob = reduced ? 0 : Math.sin(t * 1.1 + s.phase) * 0.012;
        s.turn.position.y = s.lift + lift * (s.small ? 0.05 : 0.1) + bob * (s.small ? 1 : lift);
        if (!reduced) s.turn.rotation.y = Math.sin(t * 0.32 + s.phase) * (s.small ? 0.35 : 0.24 * lift);
      }
      if (value !== prev) for (const fn of listeners) fn(value);
      // the last joint seating: a small wooden knock (only with its page or slider in hand)
      if (value > 0.5) wasApart = true;
      else if (value === 0 && wasApart) {
        wasApart = false;
        if (open || manual != null) ctx.audio?.play?.('knock');
      }
    },
  };
}

/** A faint cone of warm light, brightest at the ring. */
function makeBeam() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color('#ffd9a0') } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vF;
      void main() {
        vUv = uv;
        vec3 n = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vF = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vF;
      void main() {
        float a = pow(1.0 - vUv.y, 1.8) * smoothstep(0.0, 0.6, vF) * 0.2;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }
    `,
  });
}
