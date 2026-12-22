// @ts-check
// 이노랑 boss (the manager), after the user's new turnaround sheet (front view; the old reference is dropped): a chubby
// pale-yellow hippo with a big round head, a wide muzzle with two nostrils and a small smile, small round ears with
// pink insides, black dot eyes, pink blush; a roomy tan hoodie with the hood bunched round the neck, drawstrings and a
// kangaroo pocket, sleeves to the wrists with yellow hands showing; black shorts; short yellow feet with toe creases.
// One row of 4 cells (48 px: idle, step, windup, attack) on a flat grey key for the cutter. Rest space: u = screen
// x, v up, (0, 0) the ground under the middle. The face is symmetric about the centre COLUMN u = 0.
import { createApp, setFrame, withUrlEnv, bakeScene, Z, rampFrom, buildPalette, registerPalette, sheetEnv,
  makeStyle, createFigure } from './engine/pixelcore.js';

const FRAME = { width: 232, height: 64 };
setFrame(FRAME.width, FRAME.height);
const W = FRAME.width, H = FRAME.height;
const KEY = /** @type {[number, number]} */ ([-0.55, -0.83]);
const OUT = 0x4a3416;
const FLOOR = 56;

const R = (/** @type {number[]} */ c, n = 5) => rampFrom(c, n);
const SKIN = R([0xa8842e, 0xcfa944, 0xe9c962, 0xf6de86, 0xfdeeb0, 0xfff8dc], 6);
const HOOD = R([0x7c5c2a, 0xa07e40, 0xc09c58, 0xd6b672, 0xe8cc90], 5);
const PANTS = R([0x121014, 0x201d24, 0x343038], 3);
const MARK = R([0x1a1210, 0xfffaf0, 0xf2a4a0, 0x8a5c28, 0x6a2620, 0xe89a8c], 6);
const KEYC = R([0x8c8c8c, 0x8c8c8c], 2);
registerPalette('nr', buildPalette({ ramps: [SKIN, HOOD, PANTS, MARK, KEYC] }));
const ENV = withUrlEnv({ palette: 'nr', ...sheetEnv({ key: KEY }) });

const S_FIG = makeStyle({ z: Z.ACTOR, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_MARK = makeStyle({ z: Z.ACTOR - 0.004, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const INK = MARK[0], SHINE = MARK[1], BLUSH = MARK[2], NOSE = MARK[3], MOUTH = MARK[4], EARIN = MARK[5];
const A = new Float64Array(2);

// parts back to front
const fig = createFigure({ size: [64, 64], outline: OUT, light: KEY, parts: {
  ears: { ramp: SKIN, base: 3 },
  feet: { ramp: SKIN, base: 3 },
  shorts: { ramp: PANTS, base: 1 },
  hood: { ramp: HOOD, base: 4 },          // the hood bunched round the neck, a step lighter than the body
  body: { ramp: HOOD, base: 2 },
  head: { ramp: SKIN, base: 3, finish: 'gloss' },
  muzzle: { ramp: SKIN, base: 4 },           // the snout a step lighter, a bulge of its own over the crown's lower half
  armL: { ramp: HOOD, base: 2 }, armR: { ramp: HOOD, base: 2 },
  hands: { ramp: SKIN, base: 3 },
} });
const P = fig.part;

/** a pose: 0 idle, 1 step, 2 windup (fists up, squashed), 3 attack (points right, shouting) */
const POSE = [
  { b: 0, lift: [0, 0] },
  { b: 1, lift: [1, 0] },
  { b: -1, lift: [0, 0] },
  { b: 0, lift: [0, 0] },
];

/** @param {number} f */
function build(f) {
  const p = POSE[f], b = p.b;
  fig.begin({ turn: 1 });
  // ears: small round, on the crown's shoulders
  fig.ellipse(-7.5, 42.5 + b, 2.6, 2.5, P.ears); fig.ellipse(7.5, 42.5 + b, 2.6, 2.5, P.ears);
  // feet: short and wide, toes forward
  fig.ellipse(-5, 2.2 + p.lift[0], 4.2, 2.5, P.feet); fig.ellipse(5, 2.2 + p.lift[1], 4.2, 2.5, P.feet);
  // black shorts: two short legs out of one seat
  fig.poly([-10.5, 10.5, 10, -10], [13 + b, 13 + b, 4.5, 4.5], 4, P.shorts);
  // the hoodie: a roomy rounded body down to a straight hem over the shorts
  fig.ellipse(0, 18 + b, 12.5, 6.5, P.body);
  fig.poly([-12.5, 12.5, 12, -12], [18 + b, 18 + b, 11 + b, 11 + b], 4, P.body);
  fig.ellipse(0, 23 + b, 10.5, 3.8, P.hood);
  // the head: a round crown over a wide muzzle, one mass
  fig.ellipse(0, 35 + b, 9.6, 9.4, P.head);
  fig.ellipse(0, 27.8 + b, 11.4, 5.6, P.muzzle);
  // sleeves and hands
  if (f === 2) { // windup: both fists up by the cheeks
    fig.capsule(-11, 20 + b, -14, 26 + b, 3.2, 2.8, P.armL); fig.capsule(11, 20 + b, 14, 26 + b, 3.2, 2.8, P.armR);
    fig.ellipse(-14, 28 + b, 2.4, 2.3, P.hands); fig.ellipse(14, 28 + b, 2.4, 2.3, P.hands);
  } else if (f === 3) { // attack: the right arm points straight out to the right
    fig.capsule(-11, 20 + b, -13, 15 + b, 3, 2.8, P.armL);
    fig.capsule(11, 20 + b, 19, 20 + b, 3.2, 2.8, P.armR);
    fig.ellipse(-13, 12.5 + b, 2.2, 2.1, P.hands); fig.ellipse(21.5, 20 + b, 2.4, 2.2, P.hands);
  } else {
    const sw = f === 1 ? 1 : 0;
    fig.capsule(-11, 20 + b, -13, 15 + b + sw, 3, 2.8, P.armL); fig.capsule(11, 20 + b, 13, 15 + b - sw, 3, 2.8, P.armR);
    fig.ellipse(-13, 12.5 + b + sw, 2.2, 2.1, P.hands); fig.ellipse(13, 12.5 + b - sw, 2.2, 2.1, P.hands);
  }
  fig.finish();

  // marks, mirrored about the centre column: the right side is [-u - w + 1, v, w, h]
  /** @type {Array<[number, number, number, number, number]>} */
  const m = [];
  const pair = (/** @type {number} */ u, /** @type {number} */ v, /** @type {number} */ ww, /** @type {number} */ h, /** @type {number} */ col) => {
    m.push([u, v + b, ww, h, col], [-u - ww + 1, v + b, ww, h, col]);
  };
  pair(-8, 43, 2, 1, EARIN);                                        // pink inside the ears
  if (f === 2) pair(-7, 36, 3, 1, INK);                             // eyes squeezed shut
  else { pair(-6, 36, 2, 3, INK); m.push([-6, 38 + b, 1, 1, SHINE], [6, 38 + b, 1, 1, SHINE]); }
  pair(-9, 32, 3, 2, BLUSH);
  pair(-4, 29, 2, 2, NOSE);                                         // two nostrils on the muzzle
  if (f === 3) m.push([-3, 25 + b, 7, 3, MOUTH], [-2, 25 + b, 5, 1, SHINE]);   // shouting: open mouth, teeth
  else m.push([-2, 25 + b, 5, 1, NOSE], [-3, 26 + b, 1, 1, NOSE], [3, 26 + b, 1, 1, NOSE]); // a small smile
  // hoodie: drawstrings out of the collar, the kangaroo pocket, the ribbed hem
  pair(-2, 18, 1, 3, HOOD[4]);
  m.push([-5, 17 + b, 11, 1, HOOD[1]], [-6, 13 + b, 1, 4, HOOD[1]], [6, 13 + b, 1, 4, HOOD[1]]);
  m.push([-11, 12 + b, 23, 1, HOOD[1]]);
  // shorts: the gap between the legs; toe creases on the feet
  m.push([0, 6, 1, 3, PANTS[0]]);
  m.push([-6, 2 + p.lift[0], 1, 2, SKIN[1]], [-3, 2 + p.lift[0], 1, 2, SKIN[1]], [3, 2 + p.lift[1], 1, 2, SKIN[1]], [6, 2 + p.lift[1], 1, 2, SKIN[1]]);
  return m;
}

const CELLS = [0, 1, 2, 3].map((f) => ({ f, x: 28 + f * 56, y: FLOOR }));

/** @param {any} app */
const scene = (app) => ({
  camera: { x: 0, y: 0 },
  enter() {
    const baked = bakeScene({ seed: 1, view: [W, H], size: [W, H], layers: [{ name: 'surface', z: Z.SURFACE, parallax: 1 }],
      stages: [{ name: 'key', paint(ctx) { const L = ctx.layers.surface; L.brush({ z: Z.WALL, occ: 0 }); L.rect(0, 0, W, H, KEYC[0]); } }] });
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette('nr');
    app.setLayers(baked);
  },
  /** @param {any} r */
  render(r) {
    const bt = r.batch;
    for (const c of CELLS) {
      const marks = build(c.f);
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
