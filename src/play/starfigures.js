// The constellations of the glen (traced in the telescope: stars.js; lit in the
// night sky once found: constellations.js). Stars in a box of ±1, y down.
// `extra`: bright stars that belong to nothing.
export const STARS_KEY = 'woodland:stars';

export const FIGURES = [
  {
    id: 'velo',
    name: 'Das Velo',
    riddle: 'Two wheels, two triangles, nobody in the saddle.',
    found: 'The only bike in the sky. Its tyres have never needed air.',
    stars: [[-0.6, 0.28], [-0.06, 0.32], [-0.24, -0.3], [0.38, -0.34], [0.62, 0.28], [0.24, -0.56]],
    lines: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 1], [3, 4], [3, 5]],
    extra: [[-0.78, -0.5], [0.86, -0.3]],
    art: (g) => {
      for (const x of [-0.6, 0.62]) g.moveTo(x + 0.33, 0.28), g.arc(x, 0.28, 0.33, 0, 7);
      g.moveTo(-0.38, -0.36), g.lineTo(-0.12, -0.36), g.moveTo(0.24, -0.56), g.quadraticCurveTo(0.5, -0.62, 0.48, -0.44);
    },
  },
  {
    id: 'dovetail',
    name: 'Der Schwalbenschwanz',
    riddle: 'Wider at the tip than at the root. It holds without glue.',
    found: 'Sitzt, passt, leuchtet. Joiners have steered by it since the first drawer.',
    stars: [[-0.82, 0.3], [-0.34, 0.3], [-0.56, -0.36], [0.56, -0.36], [0.34, 0.3], [0.82, 0.3]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]],
    extra: [[0.02, 0.02], [-0.8, -0.62]],
    art: (g) => {
      g.moveTo(-0.82, 0.3), g.lineTo(-0.82, 0.66), g.lineTo(0.82, 0.66), g.lineTo(0.82, 0.3);
      g.moveTo(-0.4, -0.18), g.quadraticCurveTo(0, -0.05, 0.4, -0.18), g.moveTo(-0.32, 0.08), g.quadraticCurveTo(0, 0.2, 0.32, 0.08);
    },
  },
  {
    id: 'snail',
    name: 'Die grosse Schneckenpost',
    riddle: 'It left when the stars were lit. It is nearly there.',
    found: 'The Great Snail Post. A letter from up there takes about four thousand years, plus weekends.',
    stars: [[-0.86, 0.44], [0.42, 0.44], [0.7, 0.04], [0.88, -0.3], [0.28, 0.06], [0.1, -0.4], [-0.38, -0.4], [-0.52, 0.06], [-0.12, 0.08]],
    lines: [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [5, 6], [6, 7], [7, 8]],
    extra: [[-0.84, -0.36]],
    art: (g) => {
      g.moveTo(0.36, 0.4), g.bezierCurveTo(0.62, -0.7, -0.72, -0.86, -0.66, 0.1), g.bezierCurveTo(-0.6, 0.6, 0.12, 0.46, 0.08, 0), g.bezierCurveTo(0.02, -0.34, -0.42, -0.22, -0.3, 0.06);
      g.moveTo(0.7, 0.04), g.lineTo(0.62, -0.32), g.moveTo(-0.86, 0.44), g.quadraticCurveTo(-0.2, 0.62, 0.42, 0.44);
    },
  },
  {
    id: 'mushroom',
    name: 'Das Pilzhaus',
    riddle: 'Red by day. Somebody lives in it.',
    found: 'The Mushroom House. On a clear night you can see that the light is on.',
    stars: [[-0.78, 0.02], [-0.42, -0.48], [0.12, -0.62], [0.6, -0.36], [0.8, 0.06], [0.24, 0.08], [0.28, 0.62], [-0.26, 0.62], [-0.22, 0.08]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 0]],
    extra: [],
    art: (g) => {
      for (const [x, y, r] of [[-0.3, -0.18, 0.1], [0.12, -0.36, 0.13], [0.46, -0.12, 0.08]]) g.moveTo(x + r, y), g.arc(x, y, r, 0, 7);
      g.moveTo(0.09, 0.32), g.arc(0, 0.32, 0.09, 0, 7), g.moveTo(-0.22, 0.08), g.lineTo(0.24, 0.08);
    },
  },
  {
    id: 'semicolon',
    name: 'Das Semikolon',
    riddle: 'The smallest of them all. Nobody misses it until it is missing.',
    found: 'The Semicolon. Without it, the night would not compile.',
    stars: [[0.1, -0.3], [0.13, 0.22], [-0.06, 0.6]],
    lines: [[1, 2]],
    extra: [[-0.7, -0.44], [-0.52, 0.2], [0.66, 0.42], [0.74, -0.3], [0.44, -0.66], [-0.24, -0.72]],
    art: (g) => {
      g.moveTo(0.21, -0.3), g.arc(0.1, -0.3, 0.11, 0, 7), g.moveTo(0.24, 0.22), g.bezierCurveTo(0.26, 0.4, 0.1, 0.56, -0.06, 0.6), g.moveTo(0.24, 0.22), g.arc(0.13, 0.22, 0.11, 0, 7);
    },
  },
];

export function foundStars() {
  try {
    const ids = JSON.parse(localStorage.getItem(STARS_KEY));
    return new Set(FIGURES.map((f) => f.id).filter((id) => ids?.includes?.(id)));
  } catch {
    return new Set();
  }
}
