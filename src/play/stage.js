// ─────────────────────────────────────────────────────────────────────────────
// A stage for the games played out in the glen itself (the fairy ring's melody,
// skipping stones): it glides the lens to its place, puts the woodland's
// controls aside, takes the pointer and the keys, and gives everything back.
//
//   const stage = await openStage(ctx, { icon, title, camera: {position, target},
//     onDown(p), onMove(p), onUp(p), onKey(key, event) → true if used, onFrame(dt, t), onClose })
//   stage.say(text | nodes)   stage.score(text)   stage.close()
//   p = { x, y (client px), ndc: Vector2, ray: Raycaster }
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import './ride.css';
import './games.css';
import { h } from '../ui/dom.js';
import { icon } from '../ui/icons.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const NOWHERE = { x: 1e5, z: 1e5 };
let current = null;

export async function openStage(ctx, opts) {
  current?.close();
  const { ui, cameraRig: rig, camera, engine } = ctx;
  const reduced = !!engine.reducedMotion;
  if (ui.isModalOpen) ui.closeModal('nav');
  if (ui.isPanelOpen) ui.closePanel();
  ctx.audio?.unlock?.();
  const from = rig.spot ?? 'glen';

  const score = h('span', { class: 'stage__score' });
  const hint = h('p', { class: 'stage__hint', role: 'status' });
  const surface = h('div', { class: 'stage__surface' });
  const el = h(
    'div',
    { class: 'stage' },
    surface,
    h(
      'div',
      { class: 'ride-hud__top' },
      h('div', { class: 'ride-chip glass stage__title' }, h('span', { html: icon(opts.icon) }), h('b', {}, opts.title), score),
      h('button', { class: 'ride-chip glass', type: 'button', onclick: () => close() }, h('span', { html: icon('close') }), h('b', {}, 'Done')),
    ),
    hint,
  );

  // ── the lens ──
  const pos0 = camera.position.clone();
  const look0 = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(pos0.distanceTo(new THREE.Vector3(...opts.camera.target)) * 0.8).add(pos0);
  const pos1 = new THREE.Vector3(...opts.camera.position), look1 = new THREE.Vector3(...opts.camera.target);
  const far = pos0.distanceTo(pos1) > 34;
  const pos = pos0.clone(), look = look0.clone();
  let glide = 0;
  if (reduced || far) {
    await ui.fade?.(true);
    glide = 1;
  }
  ctx.play.busy = true;
  ctx.interactions.near = NOWHERE;
  ui.hideTooltip?.();
  ui.root.classList.add('is-riding');
  ui.root.append(el);
  rig.lensScale = 0.5;

  const ndc = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  function point(e) {
    const r = ctx.interactions.canvasRect;
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return { x: e.clientX, y: e.clientY, ndc, ray };
  }
  surface.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault();
    surface.setPointerCapture?.(e.pointerId);
    opts.onDown?.(point(e));
  });
  surface.addEventListener('pointermove', (e) => opts.onMove?.(point(e)));
  surface.addEventListener('pointerup', (e) => opts.onUp?.(point(e)));
  surface.addEventListener('pointercancel', () => opts.onCancel?.());
  const keys = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || !stage.open) return;
    const onButton = e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter');
    if (e.key === 'Tab' || onButton) return;
    if (e.type === 'keydown' && e.key === 'Escape') close();
    else if (e.type === 'keydown') opts.onKey?.(e.key, e);
    else opts.onKeyUp?.(e.key, e);
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  window.addEventListener('keydown', keys, true);
  window.addEventListener('keyup', keys, true);

  const stage = {
    open: true,
    el,
    surface,
    say(text) {
      hint.replaceChildren(...[text].flat());
      hint.classList.remove('is-new');
      void hint.offsetWidth;
      hint.classList.add('is-new');
    },
    score: (text) => (score.textContent = text),
    close,
    frame,
  };
  function frame(dt, t) {
    if (!stage.open) return;
    glide = Math.min(1, glide + dt / 1.7);
    const k = ease(glide);
    pos.lerpVectors(pos0, pos1, k);
    // (a shallow arc: over whatever stands between here and there)
    pos.y += Math.sin(k * Math.PI) * Math.min(3, pos0.distanceTo(pos1) * 0.1);
    look.lerpVectors(look0, look1, k);
    if (glide >= 1 && !reduced) pos.y += Math.sin(t * 0.6) * 0.02;
    rig.setOverride(pos, look);
    opts.onFrame?.(dt, t, glide >= 1);
  }
  const off = engine.addUpdate(frame, 42);
  if (reduced || far) ui.fade?.(false);

  function close() {
    if (!stage.open) return;
    stage.open = false;
    current = null;
    if (typeof off === 'function') off();
    window.removeEventListener('keydown', keys, true);
    window.removeEventListener('keyup', keys, true);
    el.remove();
    ui.root.classList.remove('is-riding');
    ctx.interactions.near = null;
    ctx.play.busy = false;
    rig.lensScale = 1;
    opts.onClose?.();
    rig.clearOverride();
    rig.goTo(from);
  }
  current = stage;
  return stage;
}
