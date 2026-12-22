// 화면과 상관없는 순수 함수. 브라우저와 node 테스트 양쪽에서 쓴다.
(function (root) {
  'use strict';

  const DIAG = Math.SQRT1_2;

  // 이동 입력을 길이 1 이하로 맞춘다. 키보드 대각선(1,1)도 직선과 같은 속도가 된다.
  function normalizeMove(x, y) {
    const len = Math.hypot(x, y);
    if (len === 0) return { x: 0, y: 0 };
    if (len <= 1) return { x, y };
    return { x: x / len, y: y / len };
  }

  // 스틱 입력을 8방향 단위 벡터로 맞춘다. 데드존 안이면 null.
  function snap8(x, y, deadzone) {
    const len = Math.hypot(x, y);
    if (len === 0 || len < (deadzone || 0)) return null;
    const step = Math.PI / 4;
    const idx = ((Math.round(Math.atan2(y, x) / step) % 8) + 8) % 8;
    const table = [
      [1, 0], [DIAG, DIAG], [0, 1], [-DIAG, DIAG],
      [-1, 0], [-DIAG, -DIAG], [0, -1], [DIAG, -DIAG]
    ];
    return { x: table[idx][0], y: table[idx][1] };
  }

  // 점(px, py)이 중심(cx, cy)에서 dir 방향 부채꼴(반지름 reach + pad, 각도 arcDeg) 안에 있는지.
  // 4방향 스냅: 더 큰 축 쪽으로. 데드존 안이면 null.
  function snap4(x, y, deadzone) {
    const len = Math.hypot(x, y);
    if (len === 0 || len < (deadzone || 0)) return null;
    if (Math.abs(x) >= Math.abs(y)) return { x: Math.sign(x), y: 0 };
    return { x: 0, y: Math.sign(y) };
  }

  // 속도를 목표 쪽으로 부드럽게 맞춘다 (관성). 입력이 있으면 accel, 없으면 decel.
  function approachVelocity(vx, vy, tx, ty, accel, decel, dt) {
    const k = Math.min(1, ((tx || ty) ? accel : decel) * dt);
    return { x: vx + (tx - vx) * k, y: vy + (ty - vy) * k };
  }

  const Evolution = {
    // 루트의 형태 순서: 시작 형태 + route.forms
    chain(partner, routeName) {
      const route = partner.routes[routeName];
      if (!route) return [partner.start_monster];
      return [partner.start_monster].concat(route.forms);
    },
    // 지금 형태보다 한 단계 위 형태. 없으면 null.
    nextForm(partner, routeName, currentId) {
      const chain = Evolution.chain(partner, routeName);
      const i = chain.indexOf(currentId);
      if (i < 0 || i + 1 >= chain.length) return null;
      return chain[i + 1];
    }
  };

  // ---------- 시드 난수 ----------
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(rng, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // R(x0~x1, y0~y1) 안에 점 n개를 고르게: 칸으로 나눠 칸마다 하나씩, 칸 안에서는 무작위. avoid에서 minD 안쪽 칸은 건너뛴다
  function spreadPoints(rng, R, n, margin, avoid, minD) {
    const x0 = R.x0 + margin, y0 = R.y0 + margin, w = R.x1 - margin - x0, h = R.y1 - margin - y0;
    for (let k = n; ; k++) {
      const cols = Math.max(1, Math.round(Math.sqrt(k * w / h))), rows = Math.ceil(k / cols), pts = [];
      for (let i = 0; i < cols * rows; i++) {
        const x = x0 + (i % cols + 0.2 + rng() * 0.6) * w / cols, y = y0 + (Math.floor(i / cols) + 0.2 + rng() * 0.6) * h / rows;
        if (!avoid || k > n * 8 || Math.hypot(x - avoid.x, y - avoid.y) >= minD) pts.push({ x, y });
      }
      if (pts.length >= n) return shuffle(rng, pts).slice(0, n);
    }
  }

  // ---------- 지도 ----------
  const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

  const DungeonGenerator = {
    // 작은 방(보물 · 이벤트 · 저주 · 룰렛 · 비밀)을 무작위 차례로 고르게 흩는다: 빈 줄 사이마다 작은 방 줄이 거의 같은 수로 들어간다.
    // 시작 · 보스 줄에는 없고, 상점은 늘 보스 직전 줄. 왼쪽 · 오른쪽은 원래 자리대로
    spreadSides(rows, rng) {
      const body = rows.slice(1, -1), sides = [];
      for (const r of body) for (const x of [0, 2]) if (r[x] !== '.' && r[x] !== '$') sides.push([r[x], x]);
      shuffle(rng, sides).push(['$', 2]);
      const groups = body.length - sides.length + 1, n = sides.length;
      const sizes = shuffle(rng, Array.from({ length: groups }, (_, i) => Math.floor(n / groups) + (i < n % groups ? 1 : 0)));
      const order = sizes.flatMap((k, i) => [...(i ? [null] : []), ...sides.splice(0, k)]);
      return [rows[0], ...body.map((r, i) => { const s = order[i]; return (s && s[1] === 0 ? s[0] : '.') + r[1] + (s && s[1] === 2 ? s[0] : '.'); }), rows[rows.length - 1]];
    },
    // 정해진 지도: 글자 줄 배열. S 시작 · 1~9 일반(웨이브 번호) · B 보스 · T 보물 · $ 상점 · E 이벤트 · C 저주 · ? 비밀 · . 빈칸
    // 옆 칸끼리 문으로 이어진다(비밀 방과 보스 방은 잇지 않는다).
    fromLayout(rows, seed, noBoss) { // noBoss: 보스 방이 없는 지도(연습)
      const H = rows.length, W = Math.max(...rows.map(r => r.length));
      const TYPE = { S: 'start', B: 'boss', T: 'treasure', $: 'shop', E: 'event', C: 'curse', '?': 'secret', R: 'roulette' };
      const rooms = [], at = {};
      rows.forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch === '.' || ch === ' ') return;
        const num = /[1-9]/.test(ch);
        const r = { id: rooms.length, x, y, type: num ? 'normal' : TYPE[ch], doors: {}, wave: num ? Number(ch) - 1 : null };
        if (!r.type) throw new Error('지도 글자 오류: ' + ch);
        at[y * W + x] = r; rooms.push(r);
      }));
      for (const r of rooms) {
        for (const d of Object.keys(DIRS)) {
          const nx = r.x + DIRS[d][0], ny = r.y + DIRS[d][1];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const n = at[ny * W + nx];
          if (!n) continue;
          if ((r.type === 'secret' && n.type === 'boss') || (r.type === 'boss' && n.type === 'secret')) continue;
          if (![r, n].some(q => ['start', 'normal', 'boss'].includes(q.type))) continue; // 좌우의 작은 방끼리는 잇지 않는다
          r.doors[d] = n.id;
        }
      }
      const start = rooms.find(r => r.type === 'start');
      if (!start || (!noBoss && !rooms.some(r => r.type === 'boss'))) throw new Error('지도에 시작(S) · 보스(B)가 필요합니다');
      start.dist = 0;
      const bfs = [start];
      while (bfs.length) {
        const r = bfs.shift();
        for (const to of Object.values(r.doors)) if (rooms[to].dist == null && rooms[to].type !== 'secret') { rooms[to].dist = r.dist + 1; bfs.push(rooms[to]); }
      }
      return { seed, grid_w: W, grid_h: H, start: start.id, rooms, fixed: true };
    }
  };

  // ---------- 런 진화 판정 ----------
  // 지금 형태에서 갈 수 있는 다음 형태 후보. 같은 형태로 가는 루트가 여럿이면 하나로 합친다.
  // 정규 루트는 조건 없이 늘 열려 있다. 변이·폭주만 태그 조건을 본다.
  const EvolutionResolver = {
    resolve(partner, currentId, tags) {
      const byForm = new Map();
      for (const [routeName, route] of Object.entries(partner.routes)) {
        const chain = [partner.start_monster].concat(route.forms);
        const i = chain.indexOf(currentId);
        if (i < 0 || i + 1 >= chain.length) continue;
        const formId = chain[i + 1];
        const always = routeName === 'normal';
        const missingTags = always ? [] : Object.entries(route.tags || {})
          .filter(([t, n]) => (tags[t] || 0) < n)
          .map(([t, n]) => ({ tag: t, need: n, have: tags[t] || 0 }));
        const ok = missingTags.length === 0;
        const entry = { route: routeName, ok, missingTags };
        if (!byForm.has(formId)) byForm.set(formId, { formId, route: null, available: false, reasons: [] });
        const c = byForm.get(formId);
        c.reasons.push(entry);
        if (ok && !c.available) { c.available = true; c.route = routeName; }
      }
      const list = [...byForm.values()];
      for (const c of list) if (!c.route) c.route = c.reasons[0].route;
      return list;
    }
  };

  // ---------- 아이템 ----------
  function itemMods(itemIds, itemDefs) {
    const mods = { attack: 1, fire_rate: 1, speed: 1, range: 1, invuln_add: 0,
      pierce: 0, bond: 1, melee: 1, move_cd: 1, clippy_need: 1, headband: null };
    for (const id of itemIds) {
      const def = itemDefs[id];
      if (!def) continue;
      for (const ef of def.effects) {
        if (ef.type === 'stat') mods[ef.stat] *= ef.mult;
        else if (ef.type === 'invuln') mods.invuln_add += ef.add;
        else if (ef.type === 'pierce') mods.pierce += ef.add;
        else if (ef.type === 'headband') mods.headband = ef.gimmick; // 머리띠: 대시 기믹(나중 것이 이긴다)
        else if (ef.type in mods && ef.mult) mods[ef.type] *= ef.mult;
      }
    }
    return mods;
  }
  function itemTags(itemIds, itemDefs) {
    const tags = {};
    for (const id of itemIds) for (const t of (itemDefs[id] && itemDefs[id].tags) || []) tags[t] = (tags[t] || 0) + 1;
    return tags;
  }

  // 용량(MB): 형태의 강함을 한 숫자로. 단계 기본값 × 공격 × 연사 × (이동+사거리)/2, 아이템 배율 포함.
  function dataCapacity(form, mods, cfg) {
    const m = mods || {};
    const s = k => form.stats[k] * (m[k] || 1);
    const base = cfg.stage_base[String(form.stage)] || 1;
    return Math.max(1, Math.round(base * s('attack') / 100 * s('fire_rate') / 100 * (s('speed') + s('range')) / 200));
  }

  // ---------- 재화 · 상점 ----------
  // 가중치(w)로 하나 뽑기
  function pickWeighted(rng, list) {
    const total = list.reduce((s, x) => s + (x.w || 0), 0);
    let r = rng() * total;
    for (const x of list) { r -= x.w || 0; if (r < 0) return x; }
    return list[list.length - 1];
  }
  function priceOf(base, discount) { return Math.max(1, Math.round(base * (1 - (discount || 0)))); }
  // 런 지갑에서 cost({bits, keys, hp})를 낼 수 있는지. hp는 0이 되면 안 되므로 cost보다 많아야 한다.
  function canPay(wallet, cost) {
    const c = cost || {};
    return (wallet.bits || 0) >= (c.bits || 0) && (wallet.keys || 0) >= (c.keys || 0) && (wallet.hp || 0) > (c.hp || 0);
  }

  // ---------- 메타 저장 (작업실) ----------
  // 저장 형태: { codes:{계열:n}, fragments, upgrades:{id:레벨}, dex:{enemies:{id:n}, forms:{id:true}}, runs, clears, clearsBy:{'월드:난이도':n}, options, sound:{sfx · bgm:{on, vol 0~10}}, last, checkpoint }
  const Meta = {
    newSave() {
      return { codes: {}, fragments: 0, upgrades: {}, dex: { enemies: {}, forms: {} }, runs: 0, clears: 0,
        clearsBy: {}, options: {}, sound: { sfx: { on: true, vol: 10 }, bgm: { on: true, vol: 10 } }, last: { partner: null, world: 0, difficulty: 'normal' } };
    },
    // 예전 저장이나 깨진 값도 받아서 빠진 칸을 채운다
    normalize(raw) {
      const s = Meta.newSave();
      if (!raw || typeof raw !== 'object') return s;
      const num = v => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0);
      for (const [k, v] of Object.entries(raw.codes || {})) s.codes[k] = num(v);
      s.fragments = num(raw.fragments);
      for (const [k, v] of Object.entries(raw.upgrades || {})) s.upgrades[k] = num(v);
      if (s.upgrades.start_hp) s.fragments += s.upgrades.start_hp > 1 ? 35 : 10; // 없어진 강화(최대 체력): 쓴 조각을 돌려준다
      delete s.upgrades.start_hp;
      const dex = raw.dex || {};
      for (const [k, v] of Object.entries(dex.enemies || {})) s.dex.enemies[k] = num(v);
      for (const k of Object.keys(dex.forms || {})) s.dex.forms[k] = true;
      s.runs = num(raw.runs); s.clears = num(raw.clears);
      for (const [k, v] of Object.entries(raw.clearsBy || {})) s.clearsBy[k] = num(v);
      if (s.clears > 0 && !Object.keys(s.clearsBy).length) s.clearsBy['0:normal'] = s.clears; // 3단계 저장
      for (const [k, v] of Object.entries(raw.options || {})) s.options[k] = !!v;
      for (const k of ['sfx', 'bgm']) {
        const r = (raw.sound || {})[k];
        if (r) s.sound[k] = { on: r.on !== false, vol: typeof r.vol === 'number' && isFinite(r.vol) ? Math.max(0, Math.min(10, Math.round(r.vol))) : 10 };
      }
      const last = raw.last || {};
      if (typeof last.partner === 'string') s.last.partner = last.partner;
      if (typeof last.world === 'number') s.last.world = last.world;
      if (typeof last.difficulty === 'string') s.last.difficulty = last.difficulty;
      s.last.floor = num(last.floor);
      // 중간 저장(Ctrl+S): 그 층 처음부터 다시 시작할 수 있게 남겨 둔 런 상태
      const cp = raw.checkpoint;
      if (cp && typeof cp === 'object' && typeof cp.floorIndex === 'number' && typeof cp.world === 'number' && typeof cp.form === 'string') {
        s.checkpoint = JSON.parse(JSON.stringify(cp));
      }
      return s;
    },
    // 런 결과: { floorsCleared, bossesKilled, clear, codes, kills:{적id:n}, forms:[id], fragmentsBonus }
    // fragmentMult: 난이도 배율. 이벤트 보너스는 배율 밖.
    fragmentsFor(result, cfg) {
      const base = (result.floorsCleared || 0) * cfg.per_floor + (result.bossesKilled || 0) * cfg.per_boss +
        (result.clear ? cfg.clear_bonus : 0);
      return Math.round(base * (result.fragmentMult || 1)) + (result.fragmentsBonus || 0);
    },
    // 원본은 그대로 두고 새 저장을 돌려준다. 소스 코드는 쓰러져도 모두 남는다.
    commitRun(save, result, cfg) {
      const s = Meta.normalize(JSON.parse(JSON.stringify(save)));
      for (const [k, n] of Object.entries(result.codes || {})) s.codes[k] = (s.codes[k] || 0) + n;
      for (const [k, n] of Object.entries(result.kills || {})) s.dex.enemies[k] = (s.dex.enemies[k] || 0) + n;
      for (const f of result.forms || []) s.dex.forms[f] = true;
      const got = Meta.fragmentsFor(result, cfg);
      s.fragments += got;
      s.runs += 1;
      if (result.clear) {
        s.clears += 1;
        const key = `${result.world || 0}:${result.difficulty || 'normal'}`;
        s.clearsBy[key] = (s.clearsBy[key] || 0) + 1;
      }
      return { save: s, fragments: got };
    },
    level(save, id) { return save.upgrades[id] || 0; },
    nextCost(save, up) { const lv = Meta.level(save, up.id); return lv < up.costs.length ? up.costs[lv] : null; },
    buy(save, up) {
      const cost = Meta.nextCost(save, up);
      if (cost == null || save.fragments < cost) return { ok: false, save };
      const s = Meta.normalize(JSON.parse(JSON.stringify(save)));
      s.fragments -= cost;
      s.upgrades[up.id] = Meta.level(s, up.id) + 1;
      return { ok: true, save: s };
    },
    // 런 시작에 붙는 영구 강화 효과
    bonuses(save, upgrades) {
      const b = { shop_discount: 0, start_bits: 0 };
      for (const up of upgrades) if (up.id in b) b[up.id] = Meta.level(save, up.id) * up.per_level;
      return b;
    },
    // 이어하기로 두 번째 끝난 판: 먼저 받은 것(paid)을 뺀 나머지만 준다
    unpaid(earned, paid) {
      const p = paid || {}, left = k => Math.max(0, (earned[k] || 0) - (p[k] || 0)), codes = {};
      for (const [k, n] of Object.entries(earned.codes || {})) if (n > ((p.codes || {})[k] || 0)) codes[k] = n - ((p.codes || {})[k] || 0);
      return { floorsCleared: left('floorsCleared'), bossesKilled: left('bossesKilled'), fragmentsBonus: left('fragmentsBonus'), codes };
    },
    // 지금까지 받은 것 중 가장 많은 값(중간 저장에 적어 둔다)
    paidMax(paid, earned) {
      const p = paid || {}, top = k => Math.max(p[k] || 0, earned[k] || 0), codes = Object.assign({}, p.codes);
      for (const [k, n] of Object.entries(earned.codes || {})) codes[k] = Math.max(codes[k] || 0, n);
      return { floorsCleared: top('floorsCleared'), bossesKilled: top('bossesKilled'), fragmentsBonus: top('fragmentsBonus'), codes };
    },
    // 난이도 해금: { clear_on: 'normal' }은 어느 월드든 그 난이도로 깨면
    difficultyUnlocked(save, diff) {
      const u = diff.unlock;
      return !u || Object.keys(save.clearsBy).some(k => k.split(':')[1] === u.clear_on && save.clearsBy[k] > 0);
    },
    // 오늘 날짜로 정해지는 시드 (데이터 붕괴 난이도)
    dailySeed(date) {
      const d = date || new Date();
      let h = (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) >>> 0;
      h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
      return (h ^ (h >>> 16)) >>> 0;
    }
  };

  // 데이터 파일 형식 점검. 문제 목록을 돌려준다.
  function validateData(data) {
    const errors = [];
    const behaviors = ['charge', 'shooter', 'flyer', 'splitter', 'burrower', 'summoner'];
    const monsterIds = new Set();
    const need = (cond, msg) => { if (!cond) errors.push(msg); };

    (data.monsters || []).forEach(m => {
      need(!monsterIds.has(m.id), `monster id 중복: ${m.id}`);
      monsterIds.add(m.id);
      need([1, 2, 3, 4].includes(m.stage), `${m.id}: stage는 1~4`);
      ['hp', 'speed', 'attack', 'fire_rate', 'range'].forEach(k =>
        need(m.stats && typeof m.stats[k] === 'number', `${m.id}: stats.${k} 없음`));
      need(data.config.shot_patterns[m.shot], `${m.id}: 모르는 shot ${m.shot}`);
      need(m.size === 32 || m.size === 48, `${m.id}: size는 32 또는 48`);
      need(typeof m.sprite === 'string', `${m.id}: sprite 없음`);
    });

    (data.partners || []).forEach(p => {
      need(monsterIds.has(p.start_monster), `${p.id}: start_monster ${p.start_monster} 없음`);
      Object.entries(p.routes || {}).forEach(([name, r]) => {
        let prevStage = (data.monsters.find(m => m.id === p.start_monster) || {}).stage;
        r.forms.forEach(f => {
          const m = data.monsters.find(x => x.id === f);
          need(m, `${p.id}.${name}: 형태 ${f} 없음`);
          if (m) {
            need(m.stage === prevStage + 1, `${p.id}.${name}: ${f} 단계가 한 칸씩 오르지 않음`);
            prevStage = m.stage;
          }
        });
      });
    });

    (data.enemies || []).forEach(e => {
      need(behaviors.includes(e.behavior), `${e.id}: 모르는 behavior ${e.behavior}`);
      need(e.hp > 0, `${e.id}: hp 없음`);
      need(typeof e.code_family === 'string', `${e.id}: code_family 없음`);
      if (e.strike) need(['snipe', 'spin', 'swing'].includes(e.strike.type) && e.strike.range > 0 && e.strike.aim > 0 && (e.strike.type === 'snipe' ? e.strike.speed > 0 : e.strike.time > 0), `${e.id}: strike는 snipe(speed) · spin(time) · swing(time, arc_deg)`);
      if (e.behavior === 'summoner') need((data.enemies || []).some(x => x.id === e.params.child), `${e.id}: 소환할 적 ${e.params.child} 없음`);
    });

    const enemyIds = new Set((data.enemies || []).map(e => e.id));
    const tagIds = Object.keys(data.config.tags || {});
    const itemIds = new Set();
    (data.items || []).forEach(it => {
      need(!itemIds.has(it.id), `item id 중복: ${it.id}`);
      itemIds.add(it.id);
      need(['passive', 'active', 'card', 'consumable'].includes(it.type), `${it.id}: 모르는 type ${it.type}`);
      (it.tags || []).forEach(t => need(tagIds.includes(t), `${it.id}: 모르는 tag ${t}`));
      need(Array.isArray(it.effects) && it.effects.length > 0, `${it.id}: effects 없음`);
      (it.effects || []).forEach(ef => need(['stat', 'heal', 'invuln', 'pierce', 'bond', 'melee', 'move_cd',
        'clippy_need', 'bits', 'buff', 'headband'].includes(ef.type), `${it.id}: 모르는 effect ${ef.type}`));
    });
    (data.partners || []).forEach(p => Object.values(p.routes).forEach(r =>
      Object.keys(r.tags || {}).forEach(t => need(tagIds.includes(t), `${p.id}: 루트 태그 ${t} 없음`))));
    const bossIds = new Set();
    (data.bosses || []).forEach(b => {
      bossIds.add(b.id);
      need(b.hp > 0, `${b.id}: hp 없음`);
      need(b.phases && b.phases.length > 0, `${b.id}: phases 없음`);
      if (b.move) need((b.move.type === 'scamper' && b.move.speed > 0 && b.move.dash > 0) || (b.move.type === 'keep_away' && b.move.near > 0 && b.move.far > b.move.near)
        || (b.move.type === 'flap' && b.move.speed > 0 && b.move.height > 0 && b.move.leg > 0 && b.move.near > 0 && b.move.far > b.move.near),
        `${b.id}: move는 scamper(speed · dash) · keep_away(near < far) · flap(speed · height · leg, near < far)`);
      if (b.spawn_every) need(enemyIds.has(b.spawn_every.enemy) && b.spawn_every.every > 0, `${b.id}: spawn_every에 있는 적 enemy · 0보다 큰 every 필요`);
      (b.phases || []).forEach((ph, i) => {
        need(ph.patterns && ph.patterns.length > 0, `${b.id} 페이즈 ${i}: patterns 없음`);
        if (i > 0) need(ph.hp_from < b.phases[i - 1].hp_from, `${b.id} 페이즈 ${i}: hp_from이 줄어들지 않음`);
        (ph.patterns || []).forEach(pt => {
          need(['aimed_spread', 'ring', 'charge', 'summon', 'slam', 'bounce_ring', 'stack', 'seek', 'shock', 'rewind', 'pounce', 'ink_stream', 'ink_lob', 'ink_cloud'].includes(pt.type), `${b.id}: 모르는 패턴 ${pt.type}`);
          if (pt.type === 'pounce') need(pt.count > 0 && pt.hop > 0 && pt.time > 0 && pt.radius > 0, `${b.id}: pounce에 count · hop · time · radius 필요`);
          if (pt.type === 'ink_stream') need(pt.count > 0 && pt.speed > 0 && pt.gap > 0, `${b.id}: ink_stream에 count · speed · gap 필요`);
          if (pt.type === 'ink_lob') need(pt.count > 0 && pt.flight > 0 && pt.radius > 0 && pt.pool_time > 0 && pt.slow > 0 && pt.slow < 1, `${b.id}: ink_lob에 count · flight · radius · pool_time · slow(0~1) 필요`);
          if (pt.type === 'ink_cloud') need(pt.time > 0 && pt.clear > 0 && pt.rings > 0, `${b.id}: ink_cloud에 time · clear · rings 필요`);
          if (pt.type === 'summon') need(enemyIds.has(pt.enemy), `${b.id}: 소환 적 ${pt.enemy} 없음`);
        });
      });
    });
    (data.worlds || []).forEach(w => (w.floors || []).forEach((f, i) => {
      (f.enemies || []).forEach(id => need(enemyIds.has(id), `${w.name} ${i + 1}층: 적 ${id} 없음`));
      need(bossIds.has(f.boss), `${w.name} ${i + 1}층: 보스 ${f.boss} 없음`);
    }));

    (data.events || []).forEach(ev => {
      need(ev.options && ev.options.length > 0, `이벤트 ${ev.id}: options 없음`);
      (ev.options || []).forEach((o, i) => {
        need(o.outcomes && o.outcomes.length > 0, `이벤트 ${ev.id} 선택 ${i}: outcomes 없음`);
        Object.keys(o.cost || {}).forEach(k => need(['bits', 'keys', 'hp'].includes(k), `이벤트 ${ev.id}: 모르는 cost ${k}`));
        (o.outcomes || []).forEach(oc => Object.keys(oc.give || {}).forEach(k =>
          need(['bits', 'heal', 'keys', 'item', 'fragments'].includes(k), `이벤트 ${ev.id}: 모르는 give ${k}`)));
      });
    });
    if (data.hub) (data.hub.upgrades || []).forEach(up => {
      need(['shop_discount', 'start_bits'].includes(up.id), `강화 ${up.id}: 모르는 id`);
      need(Array.isArray(up.costs) && up.costs.length > 0, `강화 ${up.id}: costs 없음`);
    });

    return errors;
  }

  // 보는 방향 → 5방향 시트의 칸(0 앞 · 1 앞옆 · 2 옆 · 3 뒤옆 · 4 뒤)과 좌우 뒤집기. 화면은 y가 아래로 큰 좌표.
  function spriteFrame(dx, dy) {
    if (!dx && !dy) return { frame: 0, flip: false };
    const oct = Math.round(Math.atan2(Math.abs(dx), dy) / (Math.PI / 4)); // 0 아래 … 4 위
    return { frame: Math.max(0, Math.min(4, oct)), flip: dx < 0 && oct > 0 && oct < 4 };
  }

  // 만화 쪽 나누기: 네모(R)를 크기가 다른 컷 여러 개로 자른다. 컷 사이 흰 틈(gutter)이 벽(walls)이고, 맞닿은 컷끼리는 지나갈 틈(gaps)이 있다.
  // 문(네 변 가운데)과 방 한가운데는 벽이 지나지 않는다.
  function comicPage(rng, R, O, count) {
    const g = O.thick, cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, need = O.gap + 12;
    for (let tries = 0; tries < 200; tries++) {
      const panels = [{ x0: R.x0, y0: R.y0, x1: R.x1, y1: R.y1 }], splits = [];
      for (let k = 0; k < 60 && panels.length < count; k++) {
        panels.sort((a, b) => (b.x1 - b.x0) * (b.y1 - b.y0) - (a.x1 - a.x0) * (a.y1 - a.y0));
        const i = Math.min(panels.length - 1, Math.floor(rng() * 2)), P = panels[i], w = P.x1 - P.x0, h = P.y1 - P.y0;
        const vert = rng() < (w > h ? 0.75 : 0.3), len = vert ? w : h, min = vert ? O.min_w : O.min_h;
        if (len < min * 2 + g) continue;
        const at = Math.round((vert ? P.x0 : P.y0) + min + g / 2 + rng() * (len - min * 2 - g));
        if (Math.abs(at - (vert ? cx : cy)) < O.clear) continue;
        splits.push(vert ? { vert, at, a: P.y0, b: P.y1 } : { vert, at, a: P.x0, b: P.x1 });
        panels.splice(i, 1, ...(vert ? [{ ...P, x1: at - g / 2 }, { ...P, x0: at + g / 2 }] : [{ ...P, y1: at - g / 2 }, { ...P, y0: at + g / 2 }]));
      }
      if (panels.length < count) continue;
      panels.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0); // 읽는 순서
      const gaps = [], walls = [];
      for (const S of splits) {
        const [lo, hi, p0, p1] = S.vert ? ['x1', 'x0', 'y0', 'y1'] : ['y1', 'y0', 'x0', 'x1'], cut = [];
        panels.forEach((A, i) => panels.forEach((B, j) => {
          if (A[lo] !== S.at - g / 2 || B[hi] !== S.at + g / 2) return;
          const from = Math.max(A[p0], B[p0], S.a), to = Math.min(A[p1], B[p1], S.b);
          if (to - from < need) return;
          const m = Math.round(from + need / 2 + rng() * (to - from - need));
          cut.push(m);
          gaps.push({ a: i, b: j, vert: S.vert, x: S.vert ? S.at : m, y: S.vert ? m : S.at, w: S.vert ? g : O.gap, h: S.vert ? O.gap : g });
        }));
        let p = S.a;
        for (const m of cut.sort((x, y) => x - y).concat(S.b + O.gap / 2)) {
          const q = m - O.gap / 2;
          if (q > p) walls.push(S.vert ? { x: S.at, y: (p + q) / 2, w: g, h: q - p } : { x: (p + q) / 2, y: S.at, w: q - p, h: g });
          p = m + O.gap / 2;
        }
      }
      const page = { panels, gaps, walls };
      if (panels.every((_, i) => i === 0 || comicStep(page, 0, i))) return page;
    }
    return { panels: [{ ...R }], gaps: [], walls: [] };
  }
  // 컷 from에서 컷 to로 가려면 다음에 지날 틈: { gap, next }. 같은 컷이거나 길이 없으면 null
  function comicStep(page, from, to) {
    if (from === to) return null;
    const seen = { [to]: null }, q = [to]; // 목적지에서 거꾸로 넓혀 온다
    while (q.length) {
      const c = q.shift();
      for (const G of page.gaps) {
        const o = G.a === c ? G.b : G.b === c ? G.a : -1;
        if (o < 0 || o in seen) continue;
        seen[o] = { gap: G, next: c };
        if (o === from) return seen[o];
        q.push(o);
      }
    }
    return null;
  }
  // 점이 있는(틈이면 가장 가까운) 컷 번호
  function comicPanelAt(page, x, y) {
    let best = 0, bd = Infinity;
    page.panels.forEach((P, i) => {
      const d = Math.hypot(Math.max(P.x0 - x, 0, x - P.x1), Math.max(P.y0 - y, 0, y - P.y1));
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  const Core = {
    comicPage, comicStep, comicPanelAt,
    normalizeMove, snap8, snap4, approachVelocity, spreadPoints, Evolution,
    mulberry32, shuffle, DIRS, OPPOSITE, DungeonGenerator, EvolutionResolver, itemMods, itemTags, dataCapacity,
    pickWeighted, priceOf, canPay, Meta, validateData, spriteFrame
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(this);
