// ─────────────────────────────────────────────────────────────────────────────
// Play — everything in the glen that is there for fun. This module only puts
// the props into the world and the keys on the keyboard; each game itself is a
// chunk of its own, loaded the first time somebody finds it.
//
//   ctx.play = createPlay(ctx)      (main.js, before the UI counts the secrets)
//   ctx.play.ride()                 hop on the loaner bike / off again
//   ctx.play.open('dovetail' | 'terminal' | 'postcard')
//   ctx.play.fireworks(x, z)        ctx.play.busy   (a game owns the camera)
//   ctx.feats                       achievements (feats.js)
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { getHeight } from '../world/ground.js';
import { makeBike } from '../scene/riverside/bike.js';
import { createFeats } from './feats.js';

/** Where the loaner bike waits: beside the path, where it forks to the bridge. */
export const LOANER = { x: 2.9, z: 9.55, yaw: 0.42 };

const LAZY = {
  ride: () => import('./ride.js').then((m) => m.createRide),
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
  let starting = false;
  async function ride() {
    if (mods.ride?.active) return mods.ride.stop();
    if (starting) return;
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

  return play;
}
