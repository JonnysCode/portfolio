// ─────────────────────────────────────────────────────────────────────────────
// The Code Loft's terminal: the whole guidebook as a tiny file system, and a
// few commands that reach into the glen. (Everything is read from content.js.)
// ─────────────────────────────────────────────────────────────────────────────
import './games.css';
import { h } from '../ui/dom.js';
import { SPOTS } from '../world/layout.js';

const LOGO = [
  '      .-~~~-.      ',
  '   .-~   o   ~-.   ',
  '  /  o     o    \\  ',
  ' (____o_______o__) ',
  '      |     |      ',
  '      | [#] |      ',
  '   ~~~~~~~~~~~~~   ',
];
const SNAIL = ['    @..@        ____', '   (\\--/)     /  _ \\', '  (.>__<.)   (  (_) )', '  ^^^  ^^^____\\_____/', ' ~~~~~~~~~~~~~~~~~~~~~~  *plop*'];

export function openTerminal(ctx) {
  const ui = ctx.ui;
  const content = ctx.content;
  const entries = Object.fromEntries(Object.keys(content.entries).map((id) => [id, content.getEntry(id)]));
  const dirs = SPOTS.filter((s) => s.id !== 'glen').map((s) => s.id);
  const areaOf = (id) => content.entriesForArea?.(id, { guests: false })?.map((e) => e.id) ?? Object.keys(entries).filter((k) => entries[k].area === id);
  let cwd = null; // null = ~
  let root = false;
  let ask = null; // a pending prompt (password)
  const history = [];
  let hi = 0;

  const out = h('div', { class: 'term__out', role: 'log', 'aria-live': 'polite' });
  const prompt = h('span', { class: 'term__prompt' }, '');
  const input = h('input', { class: 'term__in', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'send', 'aria-label': 'Command' });
  const term = h('div', { class: 'term', onclick: () => !String(getSelection()) && input.focus({ preventScroll: true }) }, h('div', { class: 'term__bar' }, 'loft: ~/woodland (oak, 1st fork)'), out, h('label', { class: 'term__line' }, prompt, input));
  const ps = () => `${root ? 'root' : 'visitor'}@loft:${cwd ? `~/${cwd}` : '~'}${root ? '#' : '$'}`;
  const sync = () => (prompt.textContent = ask ? ask.label : ps());
  function print(text = '', cls = '') {
    for (const line of [].concat(text)) out.append(h('div', { class: cls || null }, line === '' ? '\u00a0' : line));
    out.scrollTop = out.scrollHeight;
  }
  const leave = (fn) => {
    ui.closeModal('nav');
    fn();
  };

  function findEntry(name) {
    if (!name) return null;
    const n = name.replace(/^~?\/?/, '').replace(/\.(md|txt)$/, '').split('/').pop().toLowerCase();
    return Object.values(entries).find((e) => e.id === n) ?? Object.values(entries).find((e) => e.id.startsWith(n) || e.title?.toLowerCase().startsWith(n)) ?? null;
  }
  const visible = (t) => t && !/DRAFT/.test(String(t));

  const commands = {
    help: {
      d: 'this list',
      run: () => {
        for (const [k, c] of Object.entries(commands)) if (c.d) print([h('span', { class: 'is-hi' }, k.padEnd(12)), c.d].map((x) => x));
        print('There are more. There always are.', 'is-dim');
      },
    },
    ls: {
      d: 'look around',
      run: ([p]) => {
        const where = p ? p.replace(/^~\/?|\/$/g, '') || null : cwd;
        if (where && !dirs.includes(where)) return print(`ls: ${p}: no such place`, 'is-err');
        if (!where) print(dirs.map((d) => `${d}/`).concat('guidebook.txt', 'acorns.log', '.secrets').join('   '));
        else print(areaOf(where).map((id) => `${id}.md`).join('   ') || '(empty)');
      },
    },
    cd: {
      d: 'go somewhere (cd woodworking, cd ..)',
      run: ([p]) => {
        const d = (p ?? '~').replace(/^~\/?|^\.\/|\/$/g, '');
        if (!d || d === '..' || d === '~') cwd = null;
        else if (dirs.includes(d)) {
          cwd = d;
          ctx.cameraRig?.goTo?.(d);
          print('(the camera follows you)', 'is-dim');
        } else print(`cd: ${p}: no such place. Try ls.`, 'is-err');
      },
    },
    cat: {
      d: 'read something (cat zinke.md)',
      run: ([p]) => {
        if (!p) return print('cat: meow. Which file?', 'is-err');
        if (/guidebook/.test(p)) return print(Object.values(entries).map((e) => `${e.id.padEnd(24)} ${e.title}`));
        if (/acorns/.test(p)) {
          let n = 0;
          try {
            n = (JSON.parse(localStorage.getItem('woodland:acorns')) ?? []).length;
          } catch {
            /* none yet */
          }
          return print([`golden acorns recovered: ${n}/12`, n ? 'status: squirrels cautiously optimistic' : 'status: squirrels inconsolable. Take the bike.']);
        }
        if (/secrets/.test(p)) {
          if (!root) return print('cat: .secrets: permission denied', 'is-err');
          ctx.feats?.award('root');
          return print(['# .secrets', '- the stump by the cottage has weather in it', '- toadstools can sing, if you ask the ring twice', '- flat pebbles lie at the end of the jetty', '- up up down down left right left right b a'], 'is-hi');
        }
        const e = findEntry(p);
        if (!e) return print(`cat: ${p}: no such file`, 'is-err');
        print(`# ${e.title}`, 'is-hi');
        if (visible(e.subtitle)) print(e.subtitle, 'is-dim');
        print('');
        for (const b of [].concat(e.body ?? [])) if (visible(typeof b === 'string' ? b : b?.text)) print([typeof b === 'string' ? b : b.text, '']);
        for (const l of e.links ?? []) if (l.href && visible(l.label)) print([h('a', { href: l.href, target: '_blank', rel: 'noopener' }, l.href)]);
        print(`open ${e.id} shows it in the glen.`, 'is-dim');
      },
    },
    open: {
      d: 'fly to a thing (open dining-table)',
      run: ([p]) => {
        const e = findEntry(p);
        if (!e) return print(`open: ${p ?? '?'}: no such thing`, 'is-err');
        leave(() => ui.openEntry(e.id));
      },
    },
    whoami: { d: 'an existential question', run: () => print(root ? 'root. Try not to let it go to your head.' : `visitor. And this is ${content.profile.name}’s place.`) },
    neofetch: {
      d: 'system information',
      run: () => {
        const s = ctx.engine;
        const info = ['visitor@loft', '------------', 'OS: Woodland, 100 % procedural', `Host: Great Oak (${s.quality.tier} tier)`, `Renderer: three.js r${ctx.THREE.REVISION}`, `Triangles: ${(s.renderer.info.render.triangles / 1e6).toFixed(2)} M`, 'Models downloaded: 0', 'Textures downloaded: 0', `Season: ${ctx.season?.winter ? 'winter' : 'autumn'}, ${ctx.env?.isNight ? 'night' : 'day'}`];
        info.forEach((l, i) => print([h('span', { class: 'is-hi' }, (LOGO[i] ?? '').padEnd(21)), l]));
      },
    },
    night: { d: 'switch the sun off (or on)', run: () => (ctx.env?.toggle?.(), print(ctx.env?.isNight ? 'moon: up' : 'sun: up')) },
    snow: {
      d: 'let it',
      run: () => {
        const w = ctx.season?.toggle();
        print(w ? 'let it snow, let it snow.' : 'thawing…');
        if (w) ctx.feats?.award('snow');
      },
    },
    ride: { d: 'take the loaner bike', run: () => leave(() => ctx.play?.ride?.()) },
    dovetail: { d: 'measure once, cut four times', run: () => leave(() => ctx.play?.open?.('dovetail')) },
    postcard: { d: 'say cheese', run: () => leave(() => ctx.play?.open?.('postcard')) },
    fireworks: { run: () => (ctx.play?.fireworks?.(0, 4), print('🎆 (close the lid and look up)')) },
    clear: { d: 'tidy up', run: () => out.replaceChildren() },
    exit: { d: 'close the lid', run: () => (root ? ((root = false), print('…and just like that, a visitor again.')) : ui.closeModal('user')) },
    pwd: { run: () => print(`/home/visitor/woodland${cwd ? `/${cwd}` : ''}`) },
    echo: { run: (a) => print(a.join(' ')) },
    date: { run: () => print(new Date().toString()) },
    history: { run: () => print(history.map((l, i) => `${String(i + 1).padStart(4)}  ${l}`)) },
    git: { run: ([s]) => (s === 'blame' ? print('It was the squirrels. It is always the squirrels.') : s === 'push' ? print('! [rejected] main -> main (it is friday evening)', 'is-err') : print(['* plant an oak', '* add mushrooms', '* remove one mushroom (it was not decorative)', '* fix: snail exceeds speed limit', '* add dovetails, no glue'])) },
    make: { run: ([...a]) => print(a.join(' ').includes('sandwich') ? 'What? Make it yourself.' : a[0] === 'coffee' ? 'make: the pot is on the workbench' : `make: *** no rule to make target '${a[0] ?? 'all'}'. Have you tried a hand plane?`, a[0] ? 'is-err' : '') },
    coffee: { run: () => print(['   ( (', '    ) )', '  ........', '  |      |]', '  \\      /', "   `----'", 'Error 418 would have been too easy.']) },
    snail: { run: () => print(SNAIL) },
    vim: { run: () => print('You would never get out. This is an act of kindness.') },
    emacs: { run: () => print('A fine operating system. The loft already has one.') },
    rm: { run: (a) => print(a.join(' ').includes('-rf') ? 'rm: the forest declines politely.' : 'rm: we recycle here.', 'is-err') },
    ping: { run: () => print(['64 bytes from snail-post: time=172800000 ms', 'The post gets there. Eventually.']) },
    zinke: { run: () => print([h('a', { href: 'https://zinke.app', target: '_blank', rel: 'noopener' }, 'https://zinke.app')]) },
    curl: { run: ([u]) => print(u ? `${u}: the loft is offline. Birds only.` : 'curl: try a url, or a fern', 'is-dim') },
    hello: { run: () => print('Hoi!') },
    sudo: {
      run: (a, raw) => {
        const rest = raw.replace(/^sudo\s*/, '');
        if (/sandwich/.test(rest)) return print('Okay.');
        if (root) return rest ? exec(rest) : print('You are root already. Enjoy.');
        ask = {
          label: '[sudo] password (hint: swiss for dovetails, and an app):',
          done: (v) => {
            if (!/^zinken?$/i.test(v.trim())) return print('Sorry. This incident will be reported to the squirrels.', 'is-err');
            root = true;
            ctx.audio?.play?.('chime');
            ctx.feats?.award('root', { delay: 500 });
            print('Welcome, root. There is a file called .secrets here.', 'is-hi');
            if (rest && !/^(su|-i|-s)\b/.test(rest)) exec(rest);
          },
        };
      },
    },
  };
  const alias = { dir: 'ls', ll: 'ls', less: 'cat', more: 'cat', bike: 'ride', quit: 'exit', logout: 'exit', theme: 'night', dark: 'night', nano: 'vim', su: 'sudo', hi: 'hello', hoi: 'hello', '?': 'help', man: 'help', winter: 'snow' };

  function exec(raw) {
    const [name, ...args] = raw.trim().split(/\s+/);
    const c = commands[name.toLowerCase()] ?? commands[alias[name.toLowerCase()]];
    if (!c) return print(`${name}: command not found. Try help.`, 'is-err');
    c.run(args, raw.trim());
  }
  function submit() {
    const raw = input.value;
    input.value = '';
    if (ask) {
      const q = ask;
      ask = null;
      print(`${q.label} ${'•'.repeat(Math.min(12, raw.length))}`, 'is-dim');
      input.type = 'text';
      q.done(raw);
    } else {
      print([h('span', { class: 'is-hi' }, `${ps()} `), h('span', { class: 'is-cmd' }, raw)]);
      if (raw.trim()) {
        history.push(raw.trim());
        hi = history.length;
        exec(raw);
      }
    }
    if (ask) input.type = 'password';
    sync();
    out.scrollTop = out.scrollHeight;
  }
  function complete() {
    const parts = input.value.split(/\s+/);
    const last = parts.at(-1).toLowerCase();
    const pool = parts.length === 1 ? Object.keys(commands) : [...dirs, ...(cwd ? areaOf(cwd) : Object.keys(entries))];
    const hits = pool.filter((x) => x.startsWith(last));
    if (hits.length === 1) {
      parts[parts.length - 1] = hits[0];
      input.value = `${parts.join(' ')} `;
    } else if (hits.length > 1) {
      print(hits.join('   '), 'is-dim');
      let p = hits[0];
      while (!hits.every((x) => x.startsWith(p))) p = p.slice(0, -1);
      parts[parts.length - 1] = p;
      input.value = parts.join(' ');
    }
  }
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') submit();
    else if (e.key === 'Tab' && !e.shiftKey && input.value) complete();
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      hi = Math.max(0, Math.min(history.length, hi + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[hi] ?? '';
      requestAnimationFrame(() => input.setSelectionRange(999, 999));
    } else if (e.key === 'l' && e.ctrlKey) out.replaceChildren();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });

  // (print() takes one line's pieces too: an array holding nodes is a single line)
  const plain = print;
  print = function (text, cls) {
    if (Array.isArray(text) && text.some((x) => x?.nodeType)) {
      out.append(h('div', { class: cls || null }, text));
      out.scrollTop = out.scrollHeight;
    } else plain(text, cls);
  };

  ui.openModal('terminal', [h('h2', { id: 'modal-title', class: 'sr-only' }, 'The Code Loft’s terminal'), term], {});
  print(['Woodland OS 1.0 (oak)', 'Type help. Tab completes, ↑ remembers.', ''], 'is-dim');
  sync();
  requestAnimationFrame(() => requestAnimationFrame(() => input.focus({ preventScroll: true })));
  ctx.feats?.award('shell', { delay: 1500 });
  return { exec, submit, input };
}
