// 1단계 프로토타입: 방 1개, 지크, 8방향 이동·사격, 적 3종, 피격·무적, 속성 상성, 일시 진화.
(function () {
  'use strict';

  const D = GAME_DATA, C = D.config, Core = window.Core;
  const W = C.screen.w, H = C.screen.h, T = C.tile;
  const ATTR = C.attributes;

  const dataErrors = Core.validateData(D);
  if (dataErrors.length) console.error('데이터 오류', dataErrors);

  const MON = Object.fromEntries(D.monsters.map(m => [m.id, m]));
  const ENEMY = Object.fromEntries(D.enemies.map(e => [e.id, e]));
  const PARTNER = D.partners[0];

  // ---------- 화면 ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const wrap = document.getElementById('wrap');
  const infoEl = document.getElementById('info');
  const msgEl = document.getElementById('msg');
  const helpEl = document.getElementById('help');
  let K = 1;
  function fit() {
    K = Math.max(1, Math.floor(Math.min(innerWidth / W, innerHeight / H)));
    canvas.style.width = W * K + 'px';
    canvas.style.height = H * K + 'px';
    wrap.style.width = W * K + 'px';
    wrap.style.height = H * K + 'px';
    infoEl.style.fontSize = (4 * K) + 'px';
    msgEl.style.fontSize = (7 * K) + 'px';
    msgEl.style.top = (H * K * 0.42) + 'px';
    helpEl.style.fontSize = (3.2 * K) + 'px';
    helpEl.style.bottom = (2 * K) + 'px';
  }
  addEventListener('resize', fit);
  fit();

  // 방: 15×9 타일(벽 포함). 바닥은 안쪽 13×7.
  const RW = C.room_tiles.w * T, RH = C.room_tiles.h * T;
  const RX = Math.floor((W - RW) / 2), RY = Math.floor((H - RH) / 2) + 10;
  const FLOOR = { x0: RX + T, y0: RY + T, x1: RX + RW - T, y1: RY + RH - T };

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
    enemyShot: () => beep(400, 0.06, 'triangle', 0.3, 300)
  };

  // ---------- 입력 ----------
  const keys = new Set();
  const tapped = new Set(); // 한 프레임 안에 눌렀다 뗀 키도 놓치지 않게
  const prevActions = {};
  const curActions = {};
  addEventListener('keydown', e => {
    keys.add(e.code);
    if (!e.repeat) tapped.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  let pad = null;
  function readPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    pad = null;
    for (const p of pads) if (p && p.connected) { pad = p; break; }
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
    tapped.clear();
    // 공격 방향 키를 누른 순서 (4방향일 때 나중에 누른 키 우선)
    for (const d of ['up', 'down', 'left', 'right']) {
      const i = shootOrder.indexOf(d), on = curActions['shoot_' + d];
      if (on && (i < 0 || justPressed['shoot_' + d])) { if (i >= 0) shootOrder.splice(i, 1); shootOrder.push(d); }
      else if (!on && i >= 0) shootOrder.splice(i, 1);
    }
  }
  const shootOrder = [];
  const justPressed = {};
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
        const ax = pad.axes[2] || 0, ay = pad.axes[3] || 0;
        const s = Core.snap4(ax, ay, C.pad.deadzone);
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

  // ---------- 탄이 사라질 때 튀는 자국 ----------
  const splashes = [];
  function splash(b) {
    if (splashes.length > 60) splashes.shift();
    splashes.push({ x: b.x, y: b.y, r: b.r, t: 0.18, color: b.friendly ? (b.big ? '#fde68a' : '#fb923c') : '#f472b6' });
  }

  // ---------- 떠오르는 글자 ----------
  const floaters = [];
  function floatText(x, y, text, color) {
    floaters.push({ x, y, text, color, t: 0.6 });
    if (floaters.length > 40) floaters.shift();
  }

  // ---------- 상태 ----------
  let player, enemies, waveIndex, waveTimer, hitThisWave, paused, showHitbox = false, time = 0, flashT = 0;

  function reset() {
    const start = MON[PARTNER.start_monster];
    player = {
      x: (FLOOR.x0 + FLOOR.x1) / 2, y: (FLOOR.y0 + FLOOR.y1) / 2,
      baseForm: start, form: start, route: 'normal',
      maxHp: start.stats.hp * C.player.hp_per_cell, hp: start.stats.hp * C.player.hp_per_cell,
      invuln: 0, fireCd: 0, specialCd: 0, bond: 0,
      tempT: 0, exhaustT: 0, aim: { x: 0, y: 1 }, facing: 1, dead: false,
      vx: 0, vy: 0, moveCd: 0, dashT: 0, dashDir: { x: 0, y: 1 }, dashHits: [], flyT: 0, h: 0,
      swing: null // 근접 공격 { t, dir, reach, hits }
    };
    enemies = [];
    for (const b of bullets) b.active = false;
    floaters.length = 0;
    splashes.length = 0;
    waveIndex = 0; waveTimer = 0.8; hitThisWave = false; paused = false;
  }

  // ---------- 플레이어 ----------
  function attackMult() {
    const vp = PARTNER.virtue_passive;
    if (vp && vp.id === 'low_hp_attack_up' && player.hp <= vp.hp_at_most) return vp.attack_mult;
    return 1;
  }

  function meleeReach() {
    return C.melee.reach_base * player.form.stats.range / 100 + player.form.size * 0.25;
  }

  function meleeSwing(dir) {
    const f = player.form, P = C.player, M = C.melee;
    const dmg = P.base_damage * f.stats.attack / 100 * M.damage_mult * attackMult();
    const sw = player.swing = { t: M.swing_time, dir: { x: dir.x, y: dir.y }, reach: meleeReach(), hits: [] };
    for (const e of enemies) {
      if (e.dead || e.spawnT > 0) continue;
      if (Core.inArc(player.x, player.y, dir.x, dir.y, M.arc_deg, sw.reach, e.x, e.y, enemyRadius(e))) {
        damageEnemy(e, dmg, f.attribute, dir.x * M.knockback, dir.y * M.knockback);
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
    if (player.form.attack_type === 'melee') { meleeSwing(dir); return; }
    const f = player.form, s = f.stats, P = C.player;
    const pat = C.shot_patterns[f.shot];
    const speed = P.base_bullet_speed;
    const life = (P.base_range * s.range / 100) / speed;
    const dmg = P.base_damage * s.attack / 100 * attackMult();
    const base = Math.atan2(dir.y, dir.x);
    for (let i = 0; i < pat.count; i++) {
      const off = (i - (pat.count - 1) / 2) * pat.spread_deg * Math.PI / 180;
      const a = base + off;
      // 걸으면서 쏘면 이동 속도 일부가 탄에 더해진다
      spawnBullet({ x: player.x, y: player.y,
        vx: Math.cos(a) * speed + player.vx * P.shot_inherit, vy: Math.sin(a) * speed + player.vy * P.shot_inherit,
        life, r: P.bullet_radius, dmg, attr: f.attribute, friendly: true, pierce: pat.pierce });
    }
    SFX.shoot();
  }

  function useSpecial() {
    const f = player.form, sp = C.specials[f.special.name], P = C.player;
    const speed = P.base_bullet_speed * sp.speed_mult;
    const life = (P.base_range * f.stats.range / 100 * 1.5) / speed;
    const dmg = P.base_damage * f.stats.attack / 100 * sp.damage_mult * attackMult();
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

  function setForm(form) {
    player.form = form;
  }

  function tryTempEvolve() {
    if (player.tempT > 0 || player.bond < C.bond.max) return;
    const nextId = Core.Evolution.nextForm(PARTNER, player.route, player.baseForm.id);
    if (!nextId) { showMsg('더 올라갈 형태가 없습니다', 1.2); return; }
    setForm(MON[nextId]);
    player.tempT = C.bond.temp_duration;
    player.bond = 0;
    flashT = 0.25;
    SFX.evolve();
    showMsg(`일시 진화 — ${MON[nextId].name}`, 1.4);
  }

  function hurtPlayer(dmg) {
    if (player.invuln > 0 || player.dead || player.dashT > 0) return;
    player.hp = Math.max(0, player.hp - dmg);
    player.invuln = C.player.invuln_time;
    hitThisWave = true;
    SFX.hurt();
    if (player.hp <= 0) { player.dead = true; showMsg('쓰러졌습니다 — R로 다시 시작', 9999); }
  }

  function updatePlayer(dt) {
    const p = player, P = C.player;
    if (p.dead) return;

    if (p.tempT > 0) {
      p.tempT -= dt;
      if (p.tempT <= 0) {
        p.tempT = 0;
        setForm(p.baseForm);
        p.exhaustT = C.bond.exhaust_duration;
        showMsg('지침 — 잠시 느려집니다', 1.2);
      }
    }
    if (p.exhaustT > 0) p.exhaustT = Math.max(0, p.exhaustT - dt);

    const mv = moveInput();
    let speed = P.base_move_speed * p.form.stats.speed / 100;
    if (p.exhaustT > 0) speed *= C.bond.exhaust_speed_mult;

    // 이동 기술: 돌진 / 날기
    p.moveCd = Math.max(0, p.moveCd - dt);
    if (pressed('move_skill')) useMoveSkill(mv);
    const FLY = C.move_skills.fly;
    if (p.flyT > 0) {
      p.flyT = Math.max(0, p.flyT - dt);
      speed *= FLY.speed_mult;
    }
    const targetH = p.flyT > 0 ? FLY.height : 0;
    p.h += (targetH - p.h) * Math.min(1, dt * 12);

    if (p.dashT > 0) {
      const S = C.move_skills.dash;
      p.dashT = Math.max(0, p.dashT - dt);
      p.x += p.dashDir.x * speed * S.speed_mult * dt;
      p.y += p.dashDir.y * speed * S.speed_mult * dt;
      const dmg = P.base_damage * p.form.stats.attack / 100 * S.damage_mult * attackMult();
      for (const e of enemies) {
        if (e.dead || e.spawnT > 0 || p.dashHits.includes(e)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < enemyRadius(e) + P.hit_radius + 4) {
          damageEnemy(e, dmg, p.form.attribute, p.dashDir.x * S.knockback, p.dashDir.y * S.knockback);
          p.dashHits.push(e);
        }
      }
      p.vx = p.dashDir.x * speed; p.vy = p.dashDir.y * speed; // 돌진이 끝나면 미끄러지듯 멈춤
    } else {
      // 아이작식 관성: 붙을 때 살짝 늦고, 뗄 때 미끄러지듯 멈춘다
      const v = Core.approachVelocity(p.vx, p.vy, mv.x * speed, mv.y * speed, P.accel, P.decel, dt);
      p.vx = v.x; p.vy = v.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    const r = P.hit_radius;
    if (p.x < FLOOR.x0 + r || p.x > FLOOR.x1 - r) p.vx = 0;
    if (p.y < FLOOR.y0 + r || p.y > FLOOR.y1 - r) p.vy = 0;
    p.x = Math.min(FLOOR.x1 - r, Math.max(FLOOR.x0 + r, p.x));
    p.y = Math.min(FLOOR.y1 - r, Math.max(FLOOR.y0 + r, p.y));
    if (mv.x) p.facing = Math.sign(mv.x);

    const dir = shootInput();
    p.fireCd -= dt;
    if (dir) {
      p.aim = dir;
      if (dir.x) p.facing = Math.sign(dir.x);
      if (p.fireCd <= 0) {
        firePlayer(dir);
        const rate = P.base_fire_rate * p.form.stats.fire_rate / 100 * (p.form.attack_type === 'melee' ? C.melee.rate_mult : 1);
        p.fireCd = 1 / rate;
      }
    }
    if (p.fireCd < 0 && !dir) p.fireCd = 0;

    p.specialCd = Math.max(0, p.specialCd - dt);
    if (pressed('special') && p.specialCd <= 0) useSpecial();
    if (pressed('temp_evolve')) tryTempEvolve();
    if (p.invuln > 0) p.invuln -= dt;
    if (p.swing) { p.swing.t -= dt; if (p.swing.t <= 0) p.swing = null; }
  }

  // ---------- 적 ----------
  function randomSpawnPoint() {
    for (let tries = 0; tries < 30; tries++) {
      const x = FLOOR.x0 + 12 + Math.random() * (FLOOR.x1 - FLOOR.x0 - 24);
      const y = FLOOR.y0 + 12 + Math.random() * (FLOOR.y1 - FLOOR.y0 - 24);
      if (Math.hypot(x - player.x, y - player.y) >= C.enemy.spawn_min_distance) return { x, y };
    }
    return { x: FLOOR.x0 + 20, y: FLOOR.y0 + 20 };
  }

  function spawnEnemy(id) {
    const def = ENEMY[id];
    const pt = randomSpawnPoint();
    enemies.push({
      def, x: pt.x, y: pt.y, hp: def.hp, spawnT: C.enemy.spawn_telegraph,
      state: def.behavior === 'flyer' ? 'drift' : (def.behavior === 'charge' ? 'chase' : 'move'),
      t: 0, vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, h: def.behavior === 'flyer' ? def.params.hover_height : 0,
      fireT: def.params.fire_interval ? def.params.fire_interval * (0.5 + Math.random() * 0.5) : 0,
      diveT: def.params.dive_interval ? def.params.dive_interval * (0.5 + Math.random() * 0.5) : 0,
      tx: 0, ty: 0
    });
    if (def.behavior === 'flyer') {
      const a = Math.PI / 4 + Math.floor(Math.random() * 4) * Math.PI / 2;
      const e = enemies[enemies.length - 1];
      e.vx = Math.cos(a) * def.speed; e.vy = Math.sin(a) * def.speed;
    }
  }

  function spawnWave() {
    const list = C.waves.list;
    const loop = Math.floor(waveIndex / list.length);
    const wave = list[waveIndex % list.length];
    for (const [id, n] of Object.entries(wave)) {
      for (let i = 0; i < n + loop * C.waves.loop_extra; i++) spawnEnemy(id);
    }
    hitThisWave = false;
  }

  function enemyFire(e, n, spreadDeg) {
    const base = Math.atan2(player.y - e.y, player.x - e.x);
    const EB = C.enemy_bullet;
    for (let i = 0; i < n; i++) {
      const a = base + (i - (n - 1) / 2) * spreadDeg * Math.PI / 180;
      spawnBullet({ x: e.x, y: e.y, vx: Math.cos(a) * EB.speed, vy: Math.sin(a) * EB.speed,
        life: 4, r: EB.radius, dmg: EB.damage, attr: e.def.attribute, friendly: false });
    }
    SFX.enemyShot();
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
      if (e.fireT <= 0) { enemyFire(e, P.count, P.spread_deg); e.fireT = P.fire_interval; }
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
    }
  };

  function enemyRadius(e) { return e.def.size * C.enemy.hit_radius_ratio; }

  function updateEnemies(dt) {
    for (const e of enemies) {
      if (e.spawnT > 0) { e.spawnT -= dt; continue; }
      AI[e.def.behavior](e, dt);
      // 넉백
      e.x += e.kx * dt; e.y += e.ky * dt;
      e.kx *= Math.pow(0.001, dt); e.ky *= Math.pow(0.001, dt);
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
    // 서로 겹치지 않게 살짝 밀기 (비행형 제외)
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      if (a.spawnT > 0 || a.def.behavior === 'flyer') continue;
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        if (b.spawnT > 0 || b.def.behavior === 'flyer') continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = enemyRadius(a) + enemyRadius(b);
        if (d > 0 && d < min) {
          const push = (min - d) / 2;
          a.x -= dx / d * push; a.y -= dy / d * push;
          b.x += dx / d * push; b.y += dy / d * push;
        }
      }
    }
  }

  function damageEnemy(e, base, attr, kx, ky) {
    const mult = Core.DamageCalc.multiplier(attr, e.def.attribute, D.attribute_chart);
    e.hp -= Core.DamageCalc.compute(attr, e.def.attribute, base, D.attribute_chart);
    e.flash = C.enemy.hit_flash;
    e.kx += kx; e.ky += ky;
    if (mult > 1) { floatText(e.x, e.y - e.def.size, '×' + mult, '#facc15'); SFX.strong(); }
    else if (mult < 1) { floatText(e.x, e.y - e.def.size, '×' + mult, '#9ca3af'); SFX.hit(); }
    else SFX.hit();
    if (e.hp <= 0 && !e.dead) killEnemy(e);
  }

  function killEnemy(e) {
    e.dead = true;
    SFX.kill();
    if (player.tempT <= 0) player.bond = Math.min(C.bond.max, player.bond + C.bond.per_kill);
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

  // ---------- 웨이브 ----------
  function updateWaves(dt) {
    if (enemies.length > 0) return;
    if (waveTimer <= 0) {
      // 방 클리어
      if (waveIndex > 0 && !hitThisWave && player.tempT <= 0) {
        player.bond = Math.min(C.bond.max, player.bond + C.bond.room_clear_no_hit);
        floatText(player.x, player.y - 30, '무피격 클리어 +' + C.bond.room_clear_no_hit, '#93c5fd');
      }
      waveTimer = C.waves.next_delay;
      if (waveIndex > 0) showMsg('클리어', 0.8);
    }
    waveTimer -= dt;
    if (waveTimer <= 0) { spawnWave(); waveIndex++; waveTimer = 0; }
  }

  // ---------- 메시지 ----------
  let msgT = 0;
  function showMsg(text, dur) { msgEl.textContent = text; msgT = dur; }

  // ---------- 그리기 ----------
  function drawRoom() {
    ctx.fillStyle = '#16161d';
    ctx.fillRect(0, 0, W, H);
    // 벽
    ctx.fillStyle = '#3a3a46';
    ctx.fillRect(RX, RY, RW, RH);
    // 위쪽 벽 앞면 (3/4 시점)
    ctx.fillStyle = '#4a4a58';
    ctx.fillRect(RX + T, RY + 4, RW - 2 * T, T - 4);
    // 바닥
    for (let ty = 0; ty < C.room_tiles.h - 2; ty++) {
      for (let tx = 0; tx < C.room_tiles.w - 2; tx++) {
        ctx.fillStyle = (tx + ty) % 2 ? '#6b6b73' : '#727279';
        ctx.fillRect(FLOOR.x0 + tx * T, FLOOR.y0 + ty * T, T, T);
      }
    }
  }

  function drawShadow(x, y, w) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, w / 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBody(x, footY, size, color, attr, label, opts) {
    const img = sprite(opts.sprite);
    const cy = footY - size / 2 - (opts.h || 0);
    if (img) {
      ctx.save();
      if (opts.facing < 0) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      ctx.drawImage(img, Math.round(x - size / 2), Math.round(cy - size / 2), size, size);
      ctx.restore();
    } else {
      const r = size * 0.42;
      ctx.fillStyle = opts.flash ? '#ffffff' : color;
      ctx.beginPath(); ctx.arc(Math.round(x), Math.round(cy), r, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = ATTR[attr].color;
      ctx.stroke();
      // 바라보는 쪽 눈
      ctx.fillStyle = '#fff';
      ctx.fillRect(Math.round(x + opts.facing * r * 0.45) - 1, Math.round(cy - r * 0.3) - 1, 3, 3);
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${size >= 48 ? 14 : 10}px monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, Math.round(x), Math.round(cy + 2));
    }
  }

  function drawPlayer() {
    const p = player, f = p.form;
    if (p.dead) return;
    if (p.invuln > 0 && Math.floor(p.invuln * 15) % 2 === 0) return; // 깜빡임
    drawShadow(p.x, p.y, f.size * (p.h > 2 ? 0.5 : 0.7));
    if (p.tempT > 0) {
      ctx.strokeStyle = `rgba(253,230,138,${0.5 + 0.5 * Math.sin(time * 12)})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y - f.size / 2, f.size * 0.55, 0, Math.PI * 2); ctx.stroke();
    }
    if (p.dashT > 0) { // 돌진 잔상
      ctx.globalAlpha = 0.35;
      for (let i = 1; i <= 2; i++) {
        drawBody(p.x - p.dashDir.x * i * 8, p.y - p.dashDir.y * i * 8, f.size, f.color, f.attribute, '', { facing: p.facing });
      }
      ctx.globalAlpha = 1;
    }
    drawBody(p.x, p.y, f.size, f.color, f.attribute, String(f.stage), { sprite: f.sprite, facing: p.facing, h: p.h });
    if (p.swing) { // 근접 베기 부채꼴
      const sw = p.swing, a = Math.atan2(sw.dir.y, sw.dir.x), half = C.melee.arc_deg / 2 * Math.PI / 180;
      ctx.fillStyle = `rgba(255,237,180,${0.25 + sw.t / C.melee.swing_time * 0.45})`;
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.arc(p.x, p.y, sw.reach, a - half, a + half); ctx.closePath(); ctx.fill();
    }
  }

  function drawEnemy(e) {
    const def = e.def;
    if (e.spawnT > 0) {
      if (Math.floor(e.spawnT * 12) % 2) {
        ctx.strokeStyle = ATTR[def.attribute].color; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(e.x - 5, e.y - 5); ctx.lineTo(e.x + 5, e.y + 5);
        ctx.moveTo(e.x + 5, e.y - 5); ctx.lineTo(e.x - 5, e.y + 5); ctx.stroke();
      }
      return;
    }
    drawShadow(e.x, e.y, def.size * (def.behavior === 'flyer' ? 0.5 : 0.7));
    const warn = e.state === 'windup' || e.state === 'telegraph';
    drawBody(e.x, e.y, def.size, warn && Math.floor(time * 20) % 2 ? '#fca5a5' : def.color, def.attribute,
      def.behavior[0].toUpperCase(), { sprite: def.sprite, facing: player.x < e.x ? -1 : 1, flash: e.flash > 0, h: e.h });
    // 머리 위 속성 표시
    const top = e.y - def.size - e.h - 4;
    ctx.fillStyle = ATTR[def.attribute].color;
    ctx.fillRect(Math.round(e.x) - 2, Math.round(top), 5, 5);
    if (e.state === 'telegraph') {
      ctx.strokeStyle = 'rgba(239,68,68,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(e.tx, e.ty, 6, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawBullet(b) {
    // 사거리 끝에서 바닥으로 떨어진다
    const P = C.player;
    const lift = b.friendly ? P.shot_lift * Math.min(1, b.life / P.shot_drop_time) : 4;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = b.friendly ? (b.big ? '#fde68a' : '#fb923c') : '#f472b6';
    ctx.beginPath(); ctx.arc(b.x, b.y - lift, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ATTR[b.attr].color; ctx.lineWidth = 1; ctx.stroke();
  }

  const drawList = [];
  function drawWorld() {
    drawList.length = 0;
    if (!player.dead) drawList.push({ y: player.y, k: 0, o: player });
    for (const e of enemies) drawList.push({ y: e.y, k: 1, o: e });
    for (let i = 0; i < POOL_SIZE; i++) if (bullets[i].active) drawList.push({ y: bullets[i].y, k: 2, o: bullets[i] });
    drawList.sort((a, b) => a.y - b.y); // Y좌표 정렬: 아래쪽이 앞
    for (const d of drawList) {
      if (d.k === 0) drawPlayer(); else if (d.k === 1) drawEnemy(d.o); else drawBullet(d.o);
    }
    if (showHitbox) {
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(player.x, player.y, C.player.hit_radius, 0, Math.PI * 2); ctx.stroke();
      for (const e of enemies) { ctx.beginPath(); ctx.arc(e.x, e.y, enemyRadius(e), 0, Math.PI * 2); ctx.stroke(); }
    }
    for (const s of splashes) {
      const k = s.t / 0.18;
      ctx.globalAlpha = k;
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

  function drawHud() {
    const p = player;
    // 데이터 칸 (왼쪽 위)
    for (let i = 0; i < p.maxHp; i++) {
      const x = 8 + i * 11, y = 6;
      ctx.fillStyle = '#1f2937'; ctx.fillRect(x, y, 9, 9);
      const fill = Math.max(0, Math.min(1, p.hp - i));
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(x, y, Math.round(9 * fill), 9);
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, 8, 8);
    }
    // 유대 게이지
    const gx = 8, gy = 19, gw = 60;
    ctx.fillStyle = '#1f2937'; ctx.fillRect(gx, gy, gw, 4);
    const full = p.bond >= C.bond.max;
    ctx.fillStyle = full ? (Math.floor(time * 6) % 2 ? '#fde68a' : '#f59e0b') : '#f59e0b';
    const ratio = p.tempT > 0 ? p.tempT / C.bond.temp_duration : p.bond / C.bond.max;
    ctx.fillRect(gx, gy, Math.round(gw * ratio), 4);
    // 단계 아이콘
    ctx.fillStyle = ATTR[p.form.attribute].color;
    ctx.fillRect(72, 15, 12, 12);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(p.form.stage), 78, 21);
    // 미니맵 (오른쪽 위)
    ctx.strokeStyle = '#9ca3af'; ctx.strokeRect(W - 22.5, 6.5, 14, 9);
    ctx.fillStyle = '#e5e7eb'; ctx.fillRect(W - 18, 9, 5, 4);
    // 필살기 쿨타임 (오른쪽 아래)
    const cx = W - 16, cy = H - 18, cd = p.specialCd / p.form.special.cooldown;
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = cd <= 0 ? '#fde68a' : '#78716c';
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - cd)); ctx.closePath(); ctx.fill();
    // 이동 기술 쿨타임 (필살기 왼쪽)
    const mx = W - 36, my = H - 18, mcd = p.moveCd / C.move_skills[p.form.move_skill].cooldown;
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(mx, my, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mcd <= 0 ? '#93c5fd' : '#78716c';
    ctx.beginPath(); ctx.moveTo(mx, my);
    ctx.arc(mx, my, 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - mcd)); ctx.closePath(); ctx.fill();
    // 비트·열쇠 (왼쪽 아래, 1단계는 0)
    ctx.fillStyle = '#9ca3af'; ctx.font = '8px monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('B 0  K 0', 8, H - 8);
  }

  function updateInfo() {
    const p = player, f = p.form, a = ATTR[f.attribute];
    const rows = [
      { l: 90, t: 3.2, s: `${f.name} · ${C.stage_labels[f.stage]} · <span style="color:${a.color}">${a.label}</span>` },
      { l: 90, t: 8.5, s: p.tempT > 0 ? `일시 진화 ${p.tempT.toFixed(1)}초` : (p.exhaustT > 0 ? `지침 ${p.exhaustT.toFixed(1)}초` : (p.bond >= C.bond.max ? 'Q 일시 진화 가능' : `유대 ${Math.floor(p.bond)}%`)) },
      { l: 90, t: 13.8, s: `${f.attack_type === 'melee' ? '근접' : '원거리'} · ${C.move_skills[f.move_skill].label}${p.flyT > 0 ? ' 중' : ''}` },
      { l: W - 70, t: H - 32, s: `Shift ${C.move_skills[f.move_skill].label}` },
      { l: W - 70, t: H - 21, s: `${C.specials[f.special.name].label}` },
      { l: W - 70, t: 7, s: `웨이브 ${waveIndex}` }
    ];
    const html = rows.filter(r => r.s).map(r =>
      `<div class="row" style="left:${r.l * K}px;top:${r.t * K}px">${r.s}</div>`).join('');
    if (html !== infoEl._last) { infoEl.innerHTML = html; infoEl._last = html; }
  }

  // ---------- 루프 ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    pollActions();
    if (pressed('restart')) { reset(); showMsg('', 0); }
    if (pressed('pause') && !player.dead) { paused = !paused; showMsg(paused ? '일시정지' : '', paused ? 9999 : 0); }
    if (pressed('mute')) { muted = !muted; showMsg(muted ? '소리 끔' : '소리 켬', 0.8); }
    if (pressed('debug_hitbox')) showHitbox = !showHitbox;
    if (pressed('debug_bond') && player.tempT <= 0) player.bond = C.bond.max;

    if (!paused) {
      time += dt;
      updatePlayer(dt);
      updateEnemies(dt);
      updateBullets(dt);
      updateWaves(dt);
      for (const f of floaters) { f.t -= dt; f.y -= 14 * dt; }
      for (let i = splashes.length - 1; i >= 0; i--) { splashes[i].t -= dt; if (splashes[i].t <= 0) splashes.splice(i, 1); }
      for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].t <= 0) floaters.splice(i, 1);
      if (msgT > 0 && msgT < 9000) { msgT -= dt; if (msgT <= 0) msgEl.textContent = ''; }
      if (flashT > 0) flashT -= dt;
    }

    drawRoom();
    drawWorld();
    drawHud();
    if (flashT > 0) { ctx.fillStyle = `rgba(255,255,255,${flashT * 3})`; ctx.fillRect(0, 0, W, H); }
    updateInfo();
    requestAnimationFrame(frame);
  }

  reset();
  if (dataErrors.length) showMsg('데이터 오류: 콘솔을 보세요', 9999);
  requestAnimationFrame(frame);

  // 확인용 (콘솔에서 상태 보기)
  window.__game = { get player() { return player; }, get enemies() { return enemies; }, bullets, spawnEnemy };
})();
