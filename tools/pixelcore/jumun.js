// @ts-check
// Superseded: boss_jumun.png now comes from jumun_ref.py (the user's pixel-art turnaround). Do not cut this sheet over it.
// 주황문어 boss, after the user's turnaround sheet (front view) and their note: a plump, glossy tangerine-orange octopus
// shaped like a bell (a half-circle dome on straight sides, a Pac-Man-ghost villain) with six short octopus arms fanned out from under
// its hem, all one body; a green tomato-like calyx on top, big black dot eyes, pink blush, a round protruding mouth (a
// siphon) that spits black ink. One row of 4 cells (48 px: idle, step,
// windup, attack) on a flat grey key for the cutter. Rest space: u = screen x, v up, (0, 0) the ground under the
// middle. The face is symmetric about the centre COLUMN u = 0.
import { createApp, setFrame, withUrlEnv, bakeScene, Z, rampFrom, buildPalette, registerPalette, sheetEnv,
  makeStyle, createFigure } from './engine/pixelcore.js';

const FRAME = { width: 232, height: 64 };
setFrame(FRAME.width, FRAME.height);
const W = FRAME.width, H = FRAME.height;
const KEY = /** @type {[number, number]} */ ([-0.55, -0.83]);
const OUT = 0x4a1a10;
const FLOOR = 56;

const R = (/** @type {number[]} */ c, n = 5) => rampFrom(c, n);
const ORANGE = R([0x9a3a1c, 0xc8542c, 0xe8703e, 0xf48a54, 0xffa874, 0xffc8a0], 6);
const LEAF = R([0x1e5a1c, 0x2e8228, 0x4aa63a, 0x76c85a, 0xa8e488]);
const MARK = R([0x120a0a, 0xfff6ee, 0xf28a8a, 0x8a2a18, 0x2a2224, 0x5a4c50], 6);
const KEYC = R([0x8c8c8c, 0x8c8c8c], 2);
registerPalette('jm', buildPalette({ ramps: [ORANGE, LEAF, MARK, KEYC] }));
const ENV = withUrlEnv({ palette: 'jm', ...sheetEnv({ key: KEY }) });

const S_FIG = makeStyle({ z: Z.ACTOR, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_MARK = makeStyle({ z: Z.ACTOR - 0.004, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const INK = MARK[0], SHINE = MARK[1], BLUSH = MARK[2], MOUTHIN = MARK[3], SQUIRT = MARK[4], SQUIRT_L = MARK[5];
const A = new Float64Array(2);

const fig = createFigure({ size: [64, 64], outline: OUT, light: KEY, parts: {
  // ONE body: a big bell (a half-circle dome on straight sides) with six short legs peeping out under its hem,
  // all one flesh shaded as one mass; the gaps between the feet part the legs
  body: { ramp: ORANGE, base: 2, finish: 'gloss' },
  // the arms are the body's own flesh: joined to it, no seam at the hem or between arms; the gaps of the fan part them
  legA: { ramp: ORANGE, base: 2, join: 'body' }, legB: { ramp: ORANGE, base: 2, join: 'body' },
  calyx: { ramp: LEAF },
} });
const P = fig.part;

/** a pose: 0 idle, 1 step, 2 windup (puffs up wide and low), 3 attack (stretches up, spits ink) */
const POSE = [
  { b: 0, wide: 0, tall: 0, lift: [0, 0, 0, 0, 0, 0] },
  { b: 1, wide: 0, tall: 0.5, lift: [1, 0, 1, 0, 1, 0] },
  { b: -1, wide: 1.5, tall: -1.5, lift: [0, 0, 0, 0, 0, 0] },
  { b: 1, wide: -0.5, tall: 1, lift: [0, 1, 0, 1, 0, 1] },
];
// six arms fanned from the hem: roots under the body, tips spread wider on the ground, each tip hooked up outward
const FEET = [-14, -8.5, -3, 3, 8.5, 14];
const TIPS = [-19, -12.5, -5.5, 5.5, 12.5, 19];

/** one short arm: from the hem out and down to the ground, then the tip hooks up outward
 * @param {number} u0 root @param {number} u1 where it meets the ground @param {number} lift @param {number} id */
function octoLeg(u0, u1, lift, id) {
  const s = u1 < 0 ? -1 : 1, l = lift;
  fig.capsule(u0, 10.5, u1, 2.2 + l, 2.8, 1.7, id);                         // the arm, thick at the hem, thinning out
  fig.capsule(u1, 2.2 + l, u1 + s * 1.6, 4.6 + l, 1.6, 1.1, id);           // the tip hooking up and out
}

/** @param {number} f */
function build(f) {
  const p = POSE[f], b = p.b, w = 18.5 + p.wide, top = 39 + p.tall;
  fig.begin({ turn: 1 });
  // the bell: a dome over straight sides that flare a little to the hem
  fig.ellipse(0, 21 + b, w, top - 21, P.body);
  fig.poly([-w, w, w + 0.8, -w - 0.8], [21 + b, 21 + b, 9.5 + b * 0.5, 9.5 + b * 0.5], 4, P.body);
  // six short octopus arms, all alike, fanned out from the hem with their tips hooked up outward (an arm, not a
  // cone); in the step every other one lifts 1 px
  FEET.forEach((u, k) => octoLeg(u, TIPS[k], p.lift[k], k & 1 ? P.legB : P.legA));
  // the calyx: a short stem and four pointed leaves fanned on the crown
  const c = top + b - 0.6;
  fig.capsule(0, c - 0.5, 0.5, c + 3.5, 1.1, 0.8, P.calyx);
  fig.ellipse(-4, c + 0.5, 4, 1.5, P.calyx, 0.25); fig.ellipse(4, c + 0.5, 4, 1.5, P.calyx, -0.25);
  fig.ellipse(-2.2, c + 2, 2.8, 1.3, P.calyx, 0.9); fig.ellipse(2.2, c + 2, 2.8, 1.3, P.calyx, -0.9);
  fig.finish();

  // marks, mirrored about the centre column: the right side is [-u - w + 1, v, w, h]
  /** @type {Array<[number, number, number, number, number]>} */
  const m = [];
  const pair = (/** @type {number} */ u, /** @type {number} */ v, /** @type {number} */ ww, /** @type {number} */ h, /** @type {number} */ col) => {
    m.push([u, v + b, ww, h, col], [-u - ww + 1, v + b, ww, h, col]);
  };
  if (f === 2) pair(-10, 24, 4, 1, INK);          // squeezed shut while it puffs up
  else {
    pair(-9, 26, 3, 4, INK);                      // big dot eyes
    m.push([-9, 26 + b, 1, 1, SHINE], [7, 26 + b, 1, 1, SHINE]);   // a catch-light, both on the key's side
  }
  pair(-14, 22, 3, 2, BLUSH);
  // the round mouth (siphon): a dark rim round a hole, a lit lip on top; pursed in the windup, wide in the attack
  const RIM = ORANGE[4], LIP = ORANGE[0];
  if (f === 2) m.push([-1, 20 + b, 3, 3, LIP], [0, 19 + b, 1, 1, MOUTHIN]);
  else if (f === 3) m.push([-3, 21 + b, 7, 6, LIP], [-2, 21 + b, 5, 1, RIM], [-2, 20 + b, 5, 4, MOUTHIN]);
  else m.push([-2, 21 + b, 5, 5, LIP], [-1, 21 + b, 3, 1, RIM], [-1, 20 + b, 3, 3, MOUTHIN]);
  // suckers: two pale dots on the inner side of each arm near its tip, the mark that makes an arm an octopus arm
  FEET.forEach((u, k) => {
    const sg = u < 0 ? -1 : 1, x = Math.round(TIPS[k] - sg * 1.5), l = p.lift[k];
    m.push([x, 3 + l, 1, 1, ORANGE[5]], [x - sg, 4 + l, 1, 1, ORANGE[5]]);
  });
  // gloss on the dome's upper left (the key's side)
  m.push([-12, 33 + b, 4, 2, SHINE], [-14, 31 + b, 1, 2, SHINE], [-6, 36 + b, 3, 1, SHINE]);
  // the attack: a black ink squirt out to the right, breaking into drops
  if (f === 3) {
    m.push([4, 19 + b, 3, 2, SQUIRT], [7, 19 + b, 4, 3, SQUIRT], [11, 20 + b, 4, 4, SQUIRT], [12, 20 + b, 2, 1, SQUIRT_L],
      [15, 19 + b, 3, 3, SQUIRT], [19, 21 + b, 2, 2, SQUIRT], [19, 15 + b, 2, 2, SQUIRT], [21, 18 + b, 2, 2, SQUIRT]);
  }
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
    app.renderer.preloadPalette('jm');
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
