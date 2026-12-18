// 화면과 상관없는 순수 함수. 브라우저와 node 테스트 양쪽에서 쓴다.
(function (root) {
  'use strict';

  const DamageCalc = {
    multiplier(attackerAttr, defenderAttr, chart) {
      const row = chart[attackerAttr];
      if (!row || row[defenderAttr] == null) return 1.0;
      return row[defenderAttr];
    },
    compute(attackerAttr, defenderAttr, base, chart) {
      return base * DamageCalc.multiplier(attackerAttr, defenderAttr, chart);
    }
  };

  // 원소 배율: 공격 원소가 상대를 strong에 두면 강함, 상대 원소가 나를 strong에 두면 약함. 빛 ↔ 어둠은 서로 강함.
  const ElementCalc = {
    multiplier(atkEl, defEl, chart) {
      if (!atkEl || !defEl || !chart) return 1.0;
      const st = chart.strong || {};
      if ((st[atkEl] || []).includes(defEl)) return chart.strong_mult;
      if ((st[defEl] || []).includes(atkEl)) return chart.weak_mult;
      return 1.0;
    },
    // 속성 배율 × 원소 배율 (소수 둘째 자리)
    total(atkAttr, defAttr, atkEl, defEl, data) {
      const m = DamageCalc.multiplier(atkAttr, defAttr, data.attribute_chart) * ElementCalc.multiplier(atkEl, defEl, data.element_chart);
      return Math.round(m * 100) / 100;
    }
  };

  const DIAG = Math.SQRT1_2;

  // 이동 입력을 길이 1 이하로 맞춘다. 키보드 대각선(1,1)도 직선과 같은 속도가 된다.
  function normalizeMove(x, y) {
    const len = Math.hypot(x, y);
    if (len === 0) return { x: 0, y: 0 };
    if (len <= 1) return { x, y };
    return { x: x / len, y: y / len };
  }

  // 스틱이나 방향키 입력을 8방향 단위 벡터로 맞춘다. 데드존 안이면 null.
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
  function inArc(cx, cy, dirX, dirY, arcDeg, reach, px, py, pad) {
    const dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy);
    if (d > reach + (pad || 0)) return false;
    if (d === 0) return true;
    const cos = (dx * dirX + dy * dirY) / (d * (Math.hypot(dirX, dirY) || 1));
    return cos >= Math.cos(arcDeg / 2 * Math.PI / 180);
  }

  // 4방향 스냅: 더 큰 축 쪽으로. 데드존 안이면 null.
  function snap4(x, y, deadzone) {
    const len = Math.hypot(x, y);
    if (len === 0 || len < (deadzone || 0)) return null;
    if (Math.abs(x) >= Math.abs(y)) return { x: Math.sign(x), y: 0 };
    return { x: 0, y: Math.sign(y) };
  }

  // 키보드 4방향: 지금 눌려 있는 방향 키 중 가장 나중에 누른 것. order는 누른 순서 배열.
  function lastPressedDir(order) {
    const dirs = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
    for (let i = order.length - 1; i >= 0; i--) if (dirs[order[i]]) return dirs[order[i]];
    return null;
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
  function randInt(rng, a, b) { return a + Math.floor(rng() * (b - a + 1)); }
  function shuffle(rng, arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  // ---------- 던전 생성 ----------
  // 시작 방에서 가지치기로 뻗는다. 새 방은 이웃이 1개뿐일 때만 붙여 지도가 나무 모양이 된다.
  // 보스 방은 가장 먼 막다른 방. 보물·상점·이벤트·저주는 나머지 막다른 방. 비밀 방은 이웃이 많은 빈 칸.
  const DIRS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

  const DungeonGenerator = {
    generate(seed, opt) {
      const rng = mulberry32(seed);
      const W = opt.grid_w, H = opt.grid_h;
      const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
      const key = (x, y) => y * W + x;
      const pick = v => Array.isArray(v) ? randInt(rng, v[0], v[1]) : v;
      const dirNames = Object.keys(DIRS);

      for (let attempt = 0; attempt < opt.max_tries; attempt++) {
        const counts = {};
        for (const k of ['treasure', 'shop', 'event', 'curse', 'secret']) counts[k] = pick(opt.specials[k] || 0);
        const normal = randInt(rng, opt.normal_min, opt.normal_max);
        const deadNeeded = 1 + counts.treasure + counts.shop + counts.event + counts.curse;
        const target = 1 + normal + deadNeeded;

        const occ = new Map();
        const sx = Math.floor(W / 2), sy = Math.floor(H / 2);
        const rooms = [{ x: sx, y: sy }];
        occ.set(key(sx, sy), 0);
        const neighbors = (x, y) => dirNames.reduce((n, d) => {
          const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
          return n + (inb(nx, ny) && occ.has(key(nx, ny)) ? 1 : 0);
        }, 0);

        const queue = [0];
        let guard = 0;
        while (rooms.length < target && guard++ < 2000) {
          if (!queue.length) queue.push(Math.floor(rng() * rooms.length));
          const c = rooms[queue.shift()];
          for (const d of shuffle(rng, dirNames.slice())) {
            if (rooms.length >= target) break;
            const nx = c.x + DIRS[d][0], ny = c.y + DIRS[d][1];
            if (!inb(nx, ny) || occ.has(key(nx, ny))) continue;
            if (neighbors(nx, ny) > 1) continue;
            if (rng() < 0.5) continue;
            occ.set(key(nx, ny), rooms.length);
            rooms.push({ x: nx, y: ny });
            queue.push(rooms.length - 1);
          }
        }
        if (rooms.length < target) continue;

        rooms.forEach((r, i) => { r.id = i; r.type = 'normal'; r.doors = {}; });
        for (const r of rooms) {
          for (const d of dirNames) {
            const nx = r.x + DIRS[d][0], ny = r.y + DIRS[d][1];
            if (inb(nx, ny) && occ.has(key(nx, ny))) r.doors[d] = occ.get(key(nx, ny));
          }
        }
        // 시작 방에서 거리
        rooms[0].dist = 0;
        const bfs = [0];
        while (bfs.length) {
          const r = rooms[bfs.shift()];
          for (const to of Object.values(r.doors)) {
            if (rooms[to].dist == null) { rooms[to].dist = r.dist + 1; bfs.push(to); }
          }
        }

        const dead = rooms.filter(r => r.id !== 0 && Object.keys(r.doors).length === 1);
        if (dead.length < deadNeeded) continue;
        dead.sort((a, b) => b.dist - a.dist || a.id - b.id);
        const boss = dead[0];
        if (boss.dist < (opt.min_boss_dist || 1)) continue;
        boss.type = 'boss';
        rooms[0].type = 'start';
        const rest = shuffle(rng, dead.slice(1));
        const order = [];
        for (const k of ['treasure', 'shop', 'event', 'curse']) for (let i = 0; i < counts[k]; i++) order.push(k);
        order.forEach((t, i) => { rest[i].type = t; });

        if (counts.secret) {
          let best = null, bestN = 1;
          for (let y = 0; y < H; y++) {
            for (let x = 0; x < W; x++) {
              if (occ.has(key(x, y))) continue;
              const n = neighbors(x, y);
              const nearBoss = Math.abs(x - boss.x) + Math.abs(y - boss.y) === 1;
              if (n > bestN && !nearBoss) { best = { x, y }; bestN = n; }
              else if (n === bestN && n > 1 && !nearBoss && rng() < 0.5) best = { x, y };
            }
          }
          if (best) {
            const s = { id: rooms.length, x: best.x, y: best.y, type: 'secret', doors: {}, dist: null };
            for (const d of dirNames) {
              const nx = s.x + DIRS[d][0], ny = s.y + DIRS[d][1];
              if (inb(nx, ny) && occ.has(key(nx, ny))) {
                const nb = rooms[occ.get(key(nx, ny))];
                if (nb.type === 'boss') continue;
                s.doors[d] = nb.id;
                nb.doors[OPPOSITE[d]] = s.id;
              }
            }
            occ.set(key(s.x, s.y), s.id);
            rooms.push(s);
          }
        }
        return { seed, grid_w: W, grid_h: H, start: 0, rooms, attempt };
      }
      throw new Error('던전 생성 실패: seed ' + seed);
    },
    // 정해진 지도: 글자 줄 배열. S 시작 · 1~9 일반(웨이브 번호) · B 보스 · T 보물 · $ 상점 · E 이벤트 · C 저주 · ? 비밀 · . 빈칸
    // 옆 칸끼리 문으로 이어진다(비밀 방과 보스 방은 잇지 않는다).
    fromLayout(rows, seed) {
      const H = rows.length, W = Math.max(...rows.map(r => r.length));
      const TYPE = { S: 'start', B: 'boss', T: 'treasure', $: 'shop', E: 'event', C: 'curse', '?': 'secret' };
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
          r.doors[d] = n.id;
        }
      }
      const start = rooms.find(r => r.type === 'start');
      if (!start || !rooms.some(r => r.type === 'boss')) throw new Error('지도에 시작(S) · 보스(B)가 필요합니다');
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
  // 정규 루트는 조건 없이 늘 열려 있다. 변이·폭주만 태그와 소스 코드 조건을 본다.
  const EvolutionResolver = {
    resolve(partner, currentId, tags, codes) {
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
        const cu = route.code_unlock;
        const codeLock = !always && cu && (codes[cu.family] || 0) < cu.count ? { family: cu.family, need: cu.count, have: codes[cu.family] || 0 } : null;
        const ok = missingTags.length === 0 && !codeLock;
        const entry = { route: routeName, ok, missingTags, codeLock };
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
  // opts.honest: 손상 태그 아이템의 단점(1보다 작은 배율, 음수 체력 · 무적)을 그 비율만큼만 받는다(정직 덕목, 0.5).
  function itemMods(itemIds, itemDefs, opts) {
    const honest = opts && opts.honest;
    const mods = { attack: 1, fire_rate: 1, speed: 1, range: 1, max_hp: 0, invuln_add: 0,
      pierce: 0, bond: 1, melee: 1, move_cd: 1, special_cd: 1, boss: 1, element: null, shot: null, headband: null };
    for (const id of itemIds) {
      const def = itemDefs[id];
      if (!def) continue;
      const soft = honest && (def.tags || []).includes('damaged');
      const m = v => (soft && v < 1 ? 1 - (1 - v) * honest : v), a = v => (soft && v < 0 ? v * honest : v);
      for (const ef of def.effects) {
        if (ef.type === 'stat') mods[ef.stat] *= m(ef.mult);
        else if (ef.type === 'max_hp') mods.max_hp += a(ef.amount);
        else if (ef.type === 'invuln') mods.invuln_add += a(ef.add);
        else if (ef.type === 'pierce') mods.pierce += ef.add;
        else if (ef.type === 'element') mods.element = ef.element; // 나중에 주운 칩이 이긴다
        else if (ef.type === 'shot') mods.shot = ef.shot;          // 패치 모듈의 탄 모양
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

  // ---------- 메타 저장 (캐시 섬) ----------
  // 저장 형태: { codes:{계열:n}, fragments, upgrades:{id:레벨}, dex:{enemies:{id:n}, forms:{id:true}}, runs, clears, talk }
  const Meta = {
    newSave() {
      return { codes: {}, fragments: 0, upgrades: {}, dex: { enemies: {}, forms: {} }, runs: 0, clears: 0, talk: 0,
        clearsBy: {}, options: {}, flags: {}, virtue: {}, awakened: {}, finalClears: {}, lastBuild: null, last: { partner: null, world: 0, difficulty: 'normal' } };
    },
    // 예전 저장이나 깨진 값도 받아서 빠진 칸을 채운다
    normalize(raw) {
      const s = Meta.newSave();
      if (!raw || typeof raw !== 'object') return s;
      const num = v => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0);
      for (const [k, v] of Object.entries(raw.codes || {})) s.codes[k] = num(v);
      s.fragments = num(raw.fragments);
      for (const [k, v] of Object.entries(raw.upgrades || {})) s.upgrades[k] = num(v);
      const dex = raw.dex || {};
      for (const [k, v] of Object.entries(dex.enemies || {})) s.dex.enemies[k] = num(v);
      for (const k of Object.keys(dex.forms || {})) s.dex.forms[k] = true;
      s.runs = num(raw.runs); s.clears = num(raw.clears); s.talk = num(raw.talk);
      for (const [k, v] of Object.entries(raw.clearsBy || {})) s.clearsBy[k] = num(v);
      if (s.clears > 0 && !Object.keys(s.clearsBy).length) s.clearsBy['0:normal'] = s.clears; // 3단계 저장
      for (const [k, v] of Object.entries(raw.options || {})) s.options[k] = !!v;
      for (const [k, v] of Object.entries(raw.flags || {})) if (v) s.flags[k] = true;
      for (const [k, v] of Object.entries(raw.virtue || {})) s.virtue[k] = num(v);
      for (const [k, v] of Object.entries(raw.awakened || {})) if (v) s.awakened[k] = true;
      for (const [k, v] of Object.entries(raw.finalClears || {})) if (v) s.finalClears[k] = true;
      if (raw.lastBuild && typeof raw.lastBuild.form === 'string') s.lastBuild = { form: raw.lastBuild.form };
      const last = raw.last || {};
      if (typeof last.partner === 'string') s.last.partner = last.partner;
      if (typeof last.world === 'number') s.last.world = last.world;
      if (typeof last.difficulty === 'string') s.last.difficulty = last.difficulty;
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
      for (const f of result.flags || []) s.flags[f] = true;
      const got = Meta.fragmentsFor(result, cfg);
      s.fragments += got;
      s.runs += 1;
      if (result.form) s.lastBuild = { form: result.form };
      if (result.clear) {
        s.clears += 1;
        // 덕목 조각: 클리어마다 그 파트너에게 (마지막 월드는 더)
        const V = (cfg && cfg.virtue) || { per_clear: 1, final_bonus: 1 };
        if (result.partner) {
          s.virtue[result.partner] = (s.virtue[result.partner] || 0) + V.per_clear + (result.final ? V.final_bonus : 0);
          if (result.final) s.finalClears[result.partner] = true;
        }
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
      const b = { start_hp: 0, shop_discount: 0, start_bits: 0 };
      for (const up of upgrades) if (up.id in b) b[up.id] = Meta.level(save, up.id) * up.per_level;
      return b;
    },
    // 해금: unlock이 null이면 처음부터. { world_clear: n }은 그 월드를 아무 난이도로 한 번 깨면.
    worldCleared(save, n) { return Object.keys(save.clearsBy).some(k => k.split(':')[0] === String(n) && save.clearsBy[k] > 0); },
    // unlock: null(처음부터) / { world_clear: n } / { world_enter: n } / { flag: 'oasis' }
    isUnlocked(save, unlock) {
      if (!unlock) return true;
      if (unlock.world_clear != null) return Meta.worldCleared(save, unlock.world_clear);
      if (unlock.world_enter != null) return !!(save.flags || {})['enter:' + unlock.world_enter];
      if (unlock.flag) return !!(save.flags || {})[unlock.flag];
      if (unlock.world_clear_all) return unlock.world_clear_all.every(n => Meta.worldCleared(save, n));
      return false;
    },
    // 덕목 각성: 그 파트너의 덕목 조각 cost개
    awaken(save, pid, cost) {
      if (save.awakened[pid] || (save.virtue[pid] || 0) < cost) return { ok: false, save };
      const s = Meta.normalize(JSON.parse(JSON.stringify(save)));
      s.virtue[pid] -= cost; s.awakened[pid] = true;
      return { ok: true, save: s };
    },
    // 트루 엔딩: 모든 파트너로 마지막 월드를 깨고, 모든 덕목을 각성
    trueReady(save, partners) { return partners.every(p => save.finalClears[p.id] && save.awakened[p.id]); },
    // 난이도 해금: { clear_on: 'normal' }은 어느 월드든 그 난이도로 깨면
    difficultyUnlocked(save, diff) {
      const u = diff.unlock;
      return !u || Object.keys(save.clearsBy).some(k => k.split(':')[1] === u.clear_on && save.clearsBy[k] > 0);
    },
    // 소스 코드로 열린 루트 목록 ("파트너:루트")
    codeRoutes(partners, codes) {
      const out = [];
      for (const p of partners) for (const [name, r] of Object.entries(p.routes)) {
        if (r.code_unlock && (codes[r.code_unlock.family] || 0) >= r.code_unlock.count) out.push(`${p.id}:${name}`);
      }
      return out;
    },
    // 오늘 날짜로 정해지는 시드 (데이터 붕괴 난이도)
    dailySeed(date) {
      const d = date || new Date();
      let h = (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) >>> 0;
      h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
      return (h ^ (h >>> 16)) >>> 0;
    },
    // 진화 조건에 쓰는 코드 수 = 저장된 코드 + 이번 런 코드
    totalCodes(saved, run) {
      const t = Object.assign({}, saved);
      for (const [k, n] of Object.entries(run || {})) t[k] = (t[k] || 0) + n;
      return t;
    }
  };

  // 데이터 파일 형식 점검. 문제 목록을 돌려준다.
  function validateData(data) {
    const errors = [];
    const attrs = Object.keys(data.attribute_chart || {});
    const els = Object.keys((data.element_chart || {}).strong || {});
    const elOk = (x, msg) => { if (els.length) need(els.includes(x), msg); };
    const behaviors = ['charge', 'shooter', 'flyer', 'splitter', 'burrower', 'summoner'];
    const monsterIds = new Set();
    const need = (cond, msg) => { if (!cond) errors.push(msg); };

    (data.monsters || []).forEach(m => {
      need(!monsterIds.has(m.id), `monster id 중복: ${m.id}`);
      monsterIds.add(m.id);
      need([1, 2, 3, 4].includes(m.stage), `${m.id}: stage는 1~4`);
      need(attrs.includes(m.attribute), `${m.id}: 모르는 attribute ${m.attribute}`);
      elOk(m.element, `${m.id}: 모르는 element ${m.element}`);
      ['hp', 'speed', 'attack', 'fire_rate', 'range'].forEach(k =>
        need(m.stats && typeof m.stats[k] === 'number', `${m.id}: stats.${k} 없음`));
      need(data.config.shot_patterns[m.shot], `${m.id}: 모르는 shot ${m.shot}`);
      need(m.special && data.config.specials[m.special.name], `${m.id}: 모르는 special`);
      need(m.special && m.special.cooldown > 0, `${m.id}: special.cooldown 없음`);
      need(m.size === 32 || m.size === 48, `${m.id}: size는 32 또는 48`);
      need(data.config.move_skills[m.move_skill], `${m.id}: 모르는 move_skill ${m.move_skill}`);
      need(typeof m.sprite === 'string', `${m.id}: sprite 없음`);
    });

    (data.partners || []).forEach(p => {
      need(monsterIds.has(p.start_monster), `${p.id}: start_monster ${p.start_monster} 없음`);
      need(p.unlock === null || (p.unlock && (typeof p.unlock.world_clear === 'number' || typeof p.unlock.world_enter === 'number' || typeof p.unlock.flag === 'string')), `${p.id}: unlock 형식`);
      if (p.sync) need(monsterIds.has(p.sync.form) && (data.partners || []).some(q => q.id === p.sync.with), `${p.id}: sync 형식`);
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
      need(attrs.includes(e.attribute), `${e.id}: 모르는 attribute ${e.attribute}`);
      elOk(e.element, `${e.id}: 모르는 element ${e.element}`);
      need(e.hp > 0, `${e.id}: hp 없음`);
      need(typeof e.code_family === 'string', `${e.id}: code_family 없음`);
      if (e.behavior === 'summoner') need((data.enemies || []).some(x => x.id === e.params.child), `${e.id}: 소환할 적 ${e.params.child} 없음`);
    });

    const enemyIds = new Set((data.enemies || []).map(e => e.id));
    const tagIds = Object.keys(data.config.tags || {});
    const itemIds = new Set();
    (data.items || []).forEach(it => {
      need(!itemIds.has(it.id), `item id 중복: ${it.id}`);
      itemIds.add(it.id);
      need(['passive', 'active', 'card', 'module', 'cartridge', 'consumable'].includes(it.type), `${it.id}: 모르는 type ${it.type}`);
      (it.tags || []).forEach(t => need(tagIds.includes(t), `${it.id}: 모르는 tag ${t}`));
      need(Array.isArray(it.effects) && it.effects.length > 0, `${it.id}: effects 없음`);
      (it.effects || []).forEach(ef => need(['stat', 'max_hp', 'heal', 'invuln', 'pierce', 'bond', 'melee', 'move_cd',
        'special_cd', 'boss', 'bits', 'keys', 'element', 'shot', 'cartridge', 'buff', 'headband'].includes(ef.type), `${it.id}: 모르는 effect ${ef.type}`));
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
      (b.phases || []).forEach((ph, i) => {
        need(attrs.includes(ph.attribute), `${b.id} 페이즈 ${i}: 모르는 attribute`);
        elOk(ph.element, `${b.id} 페이즈 ${i}: 모르는 element ${ph.element}`);
        need(ph.patterns && ph.patterns.length > 0, `${b.id} 페이즈 ${i}: patterns 없음`);
        if (i > 0) need(ph.hp_from < b.phases[i - 1].hp_from, `${b.id} 페이즈 ${i}: hp_from이 줄어들지 않음`);
        (ph.patterns || []).forEach(pt => {
          need(['aimed_spread', 'ring', 'charge', 'summon', 'slam', 'burrow', 'bounce_ring', 'stack', 'shock', 'rewind', 'mimic', 'pounce', 'ink_stream', 'ink_lob', 'ink_cloud'].includes(pt.type), `${b.id}: 모르는 패턴 ${pt.type}`);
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
          need(['bits', 'heal', 'keys', 'item', 'fragments', 'flag', 'fuse'].includes(k), `이벤트 ${ev.id}: 모르는 give ${k}`)));
      });
    });
    if (data.hub) (data.hub.upgrades || []).forEach(up => {
      need(['start_hp', 'shop_discount', 'start_bits'].includes(up.id), `강화 ${up.id}: 모르는 id`);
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
    DamageCalc, ElementCalc, normalizeMove, snap8, snap4, lastPressedDir, approachVelocity, inArc, Evolution,
    mulberry32, randInt, shuffle, DIRS, OPPOSITE, DungeonGenerator, EvolutionResolver, itemMods, itemTags, dataCapacity,
    pickWeighted, priceOf, canPay, Meta, validateData, spriteFrame
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(this);
