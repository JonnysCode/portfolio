// ↑ ↑ ↓ ↓ ← → ← → B A: night falls, the sky lights up and everybody dances.
let on = false;
export function party(ctx) {
  if (on) return;
  on = true;
  const reduced = !!ctx.engine.reducedMotion;
  const wasNight = !!ctx.env?.isNight;
  if (ctx.ui.isPanelOpen) ctx.ui.closePanel();
  if (!ctx.play?.riding && !ctx.play?.busy) ctx.cameraRig?.goTo?.('glen');
  if (!wasNight) ctx.env?.toggle?.();
  ctx.audio?.play?.('fanfare');
  ctx.ui.toast('↑↑↓↓←→←→BA! Half an hour of dancing. Well, half a minute.', 6000, { icon: 'sparkle', cls: 'is-gold' });
  ctx.feats?.award('konami', { delay: 2200 });
  const dancers = [];
  ctx.scene.traverse((o) => {
    if (o.userData.person && o.visible) dancers.push({ o, y: o.position.y, r: o.rotation.y, i: dancers.length });
  });
  let t = 0, shell = 0;
  const off = ctx.engine.addUpdate((dt) => {
    t += dt;
    const k = Math.min(1, t / 0.6, Math.max(0, (24 - t) / 0.6));
    if (!reduced)
      for (const d of dancers) {
        const b = t * 6.4 + d.i * 0.7;
        d.o.position.y = d.y + Math.abs(Math.sin(b)) * 0.16 * k;
        d.o.rotation.y = d.r + Math.sin(b * 0.5) * 0.7 * k;
      }
    if (t > 2.2 + shell * 3.4 && shell < 6) {
      const a = shell * 2.4;
      ctx.play?.fireworks?.(Math.cos(a) * 9, -6 + Math.sin(a) * 6);
      shell++;
    }
    if (t >= 24) {
      off();
      on = false;
      for (const d of dancers) {
        d.o.position.y = d.y;
        d.o.rotation.y = d.r;
      }
      if (!wasNight && ctx.env?.isNight) ctx.env.toggle();
    }
  }, 44);
}
