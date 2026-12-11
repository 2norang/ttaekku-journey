// 2단계: 시드 던전(층 4개), 방 이동 · 문 잠금 · 미니맵, 보물 방과 아이템, 층 보스, 런 진화 선택 창.
(function () {
  'use strict';

  const D = GAME_DATA, C = D.config, Core = window.Core;
  const W = C.screen.w, H = C.screen.h, T = C.tile;
  const ATTR = C.attributes;

  const dataErrors = Core.validateData(D);
  if (dataErrors.length) console.error('데이터 오류', dataErrors);

  const byId = list => Object.fromEntries(list.map(x => [x.id, x]));
  const MON = byId(D.monsters), ENEMY = byId(D.enemies), BOSS = byId(D.bosses), ITEM = byId(D.items);
  const PARTNER = D.partners[0];
  const WORLD = D.worlds[0];

  // ---------- 화면 ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const wrap = document.getElementById('wrap');
  const infoEl = document.getElementById('info');
  const msgEl = document.getElementById('msg');
  const helpEl = document.getElementById('help');
  const evoEl = document.getElementById('evo');
  const panelEl = document.getElementById('panel');
  let K = 1;
  function fit() {
    K = Math.max(1, Math.floor(Math.min(innerWidth / W, innerHeight / H)));
    canvas.style.width = W * K + 'px';
    canvas.style.height = H * K + 'px';
    wrap.style.width = W * K + 'px';
    wrap.style.height = H * K + 'px';
    infoEl.style.fontSize = (5 * K) + 'px';
    msgEl.style.fontSize = (7 * K) + 'px';
    msgEl.style.top = (H * K * 0.3) + 'px';
    helpEl.style.fontSize = (3.2 * K) + 'px';
    helpEl.style.bottom = (1 * K) + 'px';
    evoEl.style.fontSize = (4.5 * K) + 'px';
    panelEl.style.fontSize = (4 * K) + 'px';
    infoEl._last = null;
  }
  addEventListener('resize', fit);
  fit();

  // 방: 15×9 타일(벽 포함). 바닥은 안쪽 13×7.
  const RW = C.room_tiles.w * T, RH = C.room_tiles.h * T;
  const RX = Math.floor((W - RW) / 2), RY = Math.floor((H - RH) / 2) + 10;
  const FLOOR = { x0: RX + T, y0: RY + T, x1: RX + RW - T, y1: RY + RH - T };
  const FCX = (FLOOR.x0 + FLOOR.x1) / 2, FCY = (FLOOR.y0 + FLOOR.y1) / 2;
  const DOOR_HALF = C.dungeon.door_width / 2;

  // ---------- 스프라이트 (없으면 플레이스홀더) ----------
  const spriteCache = {};
  function sprite(path) {
    if (!path) return null;
    let s = spriteCache[path];
    if (!s) {
      s = spriteCache[path] = { img: new Image(), ok: false };
      s.img.onload = () => { s.ok = true; };
      s.img.src = path;
    }
    return s.ok ? s.img : null;
  }

  // ---------- 소리 (간단한 합성음) ----------
  let audio = null, muted = false;
  function beep(freq, dur, type, vol, slideTo) {
    if (muted) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime;
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime((vol || 1) * C.sound.volume, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + dur);
    } catch (e) { /* 소리는 없어도 된다 */ }
  }
  const SFX = {
    shoot: () => beep(880, 0.05, 'square', 0.25, 660),
    hit: () => beep(220, 0.06, 'square', 0.4, 160),
    strong: () => beep(520, 0.08, 'square', 0.5, 900),
    kill: () => beep(300, 0.15, 'sawtooth', 0.5, 80),
    hurt: () => beep(140, 0.25, 'sawtooth', 0.8, 60),
    special: () => beep(200, 0.3, 'sawtooth', 0.7, 600),
    evolve: () => { beep(392, 0.12, 'square', 0.6); setTimeout(() => beep(523, 0.12, 'square', 0.6), 110); setTimeout(() => beep(784, 0.3, 'square', 0.6), 220); },
    enemyShot: () => beep(400, 0.06, 'triangle', 0.3, 300),
    door: () => beep(260, 0.12, 'square', 0.4, 390),
    item: () => { beep(660, 0.1, 'square', 0.5); setTimeout(() => beep(990, 0.18, 'square', 0.5), 90); },
    bossPhase: () => beep(120, 0.5, 'sawtooth', 0.8, 400)
  };

  // ---------- 입력 ----------
  const keys = new Set();
  const tapped = new Set(); // 한 프레임 안에 눌렀다 뗀 키도 놓치지 않게
  let frameTaps = new Set(); // 이번 프레임에 새로 누른 키 (메뉴용)
  const prevActions = {};
  const curActions = {};
  const justPressed = {};
  const shootOrder = [];
  addEventListener('keydown', e => {
    keys.add(e.code);
    if (!e.repeat) tapped.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  let pad = null, padPrevDpad = [false, false, false, false];
  const padDpadTap = [false, false, false, false];
  function readPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    pad = null;
    for (const p of pads) if (p && p.connected) { pad = p; break; }
    for (let i = 0; i < 4; i++) {
      const on = !!(pad && pad.buttons[12 + i] && pad.buttons[12 + i].pressed);
      padDpadTap[i] = on && !padPrevDpad[i];
      padPrevDpad[i] = on;
    }
  }
  function padButton(name) {
    const idx = C.pad.buttons[name];
    return !!(pad && idx != null && pad.buttons[idx] && pad.buttons[idx].pressed);
  }
  function pollActions() {
    readPad();
    for (const name of Object.keys(C.input)) {
      const padNow = padButton(name);
      justPressed[name] = C.input[name].some(c => tapped.has(c)) || (padNow && !prevActions[name]);
      prevActions[name] = padNow;
      curActions[name] = C.input[name].some(c => keys.has(c) || tapped.has(c)) || padNow;
    }
    frameTaps = new Set(tapped);
    tapped.clear();
    // 공격 방향 키를 누른 순서 (4방향일 때 나중에 누른 키 우선)
    for (const d of ['up', 'down', 'left', 'right']) {
      const i = shootOrder.indexOf(d), on = curActions['shoot_' + d];
      if (on && (i < 0 || justPressed['shoot_' + d])) { if (i >= 0) shootOrder.splice(i, 1); shootOrder.push(d); }
      else if (!on && i >= 0) shootOrder.splice(i, 1);
    }
  }
  const held = n => curActions[n];
  const pressed = n => justPressed[n];

  function moveInput() {
    let x = (held('move_right') ? 1 : 0) - (held('move_left') ? 1 : 0);
    let y = (held('move_down') ? 1 : 0) - (held('move_up') ? 1 : 0);
    if (pad) {
      const ax = pad.axes[0] || 0, ay = pad.axes[1] || 0;
      if (Math.hypot(ax, ay) > C.pad.deadzone) { x = ax; y = ay; }
      if (pad.buttons[12] && pad.buttons[12].pressed) y = -1;
      if (pad.buttons[13] && pad.buttons[13].pressed) y = 1;
      if (pad.buttons[14] && pad.buttons[14].pressed) x = -1;
      if (pad.buttons[15] && pad.buttons[15].pressed) x = 1;
    }
    return Core.normalizeMove(x, y);
  }
  function shootInput() {
    if (C.player.shoot_directions === 4) {
      if (pad) {
        const s = Core.snap4(pad.axes[2] || 0, pad.axes[3] || 0, C.pad.deadzone);
        if (s) return s;
      }
      return Core.lastPressedDir(shootOrder);
    }
    let x = (held('shoot_right') ? 1 : 0) - (held('shoot_left') ? 1 : 0);
    let y = (held('shoot_down') ? 1 : 0) - (held('shoot_up') ? 1 : 0);
    let dz = 0;
    if (pad) {
      const ax = pad.axes[2] || 0, ay = pad.axes[3] || 0;
      if (Math.hypot(ax, ay) > C.pad.deadzone) { x = ax; y = ay; dz = C.pad.deadzone; }
    }
    return Core.snap8(x, y, dz);
  }

  // ---------- 탄 오브젝트 풀 ----------
  const POOL_SIZE = 600;
  const bullets = [];
  for (let i = 0; i < POOL_SIZE; i++) bullets.push({ active: false, hits: [] });
  function spawnBullet(o) {
    for (let i = 0; i < POOL_SIZE; i++) {
      const b = bullets[i];
      if (!b.active) {
        b.active = true; b.x = o.x; b.y = o.y; b.vx = o.vx; b.vy = o.vy;
        b.life = o.life; b.r = o.r; b.dmg = o.dmg; b.attr = o.attr;
        b.friendly = o.friendly; b.pierce = o.pierce || 0; b.big = !!o.big;
        b.hits.length = 0;
        return b;
      }
    }
    return null;
  }
  function clearBullets() { for (const b of bullets) b.active = false; }
  function enemyBulletCount() { let n = 0; for (const b of bullets) if (b.active && !b.friendly) n++; return n; }

  // ---------- 효과 ----------
  const splashes = [];
  function splash(b) {
    if (splashes.length > 60) splashes.shift();
    splashes.push({ x: b.x, y: b.y, r: b.r, t: 0.18, color: b.friendly ? (b.big ? '#fde68a' : '#fb923c') : '#f472b6' });
  }
  const floaters = [];
  function floatText(x, y, text, color) {
    floaters.push({ x, y, text, color, t: 0.6 });
    if (floaters.length > 40) floaters.shift();
  }
  let msgT = 0;
  function showMsg(text, dur) { msgEl.innerHTML = text; msgT = dur; }

  // ---------- 상태 ----------
  // run: 한 판 전체. floor: 지금 층. room: 지금 방.
  let run, floor, room, roomState, player, enemies, paused, showHitbox = false, time = 0, flashT = 0, fadeT = 0;
  let evoMenu = null; // { cands, sel }
  let hitThisRoom = false;

  function seedFromUrl() {
    const s = new URLSearchParams(location.search).get('seed');
    return s != null && /^\d+$/.test(s) ? Number(s) >>> 0 : null;
  }
  function randomSeed() { return Math.floor(Math.random() * 1e9) >>> 0; }

  function newRun(seed) {
    const start = MON[PARTNER.start_monster];
    const poolRng = Core.mulberry32(seed ^ 0x9e3779b9);
    run = {
      seed, floorIndex: 0, items: [], codes: {}, tags: {},
      mods: Core.itemMods([], ITEM),
      pool: Core.shuffle(poolRng, D.items.map(i => i.id)),
      clear: false
    };
    player = {
      x: FCX, y: FCY,
      baseForm: start, form: start, route: 'normal',
      hp: start.stats.hp * C.player.hp_per_cell,
      invuln: 0, fireCd: 0, specialCd: 0, bond: 0,
      tempT: 0, exhaustT: 0, aim: { x: 0, y: 1 }, facing: 1, dead: false,
      vx: 0, vy: 0, meleeCd: 0, moveCd: 0, dashT: 0, dashDir: { x: 0, y: 1 }, dashHits: [], flyT: 0, h: 0,
      swing: null
    };
    paused = false; evoMenu = null; evoEl.style.display = 'none';
    floaters.length = 0; splashes.length = 0;
    startFloor(0);
    showMsg(`${WORLD.name} ${1}층 · ${floor.theme.name}`, 1.6);
  }

  function maxHp() { return Math.max(0.5, player.baseForm.stats.hp * C.player.hp_per_cell + run.mods.max_hp); }
  function stat(k) { return player.form.stats[k] * (run.mods[k] || 1); }

  function startFloor(i) {
    run.floorIndex = i;
    const fseed = (run.seed + (i + 1) * 7919) >>> 0;
    const map = Core.DungeonGenerator.generate(fseed, C.dungeon);
    floor = {
      index: i, seed: fseed, theme: WORLD.floors[i], map,
      state: map.rooms.map(r => ({
        visited: false, known: false,
        cleared: !(r.type === 'normal' || r.type === 'boss'),
        spawned: false, pedestal: null, trapdoor: false, bossDone: false
      }))
    };
    enterRoom(map.start, null);
  }

  // ---------- 방 ----------
  function doorVisible(dir) {
    const to = room.doors[dir];
    if (to == null) return false;
    return floor.map.rooms[to].type !== 'secret'; // 비밀 방 문은 폭탄이 생기는 3단계부터
  }
  function doorsOpen() { return roomState.cleared && enemies.length === 0; }

  function enterRoom(id, fromDir) {
    room = floor.map.rooms[id];
    roomState = floor.state[id];
    roomState.visited = roomState.known = true;
    for (const [d, to] of Object.entries(room.doors)) {
      if (floor.map.rooms[to].type !== 'secret') floor.state[to].known = true;
    }
    enemies = [];
    clearBullets();
    splashes.length = 0;
    player.swing = null; player.dashT = 0;
    // 들어온 문 반대편 안쪽에 선다
    const inset = 14;
    if (fromDir === 'up') { player.x = FCX; player.y = FLOOR.y1 - inset; }
    else if (fromDir === 'down') { player.x = FCX; player.y = FLOOR.y0 + inset; }
    else if (fromDir === 'left') { player.x = FLOOR.x1 - inset; player.y = FCY; }
    else if (fromDir === 'right') { player.x = FLOOR.x0 + inset; player.y = FCY; }
    else { player.x = FCX; player.y = FCY; }
    player.vx = player.vy = 0;
    hitThisRoom = false;
    fadeT = 0.15;

    const rng = Core.mulberry32((floor.seed ^ (id * 2654435761)) >>> 0);
    if (!roomState.spawned) {
      roomState.spawned = true;
      if (room.type === 'normal') {
        const [a, b] = C.dungeon.enemies_per_room;
        const n = Core.randInt(rng, a, b) + floor.index * C.dungeon.per_floor_extra;
        for (let i = 0; i < n; i++) {
          const pool = floor.theme.enemies;
          spawnEnemy(pool[Math.floor(rng() * pool.length)], null, rng);
        }
      } else if (room.type === 'boss') {
        spawnBoss(BOSS[floor.theme.boss]);
      } else if (room.type === 'treasure') {
        roomState.pedestal = { item: drawItem() };
      }
    }
    const label = C.room_labels[room.type];
    if (label && room.type !== 'start') showMsg(label, 1.2);
    if (room.type === 'boss' && !roomState.cleared) showMsg(BOSS[floor.theme.boss].name, 1.4);
  }

  function drawItem() {
    return run.pool.length ? run.pool.pop() : D.items[0].id;
  }

  function tryLeaveRoom() {
    if (!doorsOpen()) return;
    const p = player;
    let dir = null;
    if (p.y < FLOOR.y0 - 6) dir = 'up';
    else if (p.y > FLOOR.y1 + 6) dir = 'down';
    else if (p.x < FLOOR.x0 - 6) dir = 'left';
    else if (p.x > FLOOR.x1 + 6) dir = 'right';
    if (dir && doorVisible(dir)) { SFX.door(); enterRoom(room.doors[dir], dir); }
  }

  function onRoomCleared() {
    roomState.cleared = true;
    SFX.door();
    if (!hitThisRoom && player.tempT <= 0 && room.type === 'normal') {
      player.bond = Math.min(C.bond.max, player.bond + C.bond.room_clear_no_hit);
      floatText(player.x, player.y - 30, '무피격 클리어 +' + C.bond.room_clear_no_hit, '#93c5fd');
    }
    if (room.type === 'boss' && !roomState.bossDone) {
      roomState.bossDone = true;
      openEvolutionMenu();
    }
  }

  // ---------- 아이템 ----------
  function pickUpItem(id) {
    const def = ITEM[id];
    const before = maxHp();
    run.items.push(id);
    run.mods = Core.itemMods(run.items, ITEM);
    run.tags = Core.itemTags(run.items, ITEM);
    for (const ef of def.effects) {
      if (ef.type === 'heal') player.hp = ef.amount === 'full' ? maxHp() : player.hp + ef.amount;
    }
    if (maxHp() > before) player.hp += maxHp() - before;
    player.hp = Math.min(maxHp(), player.hp);
    if (player.hp <= 0) player.hp = 0.5;
    SFX.item();
    const tags = (def.tags || []).map(t => `<span style="color:${C.tags[t].color}">${C.tags[t].label}</span>`).join(' ');
    showMsg(`${def.name}<br><span style="font-size:0.6em;color:#e5e7eb">${def.desc} · ${tags}</span>`, 2.2);
  }

  // ---------- 플레이어 ----------
  function attackMult() {
    const vp = PARTNER.virtue_passive;
    if (vp && vp.id === 'low_hp_attack_up' && player.hp <= vp.hp_at_most) return vp.attack_mult;
    return 1;
  }
  function baseDamage() { return C.player.base_damage * stat('attack') / 100 * attackMult(); }

  function meleeReach() { return C.melee.reach_base * stat('range') / 100 + player.form.size * 0.25; }

  function meleeSwing(dir) {
    const M = C.melee;
    const dmg = baseDamage() * M.damage_mult;
    const sw = player.swing = { t: M.swing_time, dir: { x: dir.x, y: dir.y }, reach: meleeReach(), hits: [] };
    for (const e of enemies) {
      if (e.dead || e.spawnT > 0) continue;
      if (Core.inArc(player.x, player.y, dir.x, dir.y, M.arc_deg, sw.reach, e.x, e.y, enemyRadius(e))) {
        damageEnemy(e, dmg, player.form.attribute, dir.x * M.knockback, dir.y * M.knockback);
        sw.hits.push(e);
      }
    }
    beep(sw.hits.length ? 330 : 520, 0.07, 'sawtooth', 0.35, sw.hits.length ? 200 : 300);
  }

  function useMoveSkill(mv) {
    const p = player, kind = p.form.move_skill, S = C.move_skills[kind];
    if (p.moveCd > 0 || p.dashT > 0 || p.flyT > 0) return;
    if (kind === 'dash') {
      const d = (mv.x || mv.y) ? Core.normalizeMove(mv.x * 10, mv.y * 10) : p.aim;
      p.dashDir = { x: d.x, y: d.y };
      p.dashT = S.duration;
      p.dashHits.length = 0;
      beep(180, 0.15, 'sawtooth', 0.5, 420);
    } else if (kind === 'fly') {
      p.flyT = S.duration;
      beep(500, 0.2, 'triangle', 0.5, 900);
    }
    p.moveCd = S.cooldown;
  }

  function firePlayer(dir) {
    const P = C.player;
    const pat = C.shot_patterns[player.form.shot];
    const speed = P.base_bullet_speed;
    const life = (P.base_range * stat('range') / 100) / speed;
    const dmg = baseDamage();
    const base = Math.atan2(dir.y, dir.x);
    for (let i = 0; i < pat.count; i++) {
      const a = base + (i - (pat.count - 1) / 2) * pat.spread_deg * Math.PI / 180;
      // 걸으면서 쏘면 이동 속도 일부가 탄에 더해진다
      spawnBullet({ x: player.x, y: player.y,
        vx: Math.cos(a) * speed + player.vx * P.shot_inherit, vy: Math.sin(a) * speed + player.vy * P.shot_inherit,
        life, r: P.bullet_radius, dmg, attr: player.form.attribute, friendly: true, pierce: pat.pierce });
    }
    SFX.shoot();
  }

  function useSpecial() {
    const f = player.form, sp = C.specials[f.special.name], P = C.player;
    const speed = P.base_bullet_speed * sp.speed_mult;
    const life = (P.base_range * stat('range') / 100 * 1.5) / speed;
    const dmg = baseDamage() * sp.damage_mult;
    const base = Math.atan2(player.aim.y, player.aim.x);
    for (let i = 0; i < sp.count; i++) {
      const a = sp.kind === 'ring'
        ? (i / sp.count) * Math.PI * 2
        : base + (i - (sp.count - 1) / 2) * sp.spread_deg * Math.PI / 180;
      spawnBullet({ x: player.x, y: player.y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life, r: sp.radius, dmg, attr: f.attribute, friendly: true, pierce: sp.pierce, big: true });
    }
    player.specialCd = f.special.cooldown;
    SFX.special();
    floatText(player.x, player.y - f.size - 4, sp.label, '#fde68a');
  }

  function tryTempEvolve() {
    if (player.tempT > 0 || player.bond < C.bond.max) return;
    const nextId = Core.Evolution.nextForm(PARTNER, player.route, player.baseForm.id);
    if (!nextId) { showMsg('더 올라갈 형태가 없습니다', 1.2); return; }
    player.form = MON[nextId];
    player.tempT = C.bond.temp_duration;
    player.bond = 0;
    flashT = 0.25;
    SFX.evolve();
    showMsg(`일시 진화 — ${MON[nextId].name}`, 1.4);
  }

  function hurtPlayer(dmg) {
    if (player.invuln > 0 || player.dead || player.dashT > 0 || evoMenu) return;
    player.hp = Math.max(0, player.hp - dmg);
    player.invuln = C.player.invuln_time + run.mods.invuln_add;
    hitThisRoom = true;
    SFX.hurt();
    if (player.hp <= 0) {
      player.dead = true;
      showMsg(`쓰러졌습니다<br><span style="font-size:0.6em">${floor.index + 1}층 · 시드 ${run.seed} · R로 새로 시작</span>`, 9999);
    }
  }

  function updatePlayer(dt) {
    const p = player, P = C.player;
    if (p.dead) return;

    if (p.tempT > 0) {
      p.tempT -= dt;
      if (p.tempT <= 0) {
        p.tempT = 0;
        p.form = p.baseForm;
        p.exhaustT = C.bond.exhaust_duration;
        showMsg('지침 — 잠시 느려집니다', 1.2);
      }
    }
    if (p.exhaustT > 0) p.exhaustT = Math.max(0, p.exhaustT - dt);

    const mv = moveInput();
    let speed = P.base_move_speed * stat('speed') / 100;
    if (p.exhaustT > 0) speed *= C.bond.exhaust_speed_mult;

    // 이동 기술: 돌진 / 날기
    p.moveCd = Math.max(0, p.moveCd - dt);
    if (pressed('move_skill')) useMoveSkill(mv);
    const FLY = C.move_skills.fly;
    if (p.flyT > 0) { p.flyT = Math.max(0, p.flyT - dt); speed *= FLY.speed_mult; }
    p.h += ((p.flyT > 0 ? FLY.height : 0) - p.h) * Math.min(1, dt * 12);

    if (p.dashT > 0) {
      const S = C.move_skills.dash;
      p.dashT = Math.max(0, p.dashT - dt);
      p.x += p.dashDir.x * speed * S.speed_mult * dt;
      p.y += p.dashDir.y * speed * S.speed_mult * dt;
      const dmg = baseDamage() * S.damage_mult;
      for (const e of enemies) {
        if (e.dead || e.spawnT > 0 || p.dashHits.includes(e)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < enemyRadius(e) + P.hit_radius + 4) {
          damageEnemy(e, dmg, p.form.attribute, p.dashDir.x * S.knockback, p.dashDir.y * S.knockback);
          p.dashHits.push(e);
        }
      }
      p.vx = p.dashDir.x * speed; p.vy = p.dashDir.y * speed;
    } else {
      // 아이작식 관성: 붙을 때 살짝 늦고, 뗄 때 미끄러지듯 멈춘다
      const v = Core.approachVelocity(p.vx, p.vy, mv.x * speed, mv.y * speed, P.accel, P.decel, dt);
      p.vx = v.x; p.vy = v.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    clampPlayerToRoom();
    if (mv.x) p.facing = Math.sign(mv.x);

    const dir = shootInput();
    p.fireCd -= dt;
    if (dir) {
      p.aim = dir;
      if (dir.x) p.facing = Math.sign(dir.x);
      if (p.fireCd <= 0) {
        firePlayer(dir);
        p.fireCd = 1 / (P.base_fire_rate * stat('fire_rate') / 100);
      }
    }
    if (p.fireCd < 0 && !dir) p.fireCd = 0;

    // 근접 공격 (Shift): 마지막 공격 방향
    p.meleeCd = Math.max(0, p.meleeCd - dt);
    if (held('melee') && p.meleeCd <= 0) { meleeSwing(p.aim); p.meleeCd = C.melee.cooldown; }

    p.specialCd = Math.max(0, p.specialCd - dt);
    if (pressed('special') && p.specialCd <= 0) useSpecial();
    if (pressed('temp_evolve')) tryTempEvolve();
    if (p.invuln > 0) p.invuln -= dt;
    if (p.swing) { p.swing.t -= dt; if (p.swing.t <= 0) p.swing = null; }

    // 받침대 아이템 줍기
    const ped = roomState.pedestal;
    if (ped && Math.hypot(p.x - FCX, p.y - pedestalY()) < 10) { roomState.pedestal = null; pickUpItem(ped.item); }
    // 다음 층 구멍
    if (roomState.trapdoor && !evoMenu && Math.hypot(p.x - FCX, p.y - trapdoorY()) < 8) goNextFloor();
    tryLeaveRoom();
  }

  // 벽 안에 가두되, 열린 문 앞에서는 문 너머로 나갈 수 있게 한다
  function clampPlayerToRoom() {
    const p = player, r = C.player.hit_radius, open = doorsOpen();
    const inDoorX = Math.abs(p.x - FCX) <= DOOR_HALF - r;
    const inDoorY = Math.abs(p.y - FCY) <= DOOR_HALF - r;
    const up = open && doorVisible('up') && inDoorX;
    const down = open && doorVisible('down') && inDoorX;
    const left = open && doorVisible('left') && inDoorY;
    const right = open && doorVisible('right') && inDoorY;
    const minY = up ? FLOOR.y0 - T : FLOOR.y0 + r, maxY = down ? FLOOR.y1 + T : FLOOR.y1 - r;
    const minX = left ? FLOOR.x0 - T : FLOOR.x0 + r, maxX = right ? FLOOR.x1 + T : FLOOR.x1 - r;
    // 문 안쪽(벽 두께 안)에서는 옆으로 못 비켜 가게
    if (p.y < FLOOR.y0 + r || p.y > FLOOR.y1 - r) p.x = Math.min(FCX + DOOR_HALF - r, Math.max(FCX - DOOR_HALF + r, p.x));
    if (p.x < FLOOR.x0 + r || p.x > FLOOR.x1 - r) p.y = Math.min(FCY + DOOR_HALF - r, Math.max(FCY - DOOR_HALF + r, p.y));
    if (p.x < minX || p.x > maxX) p.vx = 0;
    if (p.y < minY || p.y > maxY) p.vy = 0;
    p.x = Math.min(maxX, Math.max(minX, p.x));
    p.y = Math.min(maxY, Math.max(minY, p.y));
  }

  // ---------- 적 ----------
  function randomSpawnPoint(rng) {
    const R = rng || Math.random;
    for (let tries = 0; tries < 30; tries++) {
      const x = FLOOR.x0 + 14 + R() * (FLOOR.x1 - FLOOR.x0 - 28);
      const y = FLOOR.y0 + 14 + R() * (FLOOR.y1 - FLOOR.y0 - 28);
      if (Math.hypot(x - player.x, y - player.y) >= C.enemy.spawn_min_distance) return { x, y };
    }
    return { x: FCX, y: FLOOR.y0 + 20 };
  }

  function makeEnemy(def, x, y) {
    return {
      def, x, y, hp: def.hp, maxHp: def.hp, attr: def.attribute, spawnT: C.enemy.spawn_telegraph,
      state: def.behavior === 'flyer' ? 'drift' : (def.behavior === 'charge' ? 'chase' : 'move'),
      t: 0, vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, h: def.behavior === 'flyer' ? def.params.hover_height : 0,
      fireT: def.params && def.params.fire_interval ? def.params.fire_interval * (0.5 + Math.random() * 0.5) : 0,
      diveT: def.params && def.params.dive_interval ? def.params.dive_interval * (0.5 + Math.random() * 0.5) : 0,
      tx: 0, ty: 0, sizeMult: 1
    };
  }

  function spawnEnemy(id, at, rng) {
    const def = ENEMY[id];
    const pt = at || randomSpawnPoint(rng);
    const e = makeEnemy(def, pt.x, pt.y);
    if (def.behavior === 'flyer') {
      const a = Math.PI / 4 + Math.floor(Math.random() * 4) * Math.PI / 2;
      e.vx = Math.cos(a) * def.speed; e.vy = Math.sin(a) * def.speed;
    }
    enemies.push(e);
    return e;
  }

  function spawnBoss(def) {
    const scale = 1 + floor.index * C.dungeon.boss_hp_per_floor;
    const e = makeEnemy({ ...def, behavior: 'boss', params: {} }, FCX, FLOOR.y0 + 36);
    e.isBoss = true;
    e.hp = e.maxHp = def.hp * scale;
    e.phase = 0; e.attr = def.phases[0].attribute; e.invulnT = 0;
    e.patternIdx = 0; e.waitT = 1.2; e.act = null;
    e.spawnT = 0.8;
    enemies.push(e);
  }

  function fireFan(x, y, angle, n, spreadDeg, speed, attr) {
    for (let i = 0; i < n; i++) {
      if (enemyBulletCount() >= C.boss.max_bullets_on_screen) return;
      const a = angle + (i - (n - 1) / 2) * spreadDeg * Math.PI / 180;
      spawnBullet({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: 5, r: C.enemy_bullet.radius, dmg: C.enemy_bullet.damage, attr, friendly: false });
    }
  }
  function fireRing(x, y, n, speed, offset, attr) {
    for (let i = 0; i < n; i++) {
      if (enemyBulletCount() >= C.boss.max_bullets_on_screen) return;
      const a = offset + i / n * Math.PI * 2;
      spawnBullet({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: 5, r: C.enemy_bullet.radius, dmg: C.enemy_bullet.damage, attr, friendly: false });
    }
  }

  const AI = {
    charge(e, dt) {
      const P = e.def.params, dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.state === 'chase') {
        e.x += dx / d * e.def.speed * dt; e.y += dy / d * e.def.speed * dt;
        if (d < P.trigger_range) { e.state = 'windup'; e.t = P.windup; e.tx = dx / d; e.ty = dy / d; }
      } else if (e.state === 'windup') {
        e.t -= dt;
        if (e.t <= 0) { e.state = 'dash'; e.t = P.dash_time; }
      } else if (e.state === 'dash') {
        e.x += e.tx * P.dash_speed * dt; e.y += e.ty * P.dash_speed * dt;
        e.t -= dt;
        if (e.t <= 0) { e.state = 'rest'; e.t = P.rest; }
      } else if (e.state === 'rest') {
        e.t -= dt;
        if (e.t <= 0) e.state = 'chase';
      }
    },
    shooter(e, dt) {
      const P = e.def.params, dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
      let mx = 0, my = 0;
      if (d > P.keep_distance + 15) { mx = dx / d; my = dy / d; }
      else if (d < P.keep_distance - 15) { mx = -dx / d; my = -dy / d; }
      else { mx = -dy / d * 0.6; my = dx / d * 0.6; }
      e.x += mx * e.def.speed * dt; e.y += my * e.def.speed * dt;
      e.fireT -= dt;
      if (e.fireT <= 0) {
        fireFan(e.x, e.y, Math.atan2(dy, dx), P.count, P.spread_deg, C.enemy_bullet.speed, e.attr);
        SFX.enemyShot();
        e.fireT = P.fire_interval;
      }
    },
    flyer(e, dt) {
      const P = e.def.params;
      if (e.state === 'drift') {
        e.x += e.vx * dt; e.y += e.vy * dt;
        if (e.x < FLOOR.x0 + 6 || e.x > FLOOR.x1 - 6) e.vx = -e.vx;
        if (e.y < FLOOR.y0 + 6 || e.y > FLOOR.y1 - 6) e.vy = -e.vy;
        e.h += (P.hover_height - e.h) * Math.min(1, dt * 4);
        e.diveT -= dt;
        if (e.diveT <= 0) { e.state = 'telegraph'; e.t = P.telegraph; e.tx = player.x; e.ty = player.y; }
      } else if (e.state === 'telegraph') {
        e.t -= dt;
        if (e.t <= 0) {
          const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy) || 1;
          e.state = 'dive'; e.t = P.dive_time; e.vx = dx / d * P.dive_speed; e.vy = dy / d * P.dive_speed;
        }
      } else if (e.state === 'dive') {
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.h += (2 - e.h) * Math.min(1, dt * 10);
        e.t -= dt;
        if (e.t <= 0) {
          e.state = 'drift'; e.diveT = P.dive_interval;
          const a = Math.PI / 4 + Math.floor(Math.random() * 4) * Math.PI / 2;
          e.vx = Math.cos(a) * e.def.speed; e.vy = Math.sin(a) * e.def.speed;
        }
      }
    },
    // 공용 보스 컨트롤러: 지금 페이즈의 패턴을 차례로 쓴다
    boss(e, dt) {
      if (e.invulnT > 0) { e.invulnT -= dt; return; }
      const ph = e.def.phases[e.phase];
      if (!e.act) {
        const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (d > 40) { e.x += dx / d * e.def.speed * dt; e.y += dy / d * e.def.speed * dt; }
        e.waitT -= dt;
        if (e.waitT > 0) return;
        const pat = ph.patterns[e.patternIdx % ph.patterns.length];
        e.patternIdx++;
        const toP = Math.atan2(player.y - e.y, player.x - e.x);
        if (pat.type === 'aimed_spread') {
          fireFan(e.x, e.y, toP, pat.count, pat.spread_deg, pat.speed, e.attr); SFX.enemyShot();
          e.waitT = pat.wait;
        } else if (pat.type === 'ring') {
          e.act = { pat, left: pat.repeat || 1, t: 0, n: 0 };
        } else if (pat.type === 'charge') {
          e.act = { pat, stage: 'tele', t: pat.telegraph, dx: Math.cos(toP), dy: Math.sin(toP) };
        } else if (pat.type === 'summon') {
          const adds = enemies.filter(x => !x.isBoss && !x.dead).length;
          for (let i = 0; i < pat.count && adds + i < pat.max_adds; i++) {
            spawnEnemy(pat.enemy, { x: e.x + (i ? 24 : -24), y: e.y + 8 });
          }
          e.waitT = pat.wait;
        } else if (pat.type === 'slam') {
          e.act = { pat, t: pat.telegraph, x: player.x, y: player.y };
        }
        return;
      }
      const A = e.act, pat = A.pat;
      if (pat.type === 'ring') {
        A.t -= dt;
        if (A.t <= 0) {
          fireRing(e.x, e.y, pat.count, pat.speed, A.n * Math.PI / pat.count, e.attr); SFX.enemyShot();
          A.n++; A.left--; A.t = pat.gap || 0.3;
          if (A.left <= 0) { e.act = null; e.waitT = pat.wait; }
        }
      } else if (pat.type === 'charge') {
        A.t -= dt;
        if (A.stage === 'tele') { if (A.t <= 0) { A.stage = 'go'; A.t = pat.time; } }
        else {
          e.x += A.dx * pat.speed * dt; e.y += A.dy * pat.speed * dt;
          if (A.t <= 0) { e.act = null; e.waitT = pat.wait; }
        }
      } else if (pat.type === 'slam') {
        A.t -= dt;
        if (A.t <= 0) {
          if (Math.hypot(player.x - A.x, player.y - A.y) < pat.radius + C.player.hit_radius && player.flyT <= 0) hurtPlayer(pat.damage);
          splashes.push({ x: A.x, y: A.y, r: pat.radius * 0.6, t: 0.18, color: '#ef4444' });
          SFX.hurt();
          e.x = A.x; e.y = A.y;
          e.act = null; e.waitT = pat.wait;
        }
      }
    }
  };

  function enemyRadius(e) { return e.def.size * (e.sizeMult || 1) * C.enemy.hit_radius_ratio; }

  function updateEnemies(dt) {
    for (const e of enemies) {
      if (e.spawnT > 0) { e.spawnT -= dt; continue; }
      AI[e.def.behavior](e, dt);
      e.x += e.kx * dt; e.y += e.ky * dt;
      e.kx *= Math.pow(0.001, dt); e.ky *= Math.pow(0.001, dt);
      if (e.isBoss) { e.kx = e.ky = 0; }
      if (e.flash > 0) e.flash -= dt;
      const r = enemyRadius(e);
      e.x = Math.min(FLOOR.x1 - r, Math.max(FLOOR.x0 + r, e.x));
      e.y = Math.min(FLOOR.y1 - r, Math.max(FLOOR.y0 + r, e.y));
      // 몸 닿기 (판정은 발밑 / 그림자). 날고 있으면 지상 적은 넘어간다.
      const overGround = player.flyT > 0 && e.def.behavior !== 'flyer';
      if (!player.dead && !overGround && Math.hypot(e.x - player.x, e.y - player.y) < r + C.player.hit_radius) {
        hurtPlayer(e.def.contact_damage);
      }
    }
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.spawnT > 0 || a.def.behavior === 'flyer') continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.spawnT > 0 || b.def.behavior === 'flyer') continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = enemyRadius(a) + enemyRadius(b);
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          const wa = a.isBoss ? 0 : (b.isBoss ? 2 : 1), wb = b.isBoss ? 0 : (a.isBoss ? 2 : 1);
          a.x -= dx / d * push * wa; a.y -= dy / d * push * wa;
          b.x += dx / d * push * wb; b.y += dy / d * push * wb;
        }
      }
    }
  }

  function damageEnemy(e, base, attr, kx, ky) {
    if (e.dead || (e.isBoss && e.invulnT > 0)) return;
    const mult = Core.DamageCalc.multiplier(attr, e.attr, D.attribute_chart);
    e.hp -= Core.DamageCalc.compute(attr, e.attr, base, D.attribute_chart);
    e.flash = C.enemy.hit_flash;
    e.kx += kx; e.ky += ky;
    if (mult > 1) { floatText(e.x, e.y - e.def.size * (e.sizeMult || 1), '×' + mult, '#facc15'); SFX.strong(); }
    else if (mult < 1) { floatText(e.x, e.y - e.def.size * (e.sizeMult || 1), '×' + mult, '#9ca3af'); SFX.hit(); }
    else SFX.hit();
    if (e.hp <= 0) { killEnemy(e); return; }
    if (e.isBoss) {
      const next = e.def.phases[e.phase + 1];
      if (next && e.hp / e.maxHp <= next.hp_from) {
        e.phase++;
        e.attr = next.attribute;
        e.sizeMult = next.size_mult || 1;
        e.invulnT = C.boss.phase_invuln;
        e.act = null; e.waitT = 0.6;
        clearEnemyBullets();
        SFX.bossPhase();
        showMsg(`${e.def.name} — <span style="color:${ATTR[e.attr].color}">${ATTR[e.attr].label}</span> 속성으로 바뀝니다`, 1.5);
      }
    }
  }
  function clearEnemyBullets() { for (const b of bullets) if (b.active && !b.friendly) { b.active = false; splash(b); } }

  function killEnemy(e) {
    e.dead = true;
    SFX.kill();
    if (e.def.code_family) run.codes[e.def.code_family] = (run.codes[e.def.code_family] || 0) + 1;
    if (player.tempT <= 0) player.bond = Math.min(C.bond.max, player.bond + C.bond.per_kill);
    if (e.isBoss) { // 보스가 쓰러지면 졸개도 함께 사라진다
      for (const o of enemies) if (!o.isBoss) o.dead = true;
      clearEnemyBullets();
    }
  }

  // ---------- 탄 ----------
  function updateBullets(dt) {
    for (let i = 0; i < POOL_SIZE; i++) {
      const b = bullets[i];
      if (!b.active) continue;
      b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
      if (b.life <= 0 || b.x < FLOOR.x0 - 4 || b.x > FLOOR.x1 + 4 || b.y < FLOOR.y0 - 4 || b.y > FLOOR.y1 + 4) {
        b.active = false; splash(b); continue;
      }
      if (b.friendly) {
        for (const e of enemies) {
          if (e.dead || e.spawnT > 0 || b.hits.includes(e)) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) < enemyRadius(e) + b.r) {
            const sp = Math.hypot(b.vx, b.vy) || 1;
            damageEnemy(e, b.dmg, b.attr, b.vx / sp * C.enemy.knockback, b.vy / sp * C.enemy.knockback);
            b.hits.push(e);
            if (b.hits.length > b.pierce) { b.active = false; splash(b); break; }
          }
        }
      } else if (!player.dead && player.invuln <= 0 && player.flyT <= 0) { // 적 탄은 바닥 높이라 날면 넘어간다
        if (Math.hypot(player.x - b.x, player.y - b.y) < C.player.hit_radius + b.r) {
          b.active = false;
          hurtPlayer(b.dmg);
        }
      }
    }
    enemies = enemies.filter(e => !e.dead);
  }

  // ---------- 런 진화 선택 창 ----------
  function openEvolutionMenu() {
    const cands = Core.EvolutionResolver.resolve(PARTNER, player.baseForm.id, run.tags, run.codes);
    if (!cands.length) { afterEvolution(); return; }
    const sel = Math.max(0, cands.findIndex(c => c.available));
    evoMenu = { cands, sel };
    renderEvoMenu();
    evoEl.style.display = 'block';
  }

  function reasonText(r) {
    const parts = [];
    for (const m of r.missingTags) parts.push(`${C.tags[m.tag].label} ${m.have}/${m.need}`);
    if (r.codeLock) parts.push(`${C.code_families[r.codeLock.family] || r.codeLock.family} 코드 ${r.codeLock.have}/${r.codeLock.need}`);
    return parts.join(', ');
  }

  function renderEvoMenu() {
    const { cands, sel } = evoMenu;
    const cards = cands.map((c, i) => {
      const m = MON[c.formId], a = ATTR[m.attribute];
      const routes = c.reasons.map(r => {
        const lbl = C.route_labels[r.route];
        if (r.route === 'normal') return `<div class="ok">${lbl} 루트 — 늘 열림</div>`;
        return r.ok ? `<div class="ok">${lbl} 루트 조건 충족</div>` : `<div class="no">${lbl}: ${reasonText(r)}</div>`;
      }).join('');
      return `<div class="card ${i === sel ? 'sel' : ''} ${c.available ? '' : 'locked'}">
        <div class="name">${m.name}</div>
        <div class="sub">${C.stage_labels[m.stage]} · ${attrBadge(m.attribute)} · ${C.move_skills[m.move_skill].label}</div>
        <div class="sub">${C.specials[m.special.name].label}</div>
        <div class="sub">용량 <b>${playerCapacity(m)}${C.capacity.unit}</b> (지금 ${playerCapacity(player.baseForm)}${C.capacity.unit})</div>
        ${routes}
        ${c.available ? '' : '<div class="no">잠김</div>'}
      </div>`;
    }).join('');
    const tags = Object.entries(run.tags).map(([t, n]) => `${C.tags[t].label} ${n}`).join(' · ') || '없음';
    evoEl.innerHTML = `<div class="title">진화 기회 — ${player.baseForm.name}</div>
      <div class="cards">${cards}</div>
      <div class="foot">소지 태그: ${tags}<br>← → 고르기 · Enter 또는 Space 진화</div>`;
  }

  function updateEvoMenu() {
    const n = evoMenu.cands.length;
    let sel = evoMenu.sel;
    const tap = c => frameTaps.has(c);
    if (tap('ArrowLeft') || tap('KeyA') || padDpadTap[2]) sel = (sel + n - 1) % n;
    if (tap('ArrowRight') || tap('KeyD') || padDpadTap[3]) sel = (sel + 1) % n;
    for (let i = 0; i < n && i < 9; i++) if (tap('Digit' + (i + 1))) sel = i;
    if (sel !== evoMenu.sel) { evoMenu.sel = sel; renderEvoMenu(); }
    if (tap('Enter') || tap('NumpadEnter') || tap('Space') || (pad && pressed('move_skill'))) {
      const c = evoMenu.cands[evoMenu.sel];
      if (!c.available) { beep(120, 0.15, 'square', 0.4); return; }
      const m = MON[c.formId];
      player.baseForm = m;
      player.form = m;
      player.route = c.route;
      player.tempT = 0; player.exhaustT = 0;
      player.hp = Math.min(maxHp(), player.hp);
      flashT = 0.35;
      SFX.evolve();
      showMsg(`${m.name}(으)로 진화했습니다`, 1.6);
      evoMenu = null;
      evoEl.style.display = 'none';
      afterEvolution();
    }
  }

  function afterEvolution() {
    roomState.pedestal = { item: drawItem() }; // 보스 방 보상
    roomState.trapdoor = true;
  }

  function pedestalY() { return room.type === 'boss' ? FCY - 14 : FCY; }
  function trapdoorY() { return FCY + 22; }

  function goNextFloor() {
    if (run.floorIndex + 1 >= C.dungeon.floors_per_world) {
      run.clear = true;
      roomState.trapdoor = false;
      showMsg(`${WORLD.name} 클리어!<br><span style="font-size:0.6em">월드 보스와 거점은 3단계에서 이어집니다 · R로 새로 시작</span>`, 9999);
      return;
    }
    startFloor(run.floorIndex + 1);
    showMsg(`${WORLD.name} ${run.floorIndex + 1}층 · ${floor.theme.name}`, 1.6);
  }

  // ---------- 그리기 ----------
  function drawRoom() {
    const th = floor.theme.tiles;
    ctx.fillStyle = '#121218';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = th.wall;
    ctx.fillRect(RX, RY, RW, RH);
    ctx.fillStyle = th.wall_face; // 위쪽 벽 앞면 (3/4 시점)
    ctx.fillRect(RX + T, RY + 4, RW - 2 * T, T - 4);
    for (let ty = 0; ty < C.room_tiles.h - 2; ty++) {
      for (let tx = 0; tx < C.room_tiles.w - 2; tx++) {
        ctx.fillStyle = th.floor[(tx + ty) % 2];
        ctx.fillRect(FLOOR.x0 + tx * T, FLOOR.y0 + ty * T, T, T);
      }
    }
    drawDoors();
    // 보물 받침대 / 다음 층 구멍
    if (roomState.trapdoor) {
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(FCX - 9, trapdoorY() - 6, 18, 12);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1; ctx.strokeRect(FCX - 9.5, trapdoorY() - 6.5, 19, 13);
    }
    if (roomState.pedestal || room.type === 'treasure') {
      const py = pedestalY();
      ctx.fillStyle = '#d4d4d8'; ctx.fillRect(FCX - 8, py - 2, 16, 6);
      ctx.fillStyle = '#a1a1aa'; ctx.fillRect(FCX - 8, py + 3, 16, 2);
    }
  }

  function drawDoors() {
    const th = floor.theme.tiles, open = doorsOpen();
    for (const dir of ['up', 'down', 'left', 'right']) {
      if (!doorVisible(dir)) continue;
      const target = floor.map.rooms[room.doors[dir]];
      const frame = C.room_colors[target.type] || th.wall_face;
      let x, y, w, h;
      if (dir === 'up') { x = FCX - DOOR_HALF; y = RY; w = DOOR_HALF * 2; h = T; }
      else if (dir === 'down') { x = FCX - DOOR_HALF; y = FLOOR.y1; w = DOOR_HALF * 2; h = T; }
      else if (dir === 'left') { x = RX; y = FCY - DOOR_HALF; w = T; h = DOOR_HALF * 2; }
      else { x = FLOOR.x1; y = FCY - DOOR_HALF; w = T; h = DOOR_HALF * 2; }
      ctx.fillStyle = frame; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      ctx.fillStyle = th.door; ctx.fillRect(x, y, w, h);
      if (!open) { // 잠긴 문: 창살
        ctx.fillStyle = '#9ca3af';
        if (w > h) for (let i = 3; i < w; i += 5) ctx.fillRect(x + i, y, 2, h);
        else for (let i = 3; i < h; i += 5) ctx.fillRect(x, y + i, w, 2);
      }
    }
  }

  function drawShadow(x, y, w) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y, w / 2, w / 5, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawBody(x, footY, size, color, attr, label, opts) {
    const img = sprite(opts.sprite);
    const cy = footY - size / 2 - (opts.h || 0);
    if (img) {
      ctx.save();
      if (opts.facing < 0) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      ctx.drawImage(img, Math.round(x - size / 2), Math.round(cy - size / 2), size, size);
      ctx.restore();
      return;
    }
    const r = size * 0.42;
    ctx.fillStyle = opts.flash ? '#ffffff' : color;
    ctx.beginPath(); ctx.arc(Math.round(x), Math.round(cy), r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = size >= 64 ? 3 : 2;
    ctx.strokeStyle = ATTR[attr].color;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(Math.round(x + opts.facing * r * 0.45) - 1, Math.round(cy - r * 0.3) - 1, 3, 3);
    if (label) {
      ctx.font = `bold ${size >= 48 ? 14 : 10}px monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, Math.round(x), Math.round(cy + 2));
    }
  }

  function drawPlayer() {
    const p = player, f = p.form;
    if (p.dead) return;
    if (p.invuln > 0 && Math.floor(p.invuln * 15) % 2 === 0) return;
    drawShadow(p.x, p.y, f.size * (p.h > 2 ? 0.5 : 0.7));
    if (p.tempT > 0) {
      ctx.strokeStyle = `rgba(253,230,138,${0.5 + 0.5 * Math.sin(time * 12)})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y - f.size / 2 - p.h, f.size * 0.55, 0, Math.PI * 2); ctx.stroke();
    }
    if (p.dashT > 0) {
      ctx.globalAlpha = 0.35;
      for (let i = 1; i <= 2; i++) drawBody(p.x - p.dashDir.x * i * 8, p.y - p.dashDir.y * i * 8, f.size, f.color, f.attribute, '', { facing: p.facing });
      ctx.globalAlpha = 1;
    }
    drawBody(p.x, p.y, f.size, f.color, f.attribute, String(f.stage), { sprite: f.sprite, facing: p.facing, h: p.h });
    if (p.swing) {
      const sw = p.swing, a = Math.atan2(sw.dir.y, sw.dir.x), half = C.melee.arc_deg / 2 * Math.PI / 180;
      ctx.fillStyle = `rgba(255,237,180,${0.25 + sw.t / C.melee.swing_time * 0.45})`;
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.arc(p.x, p.y, sw.reach, a - half, a + half); ctx.closePath(); ctx.fill();
    }
  }

  function drawEnemy(e) {
    const def = e.def, size = def.size * (e.sizeMult || 1);
    if (e.spawnT > 0) {
      if (Math.floor(e.spawnT * 12) % 2) {
        ctx.strokeStyle = ATTR[e.attr].color; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(e.x - 5, e.y - 5); ctx.lineTo(e.x + 5, e.y + 5);
        ctx.moveTo(e.x + 5, e.y - 5); ctx.lineTo(e.x - 5, e.y + 5); ctx.stroke();
      }
      return;
    }
    drawShadow(e.x, e.y, size * (def.behavior === 'flyer' ? 0.5 : 0.7));
    const A = e.act;
    const warn = e.state === 'windup' || e.state === 'telegraph' || (A && (A.stage === 'tele' || A.pat.type === 'slam'));
    const invul = e.isBoss && e.invulnT > 0;
    if (invul) ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 30);
    drawBody(e.x, e.y, size, warn && Math.floor(time * 20) % 2 ? '#fca5a5' : def.color, e.attr,
      e.isBoss ? 'B' : def.behavior[0].toUpperCase(),
      { sprite: def.sprite, facing: player.x < e.x ? -1 : 1, flash: e.flash > 0, h: e.h });
    ctx.globalAlpha = 1;
    const top = e.y - size - e.h - 4;
    ctx.fillStyle = ATTR[e.attr].color;
    ctx.fillRect(Math.round(e.x) - 2, Math.round(top), 5, 5);
    if (e.state === 'telegraph') {
      ctx.strokeStyle = 'rgba(239,68,68,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(e.tx, e.ty, 6, 0, Math.PI * 2); ctx.stroke();
    }
    if (A && A.pat.type === 'slam') {
      ctx.strokeStyle = `rgba(239,68,68,${0.5 + 0.5 * Math.sin(time * 25)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(A.x, A.y, A.pat.radius, A.pat.radius * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(239,68,68,0.15)'; ctx.fill();
    }
  }

  function drawBullet(b) {
    const P = C.player;
    const lift = b.friendly ? P.shot_lift * Math.min(1, b.life / P.shot_drop_time) : 4;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = b.friendly ? (b.big ? '#fde68a' : '#fb923c') : '#f472b6';
    ctx.beginPath(); ctx.arc(b.x, b.y - lift, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ATTR[b.attr].color; ctx.lineWidth = 1; ctx.stroke();
  }

  function drawPedestalItem() {
    const ped = roomState.pedestal;
    if (!ped) return;
    const def = ITEM[ped.item], py = pedestalY() - 10 + Math.sin(time * 3) * 1.5;
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.moveTo(FCX, py - 6); ctx.lineTo(FCX + 6, py); ctx.lineTo(FCX, py + 6); ctx.lineTo(FCX - 6, py); ctx.closePath(); ctx.fill();
    const tag = def.tags && def.tags[0];
    ctx.strokeStyle = tag ? C.tags[tag].color : '#fff'; ctx.lineWidth = 1; ctx.stroke();
  }

  const drawList = [];
  function drawWorld() {
    drawList.length = 0;
    if (!player.dead) drawList.push({ y: player.y, k: 0, o: player });
    for (const e of enemies) drawList.push({ y: e.y, k: 1, o: e });
    for (let i = 0; i < POOL_SIZE; i++) if (bullets[i].active) drawList.push({ y: bullets[i].y, k: 2, o: bullets[i] });
    if (roomState.pedestal) drawList.push({ y: pedestalY(), k: 3, o: null });
    drawList.sort((a, b) => a.y - b.y); // Y좌표 정렬: 아래쪽이 앞
    for (const d of drawList) {
      if (d.k === 0) drawPlayer(); else if (d.k === 1) drawEnemy(d.o); else if (d.k === 2) drawBullet(d.o); else drawPedestalItem();
    }
    if (showHitbox) {
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(player.x, player.y, C.player.hit_radius, 0, Math.PI * 2); ctx.stroke();
      for (const e of enemies) { ctx.beginPath(); ctx.arc(e.x, e.y, enemyRadius(e), 0, Math.PI * 2); ctx.stroke(); }
    }
    for (const s of splashes) {
      const k = s.t / 0.18;
      ctx.globalAlpha = Math.max(0, k);
      ctx.strokeStyle = s.color; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r + (1 - k) * 5, (s.r + (1 - k) * 5) * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
    }
    for (const f of floaters) {
      ctx.globalAlpha = Math.min(1, f.t * 3);
      ctx.fillStyle = f.color; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
      ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 링커 단말 HUD ----------
  // 화면 네 귀퉁이에 단말기 테두리 + LCD 창을 두고, 숫자·게이지는 캔버스, 한글은 DOM으로 그린다.
  const HUDC = C.hud;
  const PANELS = {
    link:  { x: 4,       y: 4,       w: 112, h: 74, title: 'LINKER' },
    map:   { x: W - 116, y: 4,       w: 112, h: 74, title: 'MAP' },
    data:  { x: 4,       y: H - 66,  w: 112, h: 62, title: 'DATA' },
    skill: { x: W - 116, y: H - 66,  w: 112, h: 62, title: 'SKILL' }
  };
  function lcdRect(p) { return { x: p.x + 4, y: p.y + 10, w: p.w - 8, h: p.h - 14 }; }

  // 3×5 도트 글꼴 (영문 대문자 · 숫자). 작은 글자도 흐려지지 않게 직접 찍는다.
  const FONT = {
    '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
    '5': '111100111001111', '6': '111100111101111', '7': '111001001001001', '8': '111101111101111', '9': '111101111001111',
    'A': '010101111101101', 'B': '110101110101110', 'C': '011100100100011', 'D': '110101101101110', 'E': '111100110100111',
    'F': '111100110100100', 'G': '011100101101011', 'H': '101101111101101', 'I': '111010010010111', 'J': '001001001101010',
    'K': '101101110101101', 'L': '100100100100111', 'M': '101111111101101', 'N': '110101101101101', 'O': '010101101101010',
    'P': '110101110100100', 'Q': '010101101110011', 'R': '110101110101101', 'S': '011100010001110', 'T': '111010010010010',
    'U': '101101101101111', 'V': '101101101101010', 'W': '101101111111101', 'X': '101101010101101', 'Y': '101101010010010',
    'Z': '111001010100111', ' ': '000000000000000', '-': '000000111000000', '/': '001001010100100', '.': '000000000000010',
    ':': '000010000010000'
  };
  function pixelText(text, x, y, color, scale, align) {
    const s = scale || 1, str = String(text).toUpperCase(), w = str.length * 4 * s - s;
    let px = Math.round(align === 'right' ? x - w : align === 'center' ? x - w / 2 : x);
    const py = Math.round(y);
    ctx.fillStyle = color;
    for (const ch of str) {
      const g = FONT[ch] || FONT[' '];
      for (let i = 0; i < 15; i++) if (g[i] === '1') ctx.fillRect(px + (i % 3) * s, py + Math.floor(i / 3) * s, s, s);
      px += 4 * s;
    }
  }

  function drawPanel(p) {
    // 단말기 테두리 (밝은 윗변 · 어두운 아랫변으로 도톰하게)
    ctx.fillStyle = HUDC.bezel_lo; ctx.fillRect(p.x, p.y + 1, p.w, p.h);
    ctx.fillStyle = HUDC.bezel; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = HUDC.bezel_hi; ctx.fillRect(p.x + 1, p.y, p.w - 2, 1); ctx.fillRect(p.x, p.y + 1, 1, p.h - 2);
    // 나사 점
    ctx.fillStyle = HUDC.bezel_lo;
    ctx.fillRect(p.x + 2, p.y + 2, 2, 2); ctx.fillRect(p.x + p.w - 4, p.y + 2, 2, 2);
    pixelText(p.title, p.x + 7, p.y + 2, HUDC.accent, 1);
    const l = lcdRect(p);
    ctx.fillStyle = HUDC.bezel_lo; ctx.fillRect(l.x - 1, l.y - 1, l.w + 2, l.h + 2);
    ctx.fillStyle = HUDC.lcd; ctx.fillRect(l.x, l.y, l.w, l.h);
    // LCD 가로줄 무늬
    ctx.fillStyle = 'rgba(0,0,0,0.05)';
    for (let yy = l.y + 1; yy < l.y + l.h; yy += 2) ctx.fillRect(l.x, yy, l.w, 1);
  }

  function playerCapacity(form) { return Core.dataCapacity(form || player.form, run.mods, C.capacity); }
  function bossCapacity(b) { return Math.round(b.def.capacity * (1 + floor.index * C.dungeon.boss_hp_per_floor)); }

  // 미니맵: 지금 방 진하게, 들어간 방 중간, 옆에 있다고 아는 방은 테두리만
  function drawMap(ox, oy, cw, ch, gap, big) {
    const map = floor.map;
    for (const r of map.rooms) {
      const st = floor.state[r.id];
      if (!st.known && !st.visited) continue;
      const x = ox + r.x * (cw + gap), y = oy + r.y * (ch + gap);
      if (r === room) { ctx.fillStyle = big ? '#ffffff' : HUDC.ink; ctx.fillRect(x, y, cw, ch); }
      else if (st.visited) { ctx.fillStyle = big ? '#9ca3af' : HUDC.ink_soft; ctx.fillRect(x, y, cw, ch); }
      else { ctx.strokeStyle = big ? '#6b7280' : HUDC.ink_soft; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1); }
      const c = C.room_colors[r.type];
      if (c) { ctx.fillStyle = c; ctx.fillRect(x + Math.floor(cw / 2) - 1, y + Math.floor(ch / 2) - 1, 3, 3); }
    }
  }

  const BOSS_PANEL = { x: Math.round((W - 220) / 2), y: H - 33, w: 220, h: 24 };
  function drawBossBar() {
    const b = enemies.find(e => e.isBoss);
    if (!b || b.spawnT > 0) return;
    const p = BOSS_PANEL;
    ctx.fillStyle = HUDC.bezel_lo; ctx.fillRect(p.x, p.y + 1, p.w, p.h);
    ctx.fillStyle = HUDC.bezel; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = HUDC.bezel_hi; ctx.fillRect(p.x + 1, p.y, p.w - 2, 1);
    const x = p.x + 6, y = p.y + 14, w = p.w - 12;
    ctx.fillStyle = HUDC.bezel_lo; ctx.fillRect(x - 1, y - 1, w + 2, 7);
    ctx.fillStyle = HUDC.lcd_dim; ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = ATTR[b.attr].color; ctx.fillRect(x, y, Math.round(w * Math.max(0, b.hp) / b.maxHp), 5);
    ctx.fillStyle = HUDC.accent; // 페이즈 칸
    for (let i = 1; i < b.def.phases.length; i++) ctx.fillRect(x + Math.round(w * b.def.phases[i].hp_from), y - 2, 1, 9);
  }

  function drawSegments(x, y, n, filled, segW, segH, gap, on, off) {
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i < filled ? on : off;
      ctx.fillRect(x + i * (segW + gap), y, segW, segH);
    }
  }

  function drawSkillSlot(x, y, key, ready, cdRatio, active) {
    const s = 26;
    ctx.fillStyle = HUDC.bezel_lo; ctx.fillRect(x - 1, y - 1, s + 2, s + 2);
    ctx.fillStyle = HUDC.lcd; ctx.fillRect(x, y, s, s);
    if (!ready) { ctx.fillStyle = 'rgba(29,59,51,0.45)'; ctx.fillRect(x, y, s, Math.round(s * cdRatio)); }
    if (ready || active) {
      const blink = active || Math.floor(time * 4) % 2;
      ctx.strokeStyle = blink ? HUDC.accent : HUDC.ink; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    }
    pixelText(key, x + 2, y + 2, HUDC.ink, 1);
  }

  function drawHud() {
    const p = player, mh = maxHp();
    for (const k of Object.keys(PANELS)) drawPanel(PANELS[k]);

    // LINKER: 이름 · 단계 · 속성은 DOM, 체력 · 유대 · 단계 숫자는 캔버스
    const L = lcdRect(PANELS.link);
    // 단계 표시 (오른쪽 위 큰 숫자)
    ctx.fillStyle = ATTR[p.form.attribute].color; ctx.fillRect(L.x + L.w - 15, L.y + 2, 13, 13);
    pixelText(String(p.form.stage), L.x + L.w - 8.5, L.y + 4, '#ffffff', 2, 'center');
    // HP: 배터리 칸
    pixelText('HP', L.x + 3, L.y + 21, HUDC.ink, 1);
    for (let i = 0; i < Math.ceil(mh); i++) {
      const x = L.x + 16 + i * 10, y = L.y + 21;
      const cap = Math.min(1, mh - i), fill = Math.max(0, Math.min(cap, p.hp - i));
      ctx.strokeStyle = HUDC.ink; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, Math.round(8 * cap), 6);
      ctx.fillStyle = HUDC.ink; ctx.fillRect(x + 2, y + 2, Math.max(0, Math.round((8 * cap - 3) * (fill / cap || 0))), 3);
    }
    // SYNC: 유대 게이지 10칸
    pixelText('SYNC', L.x + 3, L.y + 31, HUDC.ink, 1);
    const syncRatio = p.tempT > 0 ? p.tempT / C.bond.temp_duration : p.bond / C.bond.max;
    const full = p.bond >= C.bond.max && p.tempT <= 0;
    drawSegments(L.x + 22, L.y + 31, 10, Math.round(syncRatio * 10), 6, 5, 1,
      full && Math.floor(time * 6) % 2 ? HUDC.accent : HUDC.ink, HUDC.lcd_dim);

    // MAP
    const M = lcdRect(PANELS.map), g = floor.map;
    drawMap(Math.round(M.x + (M.w - g.grid_w * 8) / 2), Math.round(M.y + (M.h - g.grid_h * 6) / 2), 7, 5, 1);
    pixelText(`${floor.index + 1}F`, PANELS.map.x + PANELS.map.w - 7, PANELS.map.y + 2, HUDC.accent, 1, 'right');

    // SKILL: Space · E · Q
    const S = lcdRect(PANELS.skill);
    const mvS = C.move_skills[p.form.move_skill];
    const slots = [
      { key: 'SPC', ready: p.moveCd <= 0, cd: p.moveCd / mvS.cooldown, active: p.dashT > 0 || p.flyT > 0 },
      { key: 'E', ready: p.specialCd <= 0, cd: p.specialCd / p.form.special.cooldown, active: false },
      { key: 'Q', ready: full, cd: 1 - Math.min(1, p.bond / C.bond.max), active: p.tempT > 0 }
    ];
    slots.forEach((s, i) => drawSkillSlot(S.x + 6 + i * 34, S.y + 3, s.key, s.ready, s.cd, s.active));

    // DATA: 비트 · 열쇠 (3단계 전까지 0)
    const Dp = lcdRect(PANELS.data);
    pixelText('BIT 0   KEY 0', Dp.x + 3, Dp.y + Dp.h - 9, HUDC.ink_soft, 1);

    drawBossBar();
  }

  // Tab: 큰 지도
  function drawBigMap() {
    const g = floor.map, cw = 22, ch = 14, gap = 3;
    const w = g.grid_w * (cw + gap), h = g.grid_h * (ch + gap);
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0, 0, W, H);
    drawMap(Math.round((W - w) / 2) + 50, Math.round((H - h) / 2), cw, ch, gap, true);
  }

  function attrBadge(attr) {
    const a = ATTR[attr];
    return `<span class="badge" style="background:${a.color}">${a.label}</span>`;
  }

  function updateInfo() {
    const p = player, f = p.form;
    const L = lcdRect(PANELS.link), Dp = lcdRect(PANELS.data), S = lcdRect(PANELS.skill);
    const state = p.tempT > 0 ? `일시 진화 ${p.tempT.toFixed(1)}초`
      : p.exhaustT > 0 ? `지침 ${p.exhaustT.toFixed(1)}초`
      : p.flyT > 0 ? '날기 중'
      : p.bond >= C.bond.max ? 'Q 일시 진화 가능' : '';
    const tagText = Object.entries(run.tags).map(([t, n]) => `<span style="color:${C.tags[t].color};filter:brightness(0.6)">${C.tags[t].label} ${n}</span>`).join(' ') || '태그 없음';
    const codeTotal = Object.values(run.codes).reduce((a, b) => a + b, 0);
    const boss = enemies.find(e => e.isBoss && e.spawnT <= 0);
    const rows = [
      { l: L.x + 3, t: L.y + 1, s: `<b>${f.name}</b>`, c: 'lcd' },
      { l: L.x + 3, t: L.y + 10, s: `${C.stage_labels[f.stage]} ${attrBadge(f.attribute)}`, c: 'lcd small' },
      { l: L.x + 3, t: L.y + 39, s: `용량 <b>${playerCapacity()}${C.capacity.unit}</b>`, c: 'lcd small' },
      { l: L.x + 3, t: L.y + 47, s: state, c: 'lcd small' },
      { l: Dp.x + 3, t: Dp.y + 1, s: tagText, c: 'lcd small' },
      { l: Dp.x + 3, t: Dp.y + 10, s: `아이템 ${run.items.length} · 코드 ${codeTotal}`, c: 'lcd small' },
      { l: Dp.x + 3, t: Dp.y + 19, s: `${WORLD.name} ${floor.index + 1}층 ${floor.theme.name}`, c: 'lcd small' },
      { l: S.x + 6, t: S.y + 31, s: C.move_skills[f.move_skill].label, c: 'lcd tiny' },
      { l: S.x + 40, t: S.y + 31, s: C.specials[f.special.name].label, c: 'lcd tiny' },
      { l: S.x + 74, t: S.y + 31, s: '진화', c: 'lcd tiny' },
      { l: BOSS_PANEL.x + 6, t: BOSS_PANEL.y + 2, s: boss ? `${boss.def.name} ${attrBadge(boss.attr)} 용량 ${bossCapacity(boss)}${C.capacity.unit}` : '', c: 'small' }
    ];
    const html = rows.filter(r => r.s).map(r =>
      `<div class="row ${r.c || ''}" style="left:${r.l * K}px;top:${r.t * K}px">${r.s}</div>`).join('');
    if (html !== infoEl._last) { infoEl.innerHTML = html; infoEl._last = html; }
  }

  // Tab: 형태 정보 · 아이템 · 소스 코드
  function updatePanel(show) {
    if (!show) { if (panelEl.style.display !== 'none') panelEl.style.display = 'none'; return; }
    const f = player.form;
    const st = k => Math.round(f.stats[k] * (run.mods[k] || 1));
    const items = run.items.map(id => `${ITEM[id].name} <span class="dim">${ITEM[id].desc}</span>`).join('<br>') || '없음';
    const codes = Object.entries(run.codes).map(([k, n]) => `${C.code_families[k] || k} ${n}`).join(' · ') || '없음';
    const html = `<div class="ptitle">형태 정보</div>
      <b>${f.name}</b><br>
      단계 ${C.stage_labels[f.stage]} · 속성 ${attrBadge(f.attribute)}<br>
      이동 기술 ${C.move_skills[f.move_skill].label} · 궁극기 ${C.specials[f.special.name].label}<br>
      공격 ${st('attack')} · 연사 ${st('fire_rate')} · 이동 ${st('speed')} · 사거리 ${st('range')}<br>
      용량 <b>${playerCapacity()}${C.capacity.unit}</b> <span class="dim">(강함을 한 숫자로 본 값)</span>
      <div class="ptitle">아이템</div>${items}
      <div class="ptitle">소스 코드</div>${codes}
      <div class="dim">시드 ${run.seed}</div>`;
    if (panelEl._last !== html) { panelEl.innerHTML = html; panelEl._last = html; }
    panelEl.style.display = 'block';
  }

  // ---------- 루프 ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    pollActions();
    if (pressed('restart')) { newRun(randomSeed()); }
    if (pressed('mute')) { muted = !muted; showMsg(muted ? '소리 끔' : '소리 켬', 0.8); }
    if (pressed('debug_hitbox')) showHitbox = !showHitbox;
    if (pressed('debug_bond') && player.tempT <= 0) player.bond = C.bond.max;
    if (pressed('debug_codes')) { for (const e of D.enemies) run.codes[e.code_family] = 999; run.codes.machine = run.codes.damaged = 999; showMsg('(테스트) 소스 코드 해금', 1); }
    if (pressed('debug_clear') && !evoMenu) for (const e of enemies) if (!e.dead) killEnemy(e);
    if (pressed('pause') && !player.dead && !evoMenu) {
      paused = !paused;
      showMsg(paused ? `일시정지<br><span style="font-size:0.6em">시드 ${run.seed}</span>` : '', paused ? 9999 : 0);
    }

    const mapOpen = held('map') && !evoMenu;
    if (evoMenu) {
      updateEvoMenu();
    } else if (!paused) {
      time += dt;
      updatePlayer(dt);
      updateEnemies(dt);
      updateBullets(dt);
      if (!roomState.cleared && roomState.spawned && enemies.length === 0) onRoomCleared();
      for (const f of floaters) { f.t -= dt; f.y -= 14 * dt; }
      for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].t <= 0) floaters.splice(i, 1);
      for (let i = splashes.length - 1; i >= 0; i--) { splashes[i].t -= dt; if (splashes[i].t <= 0) splashes.splice(i, 1); }
      if (msgT > 0 && msgT < 9000) { msgT -= dt; if (msgT <= 0) msgEl.textContent = ''; }
      if (flashT > 0) flashT -= dt;
      if (fadeT > 0) fadeT -= dt;
    }

    drawRoom();
    drawWorld();
    drawHud();
    if (flashT > 0) { ctx.fillStyle = `rgba(255,255,255,${flashT * 3})`; ctx.fillRect(0, 0, W, H); }
    if (fadeT > 0) { ctx.fillStyle = `rgba(0,0,0,${fadeT / 0.15})`; ctx.fillRect(0, 0, W, H); }
    if (mapOpen) drawBigMap();
    updatePanel(mapOpen);
    updateInfo();
    requestAnimationFrame(frame);
  }

  newRun(seedFromUrl() ?? randomSeed());
  if (dataErrors.length) showMsg('데이터 오류: 콘솔을 보세요', 9999);
  requestAnimationFrame(frame);

  // 확인용 (콘솔에서 상태 보기)
  window.__game = {
    get player() { return player; }, get enemies() { return enemies; }, get run() { return run; },
    get floor() { return floor; }, get room() { return room; }, get roomState() { return roomState; },
    get evoMenu() { return evoMenu; }, bullets, spawnEnemy, enterRoom, newRun
  };
})();
