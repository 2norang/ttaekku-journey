// @ts-check
// Superseded: boss_garyang.png now comes from garyang_ref.py (the user's pixel-art turnaround, 52 px cells). Do not cut
// this sheet over it.
// 땍꾸는 마감중 매니저 보스 가량 (원고 1화 · 배경 · 효과): a 48 px, 4 frame strip (idle, step, windup, attack) drawn with the
// figure kit (form tones in albedo, one outline, key from the upper left), after assets/ref/fans_clean.webp.
// A small girl: long grey-blue hair falling to her knees (darker, bluer at the ends), side strands and bangs, a little
// round mouth, blush, a black sleeveless high-neck dress, one hand on her hip, the other swinging a jagged black effect
// line. Cells 56 px apart on a flat grey key; cut with cut_boss.py (boss_garyang). Rest space: u = screen x, v up, (0, 0) between the feet.
import { createApp, setFrame, withUrlEnv, bakeScene, Z, rampFrom, buildPalette, registerPalette, sheetEnv,
  makeStyle, createFigure } from './engine/pixelcore.js';

const FRAME = { width: 224, height: 64 };
setFrame(FRAME.width, FRAME.height);
const W = FRAME.width, H = FRAME.height, FLOOR = 58;
const KEY = /** @type {[number, number]} */ ([-0.55, -0.83]);
const OUT = 0x16121a;

const R = (/** @type {number[]} */ c, n = 5) => rampFrom(c, n);
const HAIR = R([0x26303c, 0x3e4c5a, 0x62747e, 0x8ea2aa, 0xbcd2d8]);
const SKIN = R([0x8a5a44, 0xc08a6c, 0xeec4a4, 0xfadcc2, 0xfff0e2]);
const DRESS = R([0x0e0c12, 0x1c1a24, 0x302c3a, 0x4a4656, 0x686476]);
const SHOE = R([0x08080a, 0x16161c, 0x2a2a32]);
const MARK = R([0x0a080c, 0xffffff, 0xf08aa0, 0x5a3036, 0x9adcf0], 5);
const KEYC = R([0x8c8c8c, 0x8c8c8c], 2);
registerPalette('garyang', buildPalette({ ramps: [HAIR, SKIN, DRESS, SHOE, MARK, KEYC] }));
const ENV = withUrlEnv({ palette: 'garyang', ...sheetEnv({ key: KEY }) });

const S_FIG = makeStyle({ z: Z.ACTOR, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_MARK = makeStyle({ z: Z.ACTOR - 0.004, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const INK = MARK[0], WHITE = MARK[1], PINK = MARK[2], MOUTH = MARK[3], SHINE = MARK[4];
const A = new Float64Array(2);

/** @typedef {{ fig: any, marks: Array<[number, number, number, number, number]> }} Built */
/** a frame's pose numbers: 0 idle, 1 step, 2 windup, 3 attack */
const POSE = (/** @type {number} */ f) => ({
  bob: [0, -1, 1, -2][f], sy: [1, 1, 0.94, 1.03][f], lift: [0, 2, 0, 0][f], sway: [0, 1, -2, 3][f],
});

const ga = createFigure({ size: [64, 64], outline: OUT, light: KEY, parts: {
  hairBack: { ramp: HAIR, base: 2, pattern: (u, v) => (v < 12 ? -1 : 0) },
  legs: { ramp: SKIN, dim: 1 }, shoes: { ramp: SHOE },
  dress: { ramp: DRESS, base: 2, pattern: (u, v) => (v > 21 ? 1 : 0) },
  armFar: { ramp: SKIN, dim: 1 }, head: { ramp: SKIN },
  hairFront: { ramp: HAIR, join: 'hairBack' }, armNear: { ramp: SKIN },
} });

/** @param {number} f @returns {Built} */
function buildGaryang(f) {
  const p = POSE(f), fig = ga, P = fig.part, b = p.bob, s = p.sway;
  fig.begin({ sy: p.sy, turn: 1 });
  // long hair behind: a wide cap round the head and two sheets falling to the knees, swinging with the pose
  fig.ellipse(0, 31 + b, 15, 13, P.hairBack);
  fig.poly([-15, -6, -5, -12 - s], [31 + b, 31 + b, 9 + b, 7 + b], 4, P.hairBack);
  fig.poly([6, 15, 12 - s, 5], [31 + b, 31 + b, 7 + b, 9 + b], 4, P.hairBack);
  // legs and shoes
  const lift = f === 1 ? p.lift : 0;
  fig.capsule(-3.5, 8 + b, -3.5, 3 + lift, 1.8, 1.7, P.legs); fig.capsule(3.5, 8 + b, 3.5, 3, 1.8, 1.7, P.legs);
  fig.ellipse(-3.5, 1.8 + lift, 2.8, 1.8, P.shoes); fig.ellipse(3.5, 1.8, 2.8, 1.8, P.shoes);
  // far arm: elbow out, hand on the hip (drawn before the dress, so the dress hides the hand's back)
  fig.capsule(-6, 18 + b, -10.5, 15 + b, 1.6, 1.5, P.armFar); fig.capsule(-10.5, 15 + b, -8.5, 12 + b, 1.5, 1.5, P.armFar);
  // dress: high neck, flared skirt to the knee
  fig.poly([-4.5, 4.5, 6, 10, -10, -6], [24 + b, 24 + b, 18 + b, 7 + b, 7 + b, 18 + b], 6, P.dress);
  // head
  fig.ellipse(0, 31 + b, 11, 9.5, P.head);
  // bangs and side strands
  fig.poly([-12, -7, -3, 0, 4, 8, 12, 11, 0, -11], [32 + b, 33 + b, 31 + b, 34 + b, 31 + b, 33 + b, 31 + b, 38 + b, 41.5 + b, 38 + b], 10, P.hairFront);
  fig.capsule(-11, 32 + b, -11.5 - s * 0.5, 22 + b, 2.2, 1.4, P.hairFront); fig.capsule(11, 32 + b, 11.5 + s * 0.5, 23 + b, 2.2, 1.4, P.hairFront);
  // near arm holds the effect line: low at rest, raised in the windup, flung forward in the attack
  const hx = [10, 10, 10, 15][f], hy = [13, 12, 24, 19][f];
  fig.capsule(6, 18 + b, hx, hy + b, 1.6, 1.5, P.armNear);
  fig.finish();

  const m = /** @type {Built['marks']} */ ([]);
  // eyes: dark, a white catch-light; shut lines in the windup
  if (f === 2) m.push([-6, 30 + b, 3, 1, INK], [3, 30 + b, 3, 1, INK]);
  else m.push([-6, 31 + b, 2, 3, INK], [4, 31 + b, 2, 3, INK], [-6, 31 + b, 1, 1, WHITE], [4, 31 + b, 1, 1, WHITE]);
  m.push([-9, 27 + b, 3, 1, PINK], [6, 27 + b, 3, 1, PINK]);                                   // blush
  m.push(f === 3 ? [-1, 25 + b, 3, 2, MOUTH] : [0, 25 + b, 2, 2, MOUTH]);                     // the little round mouth
  m.push([-7, 39 + b, 4, 1, SHINE], [-8, 38 + b, 2, 1, SHINE]);                               // hair shine
  // the jagged effect line held in the near hand (zigzag of 2 px marks)
  const zig = f === 3
    ? [[14, 20], [16, 22], [18, 20], [20, 22], [22, 20]]
    : f === 2 ? [[10, 26], [12, 28], [10, 30], [12, 32], [10, 34]]
      : [[10, 11], [12, 9], [10, 7], [12, 5]];
  for (const [u, v] of zig) m.push([u, v + b, 2, 2, INK]);
  return { fig, marks: m };
}

const CELLS = [0, 1, 2, 3].map(f => ({ build: () => buildGaryang(f), x: 28 + f * 56, y: FLOOR }));

/** @param {any} app */
const scene = (app) => ({
  camera: { x: 0, y: 0 },
  enter() {
    const baked = bakeScene({ seed: 1, view: [W, H], size: [W, H], layers: [{ name: 'surface', z: Z.SURFACE, parallax: 1 }],
      stages: [{ name: 'key', paint(ctx) { const P = ctx.layers.surface; P.brush({ z: Z.WALL, occ: 0 }); P.rect(0, 0, W, H, KEYC[0]); } }] });
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette('garyang');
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

await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), ...FRAME, seed: 1,
  scenes: { main: scene }, initial: 'main' });
