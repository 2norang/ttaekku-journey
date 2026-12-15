// @ts-check
// 땍꾸는 마감중 택청자 10명: 바다 · 목버드 · 고그 · 감자깡 · 가량 · 오가 · 우앙국 · 째렁 · 지니 · 나체, 24 px enemy sprites drawn with
// the figure kit (form tones in albedo, one outline, key from the upper left) after assets/ref/fans_clean.webp.
// One row of 10 cells, 32 px apart, on a flat grey key; cut with cut_fans.py. Rest space: u = screen x (front view
// drawn flat), v up, (0, 0) between the feet. 오가 is the same build as managers.js.
import { createApp, setFrame, withUrlEnv, bakeScene, Z, rampFrom, buildPalette, registerPalette, sheetEnv,
  makeStyle, createFigure } from './engine/pixelcore.js';

const FRAME = { width: 320, height: 48 };
setFrame(FRAME.width, FRAME.height);
const W = FRAME.width, H = FRAME.height, FLOOR = 40;
const KEY = /** @type {[number, number]} */ ([-0.55, -0.83]);
const OUT = 0x16121a;

const R = (/** @type {number[]} */ c, n = 5) => rampFrom(c, n);
const GLASS = R([0x3a78b8, 0x68a8e0, 0x98ccf4, 0xc8e8fc, 0xf4fbff]);
const WATER = R([0x0e3a7a, 0x1c5cb0, 0x3a8ae0, 0x6ab8f4, 0xb8e4ff]);
const GHOST = R([0x9a8a90, 0xc8bcc0, 0xece4e4, 0xfaf6f4, 0xffffff]);
const FLOWER = R([0xa83c68, 0xe0709c, 0xf4a0c0, 0xfcd0e0]);
const BIRD = R([0x4a3a3a, 0x6e5a56, 0x96807a, 0xb8a49c, 0xd8c8c0]);
const WING = R([0x8a6a84, 0xb89ab0, 0xdcc4d6, 0xf4e4ee]);
const SCARF = R([0x9a3a8a, 0xd060b8, 0xf090d8, 0xfcc0ec]);
const VIOLET = R([0x3c1c5c, 0x6a34a0, 0x9a58cc, 0xc890ec]);
const SKIN = R([0x7a4a34, 0xb07856, 0xe0aa84, 0xf4cca8, 0xffe8d0]);
const NAVY = R([0x1c2438, 0x2c3a56, 0x44587a, 0x6a80a0, 0x9cb0c8]);
const PANTS = R([0x101218, 0x1e2230, 0x30364a, 0x4a5268]);
const ASH = R([0x2c363e, 0x4a5864, 0x74848e, 0x9cb0b8, 0xc8dade]);
const DRESS = R([0x141218, 0x24202a, 0x3a3440, 0x56505c]);
const HAIR = R([0x060608, 0x141418, 0x26262c, 0x3c3c44]);
const SHIRT = R([0x9a9aa4, 0xc8c8d0, 0xe8e8ec, 0xfafafa]);
const ZOMB = R([0x1c4a6a, 0x2c6e98, 0x4c98c4, 0x7cc0e4, 0xb4e0f4]);
const BROWN = R([0x2c1c12, 0x4e3424, 0x74503a, 0x9a7458]);
const JACKET = R([0x1a2e5a, 0x2a4a86, 0x3e68b0, 0x6290d0]);
const IRON = R([0x2a2a32, 0x4a4a56, 0x76768a, 0xa4a4b4]);
const TEE = R([0x8a3c10, 0xc8641c, 0xf0903a, 0xfab86a, 0xffdca0]);
const PURPLE = R([0x241c40, 0x3a2e64, 0x56488e, 0x7a6cb4]);
const GBROWN = R([0x2a2420, 0x4a403a, 0x6e625a, 0x948a80]);
const LIME = R([0x1e3a0c, 0x3a6a16, 0x5c9a22, 0x84c832, 0xb0e85a, 0xe0fca0], 6);
const EYE = R([0x3ab890, 0x7cf0c8], 2);
const BOOT = R([0x101a0c, 0x22321a, 0x3a4e2c, 0x58704a]);
const CROC = R([0x0c4a1a, 0x16782a, 0x28b040, 0x5ad66a, 0x9cf0a0]);
const MARK = R([0x0a080c, 0xffffff, 0xf08aa0, 0xfacc15, 0xe23a3a, 0x7a1a20], 6);
const KEYC = R([0x8c8c8c, 0x8c8c8c], 2);
registerPalette('fans', buildPalette({ ramps: [GLASS, WATER, GHOST, FLOWER, BIRD, WING, SCARF, VIOLET, SKIN, NAVY, PANTS, ASH, DRESS,
  HAIR, SHIRT, ZOMB, BROWN, JACKET, IRON, TEE, PURPLE, GBROWN, LIME, EYE, BOOT, CROC, MARK, KEYC] }));
const ENV = withUrlEnv({ palette: 'fans', ...sheetEnv({ key: KEY }) });

const S_FIG = makeStyle({ z: Z.ACTOR, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const S_MARK = makeStyle({ z: Z.ACTOR - 0.004, occ: 0, emis: 0, emisGI: null, outline: null, shade: 'flat' });
const INK = MARK[0], WHITE = MARK[1], PINK = MARK[2], GOLD = MARK[3], RED = MARK[4], MOUTH = MARK[5];
const MINT = EYE[1];
const A = new Float64Array(2);
const fig = (/** @type {any} */ parts) => createFigure({ size: [40, 40], outline: OUT, light: KEY, parts });

/** @typedef {{ fig: any, marks: Array<[number, number, number, number, number]> }} Built */

// ── 바다: a glossy glass ball with the sea inside (a wavy line), two side-glancing eyes, four thin legs
const bada = fig({ legs: { ramp: HAIR, dim: 1 }, ball: { ramp: GLASS }, sea: { ramp: WATER } });
const SEA_U = /** @type {number[]} */ ([]), SEA_V = /** @type {number[]} */ ([]);
for (let i = 0; i <= 8; i++) { const u = -9 + i * 2.25; SEA_U.push(u); SEA_V.push(13 + (i & 1 ? 0.8 : -0.4)); }
for (let i = 1; i < 12; i++) { const a = Math.PI * i / 12; SEA_U.push(9.5 * Math.cos(a)); SEA_V.push(12 - 9 * Math.sin(a)); }
function buildBada() {
  const f = bada, P = f.part;
  f.begin({ turn: 1 });
  f.capsule(-5, 5, -8, 0, 0.7, 0.7, P.legs); f.capsule(5, 5, 8, 0, 0.7, 0.7, P.legs);
  f.capsule(-2, 4, -3, 0, 0.7, 0.7, P.legs); f.capsule(2, 4, 3, 0, 0.7, 0.7, P.legs);
  f.ellipse(0, 12, 9.5, 9, P.ball);
  f.poly(SEA_U, SEA_V, SEA_U.length, P.sea);
  f.finish();
  return { fig: f, marks: /** @type {Built['marks']} */ ([[1, 13, 1, 3, INK], [5, 13, 1, 3, INK],
    [-6, 18, 2, 2, WHITE], [-3, 20, 1, 1, WHITE]]) };
}

// ── 목버드: a round mauve-brown bird, pink headscarf, violet hair down the side, yellow beak, wings out
const mokbird = fig({ wings: { ramp: WING, dim: 1 }, body: { ramp: BIRD }, hair: { ramp: VIOLET }, scarf: { ramp: SCARF } });
function buildMokbird() {
  const f = mokbird, P = f.part;
  f.begin({ turn: 1 });
  f.ellipse(-8.5, 11, 3.2, 2.6, P.wings, 0.3); f.ellipse(8.5, 11, 3.2, 2.6, P.wings, -0.3);
  f.ellipse(0, 10, 8, 8.5, P.body);
  f.capsule(6, 15, 7, 6, 2, 1.6, P.hair); f.capsule(-6, 14, -6.5, 10, 1.5, 1.2, P.hair);
  f.ellipse(0, 16.5, 8, 4, P.scarf); f.ellipse(8, 18.5, 1.6, 1.3, P.scarf);
  f.finish();
  return { fig: f, marks: /** @type {Built['marks']} */ ([[-4, 12, 1, 2, INK], [2, 12, 1, 2, INK],
    [-2, 9, 3, 2, GOLD], [-1, 8, 1, 1, MOUTH], [-6, 10, 2, 1, PINK], [3, 10, 2, 1, PINK],
    [-3, 1, 1, 2, GOLD], [2, 1, 1, 2, GOLD]]) };
}

// ── 고그: a bald old man, a few hairs, round glasses, a navy sweater over a round belly
const gog = fig({ legs: { ramp: PANTS, dim: 1 }, armFar: { ramp: NAVY, dim: 1 }, body: { ramp: NAVY }, head: { ramp: SKIN }, armNear: { ramp: NAVY } });
function buildGog() {
  const f = gog, P = f.part;
  f.begin({ turn: 1 });
  f.capsule(-3, 5, -3, 1, 1.8, 1.8, P.legs); f.capsule(3, 5, 3, 1, 1.8, 1.8, P.legs);
  f.capsule(-5, 11, -7, 6, 1.6, 1.4, P.armFar);
  f.ellipse(0, 8.5, 6.5, 5.5, P.body);
  f.ellipse(0, 16, 6.5, 6, P.head);
  f.capsule(5, 11, 7, 6, 1.6, 1.4, P.armNear);
  f.finish();
  const ring = (/** @type {number} */ u) => [[u, 17, 4, 1, INK], [u, 14, 4, 1, INK], [u, 16, 1, 2, INK], [u + 3, 16, 1, 2, INK], [u + 1, 15, 1, 1, INK]];
  return { fig: f, marks: /** @type {Built['marks']} */ ([...ring(-5), ...ring(1), [-1, 16, 2, 1, INK],
    [0, 23, 1, 1, INK], [1, 22, 1, 1, INK], [-6, 13, 1, 1, PINK], [5, 13, 1, 1, PINK], [-1, 12, 2, 1, SKIN[1]]]) };
}

// ── 감자깡: face down, fallen flat: purple trousers, orange tee, an arm flung out, grey-brown hair with a bun
const gamja = fig({ legs: { ramp: PURPLE }, body: { ramp: TEE }, arm: { ramp: SKIN }, head: { ramp: GBROWN } });
function buildGamja() {
  const f = gamja, P = f.part;
  f.begin({ turn: 1 });
  f.capsule(-8.5, 3, -4, 3.5, 2.5, 2.8, P.legs);
  f.capsule(-4, 4, 3.5, 4, 3.6, 3.8, P.body);
  f.capsule(3, 7, 10, 2, 1.3, 1.2, P.arm);
  f.ellipse(7, 5.5, 4.3, 4.2, P.head); f.ellipse(5.5, 10, 1.8, 1.6, P.head);
  f.finish();
  return { fig: f, marks: /** @type {Built['marks']} */ ([[9, 4, 2, 2, SKIN[2]], [10, 3, 1, 1, RED], [-10, 2, 2, 2, PANTS[2]], [-1, 7, 3, 1, TEE[1]], [8, 9, 1, 1, GBROWN[0]]]) };
}

// ── 가량: grey-blue long hair with bangs, a black dress, small and quiet
const garyang = fig({ hairBack: { ramp: ASH }, legs: { ramp: DRESS, dim: 1 }, dress: { ramp: DRESS }, head: { ramp: SKIN }, hairFront: { ramp: ASH, join: 'hairBack' } });
function buildGaryang() {
  const f = garyang, P = f.part;
  f.begin({ turn: 1 });
  f.ellipse(0, 14, 8, 7.5, P.hairBack); f.capsule(-6.5, 14, -7, 5, 2.4, 2, P.hairBack); f.capsule(6.5, 14, 7, 5, 2.4, 2, P.hairBack);
  f.capsule(-2, 3, -2, 1, 1.2, 1.2, P.legs); f.capsule(2, 3, 2, 1, 1.2, 1.2, P.legs);
  f.poly([-3.5, 3.5, 6, -6], [10, 10, 2.5, 2.5], 4, P.dress);
  f.ellipse(0, 14, 5.5, 5, P.head);
  f.ellipse(0, 18.5, 6.5, 3, P.hairFront); f.capsule(-5, 17, -5.5, 13, 1.5, 1.2, P.hairFront);
  f.finish();
  return { fig: f, marks: /** @type {Built['marks']} */ ([[-3, 15, 1, 2, INK], [2, 15, 1, 2, INK],
    [-5, 13, 2, 1, PINK], [3, 13, 2, 1, PINK], [0, 12, 1, 1, SKIN[1]]]) };
}

// ── 오가: an upright green crocodile, black sunglasses, long toothy snout, a spiky darker back, a short tail
const oga = fig({ tail: { ramp: CROC, dim: 1 }, legs: { ramp: CROC, dim: 1 }, body: { ramp: CROC }, head: { ramp: CROC }, snout: { ramp: CROC, join: 'head' } });
function buildOga() {
  const f = oga, P = f.part;
  f.begin({ turn: 1 });
  f.capsule(-4, 5, -10, 2, 2.6, 1.2, P.tail);
  f.capsule(-3, 4, -3, 1, 1.8, 1.8, P.legs); f.capsule(3, 4, 3, 1, 1.8, 1.8, P.legs);
  f.ellipse(0, 10, 6.5, 7, P.body);
  f.ellipse(-1, 18, 6.5, 4.8, P.head);
  f.capsule(1, 16.5, 9.5, 16.5, 3, 2.4, P.snout);
  f.finish();
  return { fig: f, marks: /** @type {Built['marks']} */ ([[-5, 20, 5, 2, INK], [1, 20, 5, 2, INK], [0, 20, 1, 1, INK],
    [-4, 20, 1, 1, WHITE], [2, 20, 1, 1, WHITE], [3, 16, 1, 1, WHITE], [6, 16, 1, 1, WHITE], [9, 16, 1, 1, WHITE],
    [3, 15, 9, 1, CROC[0]], [-7, 18, 1, 2, CROC[0]], [-8, 14, 1, 2, CROC[0]], [-7, 10, 1, 2, CROC[0]], [-2, 9, 4, 1, CROC[4]]]) };
}

// ── 우앙국: spiky black hair, a phone held to the ear, white shirt, thin black tie, black trousers
const wangguk = fig({ legs: { ramp: PANTS, dim: 1 }, armFar: { ramp: SHIRT, dim: 1 }, body: { ramp: SHIRT }, head: { ramp: SKIN },
  hair: { ramp: HAIR }, armNear: { ramp: SHIRT }, hand: { ramp: SKIN } });
function buildWangguk() {
  const f = wangguk, P = f.part;
  f.begin({ turn: 1 });
  f.capsule(-2.5, 5, -2.5, 1, 1.8, 1.8, P.legs); f.capsule(2.5, 5, 2.5, 1, 1.8, 1.8, P.legs);
  f.capsule(-5, 11, -6, 6, 1.5, 1.3, P.armFar);
  f.poly([-5, 5, 5, -5], [12, 12, 4.5, 4.5], 4, P.body);
  f.ellipse(0, 16, 6, 5.5, P.head);
  f.poly([-6.5, -6, -4, -2, 0, 2, 4, 6, 7, 6.5, 0], [15, 20, 21, 23.5, 21.5, 23.5, 21, 22, 18, 15, 19], 11, P.hair);
  f.capsule(5, 11, 8, 13, 1.6, 1.4, P.armNear);
  f.ellipse(8, 15, 1.8, 1.8, P.hand);
  f.finish();
  return { fig: f, marks: /** @type {Built['marks']} */ ([[-3, 15, 1, 2, INK], [1, 15, 1, 2, INK], [-5, 13, 2, 1, PINK],
    [7, 19, 2, 4, INK], [0, 11, 1, 6, INK], [-1, 11, 3, 1, INK], [-5, 5, 10, 1, INK], [-1, 12, 2, 1, SKIN[1]]]) };
}

// ── 째렁: blue zombie face, big round white eyes, tongue out, brown mop of hair, blue jacket, a hammer in hand
const jjae = fig({ handle: { ramp: BROWN, dim: 1 }, legs: { ramp: PANTS, dim: 1 }, armFar: { ramp: JACKET, dim: 1 }, body: { ramp: JACKET },
  head: { ramp: ZOMB }, hair: { ramp: BROWN }, armNear: { ramp: JACKET }, hammer: { ramp: IRON } });
function buildJjae() {
  const f = jjae, P = f.part;
  f.begin({ turn: 1 });
  f.capsule(-9, 7, -9, 15, 0.8, 0.8, P.handle);
  f.capsule(-2.5, 5, -2.5, 1, 1.8, 1.8, P.legs); f.capsule(2.5, 5, 2.5, 1, 1.8, 1.8, P.legs);
  f.capsule(5, 11, 7, 6, 1.6, 1.4, P.armFar);
  f.poly([-6, 6, 6, -6], [11.5, 11.5, 4.5, 4.5], 4, P.body);
  f.ellipse(0, 15, 6.5, 5.5, P.head);
  f.ellipse(0, 19.5, 7.5, 3, P.hair); f.capsule(-6, 19, -7, 14, 1.6, 1.2, P.hair); f.capsule(6, 19, 6.5, 15, 1.6, 1.2, P.hair);
  f.capsule(-5, 11, -8, 8, 1.6, 1.4, P.armNear);
  f.ellipse(-9, 16, 2.6, 1.8, P.hammer);
  f.finish();
  const eye = (/** @type {number} */ u) => [[u, 17, 3, 3, WHITE], [u + 1, 16, 1, 1, INK]];
  return { fig: f, marks: /** @type {Built['marks']} */ ([...eye(-4), ...eye(1), [-2, 12, 5, 2, MOUTH], [0, 11, 2, 2, PINK],
    [-1, 10, 3, 6, NAVY[2]]]) };
}

// ── 지니: a soft white ghost-doll, a pink flower on the head, eyes squeezed shut (> <), a little open mouth
const jini = fig({ armFar: { ramp: GHOST, dim: 1 }, body: { ramp: GHOST }, head: { ramp: GHOST }, armNear: { ramp: GHOST }, flower: { ramp: FLOWER } });
function buildJini() {
  const f = jini, P = f.part;
  f.begin({ turn: 1 });
  f.ellipse(6.5, 8, 2, 1.6, P.armFar);
  f.poly([-5, 5, 7, 3, 0, -3, -7], [9, 9, 1, 2, 0.5, 2, 1], 7, P.body);
  f.ellipse(0, 14, 8, 7, P.head);
  f.ellipse(-7, 8, 2, 1.6, P.armNear);
  for (const [du, dv] of [[0, 2], [2, 0], [0, -2], [-2, 0]]) f.ellipse(5 + du, 20 + dv, 1.8, 1.8, P.flower);
  f.finish();
  return { fig: f, marks: /** @type {Built['marks']} */ ([[5, 20, 1, 1, FLOWER[0]],
    [-5, 16, 1, 1, INK], [-4, 15, 1, 1, INK], [-5, 14, 1, 1, INK], [4, 16, 1, 1, INK], [3, 15, 1, 1, INK], [4, 14, 1, 1, INK],
    [-1, 12, 2, 2, MOUTH], [-7, 13, 2, 1, PINK], [5, 13, 2, 1, PINK]]) };
}

// ── 나체: a lime-green angular robot, a square head with a dark visor and a side bolt, a vented chest box,
// jointed arms ending in a clamp, chunky dark boots. Hard metal bands (finish: 'metal').
const nache = fig({ legs: { ramp: BOOT }, armFar: { ramp: LIME, base: 3, dim: 1 }, body: { ramp: LIME, base: 3, finish: 'metal' },
  head: { ramp: LIME, base: 3, finish: 'metal' }, bolt: { ramp: LIME, base: 2, finish: 'metal' }, boots: { ramp: BOOT },
  armNear: { ramp: LIME, base: 3 } });
function buildNache() {
  const f = nache, P = f.part;
  f.begin({ turn: 1 });
  f.capsule(-3, 6, -3, 3, 1, 1, P.legs); f.capsule(3, 6, 3, 3, 1, 1, P.legs);
  f.poly([-6, -1, -1, -6], [0, 0, 3, 3], 4, P.boots); f.poly([1, 6, 6, 1], [0, 0, 3, 3], 4, P.boots);
  f.capsule(-6, 11, -8, 8, 1.6, 1.5, P.armFar); f.capsule(-8, 8, -8.5, 5, 1.5, 1.5, P.armFar);
  f.poly([-5.5, 5.5, 5.5, -5.5], [5, 5, 12.5, 12.5], 4, P.body);
  f.poly([-6.5, 6.5, 6.5, -6.5], [13.5, 13.5, 21.5, 21.5], 4, P.head);
  f.poly([6.5, 8.5, 8.5, 6.5], [15, 15, 19, 19], 4, P.bolt);
  f.capsule(6, 11, 8.5, 9, 1.6, 1.5, P.armNear); f.capsule(8.5, 9, 9.5, 6.5, 1.5, 1.5, P.armNear);
  f.finish();
  return { fig: f, marks: /** @type {Built['marks']} */ ([
    [-5, 19, 10, 3, INK], [-4, 18, 2, 1, MINT], [2, 18, 2, 1, MINT],              // visor + eyes
    [3, 23, 1, 2, BOOT[2]], [2, 24, 2, 1, RED],                                    // antenna
    [-3, 11, 6, 4, LIME[2]],                                                       // chest panel
    [-2, 10, 4, 1, LIME[0]], [-2, 8, 4, 1, LIME[0]],                               // vents
    [7, 18, 1, 1, LIME[5]]]) }; // bolt glint
}

const ORDER = /** @type {Array<[() => Built, string]>} */ ([[buildBada, 'bada'], [buildMokbird, 'mokbird'], [buildGog, 'gog'],
  [buildGamja, 'gamja'], [buildGaryang, 'garyang'], [buildOga, 'oga'], [buildWangguk, 'wangguk'], [buildJjae, 'jjaereong'], [buildJini, 'jini'], [buildNache, 'nache']]);
const CELLS = ORDER.map(([build, name], i) => ({ build, name, x: 16 + i * 32, y: FLOOR }));

/** @param {any} app */
const scene = (app) => ({
  camera: { x: 0, y: 0 },
  enter() {
    const baked = bakeScene({ seed: 1, view: [W, H], size: [W, H], layers: [{ name: 'surface', z: Z.SURFACE, parallax: 1 }],
      stages: [{ name: 'key', paint(ctx) { const P = ctx.layers.surface; P.brush({ z: Z.WALL, occ: 0 }); P.rect(0, 0, W, H, KEYC[0]); } }] });
    app.renderer.setEnvironment(ENV);
    app.renderer.preloadPalette('fans');
    app.setLayers(baked);
  },
  /** @param {any} r */
  render(r) {
    const bt = r.batch;
    for (const c of CELLS) {
      const { fig: f, marks } = c.build();
      bt.style(S_FIG); f.draw(bt, c.x, c.y);
      bt.style(S_MARK);
      for (const [u, v, w, h, col] of marks) { f.at(u, v, A); bt.rect(c.x + Math.round(A[0]), c.y + Math.round(A[1]), w, h, col); }
    }
  },
  time() {},
  inspect: () => ({ warnings: [], cells: CELLS.length }),
  boxes: () => [],
});

await createApp({ canvas: /** @type {HTMLCanvasElement} */ (document.getElementById('view')), ...FRAME, seed: 1,
  scenes: { main: scene }, initial: 'main' });
