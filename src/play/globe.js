// The snow globe: a tiny glen under glass on a tree stump. Shake it (click) and
// the big one gets its winter; shake it again and the thaw sets in.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { getHeight } from '../world/ground.js';

const _c = new THREE.Color();
function tint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) (typeof color === 'function' ? color(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i), _c) : _c.set(color)).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

export function makeSnowGlobe(ctx, at) {
  const group = new THREE.Group();
  group.name = 'snow-globe';
  const stump = ctx.props.makeStump({ radius: 0.42, height: 0.5, seed: 'globe', mushrooms: false });
  const stumpObj = stump.group ?? stump;
  const top = new THREE.Box3().setFromObject(stumpObj).max.y;
  group.add(stumpObj);

  const globe = new THREE.Group();
  globe.position.y = top - 0.015;
  globe.scale.setScalar(1.7);
  group.add(globe);
  const R = 0.2, cy = 0.1 + R * 0.86;
  const parts = [];
  // turned walnut foot with a brass band
  parts.push(tint(new THREE.LatheGeometry([[0, 0], [0.19, 0], [0.2, 0.018], [0.182, 0.045], [0.165, 0.06], [0.158, 0.09], [0.14, 0.108], [0, 0.108]].map((p) => new THREE.Vector2(...p)), 28), '#5b3a22'));
  parts.push(tint(new THREE.TorusGeometry(0.16, 0.008, 6, 32).rotateX(Math.PI / 2).translate(0, 0.066, 0), '#d8a441'));
  // the little glen inside: a hill of snow, an oak, a red mushroom house, two firs
  const hill = new THREE.SphereGeometry(R * 0.93, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.42).scale(1, 0.34, 1).translate(0, 0.115, 0);
  parts.push(tint(hill, '#f4f7fb'));
  const base = 0.115 + R * 0.93 * 0.34 - 0.006;
  parts.push(tint(new THREE.CylinderGeometry(0.012, 0.024, 0.12, 7).translate(-0.03, base + 0.05, -0.02), '#5a3d28'));
  for (const [x, y, z, r] of [[-0.03, 0.135, -0.02, 0.055], [-0.075, 0.115, -0.01, 0.038], [0.012, 0.12, -0.035, 0.04]])
    parts.push(tint(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.8, 1).translate(x, base + y, z), (px, py, pz, c) => c.set('#5f7d3a').lerp(new THREE.Color('#ffffff'), THREE.MathUtils.smoothstep(py - (base + y), -0.005, r * 0.6))));
  parts.push(tint(new THREE.CylinderGeometry(0.02, 0.025, 0.042, 10).translate(0.075, base + 0.01, 0.055), '#f3e6c8'));
  parts.push(tint(new THREE.ConeGeometry(0.047, 0.05, 14).translate(0.075, base + 0.054, 0.055), '#c23a22'));
  parts.push(tint(new THREE.BoxGeometry(0.012, 0.02, 0.004).translate(0.075, base + 0.006, 0.0805), '#6a4226'));
  for (const [x, z, s] of [[-0.095, 0.06, 1], [0.035, -0.1, 1.15], [0.12, -0.02, 0.85]])
    for (let i = 0; i < 3; i++) parts.push(tint(new THREE.ConeGeometry(0.03 * s * (1 - i * 0.22), 0.04 * s, 8).translate(x, base - 0.004 + (0.018 + i * 0.022) * s, z), i % 2 ? '#cfdcd2' : '#3f6a48'));
  // (its own winter is painted on: the big one keeps off the glass)
  const innerMat = ctx.materials.standard('#ffffff', { vertexColors: true, roughness: 0.88 }).clone();
  innerMat.defines = { ...innerMat.defines, SNOW_OFF: '' };
  const inner = new THREE.Mesh(mergeGeometries(parts), innerMat);
  inner.castShadow = inner.receiveShadow = true;
  globe.add(inner);

  // the flakes in the water: they swirl up when shaken and sink again
  const N = 90;
  const seeds = Array.from({ length: N }, () => ({ a: Math.random() * 6.283, r: Math.sqrt(Math.random()), h: Math.random(), v: 0.5 + Math.random() }));
  const pos = new Float32Array(N * 3);
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.017, transparent: true, opacity: 0.95, depthWrite: false }));
  flakes.frustumCulled = false;
  flakes.raycast = () => {};
  globe.add(flakes);
  // (a rim that catches the sky and one soft window highlight: glass, without a transmission pass)
  const glassMat = new THREE.ShaderMaterial({
    uniforms: { uNight: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vN = normalize( normalMatrix * normal ); vV = normalize( -mv.xyz ); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN; varying vec3 vV; uniform float uNight;
      void main() {
        vec3 n = normalize( vN );
        float f = pow( 1.0 - clamp( dot( n, normalize( vV ) ), 0.0, 1.0 ), 2.6 );
        float hi = smoothstep( 0.965, 0.99, dot( n, normalize( vec3( -0.5, 0.62, 0.6 ) ) ) ) * 0.85 + smoothstep( 0.9, 1.0, dot( n, normalize( vec3( 0.62, -0.35, 0.6 ) ) ) ) * 0.12;
        vec3 c = mix( vec3( 0.72, 0.86, 0.95 ), vec3( 0.32, 0.45, 0.72 ), uNight ) * ( 0.45 + f ) + hi;
        gl_FragColor = vec4( c, clamp( 0.05 + f * 0.7 + hi, 0.0, 0.95 ) );
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
  const glass = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 20), glassMat);
  glass.position.y = cy;
  glass.renderOrder = 4;
  globe.add(glass);

  let shake = 0.0, energy = 0.25;
  const y0 = getHeight(at.x, at.z);
  group.position.set(at.x, y0 - 0.02, at.z);
  group.rotation.y = at.yaw ?? 0;
  const reduced = !!ctx.engine.reducedMotion;
  const p = new THREE.Vector3();
  ctx.engine.addUpdate((dt, t) => {
    group.getWorldPosition(p);
    if (shake <= 0 && p.distanceToSquared(ctx.camera.position) > 900) return;
    shake = Math.max(0, shake - dt);
    energy += ((shake > 0 ? 1 : 0.12) - energy) * Math.min(1, dt * (shake > 0 ? 6 : 0.35));
    const s = reduced ? 0 : Math.min(1, shake * 1.6);
    globe.rotation.z = Math.sin(t * 34) * 0.16 * s;
    globe.position.x = Math.sin(t * 29) * 0.025 * s;
    globe.position.y = top - 0.015 + Math.abs(Math.sin(t * 17)) * 0.05 * s;
    for (let i = 0; i < N; i++) {
      const f = seeds[i];
      f.a += dt * f.v * (0.3 + energy * 4.5);
      f.h += dt * (energy > 0.3 ? Math.sin(f.a * 1.3 + i) * 0.9 * energy : -0.09 * f.v);
      if (f.h < 0) f.h = energy > 0.2 || !reduced ? 1 : 0;
      if (f.h > 1) f.h = 0;
      const y = base + 0.012 + f.h * (cy + R * 0.9 - base);
      const ry = Math.sqrt(Math.max(0, R * R * 0.86 - (y - cy) ** 2));
      pos[i * 3] = Math.cos(f.a) * f.r * ry;
      pos[i * 3 + 1] = Math.min(y, cy + R * 0.92);
      pos[i * 3 + 2] = Math.sin(f.a) * f.r * ry;
    }
    fg.attributes.position.needsUpdate = true;
    glassMat.uniforms.uNight.value = ctx.env?.night ?? 0;
  }, 26);

  return {
    group,
    globe,
    shake() {
      shake = 1.1;
    },
  };
}
