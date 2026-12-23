// ─────────────────────────────────────────────────────────────────────────────
// photos/<entry id>/*.jpg → the pictures on that entry's page.
//
// Drop photos into the folder of a project and they appear on its journal page,
// in the guidebook and on the line of prints in the glen; nothing else to edit.
//   order     by file name:            01 …, 02 …   (the first one is the cover)
//   caption   the rest of the name:    "02 First ride.jpg" → "First ride"
//             (IMG_1234, DSC0042 … count as no caption)
// The build makes two WebP sizes of each and drops all metadata: a phone writes
// the place into every photo. The files in the folder stay as they are, and this
// repository is public, so clean them before you commit:
//   npm run photos            every photo at most 2400 px, upright, no metadata
//
// `virtual:photos` (imported by the app) = { [entryId]: [{ src, srcset, width, height, alt, photo: true }] }
// ─────────────────────────────────────────────────────────────────────────────
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import content from '../src/content/content.js';

const DIR = fileURLToPath(new URL('../photos/', import.meta.url));
const SIZES = [720, 1600];
const IMAGE = /\.(jpe?g|png|webp|avif|tiff?|hei[cf])$/i;
const CAMERA = /^(img|dsc[fn]?|pxl|p|image|photo|foto|whatsapp|signal|screenshot|mvimg|gopr|dji)?[\s_-]*(image[\s_-]*)?(?:[\d\s_.:-]|at)*(\(\d+\))?$/i;

/** "02 First ride.jpg" → "First ride" ('' for a camera's own name). */
export function captionOf(file) {
  const name = file.replace(/\.[^.]+$/, '').replace(/^\d{1,3}(?=[\s_.-]+\D)[\s_.-]+/, '').replace(/_/g, ' ').trim();
  return CAMERA.test(name) ? '' : name[0].toUpperCase() + name.slice(1);
}

/** Does the EXIF block point at a GPS directory? */
function hasPlace(exif) {
  if (!exif) return false;
  const b = exif.subarray(0, 6).toString('latin1').startsWith('Exif') ? exif.subarray(6) : exif;
  const le = b.toString('latin1', 0, 2) === 'II';
  const u16 = (o) => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
  const u32 = (o) => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
  try {
    const at = u32(4);
    for (let i = 0; i < u16(at); i++) if (u16(at + 2 + i * 12) === 0x8825) return true;
  } catch {
    /* a broken block says nothing */
  }
  return false;
}

function files() {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) =>
      readdirSync(path.join(DIR, d.name))
        .filter((f) => IMAGE.test(f))
        .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
        .map((file) => ({ id: d.name, file, full: path.join(DIR, d.name, file) })),
    );
}

const cache = new Map(); // file@mtime → { image, out: Map(url → Buffer) }
async function develop({ id, file, full }) {
  const key = `${full}@${statSync(full).mtimeMs}`;
  if (cache.has(key)) return cache.get(key);
  const input = readFileSync(full);
  const hash = createHash('sha256').update(input).digest('hex').slice(0, 8);
  const meta = await sharp(input).metadata();
  const warning = hasPlace(meta.exif) && `photos/${id}/${file} says where it was taken. The website does not show that, but this repository is public: run "npm run photos" before you commit it.`;
  const out = new Map();
  const set = [];
  let last;
  for (const w of SIZES) {
    const { data, info } = await sharp(input).rotate().resize({ width: w, height: w, fit: 'inside', withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    const url = `photos/${id}/${hash}-${w}.webp`;
    out.set(url, data);
    if (!last || info.width > last.width) set.push(`${url} ${info.width}w`);
    last = { url, width: info.width, height: info.height };
  }
  const caption = captionOf(file);
  const result = { image: { src: last.url, srcset: set.join(', '), width: last.width, height: last.height, alt: caption, photo: true }, out, warning };
  cache.set(key, result);
  return result;
}

/** All photos, developed: { map: { [entryId]: images }, out: Map(url → Buffer) }. */
export async function album(warn = console.warn) {
  const map = {}, out = new Map();
  await Promise.all(
    files().map(async (f, i) => {
      if (!content.entries[f.id]) return warn(`photos/${f.id}/ belongs to no entry in src/content/content.js: left out.`);
      try {
        const d = await develop(f);
        if (d.warning) warn(d.warning);
        (map[f.id] ??= []).push({ i, image: d.image });
        for (const [url, data] of d.out) out.set(url, data);
      } catch (e) {
        warn(`photos/${f.id}/${f.file} could not be read (${/hei[cf]$/i.test(f.file) ? 'HEIC: export it as JPEG' : e.message}): left out.`);
      }
    }),
  );
  for (const id in map) map[id] = map[id].sort((a, b) => a.i - b.i).map((p) => p.image);
  return { map, out };
}

export function photos() {
  const ID = '\0virtual:photos';
  return {
    name: 'woodland-photos',
    resolveId: (id) => (id === 'virtual:photos' ? ID : null),
    async load(id) {
      if (id !== ID) return null;
      const { map } = await album((m) => this.warn(m));
      return `export default ${JSON.stringify(map)};`;
    },
    async generateBundle() {
      for (const [fileName, source] of (await album(() => {})).out) this.emitFile({ type: 'asset', fileName, source });
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.match(/^\/(photos\/[\w-]+\/[0-9a-f]{8}-\d+\.webp)$/)?.[1];
        const data = url && (await album(() => {})).out.get(url);
        if (!data) return next();
        res.setHeader('Content-Type', 'image/webp');
        res.end(data);
      });
      const changed = (file) => {
        if (!file.startsWith(DIR) || !IMAGE.test(file)) return;
        const m = server.moduleGraph.getModuleById(ID);
        if (m) server.moduleGraph.invalidateModule(m);
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.add(DIR);
      for (const e of ['add', 'change', 'unlink']) server.watcher.on(e, changed);
    },
  };
}

// npm run photos
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const f of files()) {
    const input = readFileSync(f.full);
    const name = `photos/${f.id}/${f.file}`;
    try {
      const m = await sharp(input).metadata();
      const big = Math.max(m.width, m.height) > 2400;
      if (!big && !m.exif && !m.xmp && !m.iptc) {
        console.log(`  ok       ${name}`);
        continue;
      }
      const s = sharp(input).rotate().resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true });
      const data = await (m.format === 'png' ? s.png() : m.format === 'webp' ? s.webp({ quality: 90 }) : s.jpeg({ quality: 90, mozjpeg: true })).toBuffer();
      if (!['png', 'webp', 'jpeg'].includes(m.format)) throw new Error('save it as JPEG first');
      writeFileSync(f.full, data);
      console.log(`  cleaned  ${name}${hasPlace(m.exif) ? ' (it said where it was taken)' : ''}`);
    } catch (e) {
      console.log(`  SKIPPED  ${name}: ${e.message}`);
      process.exitCode = 1;
    }
  }
}
