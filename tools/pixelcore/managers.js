// @ts-check
// 땍꾸는 마감중 manager bosses: a sprite sheet for the game, drawn with the figure kit (form tones in albedo, one outline),
// on a flat magenta key so the game's cutter can lift each cell. Rows: 너굴, 주황문어, 이노랑 (48 px, 4 frames:
// idle, step, windup, attack); last row 나체, 오가 (24 px, one frame). Rest space: u = screen x (the front view drawn
// flat), v up, (0, 0) between the feet.
// Every manager boss row here is superseded: boss_*.png now come from the user's pixel-art turnarounds through the
// *_ref.py scripts (bdpia, chasein, mokbird, jumun, garyang, inorang, neogul). Do not paste these rows over them.
import { createApp, setFrame, withUrlEnv, bakeScene, Z, rampFrom, buildPalette, registerPalette, sheetEnv,
  makeStyle, createFigure } from './engine/pixelcore.js';

const FRAME = { width: 240, height: 216 };                   // px:size
setFrame(FRAME.width, FRAME.height);
const W = FRAME.width, H = FRAME.height;
const KEY = /** @type {[number, number]} */ ([-0.55, -0.83]);
const OUT = 0x16121a;

const R = (/** @type {number[]} */ c, n = 5) => rampFrom(c, n);
const HAIR = R([0x060608, 0x141418, 0x26262c, 0x3c3c44]);
const NSKIN = R([0x2e2622, 0x54463e, 0x7c6a5e, 0xa08c7c, 0xc4b0a0]);
const TAN = R([0x6e4a2c, 0x9c6c44, 0xc8946a, 0xe4b88c, 0xf6dcb8]);
const TAIL = R([0x24242a, 0x45454e, 0x74747e, 0xa4a4ae, 0xd0d0d8]);
const ORANGE = R([0x7a2c10, 0xb84a1c, 0xe8743a, 0xf89048, 0xffb46a]);
const LEAF = R([0x1c4a20, 0x2e7a32, 0x4cb04a, 0x86d878]);
const HOOD = R([0x8a5a10, 0xc08a24, 0xe8b440, 0xf6d27a, 0xfcecb8]);
const HIPPO = R([0x8a6a1c, 0xc8a03c, 0xf0cc66, 0xfae39a, 0xfff4cc]);
const METAL = R([0x2a3634, 0x46564f, 0x6a7e74, 0x98aa9e, 0xc8d6cc]);
const CROC = R([0x0c4a1a, 0x16782a, 0x28b040, 0x5ad66a, 0x9cf0a0]);
const MARK = R([0x0a080c, 0xffffff, 0xf08aa0, 0x7cf0c8, 0xe23a3a, 0x7a1a20], 6);
const KEYC = R([0x8c8c8c, 0x8c8c8c], 2);
registerPalette('mgr', buildPalette({ ramps: [HAIR, NSKIN, TAN, TAIL, ORANGE, LEAF, HOOD, HIPPO, METAL, CROC, MARK, KEYC] }));
const ENV = withUrlEnv({ palette: 'mgr', ...sheetEnv({ key: KEY }) });

const S_FIG = makeStyle({ z: Z.ACTOR, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_MARK = makeStyle({ z: Z.ACTOR - 0.004, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const INK = MARK[0], WHITE = MARK[1], PINK = MARK[2], MINT = MARK[3], RED = MARK[4], MOUTH = MARK[5];
const A = new Float64Array(2);

/** @typedef {{ fig: any, marks: Array<[number, number, number, number, number]> }} Built */
/** a frame's pose numbers: 0 idle, 1 step, 2 windup, 3 attack */
const POSE = (/** @type {number} */ f) => ({
  bob: [0, -1, 1, -2][f], sy: [1, 1, 0.92, 1.03][f], lift: [0, 2, 0, 0][f], arm: [0, 0, -1, 1][f],
});

// ── 너굴: chibi girl, black bob with straight bangs and raccoon ears, grey-brown skin, sly lidded eyes, striped tail
const neogul = createFigure({ size: [64, 64], outline: OUT, light: KEY, parts: {
  tail: { ramp: TAIL, base: 3, pattern: (u, v) => ((Math.floor((v - u * 0.9) / 3.2) & 1) ? -3 : 0) },
  ears: { ramp: HAIR }, hairBack: { ramp: HAIR }, legs: { ramp: NSKIN }, body: { ramp: TAN },
  armFar: { ramp: NSKIN, dim: 1 }, head: { ramp: NSKIN }, hairFront: { ramp: HAIR, join: 'hairBack' }, armNear: { ramp: NSKIN },
} });
/** @param {number} f @returns {Built} */
function buildNeogul(f) {
  const p = POSE(f), fig = neogul, P = fig.part, b = p.bob;
  fig.begin({ sy: p.sy, turn: 1 });
  const sw = f === 1 ? 2 : 0;
  fig.capsule(-8, 13 + b, -15 - sw, 21 + b, 4.6, 3.6, P.tail); fig.capsule(-15 - sw, 21 + b, -16 - sw, 29 + b, 3.6, 3, P.tail);
  fig.ellipse(-10, 41.5 + b, 4.2, 4.2, P.ears); fig.ellipse(10, 41.5 + b, 4.2, 4.2, P.ears);
  fig.ellipse(0, 31.5 + b, 15, 12, P.hairBack);
  fig.capsule(-4, 9 + b, -4, 2 + (f === 1 ? p.lift : 0), 2.6, 2.4, P.legs); fig.capsule(4, 9 + b, 4, 2, 2.6, 2.4, P.legs);
  fig.ellipse(0, 14 + b, 9, 7.5, P.body);
  fig.capsule(-7, 18 + b, -11 - p.arm * 3, 12 + b + p.arm, 2.4, 2.2, P.armFar);
  fig.ellipse(0, 30 + b, 12, 10.5, P.head);
  fig.poly([-14, 14, 14, 9, 0, -9, -14], [33 + b, 33 + b, 39.5 + b, 42.5 + b, 43.5 + b, 42.5 + b, 39.5 + b], 7, P.hairFront);
  fig.capsule(-12.5, 35 + b, -12.5, 24 + b, 3.6, 3.2, P.hairFront); fig.capsule(12.5, 35 + b, 12.5, 24 + b, 3.6, 3.2, P.hairFront);
  const ax = f === 3 ? 17 : 11 + p.arm * 2, ay = f === 3 ? 20 + b : 12 + b + p.arm;
  fig.capsule(7, 18 + b, ax, ay, 2.4, 2.2, P.armNear);
  fig.finish();
  const m = /** @type {Built['marks']} */ ([]);
  const eye = (u) => { m.push([u - 2, 31 + b, 5, 1, INK], [u - 2, 30 + b, 5, 1, WHITE], [u, 30 + b, 2, 1, INK]); };
  if (f === 2) { m.push([-7, 30 + b, 5, 1, INK], [3, 30 + b, 5, 1, INK]); } else { eye(-5); eye(5); }
  m.push([-11, 42 + b, 2, 2, TAIL[2]], [10, 42 + b, 2, 2, TAIL[2]]);
  if (f === 3) m.push([-1, 25 + b, 4, 2, MOUTH]); else m.push([-2, 25 + b, 4, 1, INK], [2, 26 + b, 1, 1, INK]);
  return { fig, marks: m };
}

// ── 주황문어: a round tangerine-orange octopus, a green stem and two leaves, dot eyes, blush, a pouty mouth, six arms
const jumun = createFigure({ size: [64, 64], outline: OUT, light: KEY, parts: {
  arms: { ramp: ORANGE, dim: 1 }, body: { ramp: ORANGE },
  stem: { ramp: LEAF },
} });
/** @param {number} f @returns {Built} */
function buildJumun(f) {
  const p = POSE(f), fig = jumun, P = fig.part, b = p.bob;
  fig.begin({ sy: p.sy, turn: 1 });
  const us = [-16, -10, -4, 4, 10, 16];
  us.forEach((u, i) => {
    const up = f === 1 ? ((i & 1) ? 2 : 0) : 0;
    const reach = f === 3 && i === 5 ? 2 : f === 2 ? (u < 0 ? -1 : 1) : 0;
    fig.ellipse(u + reach, 5 + up, 4.6, 4.2, P.arms);
  });
  fig.ellipse(0, 21 + b, 17, 14, P.body);
  fig.capsule(0, 34 + b, 0.5, 38 + b, 1.6, 1.4, P.stem);
  fig.ellipse(-4.5, 38 + b, 4.4, 2.2, P.stem); fig.ellipse(5, 39 + b, 4.4, 2.2, P.stem);
  fig.finish();
  const m = /** @type {Built['marks']} */ ([]);
  if (f === 2) m.push([-7, 23 + b, 3, 1, INK], [4, 23 + b, 3, 1, INK]);
  else m.push([-6, 24 + b, 2, 2, INK], [5, 24 + b, 2, 2, INK]);
  m.push([-11, 20 + b, 3, 1, PINK], [9, 20 + b, 3, 1, PINK]);
  if (f === 3) m.push([-1, 19 + b, 3, 3, MOUTH]); else m.push([-1, 19 + b, 3, 1, INK], [0, 20 + b, 1, 1, INK]);
  return { fig, marks: m };
}

// ── 이노랑: a chubby yellow hippo in a yellow hoodie, wide muzzle with nostrils, small ears, dot eyes, blush
const inorang = createFigure({ size: [64, 64], outline: OUT, light: KEY, parts: {
  hood: { ramp: HOOD }, feet: { ramp: HIPPO }, body: { ramp: HOOD, pattern: (u, v) => (v < 9 && v > 6 && Math.abs(u) < 6 ? -1 : 0) },
  armFar: { ramp: HOOD, dim: 1 }, ears: { ramp: HIPPO }, head: { ramp: HIPPO }, snout: { ramp: HIPPO, join: 'head' }, armNear: { ramp: HOOD },
} });
/** @param {number} f @returns {Built} */
function buildInorang(f) {
  const p = POSE(f), fig = inorang, P = fig.part, b = p.bob;
  fig.begin({ sy: p.sy, turn: 1 });
  fig.ellipse(0, 31 + b, 14, 12, P.hood);
  fig.ellipse(-7, 3 + (f === 1 ? p.lift : 0), 5, 3, P.feet); fig.ellipse(7, 3, 5, 3, P.feet);
  fig.ellipse(0, 13 + b, 13.5, 10.5, P.body);
  fig.capsule(-11, 17 + b, -15 - p.arm * 2, 10 + b, 3.4, 3, P.armFar);
  fig.ellipse(-9, 42 + b, 3.4, 3.4, P.ears); fig.ellipse(9, 42 + b, 3.4, 3.4, P.ears);
  fig.ellipse(0, 34 + b, 11, 8.5, P.head);
  fig.ellipse(0, 26 + b, 14.5, 7, P.snout);
  const ax = f === 3 ? 19 : 15 + p.arm * 2, ay = f === 3 ? 19 + b : 10 + b;
  fig.capsule(11, 17 + b, ax, ay, 3.4, 3, P.armNear);
  fig.finish();
  const m = /** @type {Built['marks']} */ ([]);
  if (f === 2) m.push([-6, 35 + b, 3, 1, INK], [4, 35 + b, 3, 1, INK]);
  else m.push([-5, 36 + b, 2, 3, INK], [4, 36 + b, 2, 3, INK]);
  m.push([-6, 28 + b, 2, 2, HIPPO[1]], [5, 28 + b, 2, 2, HIPPO[1]], [-11, 32 + b, 3, 1, PINK], [9, 32 + b, 3, 1, PINK]);
  if (f === 3) m.push([-4, 23 + b, 9, 3, MOUTH], [-3, 23 + b, 2, 1, WHITE], [3, 23 + b, 2, 1, WHITE]);
  else m.push([-4, 22 + b, 9, 1, HIPPO[0]]);
  return { fig, marks: m };
}

// ── 나체 (24 px): a boxy grey-green robot, dark visor with mint eyes, antenna with a red tip, chest panel, clamp hands
const nache = createFigure({ size: [40, 40], outline: OUT, light: KEY, parts: {
  legs: { ramp: METAL, dim: 1 }, arms: { ramp: METAL, dim: 1 }, body: { ramp: METAL }, head: { ramp: METAL },
} });
function buildNache() {
  const fig = nache, P = fig.part;
  fig.begin({ turn: 1 });
  fig.capsule(-3, 6, -3, 1, 1.6, 1.6, P.legs); fig.capsule(3, 6, 3, 1, 1.6, 1.6, P.legs);
  fig.capsule(-6, 12, -8.5, 7, 1.3, 1.3, P.arms); fig.capsule(6, 12, 8.5, 7, 1.3, 1.3, P.arms);
  fig.poly([-5.5, 5.5, 5.5, -5.5], [5, 5, 13, 13], 4, P.body);
  fig.poly([-6.5, 6.5, 6.5, -6.5], [14, 14, 21.5, 21.5], 4, P.head);
  fig.capsule(3.5, 22, 4, 24, 0.6, 0.6, P.head);
  fig.finish();
  return { fig, marks: /** @type {Built['marks']} */ ([[-4, 19, 9, 3, INK], [-3, 18, 2, 1, MINT], [2, 18, 2, 1, MINT],
    [3, 25, 2, 2, RED], [-3, 11, 6, 3, METAL[0]], [-2, 10, 1, 1, MINT], [1, 10, 1, 1, RED], [-10, 6, 2, 2, METAL[0]], [8, 6, 2, 2, METAL[0]]]) };
}

// ── 오가 (24 px): an upright green crocodile, black sunglasses, long toothy snout, a spiky darker back, a short tail
const oga = createFigure({ size: [40, 40], outline: OUT, light: KEY, parts: {
  tail: { ramp: CROC, dim: 1 }, legs: { ramp: CROC, dim: 1 }, body: { ramp: CROC }, head: { ramp: CROC }, snout: { ramp: CROC, join: 'head' },
} });
function buildOga() {
  const fig = oga, P = fig.part;
  fig.begin({ turn: 1 });
  fig.capsule(-4, 5, -10, 2, 2.6, 1.2, P.tail);
  fig.capsule(-3, 4, -3, 1, 1.8, 1.8, P.legs); fig.capsule(3, 4, 3, 1, 1.8, 1.8, P.legs);
  fig.ellipse(0, 10, 6.5, 7, P.body);
  fig.ellipse(-1, 18, 6.5, 4.8, P.head);
  fig.capsule(1, 16.5, 9.5, 16.5, 3, 2.4, P.snout);
  fig.finish();
  return { fig, marks: /** @type {Built['marks']} */ ([[-5, 20, 5, 2, INK], [1, 20, 5, 2, INK], [0, 20, 1, 1, INK],
    [-4, 20, 1, 1, WHITE], [2, 20, 1, 1, WHITE], [3, 16, 1, 1, WHITE], [6, 16, 1, 1, WHITE], [9, 16, 1, 1, WHITE],
    [3, 15, 9, 1, CROC[0]], [-7, 18, 1, 2, CROC[0]], [-8, 14, 1, 2, CROC[0]], [-7, 10, 1, 2, CROC[0]], [-2, 9, 4, 1, CROC[4]]]) };
}

// cells: rows of 4 × 56 px; the last row two 28 px cells
/** @type {Array<{ build: () => Built, x: number, y: number, name: string }>} */
const CELLS = [];
[[buildNeogul, 'neogul'], [buildJumun, 'jumun'], [buildInorang, 'inorang']].forEach(([fn, name], row) => {
  for (let f = 0; f < 4; f++) CELLS.push({ build: () => /** @type {any} */ (fn)(f), x: 28 + f * 56, y: 52 + row * 56, name: `${name}:${f}` });
});
CELLS.push({ build: buildNache, x: 14, y: 52 + 3 * 56 - 4, name: 'nache' }, { build: buildOga, x: 42 + 28, y: 52 + 3 * 56 - 4, name: 'oga' });

/** @param {any} app */
const scene = (app) => ({
  camera: { x: 0, y: 0 },
  enter() {
    const baked = bakeScene({ seed: 1, view: [W, H], size: [W, H], layers: [{ name: 'surface', z: Z.SURFACE, parallax: 1 }],
      stages: [{ name: 'key', paint(ctx) { const P = ctx.layers.surface; P.brush({ z: Z.WALL, occ: 0 }); P.rect(0, 0, W, H, KEYC[0]); } }] });
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette('mgr');
    app.setLayers(baked);
  },
  /** @param {any} r */
  render(r) {
    const bt = r.batch;
    for (const c of CELLS) {
      const { fig, marks } = c.build();
      bt.style(S_FIG); fig.draw(bt, c.x, c.y);
      bt.style(S_MARK);
      for (const [u, v, w, h, col] of marks) { fig.at(u, v, A); bt.rect(c.x + Math.round(A[0]), c.y + Math.round(A[1]), w, h, col); }
    }
  },
  time() {},
  inspect: () => ({ warnings: [], cells: CELLS.length }),
  boxes: () => [],
});

const app = await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), ...FRAME, seed: 1,
  scenes: { main: scene }, initial: 'main' });
app.start();
