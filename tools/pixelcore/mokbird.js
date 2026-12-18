// @ts-check
// Superseded: boss_mokbird.png now comes from mokbird_ref.py (the user's pixel-art turnaround, 8 cells with the wing
// flap). Do not cut this sheet over it.
// 땍꾸는 마감중 매니저 보스 목버드 (원고 1화 · 톤 · 보정): a 48 px, 4 frame strip (idle, step, windup, attack) drawn with the
// figure kit (form tones in albedo, one outline, key from the upper left), after assets/ref/fans_clean.webp.
// A round bird: a flat-topped pink bandana, violet hair falling in two curtains over the face, a pale mauve face, a dark
// brown belly, pale lilac wings with notched tips that flap through the strip, a cream-yellow beak, dash eyes, blush,
// thin legs. Cells 56 px apart on a flat grey key; cut with cut_boss.py. Rest space: u = screen x, v up, (0, 0) between the feet.
import { createApp, setFrame, withUrlEnv, bakeScene, Z, rampFrom, buildPalette, registerPalette, sheetEnv,
  makeStyle, createFigure } from './engine/pixelcore.js';

const FRAME = { width: 224, height: 64 };
setFrame(FRAME.width, FRAME.height);
const W = FRAME.width, H = FRAME.height, FLOOR = 58;
const KEY = /** @type {[number, number]} */ ([-0.55, -0.83]);
const OUT = 0x16121a;

const R = (/** @type {number[]} */ c, n = 5) => rampFrom(c, n);
const FACE = R([0x7a5a6a, 0xa88496, 0xd4b4c2, 0xeed6e0, 0xfcf0f4]);
const BELLY = R([0x24180f, 0x3e2c20, 0x5c4434, 0x7a604c, 0x9a806a]);
const WING = R([0x7c6280, 0xa688aa, 0xcab0cc, 0xe6d4e6, 0xf8eef8]);
const BAND = R([0x8a3a7a, 0xc05aa8, 0xe884cc, 0xf6b0e2, 0xfcd8f2]);
const HAIR = R([0x34124e, 0x5a2482, 0x8238b0, 0xa864d0, 0xcc96e8]);
const LEG = R([0x14100c, 0x2c241c, 0x4a3e32]);
const MARK = R([0x0a080c, 0xffffff, 0xf08aa0, 0xf6dc8a, 0xc8a040], 5);
const KEYC = R([0x8c8c8c, 0x8c8c8c], 2);
registerPalette('mokbird', buildPalette({ ramps: [FACE, BELLY, WING, BAND, HAIR, LEG, MARK, KEYC] }));
const ENV = withUrlEnv({ palette: 'mokbird', ...sheetEnv({ key: KEY }) });

const S_FIG = makeStyle({ z: Z.ACTOR, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_MARK = makeStyle({ z: Z.ACTOR - 0.004, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const INK = MARK[0], PINK = MARK[2], BEAK = MARK[3], BEAK_D = MARK[4];
const A = new Float64Array(2);

/** @typedef {{ fig: any, marks: Array<[number, number, number, number, number]> }} Built */
/** a frame's pose numbers: 0 idle, 1 step, 2 windup, 3 attack. flap: wing tip height; tilt: wing angle */
const POSE = (/** @type {number} */ f) => ({
  bob: [0, -1, 1, -2][f], sy: [1, 1, 0.93, 1.04][f], lift: [0, 2, 0, 0][f],
  flap: [0, 5, -3, 7][f], tilt: [0.35, 0.8, -0.1, 1.0][f],
});

const mb = createFigure({ size: [64, 64], outline: OUT, light: KEY, parts: {
  wingFar: { ramp: WING, dim: 1 }, legs: { ramp: LEG },
  belly: { ramp: BELLY }, face: { ramp: FACE, join: 'belly' },
  hair: { ramp: HAIR }, band: { ramp: BAND, pattern: (u, v) => (v < 27.5 ? -1 : 0) },
  wingNear: { ramp: WING },
} });

/** @param {number} f @returns {Built} */
function buildMokbird(f) {
  const p = POSE(f), fig = mb, P = fig.part, b = p.bob;
  fig.begin({ sy: p.sy, turn: 1 });
  // far wing (left of the body), flapping
  fig.ellipse(-15, 19 + b + p.flap * 0.6, 6, 3.4, P.wingFar, p.tilt);
  fig.ellipse(-19, 21 + b + p.flap, 2.6, 1.8, P.wingFar, p.tilt);
  // thin legs
  const lift = f === 1 ? p.lift : 0;
  fig.capsule(-4, 6 + b, -5, 1 + lift, 0.9, 0.8, P.legs); fig.capsule(4, 6 + b, 5, 1, 0.9, 0.8, P.legs);
  // round body: brown belly below, pale face above (one mass)
  fig.ellipse(0, 17 + b, 14, 12.5, P.belly);
  fig.ellipse(0, 21 + b, 13, 9.5, P.face);
  // violet hair: a curtain over the left of the face and a longer one on the right
  fig.poly([-13.5, -8, -8, -10, -13], [27 + b, 27 + b, 19 + b, 16 + b, 18 + b], 5, P.hair);
  fig.poly([6, 13.5, 13, 10, 7], [27 + b, 27 + b, 11 + b, 9 + b, 15 + b], 5, P.hair);
  // the flat-topped bandana, its knot at the back right
  fig.poly([-14, 14, 11, 7, -7, -11], [25 + b, 25 + b, 31 + b, 34 + b, 34 + b, 31 + b], 6, P.band);
  fig.ellipse(14.5, 29 + b, 2, 1.6, P.band);
  // near wing (right of the body)
  fig.ellipse(15, 19 + b + p.flap * 0.6, 6, 3.4, P.wingNear, -p.tilt);
  fig.ellipse(19, 21 + b + p.flap, 2.6, 1.8, P.wingNear, -p.tilt);
  fig.finish();

  const m = /** @type {Built['marks']} */ ([]);
  if (f === 2) m.push([-6, 22 + b, 2, 1, INK], [2, 22 + b, 2, 1, INK]);                   // squeezed shut
  else m.push([-5, 23 + b, 1, 3, INK], [2, 23 + b, 1, 3, INK]);                            // dash eyes
  m.push([-3, 19 + b, 4, 2, BEAK], [-2, 17 + b, 3, 1, BEAK_D], [-2, 18 + b, 2, 1, BEAK]);                            // beak
  if (f === 3) m.push([-2, 16 + b, 1, 1, INK]);                                            // squawk
  m.push([-7, 20 + b, 2, 1, PINK], [3, 20 + b, 2, 1, PINK]);                               // blush
  return { fig, marks: m };
}

const CELLS = [0, 1, 2, 3].map(f => ({ build: () => buildMokbird(f), x: 28 + f * 56, y: FLOOR }));

/** @param {any} app */
const scene = (app) => ({
  camera: { x: 0, y: 0 },
  enter() {
    const baked = bakeScene({ seed: 1, view: [W, H], size: [W, H], layers: [{ name: 'surface', z: Z.SURFACE, parallax: 1 }],
      stages: [{ name: 'key', paint(ctx) { const P = ctx.layers.surface; P.brush({ z: Z.WALL, occ: 0 }); P.rect(0, 0, W, H, KEYC[0]); } }] });
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette('mokbird');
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
