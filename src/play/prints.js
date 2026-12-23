// ─────────────────────────────────────────────────────────────────────────────
// The owner's photos, hung to dry on a line at the place they belong to: a cord
// between two points, clothes pegs, and up to four prints with a white border.
// One hotspot per line opens the photos of that whole area. Without photos
// there is no line (this module is not even loaded).
//   createPrints(ctx, lines)   lines: { [areaId]: { from: [x,y,z], to: [x,y,z], sag, size, posts } }
//                          posts: [from, to] ends that need a pole of their own
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { getHeight } from '../world/ground.js';
import { openLightbox } from '../ui/lightbox.js';

const MAX = 4;
const CELL = { w: 288, h: 256, pad: 15 }; // px of one print in the atlas

/** The covers first, then the second photo of each project, and so on. */
function choose(ctx, area) {
  const lists = ctx.content.entriesForArea(area, { guests: false }).map((e) => (e.images ?? []).filter((i) => i.photo).map((image) => ({ e, image }))).filter((l) => l.length);
  const all = lists.flat();
  const hung = [];
  for (let k = 0; hung.length < Math.min(MAX, all.length); k++) for (const l of lists) if (l[k] && hung.length < MAX) hung.push(l[k]);
  return { all, hung };
}

const small = (image) => image.srcset?.split(',')[0].trim().split(' ')[0] ?? image.src;

export function createPrints(ctx, lines) {
  const group = new THREE.Group();
  group.name = 'photo-lines';
  for (const [area, line] of Object.entries(lines)) {
    const { all, hung } = choose(ctx, area);
    if (hung.length) group.add(hang(ctx, area, line, all, hung));
  }
  ctx.scene.add(group);
  return group;
}

function hang(ctx, area, { from, to, sag = 0.16, size = 0.6, spread = [0.16, 0.84], posts = [] }, all, hung) {
  const rng = createRng(`prints-${area}`);
  const g = new THREE.Group();
  g.name = `photo-line:${area}`;
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const at = (t, out = new THREE.Vector3()) => {
    out.lerpVectors(a, b, t);
    out.y -= sag * 4 * t * (1 - t);
    return out;
  };
  const yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
  const cord = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...Array(9)].map((_, i) => at(i / 8))), 24, 0.008, 5);
  const n = hung.length;
  if (n > 1) size = Math.min(size, ((a.distanceTo(b) * (spread[1] - spread[0])) / (n - 1)) * 0.94); // (side by side, not on top of each other)
  const canvas = document.createElement('canvas');
  canvas.width = CELL.w * n;
  canvas.height = CELL.h;
  const c = canvas.getContext('2d');
  c.fillStyle = '#f7f1e3';
  c.fillRect(0, 0, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const papers = [], pegs = [];
  hung.forEach((_, i) => {
    const t = n === 1 ? 0.5 : THREE.MathUtils.lerp(spread[0], spread[1], i / (n - 1));
    const p = at(t);
    const w = size * rng.range(0.94, 1.06), h = (w * CELL.h) / CELL.w;
    const roll = rng.jitter(0.07), turn = yaw + rng.jitter(0.16);
    const paper = new THREE.PlaneGeometry(w, h, 4, 3);
    const pos = paper.attributes.position, uv = paper.attributes.uv;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k) / w, y = pos.getY(k) / h;
      pos.setZ(k, (x * x * 0.1 - (0.5 - y) * 0.035) * w); // (paper curls a little as it dries)
      uv.setX(k, (i + uv.getX(k)) / n);
    }
    const place = (geo) => geo.rotateZ(roll).rotateY(turn).translate(p.x, p.y, p.z);
    papers.push(place(paper.translate(0, -h / 2 + 0.02, 0)));
    for (const s of [-1, 1]) pegs.push(place(new THREE.BoxGeometry(0.022, 0.095, 0.034).translate(s * w * 0.36, 0.005, 0)));
  });
  const paper = new THREE.Mesh(mergeGeometries(papers).toNonIndexed(), new THREE.MeshStandardMaterial({ map, roughness: 0.62, side: THREE.DoubleSide, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.1 }));
  paper.geometry.computeVertexNormals();
  paper.castShadow = true;
  const poles = [a, b].filter((_, i) => posts[i]).map((p) => {
    const y = getHeight(p.x, p.z) - 0.2, h = p.y + 0.1 - y;
    ctx.colliders?.addCircle?.(p.x, p.z, 0.08, 'photo-line-pole');
    return new THREE.CylinderGeometry(0.032, 0.045, h, 7).translate(p.x, y + h / 2, p.z);
  });
  if (poles.length) {
    const wood = new THREE.Mesh(mergeGeometries(poles), ctx.materials.standard('#7b5736', { roughness: 0.92 }));
    wood.castShadow = true;
    g.add(wood);
  }
  const cordMesh = new THREE.Mesh(cord, ctx.materials.standard('#c9b28a', { roughness: 0.95 }));
  const pegMesh = new THREE.Mesh(mergeGeometries(pegs), ctx.materials.standard('#d7a765', { roughness: 0.8 }));
  g.add(cordMesh, pegMesh, paper);

  // the pictures develop once they have loaded
  hung.forEach(({ image }, i) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const { w, h, pad } = CELL;
      const W = w - pad * 2, H = h - pad * 2.7;
      const k = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const sw = W / k, sh = H / k;
      c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, i * w + pad, pad, W, H);
      map.needsUpdate = true;
    };
    img.src = small(image);
  });

  const mid = at(0.5);
  const anchor = new THREE.Group();
  anchor.position.copy(mid);
  g.add(anchor);
  ctx.interactions?.add?.(paper, {
    area,
    kind: 'action',
    label: n > 1 ? `${all.length} photos` : 'A photo',
    summary: 'Hung up to dry',
    markerPosition: mid.clone().setY(mid.y + 0.24),
    onActivate: () => openLightbox(all.map(({ e, image }) => ({ ...image, note: e.title, onNote: () => ctx.ui.openEntry(e.id) }))),
  });
  return g;
}
