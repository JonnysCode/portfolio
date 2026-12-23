# Jonny's Woodland — architecture & art bible

A portfolio as a **miniature fantasy forest glen**: one small scene, dense
with handcrafted detail, explored by gliding the camera between *spots* and
clicking the little things you discover. Built **100% procedurally** with
three.js (no model or texture files).

## The glen

| Spot id       | Name              | What's there                                                        |
| ------------- | ----------------- | ------------------------------------------------------------------- |
| `glen`        | Jonny's Woodland  | the whole diorama — overview                                         |
| `woodworking` | Schreinerei       | **the heart** — a workshop built into the roots of the Great Oak     |
| `code`        | Code Loft         | a treehouse halfway up the oak, screens glowing                     |
| `home`        | Jonny's Cottage   | tall red mushroom house — about me & contact (mailbox)               |
| `interior`    | Wohnatelier       | second mushroom house, opened up to show a designed interior         |
| `bikes`       | Velowerkstatt     | stone-walled mushroom workshop across the stone bridge               |

`src/world/layout.js` holds every anchor (oak, door, loft, annex, deck,
cottages, stream, waterfall, bridge, bike shed, paths, spots & their camera
shots). `src/world/ground.js` gives `getHeight`, `getPathDistance`,
`getStreamDistance`, `isInWater`, `getPadAt`, `isFreeForScenery`. Pads (building
plots) are exactly flat at y = 0. `oakRadiusAt(y)` (layout.js) is the trunk's
radius contract that everything attached to the bark relies on.

## ⚠️ Owner feedback — read before anything else

On the first (open low-poly village) version the owner said: *"very cute, the
houses and pond, but the sizing and the woodland are not great yet. There is so
much space that isn't detailed at all, the trees are much too small, it doesn't
really feel like we're in a magical forest."* So:

1. **Keep the cuteness.** The charm of the cute mushroom houses (round friendly
   shapes, little windows, chimneys, flower boxes) and the pond (lily pads,
   reeds, ducks, a jetty) was loved. Target = *cute + magical + richly
   detailed*, never grim or hyper-real.
2. **Colossal trees — we are tiny in a forest of giants.** The Great Oak is
   huge (trunk ⌀ ≈ 7, crown up to ~40). The forest around and *inside* the
   glen must be giants too: trunks ⌀ 2.5–6, rising 40–70 units, mostly
   leaving the top of the frame like columns in a cathedral, their crowns
   forming a high canopy ceiling with light shafts falling through. A few of
   these giants stand inside the glen between the spots (never blocking a spot
   camera), with roots and moss at their feet. Nothing about the trees may
   read as "small decoration".
3. **No empty ground.** The glen is deliberately compact; every square unit
   visible from any spot camera is detailed: moss, ferns, flowers, roots,
   stones, little mushrooms, fallen logs, leaf litter, giant mushrooms. If a
   screenshot shows a bare patch, fill it.
4. **The pond is back:** `STREAM.pond` (layout.js) — the stream widens into a
   lily pond near the front-right before leaving the glen (ground.js carves it,
   `isInWater` includes it). The riverside builder owns it; the first
   version's pond props are in git (`git show 094cf9d:src/world/env/pondProps.js`,
   `094cf9d:src/world/water.js`) — reuse the charm (lily pads with flowers,
   cattails, ducks and ducklings, a little wooden jetty), restyled for the glen.

## The Great Oak API (`ctx.oak`, built before the Schreinerei and the loft)

`ctx.oak = { group, limbs, limbInfo, crownBounds, barkRadius(a, y), barkPoint(a, y, lift = 0),
roots, hollows, doorNiche, forkY, lanterns }` — `a` is the azimuth in radians
around (OAK.x, OAK.z) measured from +Z toward +X. Use `barkPoint`/`barkRadius`
for exact attachment to the sculpted bark (stairs, braces, lanterns, the snail
elevator track). `src/scene/oak/shape.js` also exports `crownBlocked(p, r)`,
`trunkRadius`, `ROOTS`, `LIMBS`, `HOLLOWS`, `FORK_Y`. The crown spans y ≈ 12–45
and ≈ 40 wide; the loft volume and every spot camera frustum are kept clear.

Other shared world data: `ctx.forest = { trees, giants, canopy, glowSpots,
flowerPatches, mossyRocks, snailRocks, logs, stumps, fairyRing: {x, y, z, r} }`
(vegetation); `ctx.modules.terrain.paintBlooms(zones)` paints the flower drifts'
wash into the ground; `ridgeHeight(u, w, groundY)` (scene/riverside/ridge.js)
describes the waterfall escarpment that vegetation keeps clear.

## Art bible

Reference images live in `/root/.claude/uploads/5671997e-a07c-5490-b81d-336014d01540/`
(`43ca44a8-image.png` giant tree with timber house · `7600c63f` red conical
mushroom houses "Fairy Garden" · `6e5c3de5` stone mushroom cottage + arch bridge
· `3a8d9364` fly-agaric house between giant roots with fairy lights ·
`a248b24e` giant mushrooms + mossy door + waterfall · `55eb4bc1` stone tower
house under a giant tree · `d57db346` fly-agaric forest path · `c0a98773`
mushroom houses on platforms in a giant tree with rope bridges). Look at them.

* **Mood:** magical, cozy, painterly — a Ghibli background painting turned
  into a miniature diorama. Golden afternoon light slanting through a huge
  canopy, cool blue-green misty depth behind, warm glows (windows, lanterns,
  fairy lights) against it. Night = enchanted: fireflies, glowing windows,
  string lights, soft moonlight.
* **Detail density is the point.** Every surface tells a story: moss creeping
  on roots, stones and roofs; ivy hanging; little mushrooms at every base;
  ferns and flowers; shingles that are actual shingles; timber framing with
  pegs; stones of an arch that are individual stones; worn steps; tools on
  hooks; smoke from chimneys. Imperfection everywhere — nothing ruler-straight,
  everything slightly crooked, bulging, sagging, hand-made (seeded jitter).
* **Shapes:** organic and exaggerated: tall conical mushroom caps with visible
  gills underneath, bulging stems, round/arched doors with stone or plank
  frames, steep crooked roofs, chimneys that lean, gnarled trunks with
  buttress roots. Cute proportions, but real craftsmanship (this is a
  cabinetmaker's portfolio — joinery must look right).
* **Materials:** `ctx.materials.surface(kind, opts)` (painterly PBR: bark, wood,
  timber, shingles, plaster, stone, cobble, rock, moss, soil, mushroomCap,
  mushroomStem, gills, leaf, fabric, rope, metal, glass, paper, thatch, clay),
  `ctx.materials.foliage(opts)` for leaf cards, `ctx.materials.glow(color, {day, night})`
  for everything that lights up. Characters (villagers, snails) keep their cute
  stylised look. Never mutate a cached material. The vertex-coloured oak
  `wood` keeps an orange hue whatever its vertex colours; for grey, weathered
  or silvered wood use the vertex-coloured `timber`, which normalises to white.
  Wood with `species` + `vertexColors` renders at exactly the vertex colours
  (adjust the colour, not the species). The moss overlay ignores vertex
  colours; tune it with `mossGain`. Real end grain: box-UV helpers add
  `END_GRAIN_V` (core/materials.js) to V on end-grain faces (`materials.boxUV()`
  does). Bark with a near-white vertex colour renders as papery birch.
  ⚠️ `scene/oak.js` and `oak/crown.js` string-patch lines of
  `core/textures/surfaceShader.js` (`vec3 sfTP = sfWPos * sfTile.x;`,
  `float thr = 1.15 - sfQ.x * 1.75;`, `diffuseColor.rgb *= sfCol;`, the foliage
  translucency line) — renaming them silently disables the oak's patches.
* **Light budget:** only `world/lighting.js` creates lights (sun/moon key,
  hemisphere, rim, the canopy-gap sunbeam). Builders may add **warm point lights
  only through `ctx.lights.addPoint(position, { color, day, night, priority, spot })`**,
  requested during the build; `ctx.lights.allocate()` then hands the tier's budget
  out (one per spot first, then by priority) — a request may never go live, so
  always pair it with emissive glow. Glow = emissive + bloom + glow sprites.
  At night every request (live or not), the oak and bridge lanterns, collider
  posts tagged `'path-lantern'`, lit doorways and every cluster of small fairy-light
  bulbs (`props-glow-halo` materials) also get a warm **light pool** on the surface
  below (`lightPool(s)` in `props/glow.js`, one draw call for all), and a night-only
  "warm air" pass in post.js glows softly around warm lights.
* **Life:** villagers busy with tasks, snails crawling (one is the treehouse
  elevator), smoke, swaying lanterns, fireflies, butterflies, the stream
  flowing, the waterfall foaming, motes drifting in sunbeams.

## Interaction model

The camera director (`systems/cameraRig.js`) glides between spots
(`rig.goTo(id)`), with gentle orbit/zoom/pan around the current one.
Hotspots (`ctx.interactions.add(object, { entryId, area: spotId, label })`)
open content panels; `kind: 'secret'` hotspots are hidden delights counted as
discoveries. Content lives only in `src/content/content.js`.

### Experience APIs

* **Camera** (`ctx.cameraRig`): `goTo(spotId)`, `next()/prev()`, `spot`, `onSpotChange(fn)`,
  `onArrive(fn)`, `focus(object, { distance, height, azimuth, polar })`, `release()`,
  `setInset(...)` (keeps the subject centred beside an open panel/bottom sheet),
  `holdIntro()` / `playIntro()`, `focusDistance` (drives depth of field). Glides are
  planned around obstacles by `systems/cameraObstacles.js` (oak, giants, caps, houses):
  any Object3D whose `userData` has numeric `capRadius` and `rimY` is treated as a
  mushroom cap (`makeMushroomHouse` and the giant fly agarics set them). `focus(obj, { search: 'wide' })`
  widens the occluder search; `obs.decorAlong(a, b)` counts soft occluders (fairy-light bulbs
  — materials named `props-glow-halo` — and groups named `lampPost`) so close-ups avoid them,
  and `systems/nearFade.js` dither-fades anything within ~0.9 of the lens (it appends to
  three's `dithering_fragment` chunk: append, never replace). Phones use each spot's
  `portrait` camera override (layout.js). The intro descends to an eye-level glide on the
  main path before craning up into the overview (`debug.intro(sec)`, view `eyelevel`); the
  HUD stays hidden while it flies (`.is-flying`, with a skip chip). A spot can have several
  phone stops (`rig.stop`, `rig.stops(id)`, `rig.toStop(i)`; a flick steps through them).
  The snail lift is a real ride (`scene/loft/ride.js`).
* **Hotspots** (`ctx.interactions`): `add(object, { entryId, area, label, focus, kind })`,
  `forSpot(id)`, `findByEntry(id)`, `markVisited(id)`, `progress()`. `kind: 'secret'`
  hotspots get no marker, sparkle on hover and count as discoveries; after a while
  idling at a spot one gives a one-time tell (`onTell(fn)`). Entries with
  `featured: true` get a small sparkle in the overview.
* **UI** (`ctx.ui`): see the header of `src/ui/index.js` — `openEntry`, `showGuidebook`,
  `showMap`, `speech(text, object3d)`, `toast`, `bindWorld()` (called once the world exists).
* **Audio** (`ctx.audio`): `play(name)`, `playMusic('record')`, `stopMusic()`,
  `startAmbience()`; off until the visitor enters, preference remembered.
* **Deep links:** `#<spotId>`, `#<spotId>/<entryId>` and `#guidebook` open straight
  into a spot or entry, and Back/Forward walk the history.
* **DRAFT content** (`src/ui/draft.js`): entries marked DRAFT in `content.js` are
  flagged in dev and hidden in production builds, together with the placeholder
  `example.com` mail button. `?drafts=show|hide` overrides this. `presentEntry(entry,
  { profile })` decides what a page shows; without an email the contact copy drops its
  letter promise (an entry's `noMail: { subtitle, body }` overrides that).
* **Polaroids** (`src/ui/polaroid.js`): until an entry has `images`, its page shows a
  one-off render of the in-world piece (cached per entry, day and night; characters
  turned away or in front are hidden for the photo).
* **Link previews:** `public/og.jpg` (1200 × 630). Its absolute URL, the canonical
  address and the sitemap come from `SITE` in `scripts/prerender.js`.
* **Prerendered guidebook** (`scripts/prerender.js`, a Vite plugin): `content.js` as plain
  HTML in `index.html`, plus JSON-LD. It is hidden as soon as a script runs (`.has-js`) and
  comes back when the app cannot load (`__noForest`).

### Play (`src/play/`)

* `index.js` is all that boots: the parked bike, the props, the hotspots and keys. Every
  game is a dynamic import behind `ctx.play.open(name)` / `ctx.play.ride()`.
* `LAZY` games own the camera (`ride`, `melody`, `stones`): they use `stage.js` or
  `rig.setOverride()` and set `ctx.play.busy`; `CARDS` (`dovetail`, `terminal`, `postcard`,
  `stars`)
  open in a modal (`ui.openModal`). `ui.root.is-riding` puts the woodland's own controls away.
* `ride.js`: bike physics on `getHeight` + `colliders`, floors (bridge, jetty, water) in
  `floorAt`; acorns, toadstools and the lap's gates are data in `acorns.js`. It pauses
  whenever a page or modal is open. `mods.ride.teleport(x, z, yaw)` helps testing.
* `ghost.js`: a lap as a string (five samples a second, about 1 KB). The best one is kept as
  `woodland:ghost`; a link carries one in `#race=…`. `unpack()` trusts nothing: it checks the
  bounds, the time and that the path passes every hoop.
* `starfigures.js` is the data of the constellations, `stars.js` the telescope's eyepiece,
  `constellations.js` the figures in the night sky (one additive mesh each).
* `prints.js` hangs the owner's photos on a line (`PHOTO_LINES` in `index.js`); it only loads
  when there are photos. `calendar.js` knows the days with fireworks.
* **Feats** (`ctx.feats.award(id)`), secrets and records are shown by
  `src/ui/curiosities.js`; everything is kept in `localStorage` (`woodland:*`).
* **Winter** (`src/systems/season.js`): one uniform and a patch to the standard materials
  lays snow on whatever faces up; roofed rooms are listed in `rooms(ctx)`, materials opt out
  with `SNOW_OFF`. The globe toggles it; `?snow=0|1` overrides it.

## Running & checking

```bash
npm run dev
npm run build
npm run shots -- --prefix me- --views glen,woodworking-close   # headless screenshots → shots/
npm run shots -- --prefix me- --param only=oak --views glen      # build only one module (+ light/sky/atmo/post)
```

Views: `overview`, `top`, and for every spot `<id>`, `<id>-wide`, `<id>-close`.
Custom: `--custom "name:px,py,pz:tx,ty,tz"`. Night: `--night`. UI: `--ui`, `--panel <entryId>`.
`node scripts/flow.mjs scripts/flows/tour.json` runs a multi-step interaction flow
(clicks, keys, waits, screenshots; see its header).
In page JS: `window.__woodland.debug` (`view`, `free`, `goTo`, `step`, `stats`, `hotspots`,
`activateHotspot`, `setNight`). In `?shots` mode time only advances via `debug.step(n)`.

## Source layout

```
src/main.js            boot; builds the shared ctx
src/content/content.js ✏️ all portfolio text
src/core/              engine, materials (+ textures), palette, rng, noise
src/world/             layout, ground, lighting, sky, atmosphere, terrain, vegetation, ambient, post
src/scene/             oak, schreinerei, loft, cottage, riverside (one module + optional folder each)
src/props/             villagers, snails, signs, lanterns, string lights, tools, decor …
src/systems/           cameraRig (spots), interactions (hotspots), colliders, env (day/night), season (snow)
src/play/              the bike ride, mini-games and their props (lazy chunks)
src/ui/  src/audio/    HTML overlay & synthesized sound
scripts/shots.mjs      screenshot / smoke harness
scripts/photos.js      photos/<entry id>/ → WebP, `virtual:photos`; `npm run photos` cleans them
scripts/prerender.js   the guidebook as HTML in index.html, structured data, sitemap
```

World modules: `export default async function build(ctx) { …; return { update?(dt, t) } }`,
built in world coordinates; `anchorGroup(ctx, anchor)` from `world/index.js`
gives a group placed/rotated at a layout anchor. A module that throws is
skipped (the rest of the glen still loads).

## Performance budget

* Desktop target 60 fps (mid GPU), phones 30 fps at `medium`/`low` tier.
  Every coarse-pointer device (phones, tablets) starts at `medium`; ≤ 2 cores or
  ≤ 2 GB starts at `low`. A runtime **governor** (core/engine.js) watches the median
  frame time and steps down DPR → AO → DOF → shadow map → shadow rate → bloom,
  remembering the level (`localStorage` `woodland.governor.v1`; `?governor=0` off,
  `?governor=reset` forgets). `ctx.quality.post` is `'full'` (bloom, AO, depth of
  field, grade), `'lite'` (bloom + grade), `'grade'` (low tier: grade only) or
  `false`; `density` scales scatter counts. `ctx.post.settings` is live-tunable
  (day/night saturation, greens, highlight lift …) for A/B checks.
  `__woodland.ctx.moduleStats()` reports draw calls / triangles / shadow casters
  per module, plus `budget`/`overBudget` where a module exposes `budget`
  (terrain, vegetation, loft).
* Whole scene ≲ 2.5 M triangles (sum of `moduleStats`, ≈ 2.3 M today) and ≲ 450
  draw calls at `high`. The renderer's per-frame count adds the shadow pass
  (≈ 0.75 M; the shadow map is redrawn every other frame), so it alternates
  ≈ 2.2 / 3.0 M.
  Per scene module ≲ 60 draw calls. Merge static meshes per material
  (`mergeGeometries`), `InstancedMesh` for repeats (shingles, stones, leaves,
  bulbs). Share geometries & materials.
* No per-frame allocations. Small details `castShadow = false`.
* Scale scatter/leaf counts by `ctx.quality.density`.

### Boot pipeline (load time)

Profiled with `node scripts/profile.mjs` (see its header: phase marks, per-module
build times, WebGL call time, per-program compile, CPU profile, CPU-side geometry
bytes). The build's own JavaScript is a few seconds; shader compilation and the
texture bakes are the bulk, so the boot is arranged to keep the GPU busy while
JavaScript runs:

1. All world modules are fetched in parallel; they still **build** one after the other.
2. Right after a module is built, `world/index.js` creates its shader programs
   (`renderer.compile`, against the final render setup: the post target and the
   tier's point-light budget, via stand-ins) — they compile while the next modules build.
3. Texture bakes are **held** during the build (`materials.holdBakes`) and baked in
   one batch afterwards (`materials.flushBakes`: programs compiled first). A bake
   mid-build would wait for every shader queued before it. Nothing may read baked
   pixels during the build.
4. `main.js` waits for the remaining programs with real progress for the loader.
5. Production builds run without three's `checkShaderErrors` (it reads every
   program's info logs: synchronous GPU round trips); `engine.verifyPrograms()` checks
   link status once after the warm-up and logs failures. Dev (and `?checkShaders=1`)
   keeps the full check. `?precompile=0` disables step 2 for A/B checks.
6. `core/memory.js` frees the CPU copies of static attribute arrays after upload,
   keeping position + index everywhere (occlusion rays, polaroids) and every array
   of meshes `Mesh.raycast` may test (hotspots, occluders ≤ `GRID_MIN_TRIS`).
   Flag a mesh or geometry `userData.keepCpu` if you read its arrays after the build;
   `?keepArrays` skips this pass (terrain and vegetation still free their own; `?vegcpu=keep`).
