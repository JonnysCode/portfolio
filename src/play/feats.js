// ─────────────────────────────────────────────────────────────────────────────
// Feats — the little achievements of the glen (rides, mini-games, long looks).
// Kept in localStorage; the Curiosities cabinet (ui/curiosities.js) shows them.
//
//   ctx.feats.list                     every feat { id, title, hint, icon }
//   ctx.feats.has(id)                  ctx.feats.award(id) → true the first time (toast + chime)
//   ctx.feats.count()                  → { found, total }
//   ctx.feats.record(key, value, better?) → { best, isBest }   (best lap, most skips …)
//   ctx.feats.best(key)                ctx.feats.onChange(fn)
// ─────────────────────────────────────────────────────────────────────────────

const KEY = 'woodland:feats';
const BEST_KEY = 'woodland:bests';

export const FEATS = [
  { id: 'ride', title: 'In the saddle', hint: 'There is a loaner bike by the path. Take it.', icon: 'bikes' },
  { id: 'cannonball', title: 'Cannonball', hint: 'The jetty makes a fine ramp.', icon: 'splash' },
  { id: 'acorns', title: 'Squirrel of the year', hint: 'Twelve golden acorns, one bike.', icon: 'acorn' },
  { id: 'lap', title: 'Glen lap', hint: 'Finish a lap of the glen against the clock.', icon: 'flag' },
  { id: 'ghost', title: 'Faster than a ghost', hint: 'Your best lap rides along on the next one. Leave it behind.', icon: 'flag' },
  { id: 'bell', title: 'Grüezi mitenand', hint: 'Ring your bell at every villager.', icon: 'bell' },
  { id: 'dovetail', title: 'Sitzt, passt', hint: 'Cut a dovetail that needs no glue. Try the Hobelbank.', icon: 'dovetail' },
  { id: 'melody', title: 'Ringing the ring', hint: 'The toadstools of the fairy ring know a tune.', icon: 'note' },
  { id: 'stones', title: 'Schifere', hint: 'Skip a stone at least five times on the lily pond.', icon: 'stone' },
  { id: 'stars', title: 'Dot to dot', hint: 'Trace all five constellations through the telescope on the loft.', icon: 'moon' },
  { id: 'snow', title: 'First snow', hint: 'Somebody left a snow globe on a tree stump.', icon: 'snow' },
  { id: 'shell', title: 'It’s a UNIX system', hint: 'The Code Loft has a terminal. Press T.', icon: 'terminal' },
  { id: 'root', title: 'With great power…', hint: 'Every terminal has a superuser.', icon: 'terminal' },
  { id: 'zinke', title: 'Zinke by heart', hint: 'Pull the table all the way apart and put it back together.', icon: 'dovetail' },
  { id: 'postcard', title: 'Wish you were here', hint: 'Take a postcard of the glen home with you.', icon: 'camera' },
  { id: 'konami', title: '↑ ↑ ↓ ↓ ← → ← → B A', hint: 'An old code still works in old forests.', icon: 'sparkle' },
  { id: 'reader', title: 'Read every page', hint: 'Open every page of the guidebook.', icon: 'book' },
];

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* private mode: kept for this visit only */
  }
}

export function createFeats(ctx) {
  const got = new Set([].concat(load(KEY, [])));
  const bests = load(BEST_KEY, {}) || {};
  const listeners = new Set();
  const emit = () => {
    for (const fn of listeners) fn();
  };
  return {
    list: FEATS,
    has: (id) => got.has(id),
    count: () => ({ found: FEATS.filter((f) => got.has(f.id)).length, total: FEATS.length }),
    award(id, { quiet = false, delay = 0 } = {}) {
      const feat = FEATS.find((f) => f.id === id);
      if (!feat || got.has(id)) return false;
      got.add(id);
      save(KEY, [...got]);
      const tell = () => {
        emit();
        if (quiet) return;
        ctx.audio?.play?.('chime');
        ctx.ui?.toast?.(`Feat: ${feat.title}`, 4600, { icon: feat.icon, cls: 'is-gold' });
      };
      if (delay) setTimeout(tell, delay);
      else tell();
      return true;
    },
    record(key, value, better = (a, b) => a > b) {
      const old = bests[key];
      const isBest = old === undefined || better(value, old);
      if (isBest) {
        bests[key] = value;
        save(BEST_KEY, bests);
        emit();
      }
      return { best: bests[key], previous: old, isBest };
    },
    best: (key) => bests[key],
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
