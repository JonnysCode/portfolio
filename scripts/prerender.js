// ─────────────────────────────────────────────────────────────────────────────
// The guidebook as plain HTML, written into index.html at build time (and by
// the dev server): for search engines, link previews, readers without
// JavaScript or WebGL, and anybody whose browser gives up before the forest
// grows. One source: src/content/content.js (DRAFT copy stays out, as in the
// app). Also emits structured data, sitemap.xml and robots.txt.
// ─────────────────────────────────────────────────────────────────────────────
import content from '../src/content/content.js';
import { presentEntry, isDraft, reachOut } from '../src/ui/draft.js';
import { SPOTS } from '../src/world/layout.js';
import { album } from './photos.js';

/** Where the site lives (canonical address, link previews). Change it here if it moves. */
export const SITE = 'https://jonnyscode.github.io/portfolio/';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const link = (l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`;
const text = (v) => (v && !isDraft(v) ? v : '');

function entryHtml(e) {
  const p = presentEntry(e, { profile: content.profile });
  const body = p.body.filter((b) => !b.draft).map((b) => `<p>${esc(b.text)}</p>`);
  const facts = p.facts.filter(([, , draft]) => !draft);
  return [
    `<article id="${esc(e.id)}">`,
    `<h3>${esc(e.title)}</h3>`,
    text(p.subtitle) && `<p class="sub">${esc(p.subtitle)}${p.year && !p.yearDraft ? ` · ${esc(p.year)}` : ''}</p>`,
    body.length ? body.join('') : `<p>${esc(e.summary)}</p>`,
    facts.length && `<dl>${facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`,
    ...(e.images ?? []).map((i) => `<img src="${esc(i.src)}"${i.srcset ? ` srcset="${esc(i.srcset)}" sizes="(max-width: 680px) 100vw, 624px" width="${i.width}" height="${i.height}"` : ''} alt="${esc(i.alt || e.title)}" loading="lazy">`),
    e.links?.length && `<p>${e.links.map(link).join(' · ')}</p>`,
    '</article>',
  ].filter(Boolean).join('\n');
}

export function guidebookHtml() {
  const P = content.profile;
  const { mail } = reachOut(P);
  const areas = SPOTS.flatMap((s) => s.areas);
  const contact = [...(mail && !mail.draft ? [{ href: `mailto:${mail.email}`, label: mail.email }] : []), ...P.links];
  return [
    '<main id="guide-static">',
    `<header><h1>Jonny’s Woodland</h1><p class="sub">${esc(P.fullName)} · ${esc(P.tagline)}</p><p>${esc(P.intro)}</p><p>${contact.map(link).join(' · ')}</p></header>`,
    ...areas.map((id) => {
      const a = content.areas[id];
      return `<section><h2>${esc(a.title)}</h2><p>${esc(a.text)}</p>\n${content.entriesForArea(id, { guests: false }).map(entryHtml).join('\n')}</section>`;
    }),
    '<footer><p>With JavaScript and WebGL this page is a little enchanted forest in 3D.</p></footer>',
    '</main>',
  ].join('\n');
}

function structuredData() {
  const P = content.profile;
  const { mail } = reachOut(P);
  const person = {
    '@type': 'Person',
    '@id': `${SITE}#jonny`,
    name: P.fullName,
    alternateName: P.name,
    url: SITE,
    jobTitle: 'Software Engineer',
    knowsAbout: ['Software engineering', 'three.js', 'Cabinetmaking', 'Joinery', 'Bike building', 'Interior design'],
    ...(mail && !mail.draft ? { email: `mailto:${mail.email}` } : {}),
    sameAs: P.links.map((l) => l.href),
  };
  const works = Object.keys(content.entries)
    .map((id) => content.getEntry(id))
    .filter((e) => e.kind === 'project' && e.featured && e.links?.length)
    .map((e) => ({ '@type': 'CreativeWork', name: e.title, description: e.summary, url: e.links[0].href, contributor: { '@id': person['@id'] } }));
  return { '@context': 'https://schema.org', '@graph': [person, { '@type': 'WebSite', '@id': `${SITE}#site`, url: SITE, name: 'Jonny’s Woodland', author: { '@id': person['@id'] }, inLanguage: 'en' }, ...works] };
}

export function prerender() {
  return {
    name: 'woodland-prerender',
    transformIndexHtml: {
      order: 'pre',
      handler: async (html) => {
        content.attachPhotos((await album(() => {})).map);
        return html
          .replace('<!-- guidebook -->', guidebookHtml)
          .replace('<!-- structured data -->', () => `<script type="application/ld+json">${JSON.stringify(structuredData()).replace(/</g, '\\u003c')}</script>`)
          .replaceAll('%SITE%', SITE);
      },
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\nSitemap: ${SITE}sitemap.xml\n` });
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}</loc></url>\n</urlset>\n` });
    },
  };
}
