// ─────────────────────────────────────────────────────────────────────────────
// Winter — the glen under snow, without a second set of textures: a global
// patch of three's lighting chunks settles snow on everything that faces the
// sky, in world space, and flakes fall round the camera.
//
//   import './systems/season.js'         (main.js: before the first shader compiles)
//   ctx.season = createSeason(ctx)
//   ctx.season.toggle() / set(true|false, { instant })     ctx.season.winter / .amount
//   ctx.season.onChange(fn(winter))
//
// How it works: like the aerial perspective (env/fog.js) the parameters are one
// shared Float32Array added to three's uniform libraries, so every built-in
// material reads the live value; with no snow it costs one branch. SHELTER
// lists the rooms (upright cylinders: x, z, radius, height of the ceiling)
// that stay dry. The choice is remembered; over the holidays (HOLIDAYS) it
// snows by itself until somebody shakes the globe again. ?snow=0|1 forces it.
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import '../world/env/fog.js';

const KEY = 'woodland:winter';
/** It snows by itself between these days (month, day), across new year. */
const HOLIDAYS = { from: [12, 20], to: [1, 6] };

/** x: amount 0..1, y: night 0..1, z: time, w: sparkle */
const params = new Float32Array([0, 0, 0, 1]);
const N_SHELTER = 6;
const shelter = new Float32Array(N_SHELTER * 4);

const PARS = /* glsl */ `
#ifdef USE_FOG
  uniform vec4 snowParams;
  uniform vec4 snowShelter[ ${N_SHELTER} ];
  float snowHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float snowNoise( vec2 p ) {
    vec2 i = floor( p ), f = fract( p );
    f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( snowHash( i ), snowHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( snowHash( i + vec2( 0.0, 1.0 ) ), snowHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
  }
  // how much snow lies on a surface: up-facing, out in the open, drifting at the edges
  float snowCover( vec3 wp, vec3 n ) {
    float open = 1.0;
    for ( int i = 0; i < ${N_SHELTER}; i ++ ) {
      vec4 s = snowShelter[ i ];
      if ( s.z > 0.0 ) open = min( open, max( smoothstep( s.z - 0.25, s.z + 0.35, distance( wp.xz, s.xy ) ), smoothstep( s.w - 0.05, s.w + 0.15, wp.y ) ) );
    }
    float drift = snowNoise( wp.xz * 0.55 ) * 0.6 + snowNoise( wp.xz * 2.3 + wp.y ) * 0.28 + snowNoise( wp.xz * 9.0 - wp.y * 3.0 ) * 0.12;
    float depth = snowParams.x * 1.25 - 0.25 + ( drift - 0.5 ) * 0.62;
    return clamp( smoothstep( 0.96 - depth * 0.46, 1.06 - depth * 0.26, n.y + depth * 0.06 ), 0.0, 1.0 ) * open * smoothstep( 0.0, 0.08, snowParams.x );
  }
#endif
`;

// (before the material struct is filled: diffuseColor, roughnessFactor and normal are still free to change)
const SNOW = (standard) => /* glsl */ `
float snowK = 0.0; // (later chunks may ask how white it is here)
#if defined( USE_FOG ) && ! defined( SNOW_OFF )
  if ( snowParams.x > 0.002 ) {
    vec3 snowGeo = normalize( nonPerturbedNormal * mat3( viewMatrix ) );
    vec3 snowN = normalize( mix( snowGeo, normal * mat3( viewMatrix ), 0.35 ) );
    snowK = snowCover( vFogWorldPos, snowN );
    #ifdef USE_ALPHATEST
      snowK *= 0.62; // (leaves and blades keep a little green)
    #endif
    #ifdef USE_TRANSMISSION
      snowK = 0.0;
    #endif
    if ( snowK > 0.003 ) {
      float snowD = length( vFogWorldPos - cameraPosition );
      vec3 snowCol = mix( vec3( 0.54, 0.67, 0.88 ), vec3( 0.78, 0.86, 0.97 ), snowNoise( vFogWorldPos.xz * 1.7 ) * 0.6 + 0.4 );
      diffuseColor.rgb = mix( diffuseColor.rgb, snowCol, snowK );
      totalEmissiveRadiance *= 1.0 - snowK * 0.6;
      ${standard ? `roughnessFactor = mix( roughnessFactor, 0.82, snowK );
      metalnessFactor *= 1.0 - snowK;` : ''}
      normal = normalize( mix( normal, nonPerturbedNormal, snowK * 0.75 ) );
      // a few crystals catch the light, up close
      float snowG = snowHash( floor( vFogWorldPos.xz * 46.0 ) + floor( vFogWorldPos.y * 46.0 ) );
      float snowTw = sin( snowG * 80.0 + dot( cameraPosition.xz, vec2( 1.7, 2.3 ) ) * 2.4 );
      totalEmissiveRadiance += snowK * step( 0.985, snowG ) * smoothstep( 0.6, 1.0, snowTw ) * ( 1.0 - smoothstep( 6.0, 16.0, snowD ) ) * snowParams.w * mix( vec3( 0.8, 0.84, 0.9 ), vec3( 0.25, 0.32, 0.45 ), snowParams.y );
    }
  }
#endif
`;

let patched = false;
export function installSnow() {
  if (patched) return;
  patched = true;
  const C = THREE.ShaderChunk;
  C.fog_pars_fragment += PARS;
  C.lights_physical_fragment = SNOW(true) + C.lights_physical_fragment;
  C.lights_toon_fragment = SNOW(false) + C.lights_toon_fragment;
  C.lights_lambert_fragment = SNOW(false) + C.lights_lambert_fragment;
  const add = (u) => {
    u.snowParams = { value: params };
    u.snowShelter = { value: shelter };
  };
  add(THREE.UniformsLib.fog);
  for (const id of ['basic', 'lambert', 'phong', 'standard', 'physical', 'toon', 'matcap', 'points', 'sprite', 'dashed']) {
    if (THREE.ShaderLib[id]?.uniforms?.fogColor) add(THREE.ShaderLib[id].uniforms);
  }
}
installSnow();

// ── falling snow ─────────────────────────────────────────────────────────────
// One draw call: every flake wraps inside a box that travels with the camera.
const BOX = new THREE.Vector3(30, 16, 30);
function makeFlakes(count) {
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uK: { value: 0 }, uPx: { value: 1 }, uNight: { value: 0 }, uBox: { value: BOX } },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uT; uniform float uK; uniform float uPx; uniform vec3 uBox; varying float vA;
      void main() {
        float fall = 0.55 + aSeed.w * 0.7;
        vec3 p = aSeed.xyz * uBox;
        p.y -= uT * fall;
        p.x += sin( uT * 0.6 + aSeed.w * 40.0 ) * 0.5 + uT * 0.22;
        p.z += cos( uT * 0.45 + aSeed.x * 50.0 ) * 0.5;
        vec3 o = cameraPosition - uBox * vec3( 0.5, 0.45, 0.5 );
        p = o + mod( p - o, uBox );
        vec4 mv = viewMatrix * vec4( p, 1.0 );
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        vA = step( aSeed.w * 0.97 + 0.03 * aSeed.y, uK ) * smoothstep( 0.35, 1.6, d ) * ( 1.0 - smoothstep( 11.0, 16.0, d ) );
        gl_PointSize = vA <= 0.0 ? 0.0 : clamp( ( 16.0 + aSeed.x * 22.0 ) / max( d, 0.4 ), 1.2, 15.0 ) * uPx;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; uniform float uNight;
      void main() {
        float r = length( gl_PointCoord * 2.0 - 1.0 );
        float a = smoothstep( 1.0, 0.15, r ) * vA * mix( 0.82, 0.6, uNight );
        if ( a < 0.01 ) discard;
        gl_FragColor = vec4( mix( vec3( 0.98, 1.0, 1.04 ), vec3( 0.46, 0.55, 0.74 ), uNight ), a );
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.name = 'snowfall';
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  pts.visible = false;
  pts.raycast = () => {};
  return pts;
}

/** The rooms you can look into: their floors and furniture stay dry. */
function rooms(ctx) {
  const { SCHREINEREI, COTTAGE, OAK, RIVERSIDE } = ctx.layout;
  const list = [
    { x: OAK.x, z: OAK.z, r: 3.3, top: 3.4 },
    { x: SCHREINEREI.annex.x, z: SCHREINEREI.annex.z, r: 2.75, top: 2.9 },
    { x: COTTAGE.atelier.x, z: COTTAGE.atelier.z, r: 2.6, top: 3.0 },
    { x: RIVERSIDE.bikeShed.x, z: RIVERSIDE.bikeShed.z, r: 2.05, top: 2.5 },
  ];
  const house = ctx.sites?.loft?.house;
  if (house?.toWorld && house.footprint) {
    const c = house.toWorld(house.footprint.x, 0, house.footprint.z);
    list.push({ x: c.x, z: c.z, r: 1.85, top: c.y + 2.05 });
  }
  return list;
}

function isHoliday(now = new Date()) {
  const k = (now.getMonth() + 1) * 100 + now.getDate();
  return k >= HOLIDAYS.from[0] * 100 + HOLIDAYS.from[1] || k <= HOLIDAYS.to[0] * 100 + HOLIDAYS.to[1];
}

export function createSeason(ctx) {
  const { engine, scene } = ctx;
  const q = engine.params;
  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    /* fresh */
  }
  // (screenshots never depend on the date)
  let winter = q.has('snow') ? q.get('snow') !== '0' : q.has('shots') ? false : saved !== null ? saved === '1' : isHoliday();
  const auto = winter && saved === null && !q.has('snow');
  let k = winter ? 1 : 0;
  params[0] = k;
  const listeners = new Set();
  const density = ctx.quality?.density ?? 1;
  setShelters(rooms(ctx));
  let flakes = null;
  let falling = 0;

  function setShelters(list) {
    shelter.fill(0);
    list.slice(0, N_SHELTER).forEach((s, i) => shelter.set([s.x, s.z, s.r, s.top], i * 4));
  }

  engine.addUpdate((dt, t) => {
    const want = winter ? 1 : 0;
    if (k !== want) {
      // settles over ten seconds, melts in five
      const d = dt / (winter ? 10 : 5);
      k = want > k ? Math.min(1, k + d) : Math.max(0, k - d);
    }
    params[0] = k;
    params[1] = ctx.env?.night ?? 0;
    params[2] = t;
    params[3] = engine.reducedMotion ? 0 : 1;
    falling += ((winter ? 1 : 0) - falling) * Math.min(1, dt * 0.7);
    const show = falling > 0.02 && !engine.reducedMotion;
    if (show && !flakes) {
      flakes = makeFlakes(Math.round(2600 * Math.max(0.4, density)));
      scene.add(flakes);
    }
    if (!flakes) return;
    flakes.visible = show;
    if (!show) return;
    const u = flakes.material.uniforms;
    u.uT.value = t;
    u.uK.value = falling;
    u.uNight.value = params[1];
    u.uPx.value = engine.renderer.getPixelRatio() || 1;
  }, 78);

  const season = {
    get winter() {
      return winter;
    },
    /** True when it snows only because of the date. */
    auto,
    get amount() {
      return k;
    },
    setShelters,
    set(on, { instant = false, remember = true } = {}) {
      winter = !!on;
      if (instant) {
        k = falling = winter ? 1 : 0;
        params[0] = k;
      }
      if (remember) {
        try {
          localStorage.setItem(KEY, winter ? '1' : '0');
        } catch {
          /* this visit only */
        }
      }
      for (const fn of listeners) fn(winter);
    },
    toggle() {
      season.set(!winter);
      return winter;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
  return season;
}
