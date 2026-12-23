// ─────────────────────────────────────────────────────────────────────────────
// Days the glen celebrates (the visitor's own date; ?day=8-1 to look ahead).
//   celebrate(ctx) → wishes the visitor well; fireworks where they belong
// ─────────────────────────────────────────────────────────────────────────────
const DAYS = {
  '12-24': { text: 'Schöni Wiehnachte! Merry Christmas from the glen.', icon: 'snow' },
  '12-25': { text: 'Schöni Wiehnachte! Merry Christmas from the glen.', icon: 'snow' },
  '12-31': { text: 'The last evening of the year. The glen has rockets left.', icon: 'sparkle', rockets: true },
  '1-1': { text: 'Es guets Neus! A happy new year from the glen.', icon: 'sparkle', rockets: true },
  '8-1': { text: 'The first of August! Switzerland has its birthday today.', icon: 'sparkle', rockets: true },
};

export function today(params) {
  const d = new Date();
  return DAYS[params?.get('day') ?? `${d.getMonth() + 1}-${d.getDate()}`] ?? null;
}

export function celebrate(ctx) {
  const day = today(ctx.engine.params);
  if (!day) return;
  const light = () => {
    if (ctx.ui.isPanelOpen) ctx.ui.closePanel();
    if (!ctx.play.riding && !ctx.play.busy) ctx.cameraRig?.goTo?.('glen');
    const dark = ctx.env?.isNight;
    if (!dark) ctx.env?.setNight?.(true);
    for (let i = 0; i < 5; i++) setTimeout(() => ctx.play.fireworks(Math.cos(i * 2.4) * 9, -6 + Math.sin(i * 2.4) * 6), (dark ? 300 : 2400) + i * 3200);
  };
  // (no rockets for those who asked for less motion)
  const action = day.rockets && !ctx.engine.reducedMotion ? { label: 'Light them', onClick: light } : null;
  ctx.ui.toast(day.text, 12000, { icon: day.icon, cls: 'is-gold', action });
}
