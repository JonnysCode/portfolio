// ─────────────────────────────────────────────────────────────────────────────
// The cabinet of curiosities (behind the "secrets" tag, key C): what has been
// found, a riddle for everything that has not, the visitor's feats and records.
// ─────────────────────────────────────────────────────────────────────────────
import './curiosities.css';
import { h } from './dom.js';
import { icon } from './icons.js';
import { ACORNS } from '../play/acorns.js';

/** secretId → [name once found, the riddle until then] */
const SECRETS = {
  'woodworking:Someone in the hollow…': ['The owl in the hollow', 'Somebody sleeps in the Great Oak and does not care for sawdust.'],
  'woodworking:A tiny door…': ['A tiny door', 'The Great Oak has two doors. One of them is for mice.'],
  'code:A rubber duck…': ['The rubber duck', 'Every good Code Loft has one. It listens better than most reviewers.'],
  'home:A sleepy cat…': ['The sleepy cat', 'Somebody at the cottage has had a very long day of doing nothing.'],
  'glen:A fairy ring': ['The fairy ring', 'Sixteen pale bonnets hold hands on the way to the cottage. Ask them twice.'],
  'glen:The Schneckenpost': ['The Schneckenpost', 'The post is on its way. It has been since Tuesday.'],
  'glen:A tiny snail on a mossy stone': ['A very small snail', 'Not every snail carries letters. One carries only itself, on moss.'],
  'snow-globe': ['The snow globe', 'On a stump by the cottage path stands the whole glen, under glass.'],
  'night:pond-moon': ['The moon in the pond', 'After dark, something round floats between the water lilies.'],
  'night:telescope': ['The telescope', 'After dark, look up from the loft. Better: look through.'],
  'night:fairy-wisps': ['The wisps', 'After dark, the heart of the fairy ring is not empty.'],
};

const read = (key) => {
  try {
    return (JSON.parse(localStorage.getItem(key)) ?? []).length;
  } catch {
    return 0;
  }
};
const lapTime = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

export function renderCuriosities(ctx, { close }) {
  const it = ctx.interactions, feats = ctx.feats;
  const secrets = [...new Map(it.hotspots.filter((x) => x.kind === 'secret').map((x) => [x.secretId ?? `${x.area ?? 'glen'}:${x.label}`, x])).entries()];
  const s = it.secrets(), f = feats?.count() ?? { found: 0, total: 0 };
  const acorns = read('woodland:acorns');
  const all = s.total + f.total, got = s.found + f.found;
  const go = (fn) => () => {
    close();
    fn();
  };
  const best = (k, fmt) => (feats?.best(k) === undefined ? '–' : fmt(feats.best(k)));
  const thing = (ic, label, fn) => h('button', { class: 'stamp-btn', type: 'button', onclick: go(fn) }, h('span', { html: icon(ic) }), label);
  const card = (found, ic, title, text, extra = '') => h('li', { class: `curio${found ? ' is-found' : ''}${extra}` }, h('span', { class: 'curio__icon', html: icon(ic) }), h('div', {}, h('b', {}, title), h('p', {}, text)));

  return [
    h('div', { class: 'help__kicker' }, 'Cabinet of curiosities'),
    h('h2', { id: 'modal-title', class: 'help__title' }, got === all ? 'You found everything!' : 'What the glen hides'),
    h('div', { class: 'curio__bar', role: 'img', 'aria-label': `${got} of ${all} found` }, h('i', { style: `width:${((got / all) * 100).toFixed(1)}%` })),
    h('p', { class: 'curio__sum' }, `${got} of ${all} found${got === all ? '. The snails will tell stories about you.' : ''}`),
    h('div', { class: 'curio__do' },
      thing('bikes', 'Ride the bike', () => ctx.play?.ride?.()),
      thing('dovetail', 'Cut a dovetail', () => ctx.play?.open?.('dovetail')),
      thing('stone', 'Skip stones', () => ctx.play?.open?.('stones')),
      thing('moon', 'Look at the stars', () => {
        ctx.env?.setNight?.(true);
        ctx.play?.open?.('stars');
      }),
      thing('camera', 'Take a postcard', () => ctx.play?.open?.('postcard')),
    ),
    h('h3', { class: 'curio__head' }, 'Secrets ', h('span', {}, `${s.found} / ${s.total}`)),
    h('ul', { class: 'curio__grid' }, secrets.map(([key, x]) => {
      const [name, riddle] = SECRETS[key] ?? [x.label.replace(/…$/, ''), 'Somewhere in the glen…'];
      return card(x.visited, x.visited ? 'sparkle' : x.night ? 'moon' : 'sparkle', x.visited ? name : '? ? ?', riddle);
    })),
    h('h3', { class: 'curio__head' }, 'Feats ', h('span', {}, `${f.found} / ${f.total}`)),
    h('ul', { class: 'curio__grid' }, (feats?.list ?? []).map((q) => card(feats.has(q.id), q.icon, q.title, q.hint))),
    h('h3', { class: 'curio__head' }, 'Records'),
    h('dl', { class: 'curio__records' }, [
      ['Golden acorns', `${acorns} / ${ACORNS.length}`],
      ['Glen lap', best('lap', lapTime)],
      ['Constellations', `${read('woodland:stars')} / 5`],
      ['Skipped stone', best('stones', (v) => `${v} skips`)],
      ['Mushroom melody', best('melody', (v) => `${v} notes`)],
      ['Dovetail', best('dovetail', (v) => `${v.toFixed(2)} mm off`)],
    ].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
  ];
}
