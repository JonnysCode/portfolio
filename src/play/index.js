// ─────────────────────────────────────────────────────────────────────────────
// Play — everything in the glen that is there for fun. This module only puts
// the props into the world and the keys on the keyboard; each game itself is a
// chunk of its own, loaded the first time somebody finds it.
//
//   ctx.play = createPlay(ctx)      (main.js, before the UI counts the secrets)
//   ctx.play.ride()                 hop on the loaner bike / off again
//   ctx.play.open('dovetail' | 'terminal' | 'postcard' | 'melody' | 'stones')
//   ctx.play.fireworks(x, z)        ctx.play.busy   (a game owns the camera)
//   ctx.feats                       achievements (feats.js)
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { celebrate } from './calendar.js';
import { getHeight } from '../world/ground.js';
import { makeBike } from '../scene/riverside/bike.js';
import { createFeats } from './feats.js';
import { makeSnowGlobe } from './globe.js';
import { makeDovetailStump, makePebbles } from './props.js';

/** The snow globe's stump: by the path to the cottage. */
const GLOBE = { x: -7.9, z: 9.9, yaw: 0.35 };
/** Where the loaner bike waits: beside the path, where it forks to the bridge. */
export const LOANER = { x: 2.9, z: 9.55, yaw: 0.42 };

const LAZY = {
  ride: () => import('./ride.js').then((m) => m.createRide),
  melody: () => import('./melody.js').then((m) => m.createMelody),
  stones: () => import('./stones.js').then((m) => m.createStones),
};
/** The games that open as a card over the glen. */
const CARDS = {
  dovetail: () => import('./dovetail.js').then((m) => m.openDovetail),
  terminal: () => import('./terminal.js').then((m) => m.openTerminal),
  postcard: () => import('./postcard.js').then((m) => m.openPostcard),
  stars: () => import('./stars.js').then((m) => m.openStars),
};
/** The dovetail to cut: a chopping block in front of the porch. */
const BLOCK = { x: -0.95, z: 3.5, yaw: 0.35 };
/** Flat stones, stacked at the end of the jetty. */
const PEBBLES = { x: 5.35, y: 0.17, z: 18.4 };
/** Where the owner's photos hang, per area (prints.js). */
const PHOTO_LINES = {
  bikes: { from: [18.8, 2.25, 9.6], to: [20.5, 2.0, 11.1], posts: [false, true] },
  woodworking: { from: [-3.3, 2.35, 1.7], to: [-0.7, 2.3, 1.9] },
};

export function createPlay(ctx) {
  ctx.feats = createFeats(ctx);
  const group = new THREE.Group();
  group.name = 'play';
  ctx.scene.add(group);

  // ── the loaner bike and its sign ──────────────────────────────────────────
  const makeLoaner = ({ golden = false } = {}) => {
    const b = makeBike({ style: 'gravel', spin: true, seed: golden ? 'golden' : 'loaner', scale: 0.72, detail: 'lite', color: golden ? '#e9b43a' : '#c8452f', tape: golden ? '#7a2617' : '#7a4a2a' });
    b.golden = golden;
    b.group.name = 'loaner-bike';
    return b;
  };
  const stand = new THREE.Group();
  stand.name = 'loaner';
  const y = getHeight(LOANER.x, LOANER.z);
  stand.position.set(LOANER.x, y, LOANER.z);
  stand.rotation.y = LOANER.yaw;
  group.add(stand);
  let parked = makeLoaner({ golden: hasAllAcorns() });
  function hasAllAcorns() {
    try {
      return (JSON.parse(localStorage.getItem('woodland:acorns')) ?? []).length >= 12;
    } catch {
      return false;
    }
  }
  function park(bike) {
    stand.add(bike.group);
    bike.setSpin(0, 0);
    bike.group.position.set(0, 0, 0);
    bike.group.rotation.set(-0.09, 0, 0); // leaning on its kickstand
  }
  park(parked);
  const sign = ctx.props.makeSign({ style: 'post', text: 'Take me!', width: 0.62, height: 0.27, boardY: 0.78, seed: 'loaner' });
  const signObj = sign.group ?? sign;
  const signAt = { x: LOANER.x - 0.95, z: LOANER.z - 0.3 };
  signObj.position.set(signAt.x, getHeight(signAt.x, signAt.z), signAt.z);
  signObj.rotation.y = 0.18;
  group.add(signObj);

  const play = {
    /** The lap somebody sent along (#race=…), to race against. */
    challenge: null,
    busy: false,
    makeLoaner,
    swapParked(b) {
      parked = b;
    },
    park,
    get riding() {
      return !!mods.ride?.active;
    },
    mods: {},
    ride,
    load,
    open,
    onRideChange: null,
    loanerHotspot: null,
    fireworks: (x, z) => import('./fireworks.js').then((m) => m.fireworks(ctx, x, z)),
  };
  const mods = play.mods;

  async function load(name) {
    if (mods[name]) return mods[name];
    const create = await LAZY[name]();
    mods[name] ??= create(ctx, name === 'ride' ? { bike: parked, sign: signObj, home: { ...LOANER } } : {});
    return mods[name];
  }
  /** Open one of the games (by name); a ride in progress ends first when the game needs the lens. */
  let opening = false;
  async function open(name) {
    if (opening || play.busy) return;
    opening = true;
    try {
      if (CARDS[name]) {
        const card = await CARDS[name]();
        if (ctx.ui?.isModalOpen) ctx.ui.closeModal('nav');
        return await card(ctx);
      }
      if (mods.ride?.active) mods.ride.stop({ goTo: null });
      return await (await load(name)).start();
    } catch (err) {
      console.warn(`[play] "${name}" would not open`, err);
      ctx.ui?.toast?.('That one is stuck. Reload the page and try again.', 4000, { icon: 'sparkle' });
    } finally {
      opening = false;
    }
  }
  /** Race the ghost from the link: on the bike, and the lap begins. */
  async function race() {
    if (!mods.ride?.active) await ride();
    if (mods.ride?.active && !mods.ride.lap.on) mods.ride.startLap();
  }
  function challenge(hash) {
    if (!hash?.startsWith('#race=')) return null;
    return import('./ghost.js').then(({ raceFrom }) => {
      const lap = raceFrom(hash);
      if (!lap) return ctx.ui?.toast?.('That lap link is damaged. Ask for a new one.', 5000, { icon: 'flag' });
      play.challenge = lap;
      return lap;
    });
  }
  const linked = challenge(location.hash);
  play.linked = !!linked;
  /** Tells about the lap from the link → false when there is none. */
  play.announce = () => {
    setTimeout(() => !play.riding && !play.busy && !ctx.ui.isModalOpen && celebrate(ctx), 14000);
    if (!linked) return false;
    linked.then((lap) => lap && tellRace(lap));
    return true;
  };
  function tellRace(lap) {
    ctx.ui.toast(`Somebody rode a lap of the glen in ${lapTime(lap.t)} and left you their ghost.`, 16000, { icon: 'flag', cls: 'is-gold', action: { label: 'Race it', onClick: race } });
  }
  window.addEventListener('hashchange', (e) => {
    const at = e.newURL.indexOf('#race=');
    if (at >= 0) challenge(e.newURL.slice(at))?.then((lap) => lap && tellRace(lap));
  });
  // a gamepad says hello with its first press
  window.addEventListener('gamepadconnected', () => {
    if (mods.ride?.active || ctx.ui?.inIntro) return;
    ctx.ui?.toast?.('A gamepad! The loaner bike likes those: stick to ride, A hops, Y starts a lap, B hops off.', 8000, { icon: 'bikes', action: { label: 'Ride', onClick: () => ride() } });
  });

  // the constellations found in the telescope stand in the night sky
  let sky = null;
  play.lightStars = (found) => (sky ??= import('./constellations.js').then((m) => m.createConstellations(ctx))).then((s) => s.light(found)).catch((e) => console.warn('[play] no constellations', e));
  import('./starfigures.js').then(({ foundStars }) => {
    const found = foundStars();
    if (found.size) play.lightStars(found);
  });

  let starting = false;
  async function ride() {
    if (mods.ride?.active) return mods.ride.stop();
    if (starting || play.busy) return;
    starting = true;
    try {
      const r = await load('ride');
      await r.start();
    } catch (err) {
      console.warn('[play] the bike would not start', err);
      ctx.ui?.toast?.('The bike has a flat tyre. Reload the page to pump it up.', 4000, { icon: 'bikes' });
    } finally {
      starting = false;
    }
  }

  play.loanerHotspot = ctx.interactions?.add?.(stand, {
    area: 'glen',
    kind: 'action',
    label: 'The loaner bike',
    summary: 'Take it for a spin round the glen',
    markerHeight: 0.95,
    featured: true,
    onActivate: () => ride(),
  });
  ctx.colliders?.addCircle?.(signAt.x, signAt.z, 0.1, 'loaner-sign');

  // ── the snow globe: winter, shaken not stirred ────────────────────────────
  if (ctx.season) {
    const g = makeSnowGlobe(ctx, GLOBE);
    group.add(g.group);
    ctx.colliders?.addCircle?.(GLOBE.x, GLOBE.z, 0.46, 'snow-globe');
    ctx.interactions?.add?.(g.group, {
      kind: 'secret',
      secretId: 'snow-globe',
      area: 'home',
      label: 'A snow globe on a stump…',
      focus: { distance: 2.6, height: 0.2 },
      onActivate: () => {
        g.shake();
        const winter = ctx.season.toggle();
        ctx.audio?.play?.('globe', { down: !winter });
        ctx.ui?.speech?.(winter ? 'Lueg, es schneit!' : 'The thaw sets in. Plip, plop…', g.group);
        if (winter) ctx.feats?.award('snow', { delay: 2600 });
      },
    });
  }

  // ── a dovetail to cut, and stones to skip ─────────────────────────────────
  {
    const block = makeDovetailStump(ctx, BLOCK);
    group.add(block);
    ctx.colliders?.addCircle?.(BLOCK.x, BLOCK.z, 0.42, 'dovetail-block');
    ctx.interactions?.add?.(block, { area: 'woodworking', kind: 'action', label: 'Cut a dovetail', summary: 'Four saw cuts, one chance each', markerHeight: 1.15, onActivate: () => open('dovetail') });
    const pebbles = makePebbles(ctx, PEBBLES);
    group.add(pebbles);
    ctx.interactions?.add?.(pebbles, { area: 'glen', kind: 'action', label: 'Flat stones', summary: 'Made for skipping', markerHeight: 0.5, onActivate: () => open('stones') });
  }

  // ── the owner's photos, hung on a line where they belong (once there are any) ─
  if (Object.values(ctx.content.entries).some((e) => e.images?.some((i) => i.photo))) {
    import('./prints.js').then(({ createPrints }) => createPrints(ctx, PHOTO_LINES)).catch((e) => console.warn('[play] photo lines skipped', e));
  }

  // ── pull Zinke all the way apart and together again; read every page ──────
  let apart = false;
  ctx.exhibits?.zinke?.onChange?.((p) => {
    if (!ctx.exhibits.zinke.held) apart = false;
    else if (p > 0.985) apart = true;
    else if (p < 0.015 && apart) {
      apart = false;
      ctx.feats.award('zinke', { delay: 700 });
    }
  });
  ctx.interactions?.onVisit?.((_, p) => p.visited >= p.total && ctx.feats.award('reader', { delay: 2600 }));

  // ── keys: T the terminal, P a postcard, and one very old code ─────────────
  let code = 0;
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !e.key || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName ?? '')) return;
    code = konamiStep(code, e.key);
    if (code >= KONAMI_LENGTH) {
      code = 0;
      import('./party.js').then((m) => m.party(ctx));
    }
    if (e.defaultPrevented || e.repeat || play.busy || !ctx.ui || ctx.ui.isModalOpen || ctx.ui.inIntro) return;
    const k = e.key.toLowerCase();
    if (k === 't' || k === '`') {
      e.preventDefault();
      open('terminal');
    } else if (k === 'p') open('postcard');
  });

  return play;
}
const lapTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

const CODE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
const KONAMI_LENGTH = CODE.length;
/** How far along the code a pressed key brings us. */
function konamiStep(at, key) {
  const k = key.toLowerCase();
  if (k === CODE[at]) return at + 1;
  return k === CODE[0] ? (at === 2 ? 2 : 1) : 0;
}
