// ─────────────────────────────────────────────────────────────────────────────
// The photos at full size: a native <dialog> (focus, Escape and the top layer
// come with it) around a row that scrolls and snaps, so fingers, trackpads and
// arrow keys all work.
//   openLightbox(images, start = 0)      images: [{ src, srcset?, alt?, note?, onNote? }]
//     note/onNote: a button under the photo (the prints in the glen name their project)
// ─────────────────────────────────────────────────────────────────────────────
import { h } from './dom.js';
import { icon } from './icons.js';

export function openLightbox(images, start = 0) {
  if (!images?.length) return null;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at = start;
  const row = h('div', { class: 'lightbox__row', tabindex: '-1' }, images.map((im, i) =>
    h('figure', { class: 'lightbox__photo', 'aria-label': `Photo ${i + 1} of ${images.length}` },
      h('img', { src: im.src, srcset: im.srcset ?? null, sizes: im.srcset ? '100vw' : null, width: im.width ?? null, height: im.height ?? null, alt: im.alt || im.note || '', loading: Math.abs(i - start) < 2 ? 'eager' : 'lazy', decoding: 'async' }),
    ),
  ));
  const caption = h('p', { class: 'lightbox__caption', 'aria-live': 'polite' });
  const count = h('span', { class: 'lightbox__count' });
  const arrow = (dir, label) => h('button', { class: `lightbox__btn is-${dir < 0 ? 'prev' : 'next'}`, type: 'button', 'aria-label': label, html: icon(dir < 0 ? 'left' : 'right'), onclick: () => go(at + dir) });
  const prev = arrow(-1, 'Previous photo'), next = arrow(1, 'Next photo');
  const close = h('button', { class: 'lightbox__btn is-close', type: 'button', 'aria-label': 'Close the photos', html: icon('close'), onclick: () => dialog.close() });
  const dialog = h('dialog', { class: 'lightbox', 'aria-label': 'Photos' }, row, h('div', { class: 'lightbox__foot' }, count, caption), images.length > 1 && [prev, next], close);

  function show(i) {
    at = i;
    const im = images[i];
    count.textContent = images.length > 1 ? `${i + 1} / ${images.length}` : '';
    caption.replaceChildren(...[
      im.note && h('button', { class: 'lightbox__note', type: 'button', onclick: () => { dialog.close(); im.onNote?.(); } }, im.note),
      im.alt && h('span', {}, im.alt),
    ].filter(Boolean));
    prev.disabled = i === 0;
    next.disabled = i === images.length - 1;
  }
  function go(i, smooth = !still) {
    if (i < 0 || i >= images.length) return;
    row.scrollTo({ left: i * row.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
    show(i);
  }
  row.addEventListener('scroll', () => {
    const i = Math.round(row.scrollLeft / row.clientWidth);
    if (images[i] && i !== at && Math.abs(row.scrollLeft - i * row.clientWidth) < 2) show(i);
  }, { passive: true });
  // (the woodland listens to the same keys)
  dialog.addEventListener('keydown', (e) => {
    e.stopPropagation();
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: images.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  });
  // a click beside the photo closes
  dialog.addEventListener('click', (e) => (e.target === row || e.target.classList.contains('lightbox__photo') || e.target === dialog) && dialog.close());
  const resize = () => go(at, false);
  window.addEventListener('resize', resize);
  dialog.addEventListener('close', () => {
    window.removeEventListener('resize', resize);
    dialog.remove();
  });
  document.body.append(dialog);
  dialog.showModal();
  go(start, false);
  close.focus({ preventScroll: true });
  return dialog;
}
