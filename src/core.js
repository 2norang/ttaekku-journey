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
  function itemMods(itemIds, itemDefs) {
    const mods = { attack: 1, fire_rate: 1, speed: 1, range: 1, max_hp: 0, invuln_add: 0 };
    for (const id of itemIds) {
      const def = itemDefs[id];
      if (!def) continue;
      for (const ef of def.effects) {
        if (ef.type === 'stat') mods[ef.stat] *= ef.mult;
        else if (ef.type === 'max_hp') mods.max_hp += ef.amount;
        else if (ef.type === 'invuln') mods.invuln_add += ef.add;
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

  // 데이터 파일 형식 점검. 문제 목록을 돌려준다.
  function validateData(data) {
    const errors = [];
    const attrs = Object.keys(data.attribute_chart || {});
    const behaviors = ['charge', 'shooter', 'flyer', 'splitter', 'burrower', 'summoner'];
    const monsterIds = new Set();
    const need = (cond, msg) => { if (!cond) errors.push(msg); };

    (data.monsters || []).forEach(m => {
      need(!monsterIds.has(m.id), `monster id 중복: ${m.id}`);
      monsterIds.add(m.id);
      need([1, 2, 3, 4].includes(m.stage), `${m.id}: stage는 1~4`);
      need(attrs.includes(m.attribute), `${m.id}: 모르는 attribute ${m.attribute}`);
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
      need(e.hp > 0, `${e.id}: hp 없음`);
      need(typeof e.code_family === 'string', `${e.id}: code_family 없음`);
    });

    const enemyIds = new Set((data.enemies || []).map(e => e.id));
    const tagIds = Object.keys(data.config.tags || {});
    const itemIds = new Set();
    (data.items || []).forEach(it => {
      need(!itemIds.has(it.id), `item id 중복: ${it.id}`);
      itemIds.add(it.id);
      need(['passive', 'active', 'card'].includes(it.type), `${it.id}: 모르는 type ${it.type}`);
      (it.tags || []).forEach(t => need(tagIds.includes(t), `${it.id}: 모르는 tag ${t}`));
      need(Array.isArray(it.effects) && it.effects.length > 0, `${it.id}: effects 없음`);
    });
    (data.partners || []).forEach(p => Object.values(p.routes).forEach(r =>
      Object.keys(r.tags || {}).forEach(t => need(tagIds.includes(t), `${p.id}: 루트 태그 ${t} 없음`))));
    const bossIds = new Set();
    (data.bosses || []).forEach(b => {
      bossIds.add(b.id);
      need(b.hp > 0, `${b.id}: hp 없음`);
      need(b.phases && b.phases.length > 0, `${b.id}: phases 없음`);
      (b.phases || []).forEach((ph, i) => {
        need(attrs.includes(ph.attribute), `${b.id} 페이즈 ${i}: 모르는 attribute`);
        need(ph.patterns && ph.patterns.length > 0, `${b.id} 페이즈 ${i}: patterns 없음`);
        if (i > 0) need(ph.hp_from < b.phases[i - 1].hp_from, `${b.id} 페이즈 ${i}: hp_from이 줄어들지 않음`);
        (ph.patterns || []).forEach(pt => {
          if (pt.type === 'summon') need(enemyIds.has(pt.enemy), `${b.id}: 소환 적 ${pt.enemy} 없음`);
        });
      });
    });
    (data.worlds || []).forEach(w => (w.floors || []).forEach((f, i) => {
      (f.enemies || []).forEach(id => need(enemyIds.has(id), `${w.name} ${i + 1}층: 적 ${id} 없음`));
      need(bossIds.has(f.boss), `${w.name} ${i + 1}층: 보스 ${f.boss} 없음`);
    }));

    return errors;
  }

  const Core = {
    DamageCalc, normalizeMove, snap8, snap4, lastPressedDir, approachVelocity, inArc, Evolution,
    mulberry32, randInt, shuffle, DIRS, OPPOSITE, DungeonGenerator, EvolutionResolver, itemMods, itemTags, dataCapacity,
    validateData
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(this);
