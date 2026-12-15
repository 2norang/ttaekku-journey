// @ts-check
// 너굴 boss, after the user's turnaround sheet (front view): a slim raccoon girl, a blunt black bob with straight
// bangs, round brown raccoon ears with light insides, a full round taupe face with a dark eye mask, sleepy lidded
// eyes, a black nose and a small smile, blush; an orange sleeveless jumpsuit, dark-brown hands and feet, and a FAT
// ringed brown tail out to her left (screen right). One row of 4 cells (48 px: idle, step, windup, attack) on a
// flat grey key for the cutter. Rest space: u = screen x, v up, (0, 0) between the feet. The face is symmetric
// about u = 0 (marks are placed in whole px, mirrored).
import { createApp, setFrame, withUrlEnv, bakeScene, Z, rampFrom, buildPalette, registerPalette, sheetEnv,
  makeStyle, createFigure } from './engine/pixelcore.js';

const FRAME = { width: 232, height: 64 };
setFrame(FRAME.width, FRAME.height);
const W = FRAME.width, H = FRAME.height;
const KEY = /** @type {[number, number]} */ ([-0.55, -0.83]);
const OUT = 0x16121a;
const FLOOR = 56;

const R = (/** @type {number[]} */ c, n = 5) => rampFrom(c, n);
const HAIR = R([0x0c0c10, 0x18181e, 0x26262e, 0x3a3a44, 0x52525c]);
const SKIN = R([0x4c4038, 0x6c5e52, 0x8c7c6c, 0xa89886, 0xc4b6a2]);
const EAR = R([0x33261e, 0x4e3c30, 0x6c5646, 0x8a7260, 0xa89080]);
const SUIT = R([0x8a3608, 0xc45410, 0xee7a1e, 0xfc9c40, 0xffc07a]);
const PAW = R([0x1e1814, 0x2e2520, 0x40342c, 0x56483e, 0x6e5e52]);
const TAIL = R([0x2a201a, 0x44362c, 0x66564a, 0x8e7e6e, 0xb6a692, 0xd8ccb8], 6);
const MARK = R([0x0a080c, 0xf6f2ec, 0x3a2e28, 0x7a1a20, 0xe8909a, 0xbcaa98], 6);
const KEYC = R([0x8c8c8c, 0x8c8c8c], 2);
registerPalette('ng', buildPalette({ ramps: [HAIR, SKIN, EAR, SUIT, PAW, TAIL, MARK, KEYC] }));
const ENV = withUrlEnv({ palette: 'ng', ...sheetEnv({ key: KEY }) });

const S_FIG = makeStyle({ z: Z.ACTOR, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_MARK = makeStyle({ z: Z.ACTOR - 0.004, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const INK = MARK[0], WHITE = MARK[1], MASK = MARK[2], MOUTH = MARK[3], BLUSH = MARK[4], EARIN = MARK[5];
const A = new Float64Array(2);

// tail rings: dark bands across the tail's length, about 3.4 units apart
const tailRings = (/** @type {number} */ u, /** @type {number} */ v) => ((Math.floor((u * 0.75 + v * 0.66) / 3.4) & 1) ? -2 : 0);

const fig = createFigure({ size: [64, 64], outline: OUT, light: KEY, parts: {
  tail: { ramp: TAIL, base: 3, pattern: tailRings },
  hairBack: { ramp: HAIR }, ears: { ramp: EAR },
  legs: { ramp: SUIT, dim: 1 }, feet: { ramp: PAW },
  armFar: { ramp: SKIN, dim: 1 }, handFar: { ramp: PAW },
  suit: { ramp: SUIT },
  head: { ramp: SKIN },
  hairFront: { ramp: HAIR, join: 'hairBack' },
  armNear: { ramp: SKIN }, handNear: { ramp: PAW },
} });
const P = fig.part;

/** a pose: 0 idle, 1 step, 2 windup, 3 attack */
const POSE = [
  { bob: 0, sy: 1, lift: 0, tail: 0 },
  { bob: -1, sy: 1, lift: 2, tail: 1 },
  { bob: 1, sy: 0.95, lift: 0, tail: 2 },
  { bob: -1, sy: 1.02, lift: 0, tail: -1 },
];

/** @param {number} f */
function build(f) {
  const p = POSE[f], b = p.bob, t = p.tail;
  fig.begin({ sy: p.sy, turn: 1 });
  // the fat ringed tail, out from behind her left hip (screen right), curling up; a round tip
  fig.capsule(2, 10 + b, 9, 10 + b - t * 0.5, 3.2, 4.6, P.tail);
  fig.capsule(9, 10 + b - t * 0.5, 15, 13 + b + t, 4.6, 5, P.tail);
  fig.capsule(15, 13 + b + t, 18, 19 + b + t * 1.5, 5, 4.2, P.tail);
  // the bob behind the face: a round crown and blunt sides down to the jaw
  fig.ellipse(0, 31.5 + b, 11, 9.5, P.hairBack);
  fig.poly([-11.5, -8, -8, -11.5], [31 + b, 31 + b, 21 + b, 21 + b], 4, P.hairBack);
  fig.poly([8, 11.5, 11.5, 8], [31 + b, 31 + b, 21 + b, 21 + b], 4, P.hairBack);
  // round raccoon ears
  fig.ellipse(-8.5, 40 + b, 3.6, 3.6, P.ears); fig.ellipse(8.5, 40 + b, 3.6, 3.6, P.ears);
  // legs in the jumpsuit's trousers, dark feet
  const kl = f === 2 ? -1 : 0;
  fig.capsule(-2.6, 12 + b, -2.8 + kl, 2, 2.3, 2, P.legs);
  fig.capsule(2.6, 12 + b, 2.8 - kl, 2 + p.lift, 2.3, 2, P.legs);
  fig.ellipse(-3 + kl, 1.2, 2.4, 1.4, P.feet); fig.ellipse(3 - kl, 1.2 + p.lift, 2.4, 1.4, P.feet);
  // far arm (her right, screen left): hangs, swings back in the windup
  const fa = f === 2 ? [-8, 13] : f === 1 ? [-6, 10] : [-6.5, 11];
  fig.capsule(-4.5, 20 + b, fa[0], fa[1] + b, 1.7, 1.5, P.armFar);
  fig.ellipse(fa[0], fa[1] - 1 + b, 1.8, 1.8, P.handFar);
  // the sleeveless jumpsuit top: slim shoulders, a narrow waist
  fig.poly([-4.2, 4.2, 3.4, 4, -4, -3.4], [21 + b, 21 + b, 15.5 + b, 10.5 + b, 10.5 + b, 15.5 + b], 6, P.suit);
  // a full round face with soft cheeks
  fig.ellipse(0, 28 + b, 9.2, 7.6, P.head);
  fig.ellipse(-5, 24.5 + b, 4.4, 3.6, P.head); fig.ellipse(5, 24.5 + b, 4.4, 3.6, P.head);
  // bangs: straight across the brow, the bob's top
  fig.poly([-11, 11, 11.5, 8, 0, -8, -11.5], [32.5 + b, 32.5 + b, 36 + b, 39.5 + b, 41 + b, 39.5 + b, 36 + b], 7, P.hairFront);
  // near arm (her left, screen right): hangs, cocks in the windup, flings out in the attack
  const na = f === 3 ? [12, 19] : f === 2 ? [8, 14] : f === 1 ? [6, 12] : [6.5, 11];
  fig.capsule(4.5, 20 + b, na[0], na[1] + b, 1.7, 1.5, P.armNear);
  fig.ellipse(na[0] + (f === 3 ? 1 : 0), na[1] - (f === 3 ? 0 : 1) + b, 1.8, 1.8, P.handNear);
  fig.finish();

  // face marks, mirrored about the centre COLUMN u = 0 (the shapes' axis): the right side is [-u - w + 1, v, w, h]
  /** @type {Array<[number, number, number, number, number]>} */
  const m = [];
  const pair = (/** @type {number} */ u, /** @type {number} */ v, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ c) => {
    m.push([u, v + b, w, h, c], [-u - w + 1, v + b, w, h, c]);
  };
  pair(-8, 31, 7, 5, MASK);                       // the dark mask round each eye
  pair(-9, 29, 1, 2, MASK);
  if (f === 2) {
    pair(-7, 29, 5, 1, INK);                      // shut, scheming
  } else {
    pair(-7, 30, 5, 1, INK);                      // heavy upper lid
    pair(-7, 29, 5, 1, WHITE);
    pair(-6, 28, 3, 1, WHITE);
    pair(-5, 29, 2, 2, INK);                      // pupils, low under the lid
  }
  pair(-9, 25, 2, 1, BLUSH);
  m.push([-1, 26 + b, 3, 1, INK], [0, 25 + b, 1, 1, INK]);   // the nose
  if (f === 3) m.push([-1, 24 + b, 3, 2, MOUTH]);
  else { pair(-3, 24, 1, 1, INK); m.push([-2, 23 + b, 5, 1, INK]); }   // a small smile
  pair(-10, 41, 2, 2, EARIN);                     // ear insides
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
    app.renderer.preloadPalette('ng');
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
