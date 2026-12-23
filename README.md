# 🍄 Jonny's Woodland

**▶ Live: https://jonnyscode.github.io/portfolio/**

A portfolio you can explore like a miniature diorama: a magical forest glen
under a colossal oak, full of mushroom houses, little villagers, snails and
fireflies — built **entirely procedurally with three.js** (no 3D model or
texture files). Every corner of the glen is one of my passions:

| | Spot | What's there |
|---|---|---|
| 🪚 | **Schreinerei** | a woodworking shop in the roots of the Great Oak: my Schreiner EFZ, a table from [Zinke](https://zinke.app) that comes apart into its joints, the record player (click it!) … |
| 💻 | **Code Loft** | a treehouse halfway up the oak — software projects, including this one |
| 🍄 | **Jonny's Cottage** | about me & contact (the mailbox by the gate) |
| 🛋️ | **Wohnatelier** | a mushroom house opened like a dollhouse: interior design |
| 🚲 | **Velowerkstatt** | across the stone bridge: bike builds, restorations, wheels |

Glide between spots with the spot bar (or ← → / 1–6), drag to look around,
scroll to zoom, and click whatever looks interesting. Press **N** for night:
moonbeams, fireflies, a glow-worm canopy and glowing mushrooms. Prefer reading?
The 📖 guidebook lists everything on one page, and the 🗺 map jumps anywhere.

### Things to do

* 🚲 **Ride the loaner bike** (R): twelve golden acorns, springy toadstools, a
  bell the villagers answer to. Keyboard, touch or a gamepad.
* 👻 **Race a lap** (L): your best one rides along as a ghost, and *Challenge a
  friend* puts that ghost into a link.
* 🔭 **Join the stars** in the loft's telescope: five constellations, which then
  hang between the trees every night.
* 🪚 **Cut a dovetail** on the chopping block, by hand and by eye.
* 🍄 **Play the fairy ring**, 🪨 **skip stones** off the jetty, 📮 send a
  **postcard** (P) from wherever you stand, 💻 log in to the loft's **terminal** (T).
* ❄️ **Shake the snow globe**, and it is winter. (It also snows by itself from
  20 December to 6 January. On a few days of the year there are fireworks.)
* 🔎 Eleven secrets and seventeen feats, some only after dark. The **cabinet of
  curiosities** (C) keeps count and gives riddles, not answers.

Under the hood: a sculpted Great Oak, GPU-baked painterly textures (bark,
moss, stone, wood grain…), instanced forests of giants, ferns and mushroom
families, a golden-hour light rig with dappled shadows, height fog, light
shafts, bloom and a miniature depth of field — and quality tiers so phones stay
smooth.

## ✏️ Make it yours

All text lives in **[`src/content/content.js`](src/content/content.js)**:
your profile, the intro of each area and every project ("entry"). Entries are
referenced by id from the 3D world, so you can rewrite titles, text, facts,
tags and links without touching any three.js code. Placeholder copy is marked
`DRAFT`: it shows (with a little "draft" marker) while you run `npm run dev`,
and is hidden from visitors in the production build — so replace it before
you publish, and set `profile.email` (the example address is hidden too).
`npm run build` lists what is still a placeholder. Also check the profile
lines that are *not* marked DRAFT but were written for you: `tagline`, `intro`
and `location: 'Switzerland'` — the About and contact pages show them.
Until an entry has photos, its page shows a live "polaroid" of the piece in
the glen; without an email the contact page leads with your strongest link
(add LinkedIn with `icon: 'linkedin'` and it leads with that).

Every place and page has a deep link: `#woodworking`, `#woodworking/dining-table`,
`#guidebook` — handy for sharing a single piece.

The same content is written as plain HTML into `index.html` at build time
([`scripts/prerender.js`](scripts/prerender.js)) for search engines and visitors
without JavaScript; the site's address for link previews is set there too.

**Photos:** drop them into the project's folder in [`photos/`](photos/README.md) and
that is all. The first one becomes the cover of its page, the file name its
caption, and prints appear on a line at the Schreinerei and the Velowerkstatt.
Run `npm run photos` before you commit them: this repository is public, and
phones write the place into every photo.

Other images (screenshots, say) go into `public/images/` and into the entry:

```js
images: [{ src: 'images/zinke-plan.webp', alt: 'One of the free furniture plans' }],
```

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
npm run preview    # serve the build
```

Handy URL flags: `?night=1` (start at night), `?q=low|medium|high` (quality
tier), `?snow=0|1` (winter off / on), `?day=8-1` (what the glen does on a date), `?debug`, `?only=oak,terrain` (build only some modules). In the browser
console, `__woodland.debug` has helpers such as `goTo('woodworking')`,
`view('bikes-close')` and `stats()`.

`npm run shots` renders headless screenshots of every spot into `shots/` and
fails on console errors — see [`scripts/shots.mjs`](scripts/shots.mjs).
[`scripts/flow.mjs`](scripts/flow.mjs) runs multi-step interaction flows
(clicks, keys, glides) and screenshots each step.
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) explains how the glen is put
together (layout & anchors, module contract, art bible, performance budget).

## Deploy

`npm run build` produces a fully static `dist/` folder with relative asset
paths, so it works on any static host. A GitHub Actions workflow
([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)) publishes to
GitHub Pages on every push to `main` — enable it once under
**Settings → Pages → Source: GitHub Actions**, with `main` as the default
branch (the `github-pages` environment only deploys from the default branch).
