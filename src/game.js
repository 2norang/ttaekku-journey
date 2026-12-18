// 4단계: 타이틀 → 캐시 섬 거점(파트너 · 월드 · 난이도 고르기) → 런(월드 1개, 4층) → 결과 → 거점.
// 런: 시드 던전, 문 잠금, 미니맵, 보물 · 상점 · 이벤트 · 저주 · 비밀 방, 비트 · 열쇠, 중간 보스 · 월드 보스, 진화 선택 창.
// 거점: 소스 코드 · 기록 조각 · 영구 강화 · 도감을 localStorage에 저장한다.
(function () {
  'use strict';

  const D = GAME_DATA, C = D.config, Core = window.Core;
  const BW = C.screen.w, BH = C.screen.h, T = C.tile; // 기본 화면 크기(이보다 작아지지 않는다)
  let W = BW, H = BH; // 실제 화면: 창을 정수배로 꽉 채우도록 fit()이 늘린다
  const ATTR = C.attributes;

  const dataErrors = Core.validateData(D);
  if (dataErrors.length) console.error('데이터 오류', dataErrors);

  const byId = list => Object.fromEntries(list.map(x => [x.id, x]));
  const MON = byId(D.monsters), ENEMY = byId(D.enemies), BOSS = byId(D.bosses), ITEM = byId(D.items);
  // 런마다 바뀐다: 고른 파트너 · 월드 · 난이도
  let PARTNER = D.partners[0];
  let WORLD = D.worlds[0];
  let DIFF = C.difficulty.normal;
  const PARTNER_BY = byId(D.partners);
  // 형태 id → 그 형태를 쓰는 파트너
  const PARTNER_OF = {};
  for (const p of D.partners) for (const id of [p.start_monster].concat(...Object.values(p.routes).map(r => r.forms))) PARTNER_OF[id] = p;
  const EVENTS = D.events, HUB = D.hub;

  // ---------- 화면 ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const wrap = document.getElementById('wrap');
  const infoEl = document.getElementById('info');
  const msgEl = document.getElementById('msg');
  const helpEl = document.getElementById('help');
  const talkEl = document.getElementById('talk');
  const evoEl = document.getElementById('evo');
  const panelEl = document.getElementById('panel');
  const screenEl = document.getElementById('screen');
  let K = 1;
  function fit() {
    // 기기 픽셀 정수배(도트 크기가 고르게)는 그대로 두고, 남는 자리는 검은 여백 대신 화면을 넓혀 채운다
    const dpr = window.devicePixelRatio || 1;
    const dev = Math.max(1, Math.floor(Math.min(innerWidth * dpr / BW, innerHeight * dpr / BH)));
    K = dev / dpr;
    W = Math.max(BW, Math.floor(innerWidth * dpr / dev)); H = Math.max(BH, Math.floor(innerHeight * dpr / dev));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    UI.right = 124 + Math.max(0, Math.min(76, W - BW)); // 화면이 넓으면 오른쪽 패널(실시간 채팅)을 넓힌다
    VP.w = W - UI.left - UI.right; VP.h = H - UI.top - UI.bottom;
    VIEW.cx = VP.x + VP.w / 2; VIEW.cy = VP.y + VP.h / 2;
    const KF = K * BW / 480; // 글씨 크기는 기본 화면 기준(화면이 넓어져도 커지지 않게)
    for (const el of [canvas, wrap]) { el.style.width = W * K + 'px'; el.style.height = H * K + 'px'; }
    for (const [el, f] of [[talkEl, 5], [infoEl, 5.6], [msgEl, 7], [helpEl, 3.2], [evoEl, 4.5], [panelEl, 4], [screenEl, 4.5]]) el.style.fontSize = (f * KF) + 'px';
    msgEl.style.top = (H * K * 0.3) + 'px';
    helpEl.style.bottom = (1 * K) + 'px';
    infoEl._last = null;
  }
  // 방: 15×9 타일(벽 포함). 바닥은 안쪽 13×7.
  let RW = C.room_tiles.w * T, RH = C.room_tiles.h * T;
  let RX = Math.floor((BW - RW) / 2), RY = Math.floor((BH - RH) / 2) + 10; // 방의 세계 좌표(화면 크기와 무관)
  const FLOOR = { x0: RX + T, y0: RY + T, x1: RX + RW - T, y1: RY + RH - T };
  const ROOM_MID = { x: RX + RW / 2, y: RY + RH / 2 }; // 방 크기가 바뀌어도 가운데는 그대로
  // 방 크기(타일, 벽 포함)를 바꾼다. 아이템 방은 작게, 나머지는 기본 크기
  function setRoomTiles(tw, th) {
    RW = tw * T; RH = th * T;
    RX = Math.round(ROOM_MID.x - RW / 2); RY = Math.round(ROOM_MID.y - RH / 2);
    Object.assign(FLOOR, { x0: RX + T, y0: RY + T, x1: RX + RW - T, y1: RY + RH - T });
  }
  const FCX = (FLOOR.x0 + FLOOR.x1) / 2, FCY = (FLOOR.y0 + FLOOR.y1) / 2;
  const DOOR_HALF = C.dungeon.door_width / 2;
  const SIDE_DOOR_RISE = 14; // 옆벽 문이 바닥에서 위로 서 보이는 높이
  // 클립 스튜디오 같은 작업 화면: 위 메뉴줄 · 왼쪽 도구 팔레트 · 오른쪽 내비게이터/레이어/강좌 · 아래 상태줄.
  // 가운데 캔버스에 방을 정수배(2배)로 그리고, 방이 캔버스보다 크면 땍꾸를 따라 화면이 움직인다.
  const UI = { top: 14, left: 26, right: 124, bottom: 12 };
  const VP = { x: UI.left, y: UI.top, w: W - UI.left - UI.right, h: H - UI.top - UI.bottom };
  const HUD_H = UI.top;
  const VIEW = { z: Math.max(1, Math.floor(Math.min(VP.w / 240, VP.h / 150))), cx: VP.x + VP.w / 2, cy: VP.y + VP.h / 2 };
  const cam = { x: RX + RW / 2, y: RY + RH / 2 };
  addEventListener('resize', fit);
  fit();
  const WALL_UP = 14; // 위쪽 벽을 방 위로 더 세워 2.5D 벽 앞면을 높게 보이게
  function updateCamera() {
    const vw = VP.w / VIEW.z, vh = VP.h / VIEW.z;
    const fx = player ? player.x : RX + RW / 2, fy = player ? player.y - 8 : RY + RH / 2;
    cam.x = RW <= vw ? RX + RW / 2 : Math.max(RX + vw / 2, Math.min(RX + RW - vw / 2, guideShown() ? fx - vw / 2 + 40 : fx)); // 설명이 있는 방은 왼쪽에 붙여 두고, 오른쪽 끝에 다가갈 때만 따라간다
    const ry = RY - WALL_UP, rh = RH + WALL_UP;
    cam.y = rh <= vh ? ry + rh / 2 : Math.max(ry + vh / 2, Math.min(ry + rh - vh / 2, fy));
  }
  function beginWorldView() {
    ctx.save();
    ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    ctx.imageSmoothingEnabled = false; // 확대할 때 도트가 번지지 않게(번지면 움직일 때 가장자리가 어른거림)
    updateCamera();
    const [shx, shy] = talkShake(); // 대사 연출의 화면 흔들림(정수 픽셀)
    ctx.translate(Math.round(VIEW.cx) + shx, Math.round(VIEW.cy) + shy);
    ctx.scale(VIEW.z, VIEW.z);
    ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
  }

  // ---------- 스프라이트 (없으면 플레이스홀더) ----------
  const spriteCache = {};
  for (const pt of D.partners) if (pt.avatar) setTimeout(() => sprite(pt.avatar), 0); // 주인공 그림 미리 읽기
  // 자세 · 표정 줄이 있는 주인공 시트: 그림 경로 → { cell, poses, rows, exprs }
  const AVATAR_SHEET = {};
  for (const pt of D.partners) if (pt.avatar && pt.avatar_sheet) AVATAR_SHEET[pt.avatar] = pt.avatar_sheet;
  function avatarRow(path, pose, frame, expr) {
    const m = AVATAR_SHEET[path];
    if (!m) return 0;
    const e = Math.max(0, m.exprs.indexOf(expr || 'normal'));
    return e * m.poses + (m.rows[pose] || 0) + (frame || 0);
  }
  // 화면 그림(땍꾸 채널아트 · 유튜브 커버를 도트로 바꾼 것, tools/pixelize.py)
  const UI_IMG = { title: 'assets/ui/title_bg.png?v=2', hub: 'assets/ui/hub_bg.png?v=2', mug: 'assets/ui/mugshot.png',
    logo: 'assets/ui/title_logo.png?v=2', sub: 'assets/ui/title_sub.png?v=2', press: 'assets/ui/title_press.png' };
  setTimeout(() => Object.values(UI_IMG).forEach(p => sprite(p)), 0);
  function drawBg(key, dim) {
    const img = sprite(UI_IMG[key]);
    ctx.fillStyle = '#0c0a09'; ctx.fillRect(0, 0, W, H);
    if (img) {
      // 정수배(늘이면 도트 크기가 들쭉날쭉)로 가운데에 놓고, 화면이 그림보다 넓으면 남는 가장자리를 거울로 뒤집은 그림으로 이어 채운다
      const k = Math.max(1, Math.round(Math.max(W / img.width, H / img.height))), w = img.width * k, h = img.height * k;
      const x0 = Math.floor((W - w) / 2), y0 = Math.floor((H - h) / 2);
      ctx.imageSmoothingEnabled = false;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const x = x0 + i * w, y = y0 + j * h;
        if (x >= W || y >= H || x + w <= 0 || y + h <= 0) continue;
        ctx.save(); ctx.translate(x + (i ? w : 0), y + (j ? h : 0)); ctx.scale(i ? -1 : 1, j ? -1 : 1);
        ctx.drawImage(img, 0, 0, w, h); ctx.restore();
      }
    }
    if (dim) { ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(0, 0, W, H); }
  }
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
  // 땍꾸 목소리(assets/voice, TTS 녹음을 다듬은 것): 상황 이름 → 파일 여러 개 중 하나.
  // 한 번에 한 목소리만(우선순위가 높으면 끊고 튼다), 상황마다 쉬는 간격이 있다. M(소리 끔)이면 안 난다
  const VOICE = C.voice || { clips: {}, volume: 0 };
  // 바탕화면 바로가기는 file://로 여는데 거기서는 fetch가 막힌다. 그래서 <audio>로 읽고 튼다
  const voiceEl = {};
  let voiceQ = []; // 나오는 중 · 이어 틀 목소리: { el, timer, pri, s 시작, e 끝 }(초)
  const voiceLast = {};
  function loadVoices() {
    for (const list of Object.values(VOICE.clips)) for (const f of list.files) {
      if (voiceEl[f]) continue;
      const el = voiceEl[f] = new Audio('assets/voice/' + f + '.wav');
      el.preload = 'auto'; el.volume = VOICE.volume;
    }
  }
  // after: 지금 나오는 목소리를 끊지 않고 끝난 뒤에 이어서 튼다(후원 감사 → 룰렛 안내처럼)
  function voice(name, after) {
    const v = VOICE.clips[name];
    if (muted || !v) return;
    try {
      loadVoices();
      const t = performance.now() / 1000, pri = v.priority || 0;
      if (voiceLast[name] != null && t - voiceLast[name] < (v.cooldown || 0)) return;
      if (v.chance != null && Math.random() > v.chance) return;
      let at = t;
      voiceQ = voiceQ.filter(q => q.e > t); // 끝난 것은 뺀다
      if (voiceQ.length) {
        if (after) at = voiceQ[voiceQ.length - 1].e + 0.08;
        else { // 지금 나오는 목소리의 우선순위만 본다(뒤에 잡아 둔 것은 제 우선순위)
          const cur = voiceQ.find(q => q.s <= t) || voiceQ[0];
          if (pri <= cur.pri) return;
          for (const q of voiceQ) { clearTimeout(q.timer); q.el.pause(); } // 이어 틀려고 잡아 둔 것까지 모두 끊는다
          voiceQ = [];
        }
      }
      const el = voiceEl[v.files[Math.floor(Math.random() * v.files.length)]];
      if (!(el.duration > 0)) return; // 아직 못 읽었으면 이번엔 건너뛴다
      const play = () => { if (muted) return; el.currentTime = 0; el.play().catch(() => {}); };
      const q = { el, timer: 0, pri, s: at, e: at + el.duration };
      if (at > t) q.timer = setTimeout(play, (at - t) * 1000); else play();
      voiceQ.push(q); voiceLast[name] = at;
    } catch (e) { /* 목소리는 없어도 된다 */ }
  }
  function voiceBusy() { return voiceQ.some(q => q.e > performance.now() / 1000); }
  // 혼잣말: 아무 목소리 · 대사도 없을 때 가끔(voice.idle_every 초). 채팅 · 후원이 몰리면 '바쁘니까 말 걸지 마세요'
  let idleVoiceT = 40;
  function updateIdleVoice(dt) {
    if (talk || evoMenu || choiceMenu || (idleVoiceT -= dt) > 0) return;
    if (voiceBusy()) { idleVoiceT = 3; return; }
    const E = VOICE.idle_every || [30, 60], now = performance.now() / 1000;
    idleVoiceT = E[0] + Math.random() * (E[1] - E[0]);
    const crowd = dono.video || dono.wheel || chatLog.filter(m => now - m.t0 < 6).length >= 4;
    voice(crowd || Math.random() < 0.3 ? 'idle_busy' : 'idle_rest');
  }
  // 숨소리: 걸러 낸 잡음. 들이쉴 때는 점점 커지는 높은 "습", 내쉴 때는 확 퍼졌다 잦아드는 낮은 "후"
  function breath(dur, f0, f1, vol, inhale) {
    if (muted) return;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime, n = Math.floor(audio.sampleRate * dur);
      const buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const src = audio.createBufferSource(); src.buffer = buf;
      const f = audio.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = audio.createGain(), v = vol * C.sound.volume;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + (inhale ? dur * 0.85 : 0.04));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(audio.destination);
      src.start(t); src.stop(t + dur);
    } catch (e) { /* 소리는 없어도 된다 */ }
  }
  const SFX = {
    shout: () => { beep(330, 0.16, 'sawtooth', 0.6, 520); breath(0.2, 1800, 900, 0.8, false); },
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
    bossPhase: () => beep(120, 0.5, 'sawtooth', 0.8, 400),
    warning: () => { for (let i = 0; i < 4; i++) setTimeout(() => beep(i % 2 ? 520 : 700, 0.22, 'square', 0.35), i * 300); },
    // 메뉴: 짧고 높은 단말기 삑 소리. 이동은 한 번, 결정은 두 번 올라가는 소리, 뒤로는 내려가는 소리
    uiMove: () => beep(1760, 0.03, 'square', 0.22),
    uiSelect: () => { beep(1568, 0.05, 'square', 0.3); setTimeout(() => beep(2093, 0.08, 'square', 0.3), 55); },
    uiBack: () => { beep(1318, 0.04, 'square', 0.25); setTimeout(() => beep(880, 0.06, 'square', 0.25), 45); },
    uiError: () => beep(196, 0.12, 'square', 0.35),
    lob: () => beep(300, 0.12, 'triangle', 0.45, 520),
    brush: () => breath(0.06, 2400, 1400, 0.25, false),
    lobLand: () => beep(110, 0.18, 'sawtooth', 0.5, 50)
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
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); if (!e.repeat) saveCheckpoint(); return; } // 브라우저 '페이지 저장' 대신 게임 저장
    keys.add(e.code);
    if (!e.repeat) tapped.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  // 마우스(펜 태블릿도 마우스로 들어온다): 왼쪽 = 펜 쏘기(커서 쪽), 오른쪽 = 붓. 캔버스 픽셀 좌표로 바꿔 둔다
  const mouse = { sx: 0, sy: 0, on: false, left: false, right: false };
  function mouseAt(e) {
    const r = canvas.getBoundingClientRect();
    mouse.sx = (e.clientX - r.left) * canvas.width / r.width; mouse.sy = (e.clientY - r.top) * canvas.height / r.height;
    mouse.on = mouse.sx >= VP.x && mouse.sx < VP.x + VP.w && mouse.sy >= VP.y && mouse.sy < VP.y + VP.h;
  }
  addEventListener('mousemove', mouseAt);
  const wakeAudio = () => { try { if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); loadVoices(); } catch (e) { /* 소리는 없어도 된다 */ } };
  addEventListener('keydown', wakeAudio, { once: true }); addEventListener('mousedown', wakeAudio, { once: true });
  addEventListener('mousedown', e => { mouseAt(e); if (mode !== 'run' || !mouse.on) return; if (e.button === 0) mouse.left = true; if (e.button === 2) mouse.right = true; });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.left = false; if (e.button === 2) mouse.right = false; });
  addEventListener('contextmenu', e => { if (mode === 'run') e.preventDefault(); });
  addEventListener('blur', () => { mouse.left = mouse.right = false; });
  const mouseWorld = () => ({ x: cam.x + (mouse.sx - VIEW.cx) / VIEW.z, y: cam.y + (mouse.sy - VIEW.cy) / VIEW.z });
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
    if (!x && !y && mouse.left && curTool().id !== 'brush' && player) { // 마우스: 커서 쪽 아무 각도로
      const m = mouseWorld(), dx = m.x - player.x, dy = m.y - (player.y - 8), n = Math.hypot(dx, dy);
      if (n > 2) return { x: dx / n, y: dy / n };
    }
    let dz = 0;
    if (pad) {
      const ax = pad.axes[2] || 0, ay = pad.axes[3] || 0;
      if (Math.hypot(ax, ay) > C.pad.deadzone) { x = ax; y = ay; dz = C.pad.deadzone; }
    }
    return Core.snap8(x, y, dz);
  }

  // 자동 사격(접근성 옵션): 방향키를 안 누르면 가장 가까운 적 쪽 4방향으로 쏜다
  function autoAim() {
    if (!save.options.auto_fire || !enemies) return null;
    let best = null, bd = 1e9;
    for (const e of enemies) {
      if (e.dead || e.spawnT > 0 || e.hidden) continue;
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) return null;
    return C.player.shoot_directions === 4 ? Core.snap4(best.x - player.x, best.y - player.y, 0) : Core.snap8(best.x - player.x, best.y - player.y, 0);
  }

  // ---------- 간접 공격 (F): 채우기 페인트통이 커서 쪽으로 포물선을 그리며 날아가 쏟아진다. 맞은 적은 잠시 멈춘다 ----------
  // 적과 탄 위를 넘어가고, 모래 속에 숨은 일반 적도 끌어낸다(보스는 제외).
  const lobs = [];
  function fireLob(dir) {
    const L = C.lob, range = C.player.base_range * stat('range') / 100 * L.range_mult;
    let far = range;
    if (mouse.on && !padButton('lob')) { // 키보드 F: 커서 자리에 떨어뜨린다(사거리 안에서). 패드는 마지막 입력 방향
      const m = mouseWorld(), dx = m.x - player.x, dy = m.y - player.y, d = Math.hypot(dx, dy);
      if (d > 1) { dir = { x: dx / d, y: dy / d }; far = Math.max(L.min_range, Math.min(range, d)); }
    }
    const t = inFloor(player.x + dir.x * far, player.y + dir.y * far, 6);
    const color = L.colors[Math.floor(Math.random() * L.colors.length)];
    lobs.push({ color, art: paintSplat(L.radius, color), sx: player.x, sy: player.y, tx: t.x, ty: t.y, t: 0, T: L.flight_time, dmg: baseDamage() * L.damage_mult, attr: player.form.attribute, el: playerElement() });
    player.lobCd = L.cooldown; tutMark('lob');
    SFX.lob();
  }
  // 페인트가 튄 자국: 울퉁불퉁한 웅덩이에서 길이가 제각각인 줄기가 사방으로 뻗고, 끝에는 방울이 달리거나 떨어져 나간다.
  // 던질 때 한 번 만들어 두고, 날아가는 동안은 테두리(line)만, 떨어지면 채운 그림(fill)을 쓴다
  const SPLAT_SQ = 0.55; // 바닥에 누운 만큼 세로로 눌린 비율
  function paintSplat(R, color) {
    const rnd = (a, b) => a + Math.random() * (b - a), hw = Math.ceil(R * 1.25), hh = Math.ceil(hw * SPLAT_SQ), w = hw * 2 + 1, h = hh * 2 + 1;
    const on = new Uint8Array(w * h), at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on[y * w + x];
    const blob = (x, y, r) => {
      for (let j = Math.max(0, Math.ceil(hh + (y - r) * SPLAT_SQ)); j <= Math.min(h - 1, hh + (y + r) * SPLAT_SQ); j++)
        for (let i = Math.max(0, Math.ceil(hw + x - r)); i <= Math.min(w - 1, hw + x + r); i++)
          if (Math.hypot(i - hw - x, (j - hh) / SPLAT_SQ - y) <= r) on[j * w + i] = 1;
    };
    blob(0, 0, R * 0.36);
    const n = 12 + Math.floor(Math.random() * 3), turn = rnd(0, 6.28);
    for (let i = 0; i < n; i++) {
      const a = turn + (i + rnd(-0.28, 0.28)) / n * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
      const len = R * (i % 2 ? rnd(0.5, 0.72) : rnd(0.8, 1)), thick = R * rnd(0.1, 0.15);
      blob(cx * R * 0.3, cy * R * 0.3, R * rnd(0.1, 0.17)); // 웅덩이 가장자리를 울퉁불퉁하게
      for (let d = R * 0.3; d < len; d++) blob(cx * d, cy * d, Math.max(1.3, thick * (1 - (d - R * 0.3) / (len - R * 0.3)))); // 갈수록 가는 줄기
      blob(cx * len, cy * len, rnd(2, R * 0.085)); // 끝에 달린 방울
      if (i % 2 || Math.random() < 0.5) { const d = Math.min(R * 1.18, len + R * rnd(0.14, 0.3)); blob(cx * d, cy * d, rnd(1.6, 2.6)); } // 떨어져 나간 방울
    }
    const cvs = [0, 1].map(() => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; });
    const f = cvs[0].getContext('2d'), l = cvs[1].getContext('2d'), dark = shade(color, -0.3), lit = shade(color, 0.35);
    l.fillStyle = color;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue;
      f.fillStyle = !at(x, y + 1) ? dark : at(x, y - 1) && !at(x, y - 2) && at(x - 2, y) && at(x + 2, y) ? lit : color; // 아래 가장자리는 어둡게, 위쪽은 물기 반짝임
      f.fillRect(x, y, 1, 1);
      if (!at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1)) l.fillRect(x, y, 1, 1);
    }
    return { fill: cvs[0], line: cvs[1], hw, hh };
  }
  function drawPaintSplats() { // 바닥에 깔린다(캐릭터 발 밑). 떨어진 순간 0.1초 동안 퍼진다
    for (const s of splashes) {
      if (s.kind !== 'paint') continue;
      const k = Math.min(1, 0.4 + (s.t0 - s.t) / 0.1 * 0.6), A = s.art;
      ctx.globalAlpha = Math.max(0, Math.min(1, s.t / 0.4)) * 0.9;
      ctx.drawImage(A.fill, Math.round(s.x - A.hw * k), Math.round(s.y - A.hh * k), Math.round(A.fill.width * k), Math.round(A.fill.height * k));
    }
    ctx.globalAlpha = 1;
  }
  // 페인트를 뒤집어쓴 적: stunT 동안 움직이지도 쏘지도 않고, 닿아도 아프지 않다. 보스는 짧게, 풀린 뒤 한동안은 다시 안 멈춘다
  function stunEnemy(e, color) {
    const L = C.lob;
    if (e.dead || e.hidden || (e.isBoss && (e.invulnT > 0 || e.stunSafe > 0))) return;
    e.stunT = e.isBoss ? L.boss_stun : L.stun;
    if (e.isBoss) e.stunSafe = L.boss_stun + L.boss_immune;
    e.stunColor = color; e.stunArt = null; e.stunFace = player.x < e.x ? -1 : 1; e.kx = e.ky = 0;
  }
  function updateLobs(dt) {
    for (let i = lobs.length - 1; i >= 0; i--) {
      const b = lobs[i];
      b.t += dt;
      if (b.t < b.T) continue;
      lobs.splice(i, 1);
      const R = C.lob.radius;
      for (const e of enemies) {
        if (e.dead || e.spawnT > 0) continue;
        if (Math.hypot(e.x - b.tx, e.y - b.ty) > R + enemyRadius(e)) continue;
        if (e.hidden && !e.isBoss) { e.hidden = false; e.state = 'up'; e.t = e.def.params.up_time; }
        const d = Math.hypot(e.x - b.tx, e.y - b.ty) || 1;
        damageEnemy(e, b.dmg, b.attr, (e.x - b.tx) / d * 60, (e.y - b.ty) / d * 60, b.el);
        stunEnemy(e, b.color);
      }
      splashes.push({ x: b.tx, y: b.ty, t: 1.2, t0: 1.2, kind: 'paint', art: b.art }); // 바닥에 페인트가 쏟아진다
      SFX.lobLand();
    }
  }
  function drawLobs() {
    for (const b of lobs) {
      const k = b.t / b.T, x = b.sx + (b.tx - b.sx) * k, y = b.sy + (b.ty - b.sy) * k;
      const rise = q => 4 * C.lob.arc_height * q * (1 - q) + 6 * (1 - q);
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(time * 20); // 떨어질 자리: 페인트가 퍼질 모양의 테두리
      ctx.drawImage(b.art.line, Math.round(b.tx) - b.art.hw, Math.round(b.ty) - b.art.hh); ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = b.color; // 뒤로 흘리는 페인트 방울
      for (let i = 1; i <= 5; i++) { const q = k - i * 0.055; if (q > 0) { const w = 4 - Math.ceil(i / 2); ctx.fillRect(Math.round(b.sx + (b.tx - b.sx) * q), Math.round(b.sy + (b.ty - b.sy) * q - rise(q) + i), w, w); } }
      // 채우기 페인트통: 쇠 통 · 손잡이 · 넘치는 페인트. 돌면서 날아간다
      ctx.save(); ctx.translate(Math.round(x), Math.round(y - rise(k))); ctx.rotate((b.tx < b.sx ? -1 : 1) * k * Math.PI * 2.2);
      ctx.fillStyle = '#1c1917'; ctx.fillRect(-7, -6, 14, 13);
      ctx.fillStyle = '#9ca3af'; ctx.fillRect(-6, -5, 12, 11);
      ctx.fillStyle = '#e5e7eb'; ctx.fillRect(-5, -3, 2, 8);
      ctx.fillStyle = b.color; ctx.fillRect(-6, -6, 12, 3); ctx.fillRect(0, -3, 3, 5); ctx.fillRect(4, -3, 2, 3);
      ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, -6, 6, Math.PI, 0); ctx.stroke();
      ctx.restore();
    }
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
        b.life = o.life; b.r = o.r; b.dmg = o.dmg; b.attr = o.attr; b.el = o.el;
        b.friendly = o.friendly; b.pierce = o.pierce || 0; b.big = !!o.big;
        b.homing = o.homing || 0; b.kb = o.kb || 1; b.stay = !!o.stay; b.ink = !!o.ink;
        b.src = o.friendly ? null : (o.src || enemyName(curEnemy));
        b.tool = o.tool || 'pen';
        b.bounces = (o.bounces || 0) + mirrorBounces();
        b.hits.length = 0;
        return b;
      }
    }
    return null;
  }
  function clearBullets() { for (const b of bullets) b.active = false; }
  // 미러 성: 모든 탄이 벽에 한 번 튕긴다
  // 장치: 휴지통 바다는 층마다 다르다
  // 원고 1화(item_set)는 그 세트 물건만, 다른 월드는 세트 없는 물건 중 그 월드 것
  function itemInWorld(i) {
    if (WORLD.item_set) return i.set === WORLD.item_set;
    return !i.set && (!i.worlds || i.worlds.includes(WORLD.id));
  }
  function gimmick() { return (floor && floor.theme && floor.theme.gimmick) || (WORLD && WORLD.gimmick); }
  function stageTitle() {
    return WORLD.deadline ? `${WORLD.name} · ${floor.index + 1}/${WORLD.floors.length} ${floor.theme.name}` : `${WORLD.name} ${floor.index + 1}층 · ${floor.theme.name}`;
  }
  function mirrorBounces() { const g = WORLD && mode === 'run' && gimmick(); return g === 'mirror' || g === 'layer' ? C[g].bounces : 0; }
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
  function showMsg(text, dur) { msgEl.innerHTML = text; msgT = dur; chatEvent(String(text).replace(/<br>/g, ' ').replace(/<[^>]+>/g, '')); }

  // ---------- 상태 ----------
  // run: 한 판 전체. floor: 지금 층. room: 지금 방.
  let run, floor, room, roomState, player, enemies, paused, showHitbox = false, time = 0, wtime = 0 /* 적의 시간: 안개 속에서 느리게 흐른다 */, hurtFlashT = 0, flashT = 0, fadeT = 0, warnT = 0;
  let evoMenu = null; // { cands, sel }
  let choiceMenu = null; // 이벤트 선택지 { ev, sel }
  let hitThisRoom = false;
  // mode: title(타이틀) / hub(캐시 섬) / run(던전) / result(런 결과)
  let mode = 'title', hub = null, result = null, deathT = 0;

  // ---------- 저장 ----------
  function loadSave() {
    try { return Core.Meta.normalize(JSON.parse(localStorage.getItem(C.meta.save_key))); }
    catch (e) { return Core.Meta.newSave(); }
  }
  function writeSave() {
    try { localStorage.setItem(C.meta.save_key, JSON.stringify(save)); } catch (e) { /* 저장 못 해도 게임은 된다 */ }
  }
  let save = loadSave();

  function seedFromUrl() {
    const s = new URLSearchParams(location.search).get('seed');
    return s != null && /^\d+$/.test(s) ? Number(s) >>> 0 : null;
  }
  function randomSeed() { return Math.floor(Math.random() * 1e9) >>> 0; }

  // opts: { partner, world, difficulty }. 없으면 지난번 고른 것.
  // ---------- 중간 저장(Ctrl+S) ----------
  // 층(라운드)마다 한 번만. 쓰러진 뒤 작업실에서 '이어하기'를 고르면 저장한 층의 처음부터, 저장할 때의 체력 · 장비 · 도구로 다시 시작
  function saveCheckpoint() {
    if (mode !== 'run' || !run || !player || player.dead) return;
    if (run.savedFloor === run.floorIndex) { chatEvent('이 층에서는 이미 저장했어요 (층마다 한 번)', 'warn'); SFX.uiError(); return; }
    run.savedFloor = run.floorIndex;
    save.checkpoint = {
      partner: PARTNER.id, world: WORLD.id, difficulty: run.difficulty, seed: run.seed, floorIndex: run.floorIndex,
      hp: player.hp, form: player.baseForm.id, route: player.route, bond: player.bond, tool: player.tool || 0,
      items: run.items.slice(), codes: Object.assign({}, run.codes), bits: run.bits, keys: run.keys,
      forms: run.forms.slice(), deadline: run.deadline, floorsCleared: run.floorsCleared, bossesKilled: run.bossesKilled
    };
    writeSave(); SFX.item();
    chatEvent(`저장 완료! 쓰러지면 ${WORLD.floors[run.floorIndex].name}부터 다시`, 'save');
    msgEl.innerHTML = '저장했습니다'; msgT = 1.2;
  }
  function resumeCheckpoint() {
    const cp = save.checkpoint;
    if (!cp) return;
    newRun(cp.seed, { partner: cp.partner, world: cp.world, difficulty: cp.difficulty, resume: cp });
  }
  function checkpointLabel() {
    const cp = save.checkpoint, w = cp && D.worlds.find(x => x.id === cp.world);
    return w && w.floors[cp.floorIndex] ? `${w.name} · ${cp.floorIndex + 1}층 ${w.floors[cp.floorIndex].name}` : '';
  }

  function newRun(seed, opts) {
    helpEl.style.visibility = '';
    const o = Object.assign({}, save.last, opts || {});
    PARTNER = PARTNER_BY[o.partner] && Core.Meta.isUnlocked(save, PARTNER_BY[o.partner].unlock) ? PARTNER_BY[o.partner] : D.partners[0];
    WORLD = D.worlds.find(w => w.id === o.world && Core.Meta.isUnlocked(save, w.unlock)) || D.worlds[0];
    const diffId = C.difficulty[o.difficulty] && Core.Meta.difficultyUnlocked(save, C.difficulty[o.difficulty]) ? o.difficulty : 'normal';
    DIFF = C.difficulty[diffId];
    if (DIFF.daily_seed) seed = (Core.Meta.dailySeed() + WORLD.id * 7919) >>> 0;
    save.last = { partner: PARTNER.id, world: WORLD.id, difficulty: diffId };
    writeSave();
    showHitbox = !!save.options.show_hitbox;
    const start = MON[PARTNER.start_monster];
    const poolRng = Core.mulberry32(seed ^ 0x9e3779b9);
    const bonus = Core.Meta.bonuses(save, HUB.upgrades);
    run = {
      seed, floorIndex: 0, items: [], codes: {}, tags: {},
      mods: Core.itemMods([], ITEM, modOpts()),
      pool: Core.shuffle(poolRng, D.items.filter(i => itemInWorld(i) && i.type !== 'consumable').map(i => i.id)),
      clear: false, bonus,
      bits: bonus.start_bits, keys: 0,
      kills: {}, bossesKilled: 0, floorsCleared: 0, fragmentsBonus: 0, forms: [start.id],
      debugCodes: false, rng: Core.mulberry32(seed ^ 0x51ed27),
      difficulty: diffId, stormClock: 0, stormOn: false,
      flags: ['enter:' + WORLD.id], revived: false, collapseT: 0,
      cartridge: null, cartT: 0, cartForm: null, fusion: null, slots: new Array(C.item_slots).fill(null), buffs: [],
      deadline: WORLD.deadline ? C.deadline.start_hours : null, late: false
    };
    mode = 'run'; result = null; deathT = 0; choiceMenu = null; resetDono();
    screenEl.style.display = 'none';
    player = {
      x: FCX, y: FCY,
      baseForm: start, form: start, route: 'normal',
      hp: start.stats.hp * C.player.hp_per_cell + bonus.start_hp,
      invuln: 0, fireCd: 0, specialCd: 0, bond: save.awakened[PARTNER.id] ? C.bond.max : 0,
      tempT: 0, exhaustT: 0, aim: { x: 0, y: 1 }, inputDir: { x: 0, y: 1 }, look: { x: 0, y: 1 }, facing: 1, dead: false,
      vx: 0, vy: 0, meleeCd: 0, moveCd: 0, dashT: 0, dashDir: { x: 0, y: 1 }, dashHits: [], flyT: 0, h: 0,
      swing: null
    };
    paused = false; evoMenu = null; evoEl.style.display = 'none';
    floaters.length = 0; splashes.length = 0;
    const cp = o.resume;
    if (cp && MON[cp.form] && WORLD.floors[cp.floorIndex]) { // 이어하기: 저장한 층 처음부터
      run.items = cp.items.filter(id => ITEM[id]);
      run.mods = Core.itemMods(run.items, ITEM, modOpts());
      run.tags = Core.itemTags(run.items, ITEM);
      run.pool = run.pool.filter(id => !run.items.includes(id));
      Object.assign(run, { codes: cp.codes || {}, bits: cp.bits || 0, keys: cp.keys || 0, forms: cp.forms || run.forms,
        deadline: cp.deadline, floorsCleared: cp.floorsCleared || 0, bossesKilled: cp.bossesKilled || 0, savedFloor: cp.floorIndex });
      player.baseForm = player.form = MON[cp.form]; player.route = cp.route || 'normal';
      player.bond = cp.bond || 0; player.tool = cp.tool || 0;
      player.hp = Math.min(maxHp(), Math.max(0.5, cp.hp));
      startFloor(cp.floorIndex);
      chatEvent(`이어하기: ${WORLD.floors[cp.floorIndex].name}부터 다시`, 'save');
    } else startFloor(0);
    showMsg(stageTitle(), 1.6);
  }

  function maxHp() { return Math.max(0.5, player.baseForm.stats.hp * C.player.hp_per_cell + run.mods.max_hp + run.bonus.start_hp); }
  function codesForEvolution() {
    if (run.debugCodes) { const t = {}; for (const k of Object.keys(C.code_families)) t[k] = 999; return t; }
    return Core.Meta.totalCodes(save.codes, run.codes);
  }

  // 지금 열려 있는 것들 (결과 화면에서 새로 열린 것을 보여 주려고)
  function unlockSnapshot() {
    const out = [];
    for (const p of D.partners) if (Core.Meta.isUnlocked(save, p.unlock)) out.push(`파트너 ${p.child} · ${MON[p.start_monster].name}`);
    for (const w of D.worlds) if (Core.Meta.isUnlocked(save, w.unlock)) out.push(`월드 ${w.name}`);
    for (const p of D.partners) if (save.awakened[p.id]) out.push(`덕목 ${p.virtue} 각성`);
    for (const [id, d] of Object.entries(C.difficulty)) if (Core.Meta.difficultyUnlocked(save, d)) out.push(`난이도 ${d.label}`);
    for (const key of Core.Meta.codeRoutes(D.partners, save.codes)) {
      const [pid, route] = key.split(':'), r = PARTNER_BY[pid].routes[route];
      out.push(`${C.route_labels[route]} 루트 ${MON[r.forms[r.forms.length - 1]].name}`);
    }
    return out;
  }

  // 런을 끝내고 결과를 저장한다 (쓰러짐 · 클리어 · 포기 모두)
  function endRun(how) {
    if (mode === 'run') try { localStorage.setItem('tj_tutorial', '1'); } catch (e) { /* 저장 못 해도 된다 */ } // 한 판을 끝냈으면 재도전부터 튜토리얼은 건너뛴다
    talk = null; chatLog = []; renderTalk(); tut = null; cutIn = null; resetDono(); stroke = null; strokes = [];
    if (mode !== 'run') return;
    const res = {
      floorsCleared: run.floorsCleared, bossesKilled: run.bossesKilled, clear: how === 'clear',
      codes: run.codes, kills: run.kills, forms: run.forms,
      fragmentsBonus: run.fragmentsBonus + (how === 'clear' && run.deadline != null && !run.late ? Math.floor(run.deadline) * C.deadline.fragments_per_hour : 0),
      world: WORLD.id, difficulty: run.difficulty, flags: run.flags,
      fragmentMult: DIFF.fragments * (run.late ? C.deadline.late_fragments : 1),
      partner: PARTNER.id, final: WORLD.ending === 'final', form: player.baseForm.id
    };
    // 이 월드를 처음 깨면 엔딩 (5단계: 스택 탑 = 노멀 엔딩)
    let endingId = how === 'clear' && WORLD.ending && !save.flags['ending_' + WORLD.ending] ? WORLD.ending : null;
    if (endingId) run.flags.push('ending_' + endingId);
    const before = unlockSnapshot();
    const out = Core.Meta.commitRun(save, res, Object.assign({}, C.meta.fragments, { virtue: C.virtue }));
    save = out.save;
    if (how === 'clear' && save.checkpoint && save.checkpoint.world === WORLD.id) delete save.checkpoint; // 끝까지 깼으면 중간 저장은 지운다
    // 트루 엔딩: 마지막 월드를 깼고, 8명 모두 깨고 각성까지 마쳤으면 (한 번)
    if (how === 'clear' && WORLD.ending === 'final' && !save.flags.ending_true && Core.Meta.trueReady(save, D.partners)) {
      endingId = 'true'; save.flags.ending_true = true;
    }
    writeSave();
    const after = unlockSnapshot();
    const unlocked = after.filter(x => !before.includes(x));
    const killTotal = Object.values(run.kills).reduce((a, b) => a + b, 0);
    result = { how, res, fragments: out.fragments, killTotal, deadline: run.deadline, late: run.late, floor: floor.index + 1, form: player.baseForm, seed: run.seed,
      bitsLost: run.bits, items: run.items.length, unlocked, world: WORLD, diff: DIFF, partner: PARTNER };
    evoMenu = null; choiceMenu = null; evoEl.style.display = 'none';
    msgEl.textContent = ''; msgT = 0;
    if (endingId) { mode = 'ending'; ending = { def: HUB.endings[endingId], page: 0 }; renderEnding(); }
    else { mode = 'result'; renderResult(); }
  }
  function stat(k) {
    const base = run.fusion && player.form === player.baseForm ? Math.max(player.form.stats[k], MON[run.fusion].stats[k]) : player.form.stats[k];
    return base * (run.mods[k] || 1) * buffMult(k);
  }
  function buffMult(k) { let m = 1; for (const b of run.buffs || []) if (b.stat === k) m *= b.mult; return m; }
  // 지금 쓰는 기본 공격 모양: 카트리지 > 패치 모듈 > 기록 융합 > 형태
  function shotForm() { return run.cartT > 0 && run.cartForm ? MON[run.cartForm] : run.fusion && player.form === player.baseForm ? MON[run.fusion] : player.form; }
  function shotId() { return run.cartT > 0 && run.cartForm ? MON[run.cartForm].shot : run.mods.shot || shotForm().shot; }

  function startFloor(i) {
    run.floorIndex = i;
    const th = WORLD.floors[i];
    // 정해진 지도가 있으면 그대로(적 배치도 매번 같게), 없으면 무작위 생성
    const fseed = th.layout ? (1000 + (i + 1) * 7919) >>> 0 : (run.seed + (i + 1) * 7919) >>> 0;
    const map = th.layout ? Core.DungeonGenerator.fromLayout(th.layout, fseed) : Core.DungeonGenerator.generate(fseed, C.dungeon);
    floor = {
      index: i, seed: fseed, theme: th, map, lectureIdx: 0,
      state: map.rooms.map(r => ({
        visited: false, known: false,
        cleared: !(r.type === 'normal' || r.type === 'boss'),
        spawned: false, pedestal: null, trapdoor: false, bossDone: false,
        pickups: [], shop: null, event: null, found: false,
        hinted: PARTNER.virtue_passive && PARTNER.virtue_passive.id === 'reveal_secret' && r.type === 'secret'
      }))
    };
    enterRoom(map.start, null);
    lectureT = 3;
    tut = null;
    if (i === 0 && WORLD.deadline && !tutorialSeen()) startTutorial();
    guideOn = true; guideFade = 0;
    if (th.story) startTalk(th.story.intro);
    if (i === 0) { if (talk) guideOn = false; else arriveAtTop(); }
    if (WORLD.deadline) voice('stage_' + (i + 1)); // 공정 시작 한마디(녹음이 있는 스테이지만)
  }

  // ---------- 이야기 (정해진 대사, Enter로 넘김 · Esc 건너뛰기) ----------
  let talk = null, lectureT = 0;
  // 첫 방: 방송 중에는 바닥 설명을 숨겼다가, 원고로 빨려 들어갈 때(또는 대사를 건너뛰면) 어두워졌다 밝아지면서 맵 위쪽에서 시작하고 설명이 보인다
  let guideOn = true, guideFade = 0;
  const GUIDE_OUT = 0.4, GUIDE_IN = 0.8;
  function startGuideFade() { if (!guideOn && !(guideFade > 0)) guideFade = GUIDE_OUT + GUIDE_IN; }
  function arriveAtTop() {
    guideOn = true; // 설명 글 오른쪽, 말풍선이 얼굴을 가리지 않는 높이에 선다
    player.x = RX + 200; player.y = FLOOR.y0 + 60; player.vx = player.vy = 0;
    if (tut) { tut.lx = player.x; tut.ly = player.y; }
  }
  function updateGuideFade(dt) {
    if (!guideOn && !talk) startGuideFade();
    if (guideFade > 0) guideFade -= dt;
    if (!guideOn && guideFade > 0 && guideFade <= GUIDE_IN) arriveAtTop(); // 가장 어두울 때 자리를 옮긴다
  }
  function drawGuideFade() {
    if (!(guideFade > 0)) return;
    const a = guideFade > GUIDE_IN ? (GUIDE_OUT + GUIDE_IN - guideFade) / GUIDE_OUT : guideFade / (GUIDE_IN - 0.15);
    ctx.fillStyle = `rgba(0,0,0,${Math.min(1, a)})`; ctx.fillRect(0, 0, W, H);
  }
  // 땍꾸는 채팅을 치지 않는다: 땍꾸 대사는 방송에서 말하듯 머리 위 말풍선. 채팅창은 시청자 · 후원 · 매니저만.
  // '채팅' 줄은 시청자들이 ' / '로 나눠 여러 줄을 달고, '매니저 ○○'은 파란 상자, 그 밖의 이름은 후원 메시지 상자로 올라온다
  const CHAT_NICKS = ['바다', '목버드', '고그', '감자깡', '가량', '오가', '우앙국', '째렁', '지니'];
  let chatLog = [];
  const isMgr = who => typeof who === 'string' && (who === '매니저' || who.startsWith('매니저 '));
  function chatPush(who, text, focus) {
    const now = performance.now() / 1000;
    if (who === '채팅') {
      text.split(' / ').forEach((t, i) => {
        let hsh = 0; for (const ch of t) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
        chatLog.push({ who: CHAT_NICKS[hsh % CHAT_NICKS.length], viewer: true, text: t, t0: now + i * 0.12, focus });
      });
    } else if (who.startsWith('시청자 ')) chatLog.push({ who: who.slice(4), viewer: true, text, t0: now, focus }); // 이름 있는 시청자(매니저 아님)
    else chatLog.push({ who, text, t0: now, dono: !isMgr(who), focus });
    if (chatLog.length > 40) chatLog = chatLog.slice(-40);
  }
  // 게임 상황도 채팅에 올라온다: 시스템 줄(공격받음은 빨강, 나머지는 회색) + 가끔 시청자 반응
  const CHAT_REACT = {
    dono: ['후원 감사합니다!', 'ㅋㅋㅋ 또 왔다', '집중 깨짐 ㅋㅋ', '원고는요?'],
    hit: ['ㅋㅋㅋ 맞음', '아 아프겠다', '피해요 피해!!', '체력 조심요', 'ㄷㄷ'],
    kill: ['아 지워졌다 ㅋㅋ', '방송으로 복귀함', '나이스', '깔끔', '픽셀 해제 ㅋㅋ', '붓 장인'],
    boss: ['보스다!!', 'ㄷㄷㄷ 크다', '마감 보스 ㅋㅋ', '이거 깰 수 있나요?'],
    clear: ['클리어 ㄱㅅ', '다음 방 가즈아', '무피격 가능?'],
    dead: ['아…', 'ㅠㅠ 다시 가요', '마감 실패?', '괜찮아요 다시!'],
    save: ['세이브 ㄱㅅ', '저장 습관 굿', '이제 안심']
  };
  function chatEvent(text, kind) {
    if (!text || mode !== 'run') return;
    const now = performance.now() / 1000, last = chatLog[chatLog.length - 1];
    if (last && last.sys && last.text === text && now - last.t0 < 1) return; // 같은 줄 반복은 한 번만
    if (kind === 'boss') for (const m of chatLog) m.focus = false;
    chatLog.push({ sys: true, kind, text, t0: now, focus: kind === 'boss' });
    if (kind === 'boss') chatFocusT = C.chat_focus_time;
    const pool = CHAT_REACT[kind], chance = { dono: 0.7, hit: 0.35, kill: 0.2, boss: 1, clear: 0.6, dead: 1, save: 0.5 }[kind] || 0;
    if (kind === 'clear' && Math.random() < 0.35) { const L = C.donations.manager, N = C.donations.manager_names; chatLog.push({ who: '매니저 ' + N[Math.floor(Math.random() * N.length)], text: L[Math.floor(Math.random() * L.length)], t0: now + 0.6 }); }
    if (pool && Math.random() < chance) {
      chatLog.push({ who: CHAT_NICKS[Math.floor(Math.random() * CHAT_NICKS.length)], viewer: true, text: pool[Math.floor(Math.random() * pool.length)], t0: now + 0.35 });
    }
    if (chatLog.length > 40) chatLog = chatLog.slice(-40);
  }
  // ---------- 택청자 후원: 영상 도네이션(화면 일부를 가림) · 룰렛 후원(돌려서 효과) ----------
  // 싸우는 방에서만 가끔 온다. 대사 중에는 멈춘다
  let dono = { next: 0, video: null, wheel: null };
  function resetDono() { dono = { next: C.donations.first_delay, video: null, wheel: null }; }
  function donoNick() { return CHAT_NICKS[Math.floor(Math.random() * CHAT_NICKS.length)]; }
  function donoAmount() { const A = C.donations.amounts; return A[Math.floor(Math.random() * A.length)].toLocaleString(); }
  function updateDono(dt) {
    const D2 = C.donations;
    if (dono.video && (dono.video.t -= dt) <= 0) dono.video = null;
    if (dono.wheel) {
      const w = dono.wheel; w.t += dt;
      if (!w.done && w.t >= D2.spin_time) { w.done = true; applyRoulette(w.pick); }
      if (w.t >= D2.spin_time + D2.result_time) dono.wheel = null;
    }
    const fight = roomState.spawned && !roomState.cleared && enemies.length > 0;
    if (!fight || dono.video || dono.wheel) return;
    if ((dono.next -= dt) > 0) return;
    dono.next = D2.every[0] + Math.random() * (D2.every[1] - D2.every[0]);
    const who = donoNick(), amt = donoAmount();
    if (Math.random() < 0.5) {
      const corners = [[0, 0], [1, 0], [0, 1], [1, 1]], [cx, cy] = corners[Math.floor(Math.random() * 4)];
      dono.video = { t: D2.video_time, max: D2.video_time, who, amt, cx, cy, title: D2.videos[Math.floor(Math.random() * D2.videos.length)] };
      chatEvent(`${who}님 영상 후원 ${amt}원: ${dono.video.title}`, 'dono'); voice('dono');
    } else {
      dono.wheel = { t: 0, pick: Math.floor(Math.random() * D2.roulette.length), who, amt, done: false };
      chatEvent(`${who}님 룰렛 후원 ${amt}원! 돌립니다`, 'dono'); voice('dono'); voice('roulette_spin', true);
    }
  }
  // 대사 · 진화 · 선택 메뉴가 열리면 후원 창은 바로 끝낸다(돌던 룰렛은 결과만 적용). 창이 남아 게임이 멈춘 것처럼 보이지 않게
  function closeDono() {
    if (dono.wheel && !dono.wheel.done) applyRoulette(dono.wheel.pick);
    dono.video = null; dono.wheel = null;
    dono.next = Math.max(dono.next, C.donations.first_delay);
  }
  function applyRoulette(i) {
    const r = C.donations.roulette[i];
    if (r.stat) run.buffs.push({ id: 'roulette', name: `룰렛 ${r.label}`, stat: r.stat, mult: r.mult, t: r.time, max: r.time });
    if (r.heal) player.hp = Math.min(maxHp(), player.hp + r.heal);
    chatEvent(`룰렛 결과: ${r.label}${r.time ? ` (${r.time}초)` : ''}`, r.good ? 'clear' : 'warn');
    floatText(player.x, player.y - 46, r.label, r.good ? '#fde68a' : '#fca5a5');
    if (r.good) SFX.item(); else { SFX.uiError(); voice('roulette_bad', true); } // 룰렛 안내가 끝난 뒤에
  }
  function drawDono() {
    if (!dono.video && !dono.wheel) return;
    ctx.save(); ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    const v = dono.video;
    if (v) { // 영상 후원 창: 화면 구석을 크게 가린다. 빨간 제목줄 · 움직이는 '영상' · 아래 재생 막대
      const w = Math.round(VP.w * 0.46), h = Math.round(VP.h * 0.42), pop = Math.min(1, (v.max - v.t) * 6, v.t * 6);
      const x = v.cx ? VP.x + VP.w - w - 6 : VP.x + 6, y = (v.cy ? VP.y + VP.h - h - 6 : VP.y + 20) + Math.round((1 - pop) * 20);
      ctx.fillStyle = PX.line; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
      ctx.fillStyle = PX.selLine; ctx.fillRect(x, y, w, 15);
      pxText(`▶ 영상 후원 · ${v.who}님 ${v.amt}원`, x + 4, y + 1, PX.white, true);
      const vy = y + 15, vh = h - 15 - 8, t = performance.now() / 1000;
      ctx.fillStyle = '#111827'; ctx.fillRect(x, vy, w, vh);
      const cols = ['#f472b6', '#60a5fa', '#facc15', '#34d399', '#a78bfa'];
      for (let i = 0; i < 7; i++) { // 영상 속 장면: 줄무늬가 흐르고 글자가 통통
        ctx.fillStyle = cols[i % cols.length];
        const bx = x + ((i * 47 + Math.floor(t * 60)) % (w + 40)) - 40;
        ctx.fillRect(bx, vy + 6 + (i * 13) % Math.max(1, vh - 16), 34, 8);
      }
      const big = v.title, bw = pxWidth(big, true) * 2, bob = Math.floor(t * 4) % 2;
      pxText(big, x + Math.round((w - bw) / 2), vy + Math.round(vh / 2) - 12 - bob * 2, PX.white, true, 2);
      ctx.fillStyle = '#3f3f46'; ctx.fillRect(x, y + h - 8, w, 8);
      ctx.fillStyle = PX.selLine; ctx.fillRect(x, y + h - 8, Math.round(w * (1 - v.t / v.max)), 8);
    }
    const wl = dono.wheel;
    if (wl) { // 룰렛: 가운데 위. 칸 6개가 돌다가 멈추고, 결과 글자
      const D2 = C.donations, n = D2.roulette.length, R = 38, cx = VP.x + Math.round(VP.w / 2), cy = VP.y + 52 + R;
      const k = Math.min(1, wl.t / D2.spin_time), ease = 1 - Math.pow(1 - k, 3);
      const target = -Math.PI / 2 - (wl.pick + 0.5) * (Math.PI * 2 / n) + Math.PI * 2 * 5;
      const ang = target * ease;
      ctx.fillStyle = PX.line; ctx.beginPath(); ctx.arc(cx, cy, R + 3, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = D2.roulette[i].good ? (i % 2 ? '#fde68a' : '#fef3c7') : (i % 2 ? '#fecaca' : '#e5e7eb');
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, ang + i * Math.PI * 2 / n, ang + (i + 1) * Math.PI * 2 / n); ctx.closePath(); ctx.fill();
        const mid = ang + (i + 0.5) * Math.PI * 2 / n;
        ctx.fillStyle = PX.ink; ctx.fillRect(Math.round(cx + Math.cos(mid) * R * 0.62) - 2, Math.round(cy + Math.sin(mid) * R * 0.62) - 2, 4, 4);
      }
      ctx.fillStyle = PX.selLine; // 위쪽 바늘
      for (let i = 0; i < 6; i++) ctx.fillRect(cx - 5 + i, cy - R - 6 + i, 11 - i * 2, 1);
      const head = `${wl.who}님 룰렛 ${wl.amt}원`, hw = pxWidth(head, true) + 10;
      ctx.fillStyle = PX.selLine; ctx.fillRect(cx - Math.round(hw / 2), cy - R - 26, hw, 15);
      pxText(head, cx - Math.round(hw / 2) + 5, cy - R - 25, PX.white, true);
      if (wl.done) {
        const r = D2.roulette[wl.pick], s = `${r.label}${r.time ? ` ${r.time}초` : ''}!`, sw = pxWidth(s, true) * 2 + 12;
        const rx = cx + R + 10; // 결과: 룰렛 오른쪽(아래의 땍꾸를 가리지 않게)
        ctx.fillStyle = PX.line; ctx.fillRect(rx - 1, cy - 15, sw + 2, 30);
        ctx.fillStyle = r.good ? '#fde68a' : '#fecaca'; ctx.fillRect(rx, cy - 14, sw, 28);
        pxText(s, rx + 6, cy - 12, PX.ink, true, 2);
      }
    }
    ctx.restore();
  }
  // 머리 위 닉네임: 팬(적)은 닉네임, 보스는 노랑, 땍꾸는 빨강. 화면 픽셀(1:1)로, 검은 외곽선
  function drawNameTags() {
    ctx.save(); ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    const tag = (wx, topY, s, c) => {
      const sx = Math.round(VIEW.cx + (wx - cam.x) * VIEW.z), sy = Math.round(VIEW.cy + (topY - cam.y) * VIEW.z) - PXF.line - 2;
      const w = pxWidth(s, true), x = sx - Math.round(w / 2);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pxText(s, x + dx, sy + dy, PX.line, true);
      pxText(s, x, sy, c, true);
    };
    for (const e of enemies) {
      if (e.spawnT > 0 || e.hidden || e.dead) continue;
      const size = e.def.size * (e.sizeMult || 1);
      tag(e.x, e.y - size - (e.h || 0) - 7, enemyName(e), e.isBoss ? '#fde047' : PX.white);
    }
    const band = player && run.items.some(x => ITEM[x] && ITEM[x].effects.some(ef => ef.type === 'headband'));
    if (player && !player.dead) tag(player.x, player.y - AVATAR_SIZE - (player.h || 0) + 2 - (band ? 4 : 0), '땍꾸', '#f87171'); // 머리띠 귀 위로
    ctx.restore();
  }
  function startTalk(lines) {
    if (!(lines && lines.length)) return;
    const now = performance.now() / 1000; // 지난 대사의 강조는 끈다(방금 올라온 보스 등장 줄은 둔다)
    for (const m of chatLog) if (m.focus && now - m.t0 > 0.5) m.focus = false;
    talk = { lines, i: 0 }; renderTalk();
  }
  function renderTalk() {
    talkEl.style.display = 'none';
    if (!talk) { if (player && player.exprT > 900) setExpr('normal', 0); return; }
    const [who, text, cue] = talk.lines[talk.i];
    if (who === '땍꾸') talk.say = text; else { talk.say = null; chatPush(who, text, true); } // 스테이지 · 보스 대사 채팅은 강조
    talk.t0 = performance.now() / 1000;
    if (cue && cue.expr) setExpr(cue.expr, 999);
    const prev = talk.i > 0 && talk.lines[talk.i - 1][2];
    if (cue && cue.fx === 'arrive' && !(prev && prev.fx === 'arrive')) startGuideFade(); // 빨려 들어간 뒤: 어두워졌다 밝아지면 원고 안
  }
  // 대사에 붙은 연출(fx): live 방송 화면 · suck 화면이 빨려 듦 · arrive 도착해서 두리번 · ready 준비
  function talkFx() { const cue = talk && talk.lines[talk.i][2]; return cue ? cue.fx : null; }
  function talkFxT() { return talk ? performance.now() / 1000 - talk.t0 : 0; }
  function applyTalkFx() {
    const fx = talkFx(), t = talkFxT();
    if (!player || !fx) return;
    if (fx === 'live' || fx === 'ready') player.look = { x: 0, y: 1 }; // 카메라(시청자)를 본다
    if (fx === 'suck') player.look = { x: 0, y: -1 }; // 뒤(화면)를 돌아본다
    if (fx === 'arrive') player.look = { x: [1, 1, -1, -1, 0][Math.floor(t / 0.55) % 5], y: 1 }; // 두리번
  }
  function talkShake() {
    if (talkFx() !== 'suck') return [0, 0];
    const t = talkFxT(), a = Math.min(3, 1 + Math.floor(t * 2));
    return [Math.round(Math.sin(t * 53) * a), Math.round(Math.cos(t * 41) * a * 0.6)];
  }
  function drawTalkFx() {
    const fx = talkFx(), t = talkFxT();
    if (!fx) return;
    ctx.save(); ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    if (fx === 'suck') { // 화면 가장자리부터 검게 말려 들어가고, 붉은 · 검은 테가 가운데로 빨려 든다
      const k = Math.min(1, t / 1.6), band = Math.round(Math.min(VP.w, VP.h) * 0.28 * k);
      ctx.fillStyle = '#0c0a09';
      ctx.fillRect(VP.x, VP.y, VP.w, band); ctx.fillRect(VP.x, VP.y + VP.h - band, VP.w, band);
      ctx.fillRect(VP.x, VP.y, band, VP.h); ctx.fillRect(VP.x + VP.w - band, VP.y, band, VP.h);
      const maxIn = Math.min(VP.w, VP.h) / 2;
      for (let i = 0; i < 6; i++) {
        const d = Math.round((i / 6 + t * 0.7) % 1 * maxIn);
        if (d < band) continue;
        ctx.fillStyle = i % 2 ? '#b91c1c' : '#0c0a09';
        const x0 = VP.x + d, y0 = VP.y + Math.round(d * VP.h / VP.w), ww = VP.w - d * 2, hh = VP.h - Math.round(d * VP.h / VP.w) * 2;
        if (ww < 8 || hh < 8) continue;
        ctx.fillRect(x0, y0, ww, 2); ctx.fillRect(x0, y0 + hh - 2, ww, 2); ctx.fillRect(x0, y0, 2, hh); ctx.fillRect(x0 + ww - 2, y0, 2, hh);
      }
    }
    if (fx === 'live' || fx === 'suck') { // 방송 화면: LIVE 배지 · 시청자 수 · 아래 제목 띠. 빨려 들 때는 지직거린다
      const glitch = fx === 'suck' ? Math.round(Math.sin(t * 37) * 4) : 0;
      if (!(fx === 'suck' && Math.floor(t * 12) % 3 === 0)) {
        const bx = VP.x + 8 + glitch, by = VP.y + 8;
        const lw = pxWidth('LIVE', true) + 16;
        ctx.fillStyle = PX.selLine; ctx.fillRect(bx, by, lw, 15);
        ctx.fillStyle = PX.white; ctx.fillRect(bx + 4, by + 6, 4, 3); ctx.fillRect(bx + 5, by + 5, 2, 5);
        pxText('LIVE', bx + 11, by + 1, PX.white, true);
        const v = `시청 ${viewerCount(t)}명`, vw = pxWidth(v) + 8;
        ctx.fillStyle = '#0c0a09'; ctx.fillRect(bx + lw + 2, by, vw, 15);
        pxText(v, bx + lw + 6, by + 1, PX.white);
        const title = '땍꾸 · 원고 1화 마감 방송', sub = '마감까지 48:00:00', tw = Math.max(pxWidth(title, true), pxWidth(sub)) + 16;
        const tx = VP.x + 8 - glitch, ty = VP.y + VP.h - 40;
        ctx.fillStyle = PX.selLine; ctx.fillRect(tx, ty, tw, 32);
        ctx.fillStyle = PX.white; ctx.fillRect(tx + 1, ty + 1, tw - 2, 30);
        ctx.fillStyle = PX.selLine; ctx.fillRect(tx + 1, ty + 1, 4, 30);
        pxText(title, tx + 10, ty + 2, PX.ink, true);
        pxText(sub, tx + 10, ty + 16, PX.dim);
      }
    }
    if (fx === 'arrive') { // 머리 위 ?! 가 통통
      const p = player, s = '?!', bob = Math.floor(t * 4) % 2;
      const sx = Math.round(VIEW.cx + (p.x - cam.x) * VIEW.z), sy = Math.round(VIEW.cy + (p.y - AVATAR_SIZE * 0.9 - cam.y) * VIEW.z) - 24 - bob * 2;
      pxText(s, sx - pxWidth(s, true), sy, PX.red, true, 2);
    }
    ctx.restore();
  }
  // 땍꾸 말풍선: 머리 위, 흰 상자 · 검은 1px 테 · 아래로 꼬리. 화면 밖으로 나가지 않게 붙인다
  function drawSayBubble() {
    if (!talk || !talk.say || !player) return;
    const bw = Math.min(230, VP.w - 16);
    const lay = layoutDoc(parseDoc(`<span class="red"><b>땍꾸</b></span> ${talk.say}`), 0, 0, bw - 12);
    let tw = 0; for (const o of lay.ops) if (o.t) tw = Math.max(tw, o.x + pxWidth(o.t, o.b) * (o.z || 1));
    const w = Math.min(bw, Math.max(60, tw + 12)), h = lay.y + 8;
    const px = Math.round(VIEW.cx + (player.x - cam.x) * VIEW.z), py = Math.round(VIEW.cy + (player.y - AVATAR_SIZE * 0.95 - cam.y) * VIEW.z);
    const x = Math.max(VP.x + 4, Math.min(VP.x + VP.w - w - 4, px - Math.round(w / 2))), y = Math.max(VP.y + 22, py - h - 10);
    const age = performance.now() / 1000 - talk.t0, pop = age < 0.08 ? 2 : 0;
    ctx.fillStyle = PX.line; ctx.fillRect(x - 1, y - 1 + pop, w + 2, h + 2);
    ctx.fillStyle = PX.white; ctx.fillRect(x, y + pop, w, h);
    const tx = Math.max(x + 6, Math.min(x + w - 12, px - 3)); // 꼬리
    for (let i = 0; i < 5; i++) { // 줄마다 바깥 검정 + 안 흰색, 아래로 좁아지는 꼬리
      const ww = 8 - i * 2;
      ctx.fillStyle = PX.line; ctx.fillRect(tx + i - 1, y + h + pop + i, ww + 2, 1);
      if (ww > 0) { ctx.fillStyle = PX.white; ctx.fillRect(tx + i, y + h + pop + i, ww, 1); }
    }
    for (const o of lay.ops) drawOp(o.r ? { r: [o.r[0] + x + 6, o.r[1] + y + 4 + pop, o.r[2], o.r[3]], c: o.c } : Object.assign({}, o, { x: o.x + x + 6, y: o.y + y + 4 + pop }));
  }
  // 대사 중 게임 화면 오른쪽 아래: 넘기기 안내(깜빡이는 ▶). 채팅 쪽만 보면 놓치기 쉬워서
  function drawTalkHint() {
    if (!talk) return;
    const s = `Enter ▶ 다음 (${talk.i + 1}/${talk.lines.length})   Esc 건너뛰기`;
    const w = pxWidth(s, true) + 16, x = VP.x + VP.w - w - 8, y = VP.y + VP.h - 24; // 오른쪽 아래(왼쪽 아래는 방송 제목 띠)
    ctx.fillStyle = PX.line; ctx.fillRect(x - 1, y - 1, w + 2, 17);
    ctx.fillStyle = Math.floor(performance.now() / 500) % 2 ? PX.selLine : '#991b1b'; ctx.fillRect(x, y, w, 15);
    pxText(s, x + 8, y + 1, PX.white, true);
  }
  let chatRect = null, chatFocusT = 0;
  // 택청자(시청자) 이름: 닉네임마다 정해진 옅은 색
  const NICK_COLORS = ['#f9a8d4', '#fdba74', '#86efac', '#93c5fd', '#c4b5fd', '#fde68a', '#5eead4', '#fca5a5'];
  function nickColor(nick) { let h = 7; for (const ch of nick) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % NICK_COLORS.length; }
  // 시청자 수: 45명 내외로 천천히 오르내린다
  function viewerCount(t) { return 45 + Math.round(Math.sin(t * 0.13) * 3 + Math.sin(t * 0.41 + 1) * 1.5); }
  // 스테이지 시작 · 보스 등장 대사가 흐르는 동안(그리고 보스 등장 뒤 잠깐) 그 채팅만 밝게, 나머지는 어둡게
  function chatFocusOn() {
    if (!talk && chatFocusT <= 0) return false;
    const now = performance.now() / 1000; // 강조할 채팅이 실제로 올라와 있을 때만(땍꾸 말풍선만 나올 때는 그대로)
    for (let i = chatLog.length - 1; i >= 0 && i >= chatLog.length - 12; i--) if (chatLog[i].focus && chatLog[i].t0 <= now && now - chatLog[i].t0 < 30) return true;
    return false;
  }
  // 어두운 채팅창: 글자색을 밝게 바꿔 그린다. lit(강조 줄)은 한 단계 더 밝게
  let CHAT_INK = null; // PX는 파일 아래쪽에서 정해지므로 처음 그릴 때 만든다
  function chatOp(o, dy, lit) {
    if (!CHAT_INK) CHAT_INK = {
      [PX.ink]: ['#e7e5e4', '#ffffff'], [PX.dim]: ['#a8a29e', '#e7e5e4'], [PX.red]: ['#f87171', '#fca5a5'],
      '#1d4ed8': ['#5ec8ff', '#a5e3ff'], '#a16207': ['#fcd34d', '#fde68a']
    };
    const c = CHAT_INK[o.c] ? CHAT_INK[o.c][lit ? 1 : 0] : o.c;
    return o.r ? { r: [o.r[0], o.r[1] + dy, o.r[2], o.r[3]], c } : Object.assign({}, o, { y: o.y + dy, c });
  }
  const CHAT_BG = '#1c1917', CHAT_DIM = 'rgba(0,0,0,0.55)';
  function drawChat(x, y, w, h) {
    chatRect = [x, y, w, h];
    // 어두운 바탕 · 붉은 1px 테. 위: LIVE 머리줄 · 고정 메시지(땍꾸 강좌), 아래: 새 메시지가 밑에서 올라온다
    ctx.fillStyle = PX.selLine; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = CHAT_BG; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = PX.selLine; ctx.fillRect(x + 1, y + 1, w - 2, 13);
    pxText('실시간 채팅', x + 5, y + 1, PX.white, true); // LIVE 표시는 게임 화면 왼쪽 위
    const ix = x + 4, iw = w - 8;
    let top = y + 17;
    const lec = lectureText();
    if (lec) { // 고정 메시지: 땍꾸 강좌(새 강좌가 오면 깜빡)
      const lay = layoutDoc(parseDoc(`<span class="blue"><b>고정</b></span> <span class="dim">매니저 · 오늘의 땍꾸 어록</span><br>${lec}`), ix + 2, top + 2, iw - 4);
      const bh = lay.y - top + 3;
      ctx.fillStyle = lectureT > 0 && Math.floor(lectureT * 4) % 2 ? '#57352f' : '#292524'; ctx.fillRect(ix, top, iw, bh);
      for (const o of lay.ops) drawOp(chatOp(o, 0, false));
      if (chatFocusOn()) { ctx.fillStyle = CHAT_DIM; ctx.fillRect(ix, top, iw, bh); }
      top += bh + 2;
      ctx.fillStyle = PX.selLine; ctx.fillRect(x + 1, top - 1, w - 2, 1);
    }
    let bottom = y + h - 3;
    if (talk) { // 넘기기 안내
      const s = `Enter ▶ ${talk.i + 1}/${talk.lines.length}`;
      if (Math.floor(performance.now() / 400) % 2) pxText(s, x + w - 4 - pxWidth(s), bottom - PXF.line, PX.selLine, true);
      pxText('Esc 건너뛰기', ix, bottom - PXF.line, '#a8a29e');
      bottom -= PXF.line + 2;
    }
    const now = performance.now() / 1000;
    ctx.save(); ctx.beginPath(); ctx.rect(x + 1, top, w - 2, bottom - top); ctx.clip();
    let yy = bottom;
    for (let i = chatLog.length - 1; i >= 0 && yy > top; i--) {
      const m = chatLog[i];
      if (m.t0 > now) continue;
      const name = m.sys ? '' : isMgr(m.who) ? `<span class="blue">${m.who === '매니저' ? '매니저' : m.who.slice(4)}</span><span class="shield"></span>` : m.viewer ? `<span class="pc${nickColor(m.who)}">${m.who}</span>` : m.dono ? `<span class="gold"><b>${m.who}</b></span>` : `<b>${m.who}</b>`;
      const lay = layoutDoc(parseDoc(m.sys ? (m.kind === 'hit' || m.kind === 'boss' || m.kind === 'dead' || m.kind === 'warn' || m.kind === 'dono' ? `<span class="red"><b>${m.text}</b></span>` : `<span class="dim">${m.text}</span>`) : `${name} ${m.text}`), ix, 0, iw);
      const mh = lay.y + 9; // 줄 사이를 띄운다
      const slide = Math.round(mh * Math.max(0, 1 - (now - m.t0) / 0.18)); // 밑에서 올라오기(정수 픽셀)
      yy -= mh;
      const dy = yy + slide;
      const focus = chatFocusOn(), lit = focus && m.focus;
      const box = (bg, line) => { // 1px 테두리 상자
        ctx.fillStyle = bg; ctx.fillRect(x + 2, dy - 1, w - 4, mh - 1);
        ctx.fillStyle = line; ctx.fillRect(x + 2, dy - 1, w - 4, 1); ctx.fillRect(x + 2, dy + mh - 3, w - 4, 1);
        ctx.fillRect(x + 2, dy - 1, 1, mh - 1); ctx.fillRect(x + w - 3, dy - 1, 1, mh - 1);
      };
      const cur = i === chatLog.length - 1 && talk;
      // 매니저: 하늘색 테 상자 · 후원(보스 = 후원한 시청자): 금색 테 상자. 강조되면 바탕이 한 단계 밝아진다
      if (m.dono && !isMgr(m.who)) box(lit ? (cur ? '#6b5413' : '#57450f') : '#3a2f0c', lit ? '#fde047' : '#ca8a04');
      else if (lit) box(cur ? '#5a4e47' : '#47403b', '#f87171');
      for (const o of lay.ops) drawOp(chatOp(o, dy + 2, lit));
      if (focus && !m.focus) { ctx.fillStyle = CHAT_DIM; ctx.fillRect(x + 1, dy - 1, w - 2, mh); } // 나머지는 어둡게
    }
    if (chatFocusOn() && yy > top) { ctx.fillStyle = CHAT_DIM; ctx.fillRect(x + 1, top, w - 2, yy - 1 - top); } // 빈 칸도
    ctx.restore();
  }
  function updateTalk() {
    const k = menuKeys();
    if (k.back) talk = null;
    else if (k.ok) { talk.i++; if (talk.i >= talk.lines.length) talk = null; }
    else return;
    renderTalk();
  }
  // ---------- 튜토리얼: 첫 스테이지(콘티)에서 조작을 하나씩, 해 보면 넘어간다 ----------
  const TUT = [
    { text: '일단 걸어 볼까요? <b>WASD</b>로 움직여요.', done: s => s.moved > 60 },
    { text: '<b>마우스 왼쪽</b>을 누르면 커서 쪽으로 펜이 나가요(방향키도 돼요).', done: s => s.ev.fire >= 3 },
    { text: '<b>마우스 오른쪽</b>을 누른 채 끌면 붓 먹선! 선에 닿은 픽셀 시청자가 지워져요.', done: s => s.ev.brush >= 1 },
    { text: '<b>1</b> 펜 · <b>2</b> 지우개 · <b>3</b> 붓. 지우개 탄은 날아오는 탄도 지우고, 붓은 왼쪽 버튼으로도 그어요.', done: s => s.ev.tool >= 1 },
    { text: '<b>Shift</b>를 꾹 누르면 퀵마스크! 분홍 마스크가 덮인 곳은 탄이 못 들어와요. 1초 동안 버텨요.', done: s => s.guardT >= 1 },
    { text: '<b>Q</b>는 외침 말풍선. "으악!" 말풍선이 날아가 낙서를 밀쳐요.', done: s => s.ev.shout >= 1 },
    { text: '<b>Space</b>는 대시. 지나가는 길의 탄을 지워요.', done: s => s.ev.dash >= 1 },
    { text: '<b>F</b>는 커서 쪽으로 페인트통 던지기(맞으면 3초 정지), <b>E</b>는 전자담배의 호흡! 안개 속에서 10초 동안 나만 빼고 다 느려져요.', done: s => s.ev.lob >= 1 || s.ev.special >= 1 },
    { text: '아이템은 주우면 바로 써요. 원고 칸 문으로 나가요!', done: s => room !== s.room }
  ];
  let tut = null, cutIn = null;
  // 튜토리얼 단계마다 그 단계가 시작된 뒤에 실제로 한 조작만 센다(전에 해 둔 것으로는 넘어가지 않는다)
  function startTutorial() { tut = { i: 0, moved: 0, t: 0, okT: 0, lx: player.x, ly: player.y, ev: {}, guardT: 0, room }; }
  function tutMark(k) { if (tut && !(tut.okT > 0)) tut.ev[k] = (tut.ev[k] || 0) + 1; }
  function updateTutorial(dt) {
    if (!tut) return;
    if (tut.okT > 0) {
      tut.okT -= dt;
      if (tut.okT <= 0) {
        tut.i++; tut.t = 0; tut.ev = {}; tut.guardT = 0; tut.room = room;
        if (tut.i >= TUT.length) { tut = null; try { localStorage.setItem('tj_tutorial', '1'); } catch (e) { /* 저장 못 해도 된다 */ } }
      }
      return;
    }
    tut.moved += Math.min(4, Math.hypot(player.x - tut.lx, player.y - tut.ly)); tut.lx = player.x; tut.ly = player.y; tut.t += dt;
    if (player.guarding) tut.guardT += dt;
    if (TUT[tut.i].done(tut)) { tut.okT = 0.9; SFX.uiSelect(); floatText(player.x, player.y - 46, '좋아요!', '#86efac'); }
  }
  function tutorialSeen() { try { return localStorage.getItem('tj_tutorial') === '1'; } catch (e) { return false; } }
  function lectureText() {
    const L = floor && floor.theme.lecture;
    return L ? L[floor.lectureIdx % L.length] : '';
  }

  // ---------- 방 ----------
  function doorVisible(dir) { return room.doors[dir] != null && roomShown(room.doors[dir]); }
  function roomShown(to) { return floor.map.rooms[to].type !== 'secret' || floor.state[to].found; } // 비밀 방은 금 간 벽을 쳐서 연다
  function doorsOpen() { return roomState.cleared && enemies.length === 0; }

  function enterRoom(id, fromDir) {
    stroke = null; strokes = [];
    if (typeof dono !== 'undefined') { dono.video = null; dono.next = Math.max(dono.next, C.donations.first_delay); } // 새 방: 영상 창은 닫고 숨 돌릴 틈
    room = floor.map.rooms[id];
    roomState = floor.state[id];
    const small = room.type === 'treasure' && C.small_room_tiles; // 아이템(보물) 방은 작게
    setRoomTiles(small ? C.small_room_tiles.w : C.room_tiles.w, small ? C.small_room_tiles.h : C.room_tiles.h);
    roomState.visited = roomState.known = true;
    if (room.type === 'secret') roomState.found = true;
    for (const to of Object.values(room.doors)) if (roomShown(to)) floor.state[to].known = true;
    enemies = [];
    clearBullets();
    holes.length = 0; run.collapseT = 0;
    if (gimmick() === 'eraser' && (room.type === 'normal' || room.type === 'boss')) {
      roomState.dust = [];
      for (let i = 0; i < C.eraser.patches; i++) {
        roomState.dust.push({ x: FLOOR.x0 + 24 + Math.random() * (FLOOR.x1 - FLOOR.x0 - 48), y: FLOOR.y0 + 18 + Math.random() * (FLOOR.y1 - FLOOR.y0 - 36), r: C.eraser.radius * (0.8 + Math.random() * 0.4) });
      }
    }
    lobs.length = 0;
    clearInk();
    splashes.length = 0;
    player.swing = null; player.dashT = 0; player.shoutT = 0;
    bubbles.length = 0; crumbs.length = 0; deadlineFx = null;
    // 들어온 문 반대편 안쪽에 선다
    const inset = 14;
    [player.x, player.y] = { up: [FCX, FLOOR.y1 - inset], down: [FCX, FLOOR.y0 + inset], left: [FLOOR.x1 - inset, FCY], right: [FLOOR.x0 + inset, FCY] }[fromDir] || [FCX, FCY];
    player.vx = player.vy = 0;
    hitThisRoom = false;
    fadeT = 0.15;

    const rng = Core.mulberry32((floor.seed ^ (id * 2654435761)) >>> 0);
    if (!roomState.spawned) {
      roomState.spawned = true;
      if (room.type === 'normal') {
        const wave = room.wave != null && floor.theme.waves ? floor.theme.waves[room.wave] : null;
        const [a, b] = C.dungeon.enemies_per_room;
        // 방이 세로로 길어져서(웹툰처럼) 적도 enemy_mult배: 웨이브는 정해진 적 뒤에 그 층 적을 더 섞는다
        const base = wave ? wave.length : Core.randInt(rng, a, b) + floor.index * C.dungeon.per_floor_extra;
        const n = Math.round(base * (C.dungeon.enemy_mult || 1)) + DIFF.extra_enemies;
        const B = C.bug_chip, bugChance = gimmick() === 'bug_chip' ? B.chance + B.per_floor * floor.index : 0;
        for (let i = 0; i < n; i++) {
          const pool = floor.theme.enemies;
          const e = spawnEnemy(wave && i < wave.length ? wave[i] : pool[Math.floor(rng() * pool.length)], null, rng);
          if (rng() < bugChance) { e.bug = true; e.hp = e.maxHp = e.hp * B.hp_mult; }
        }
      } else if (room.type === 'boss') {
        spawnBoss(BOSS[floor.theme.boss]);
        if (floor.theme.story) startTalk(floor.theme.story.boss);
      } else if (room.type === 'treasure') {
        roomState.pedestal = { item: drawItem() };
      } else if (room.type === 'shop' && !DIFF.no_shop) {
        const S = C.shop, disc = run.bonus.shop_discount;
        roomState.shop = [
          { x: FCX - 40, kind: 'item', item: drawItem(gimmick() === 'patch_module' ? 'module' : gimmick() === 'cartridge' ? 'cartridge' : null), price: Core.priceOf(S.item_price, disc), cur: 'bits' },
          { x: FCX, kind: 'heal', price: Core.priceOf(S.heal_price, disc), cur: 'bits' },
          { x: FCX + 40, kind: 'key', price: Core.priceOf(S.key_price, disc), cur: 'bits' }
        ];
      } else if (room.type === 'curse') {
        const hv = virtue('honest_curse');
        roomState.shop = [{ x: FCX, kind: 'item', item: drawItem('damaged'), price: C.shop.curse_hp_cost * (hv ? hv.mult : 1), cur: 'hp' }];
      } else if (room.type === 'event') {
        // 이 월드 전용 이벤트 중 아직 표시를 못 얻은 것이 있으면 먼저, 아니면 공용 이벤트
        const special = EVENTS.find(ev => (ev.worlds || []).includes(WORLD.id) && ev.once_flag &&
          !save.flags[ev.once_flag] && !run.flags.includes(ev.once_flag) && !floor.state.some(st => st.event && st.event.def === ev));
        const common = EVENTS.filter(ev => !ev.worlds);
        const always = !run.fusion && EVENTS.find(ev => ev.always && (ev.worlds || []).includes(WORLD.id));
        roomState.event = { def: special || always || common[Math.floor(rng() * common.length)], done: false };
      } else if (room.type === 'secret') {
        roomState.pedestal = { item: drawItem() };
        for (let i = 0; i < C.shop.secret_bits; i++) {
          const a = i / C.shop.secret_bits * Math.PI * 2;
          roomState.pickups.push({ x: FCX + Math.cos(a) * 34, y: FCY + 8 + Math.sin(a) * 18, kind: 'bits', amount: 1 });
        }
      }
    }
    player.touch = null;
    const label = C.room_labels[room.type];
    if (room.type === 'event' && roomState.event && !roomState.event.done) showMsg(roomState.event.def.name, 1.2);
    else if (room.type === 'shop' && DIFF.no_shop) showMsg('문 닫은 상점', 1.2);
    else if (label && room.type !== 'start') showMsg(label, 1.2);
    if (room.type === 'boss' && !roomState.cleared) showMsg(BOSS[floor.theme.boss].name, 1.4);
    setupObstacles();
  }

  // 아이템 풀에서 하나 꺼낸다. tag를 주면 그 태그 아이템을 먼저 찾는다.
  function drawItem(tag) {
    if (tag) {
      const i = run.pool.findIndex(id => (ITEM[id].tags || []).includes(tag));
      if (i >= 0) return run.pool.splice(i, 1)[0];
      const any = D.items.filter(it => (it.tags || []).includes(tag) && itemInWorld(it));
      if (any.length) return any[Math.floor(run.rng() * any.length)].id;
    }
    const any = D.items.filter(i => itemInWorld(i) && i.type !== 'consumable');
    return run.pool.length ? run.pool.pop() : any[Math.floor(run.rng() * any.length)].id;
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
    roomState.cleared = true; setExpr('smile', 1.4);
    voice(room.type === 'boss' ? 'floor_clear' : 'room_clear');
    chatEvent(hitThisRoom ? '방 정리 완료' : '방 정리 완료 · 무피격!', 'clear');
    SFX.door();
    if (!hitThisRoom && player.tempT <= 0 && room.type === 'normal') {
      player.bond = Math.min(C.bond.max, player.bond + C.bond.room_clear_no_hit * run.mods.bond);
      floatText(player.x, player.y - 30, '무피격 클리어 +' + C.bond.room_clear_no_hit, '#93c5fd');
      if (run.deadline != null) addDeadline(C.deadline.clean_clear_hours, '깔끔하게');
    }
    const care = virtue('heal_on_clear');
    if (care && room.type === 'normal' && player.hp < maxHp() && run.rng() < care.chance) {
      player.hp = Math.min(maxHp(), player.hp + care.amount);
      floatText(player.x, player.y - 40, '배려 +' + care.amount, '#86efac');
    }
    if (room.type === 'normal' && floor.theme.lecture) { floor.lectureIdx++; lectureT = 3; } // 방을 깰 때마다 강좌 한 줄
    if (room.type === 'boss' && !roomState.bossDone) {
      roomState.bossDone = true;
      if (run.deadline != null) addDeadline(C.deadline.boss_hours, '스테이지 완료');
      openEvolutionMenu();
    } else if (room.type === 'normal' && run.rng() < C.drops.room_clear_chance) {
      const d = Core.pickWeighted(run.rng, C.drops.room_clear_table);
      roomState.pickups.push({ x: FCX, y: FCY, kind: d.kind, amount: d.amount, item: d.item });
    }
  }

  // ---------- 비트 · 열쇠 · 체력 줍기 ----------
  const PICKUP_LABEL = { bits: '비트', heart: '체력', key: '열쇠' };
  function collectPickups() {
    const list = roomState.pickups, R = C.drops.pickup_radius;
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i];
      if (Math.hypot(player.x - it.x, player.y - it.y) > R) continue;
      if (it.kind === 'heart' && player.hp >= maxHp()) continue; // 체력이 가득하면 두고 간다
      if (it.kind === 'item') { // 소모품: 주우면 바로 쓴다(1 · 2 · 3은 도구 바꾸기)
        list.splice(i, 1); useItemNow(it.item);
        continue;
      }
      list.splice(i, 1);
      if (it.kind === 'bits') run.bits += it.amount;
      else if (it.kind === 'key') run.keys += it.amount;
      else if (it.kind === 'heart') player.hp = Math.min(maxHp(), player.hp + it.amount);
      beep(it.kind === 'bits' ? 1200 : 700, 0.06, 'square', 0.3, it.kind === 'bits' ? 1600 : 1000);
      floatText(it.x, it.y - 8, `+${it.amount} ${PICKUP_LABEL[it.kind]}`, it.kind === 'heart' ? '#f87171' : '#fde68a');
    }
  }
  function dropAt(x, y, kind, amount) { roomState.pickups.push(Object.assign(inFloor(x, y, 6), { kind, amount })); }
  // 바닥 가장자리에서 m만큼 안쪽으로 자른 점
  function inFloor(x, y, m) { return { x: Math.min(FLOOR.x1 - m, Math.max(FLOOR.x0 + m, x)), y: Math.min(FLOOR.y1 - m, Math.max(FLOOR.y0 + m, y)) }; }

  // ---------- 상점 · 저주 방 ----------
  // 물건 위에 올라서면 산다. 못 사면 내려섰다 다시 올라야 다시 시도한다.
  function updateShop() {
    const slots = roomState.shop;
    if (!slots) return;
    let on = null;
    for (const sl of slots) if (Math.hypot(player.x - sl.x, player.y - FCY) < 10) on = sl;
    if (!on) { player.touch = null; return; }
    if (player.touch === on) return;
    player.touch = on;
    if (!Core.canPay(wallet(), { [on.cur]: on.price })) {
      beep(120, 0.15, 'square', 0.4);
      showMsg(on.cur === 'hp' ? '체력이 모자랍니다' : `비트가 모자랍니다 (${run.bits}/${on.price})`, 1.0);
      return;
    }
    if (on.cur === 'bits') run.bits -= on.price; else player.hp -= on.price;
    slots.splice(slots.indexOf(on), 1);
    if (on.kind === 'item') pickUpItem(on.item);
    else if (on.kind === 'heal') { player.hp = Math.min(maxHp(), player.hp + C.shop.heal_amount); SFX.item(); showMsg('체력 회복', 1); }
    else if (on.kind === 'key') { run.keys++; SFX.item(); showMsg('열쇠 +1', 1); }
  }

  // ---------- 이벤트 방 ----------
  function updateEventTouch() {
    const ev = roomState.event;
    if (!ev || ev.done || choiceMenu) return;
    const near = Math.hypot(player.x - FCX, player.y - FCY) < 12;
    if (!near) { if (player.touch === ev) player.touch = null; return; }
    if (player.touch === ev) return;
    player.touch = ev;
    choiceMenu = { ev, sel: 0 };
    player.vx = player.vy = 0;
    renderChoiceMenu();
    evoEl.style.display = 'block';
  }

  function costText(cost) {
    const parts = [];
    if (cost.bits) parts.push(`비트 ${cost.bits}`);
    if (cost.keys) parts.push(`열쇠 ${cost.keys}`);
    if (cost.hp) parts.push(`체력 ${cost.hp}`);
    return parts.join(' · ');
  }
  function wallet() { return { bits: run.bits, keys: run.keys, hp: player.hp }; }

  function renderChoiceMenu() {
    const { ev, sel } = choiceMenu;
    const def = ev.def;
    const cards = def.options.map((o, i) => {
      const ok = Core.canPay(wallet(), o.cost);
      const ct = costText(o.cost || {});
      return `<div class="card ${i === sel ? 'sel' : ''} ${ok ? '' : 'locked'}">
        <div class="name" style="font-size:1em">${o.label}</div>
        ${ct ? `<div class="sub">${ct}</div>` : ''}
        ${ok ? '' : '<div class="no">모자람</div>'}
      </div>`;
    }).join('');
    evoEl.innerHTML = `<div class="title">${def.name}</div>
      <div style="margin-bottom:0.6em">${def.text}</div>
      <div class="cards">${cards}</div>
      <div class="foot">가진 것: 비트 ${run.bits} · 열쇠 ${run.keys} · 체력 ${player.hp}<br>← → 고르기 · Enter 또는 Space 결정</div>`;
  }

  // 카드 고르기: ← → · 숫자 키로 옮기고, 결정 키를 누르면 true
  function pickCard(menu, n, render) {
    const k = menuKeysRaw();
    let sel = menu.sel;
    if (k.left) sel = (sel + n - 1) % n;
    if (k.right) sel = (sel + 1) % n;
    for (let i = 0; i < n && i < 9; i++) if (frameTaps.has('Digit' + (i + 1))) sel = i;
    if (sel !== menu.sel) { menu.sel = sel; render(); SFX.uiMove(); }
    return k.ok;
  }
  function updateChoiceMenu() {
    const opts = choiceMenu.ev.def.options;
    if (!pickCard(choiceMenu, opts.length, renderChoiceMenu)) return;
    const o = opts[choiceMenu.sel], ev = choiceMenu.ev;
    if (!Core.canPay(wallet(), o.cost)) { SFX.uiError(); return; }
    SFX.uiSelect();
    const c = o.cost || {};
    run.bits -= c.bits || 0; run.keys -= c.keys || 0; player.hp -= c.hp || 0;
    let oc = Core.pickWeighted(run.rng, o.outcomes);
    const g = oc.give || {};
    const leave = !oc.text && !Object.keys(g).length && !Object.keys(c).length;
    choiceMenu = null; evoEl.style.display = 'none';
    if (leave) return; // 그냥 간다: 다시 다가오면 또 열린다
    ev.done = true;
    if (g.bits) run.bits += g.bits;
    if (g.keys) run.keys += g.keys;
    if (g.heal) player.hp = Math.min(maxHp(), player.hp + g.heal);
    if (g.fragments) run.fragmentsBonus += g.fragments;
    if (g.flag && !run.flags.includes(g.flag)) run.flags.push(g.flag);
    if (g.fuse) {
      const prev = run.forms.filter(id => id !== player.baseForm.id && !MON[id].sync);
      if (prev.length) { run.fusion = prev[prev.length - 1]; flashT = 0.3; SFX.evolve(); }
      else { oc = { text: '녹일 지난 형태가 없습니다. 보스를 잡고 진화한 뒤 다시 오세요.' }; }
    }
    if (g.item) roomState.pedestal = { item: drawItem() };
    SFX.item();
    if (oc.text) showMsg(`<span style="font-size:0.7em">${oc.text}</span>`, 2);
  }

  // ---------- 아이템 ----------
  function pickUpItem(id) {
    const def = ITEM[id];
    const before = maxHp();
    if (def.type === 'cartridge' || def.type === 'consumable') { useItemNow(id); return; } // 1회용: 주우면 바로 쓴다
    if (def.type === 'module') run.items = run.items.filter(x => ITEM[x].type !== 'module'); // 아머는 한 벌만
    const isBand = d => d.effects.some(ef => ef.type === 'headband');
    if (isBand(def)) run.items = run.items.filter(x => !isBand(ITEM[x])); // 머리띠는 하나만 쓴다
    run.items.push(id);
    run.mods = Core.itemMods(run.items, ITEM, modOpts());
    run.tags = Core.itemTags(run.items, ITEM);
    for (const ef of def.effects) {
      if (ef.type === 'heal') player.hp = ef.amount === 'full' ? maxHp() : player.hp + ef.amount;
      else if (ef.type === 'bits') run.bits += ef.amount;
      else if (ef.type === 'keys') run.keys += ef.amount;
    }
    if (maxHp() > before) player.hp += maxHp() - before;
    setExpr('smile', 1.5);
    player.hp = Math.min(maxHp(), player.hp);
    if (player.hp <= 0) player.hp = 0.5;
    SFX.item();
    const parts = def.desc.split('. '), flavor = parts.length > 1 ? parts[0] : '', eff = parts.length > 1 ? parts.slice(1).join('. ') : def.desc;
    showMsg(`<div style="display:inline-block;background:rgba(28,25,23,0.88);border:2px solid #fde68a;border-radius:0.25em;padding:0.3em 0.8em;font-size:1.35em;line-height:1.35">` +
      `<span style="font-size:0.55em;color:#a8a29e">장비 획득</span><br>${def.name}<br>` +
      (flavor ? `<span style="font-size:0.55em;color:#d6d3d1">${flavor}</span><br>` : '') +
      `<span style="font-size:0.7em;color:#86efac">▲ ${eff}</span></div>`, 2.8);
    floatText(player.x, player.y - 46, def.name, '#fde68a');
  }

  // 1회용 아이템 바로 쓰기
  function useItemNow(id) {
    const def = ITEM[id], p = player;
    showMsg(def.name, 1.2);
    if (def.type === 'cartridge') {
      if (run.cartT > 0) return;
      const cp = PARTNER_BY[def.effects[0].partner];
      run.cartForm = cp.start_monster; run.cartT = C.cartridge.duration;
      SFX.special(); floatText(p.x, p.y - 30, MON[cp.start_monster].attacks.shot, '#f9a8d4');
    } else {
      for (const ef of def.effects) {
        if (ef.type === 'buff') run.buffs.push({ id, stat: ef.stat, mult: ef.mult, t: ef.duration, max: ef.duration });
        else if (ef.type === 'heal') p.hp = Math.min(maxHp(), p.hp + ef.amount);
      }
      SFX.item(); floatText(p.x, p.y - 34, `${def.name}!`, '#fde68a'); setExpr('smile', 1.2);
      sipT = 0.5;
    }
  }
  let sipT = 0;

  // ---------- 덕목 ----------
  function virtue(id) { const vp = PARTNER.virtue_passive; return vp && vp.id === id ? vp : null; }
  function modOpts() { const v = virtue('honest_curse'); return v ? { honest: v.mult } : null; }

  // ---------- 플레이어 ----------
  function attackMult() { const vp = virtue('low_hp_attack_up'); return vp && player.hp <= vp.hp_at_most ? vp.attack_mult : 1; }
  function baseDamage() { return C.player.base_damage * stat('attack') / 100 * attackMult(); }

  function meleeReach() { return C.melee.reach_base * stat('range') / 100 + player.form.size * 0.25; }

  function meleeSwing(dir) {
    const M = C.melee;
    const dmg = baseDamage() * M.damage_mult * run.mods.melee;
    const sw = player.swing = { t: M.swing_time, dir: { x: dir.x, y: dir.y }, reach: meleeReach(), hits: [] };
    for (const e of enemies) {
      if (e.dead || e.spawnT > 0 || e.hidden) continue;
      if (Core.inArc(player.x, player.y, dir.x, dir.y, M.arc_deg, sw.reach, e.x, e.y, enemyRadius(e))) {
        damageEnemy(e, dmg, player.form.attribute, dir.x * M.knockback, dir.y * M.knockback);
        sw.hits.push(e);
      }
    }
    if (player.form.reflect || shotForm().reflect) { // 미러클로 계열 (카트리지 · 융합 포함): 부채꼴 안의 적 탄을 내 탄으로 되돌린다
      let n = 0;
      for (const b of bullets) {
        if (!b.active || b.friendly) continue;
        if (!Core.inArc(player.x, player.y, dir.x, dir.y, M.arc_deg, sw.reach, b.x, b.y, b.r)) continue;
        const sp = Math.hypot(b.vx, b.vy) * 1.3 || 150;
        b.friendly = true; b.vx = dir.x * sp; b.vy = dir.y * sp; b.life = 1.5; b.stay = false;
        b.dmg = baseDamage(); b.attr = player.form.attribute; b.el = playerElement(); b.pierce = 1; b.hits.length = 0;
        n++;
      }
      if (n) { floatText(player.x, player.y - 30, '반사 ×' + n, '#e0e7ff'); SFX.strong(); }
    }
    beep(sw.hits.length ? 330 : 520, 0.07, 'sawtooth', 0.35, sw.hits.length ? 200 : 300);
    tryBreakSecretWall(dir, sw.reach);
  }

  // ---------- 땍꾸 기술 이펙트 ----------
  // Q 외침 말풍선: "악!" 말풍선이 앞으로 날아가 적을 밀치고(몇 명까지 뚫음), 닿은 적 탄을 터뜨린다
  const bubbles = [], crumbs = [];
  let deadlineFx = null;
  function shoutBubble(dir) {
    const S = C.shout, M = C.melee;
    SFX.shout(); setExpr('angry', 0.5);
    const dmg = baseDamage() * M.damage_mult * S.damage_mult * run.mods.melee;
    bubbles.push({ x: player.x + dir.x * 10, y: player.y - 16 + dir.y * 8, vx: dir.x * S.speed, vy: dir.y * S.speed,
      t: S.life, dir: { x: dir.x, y: dir.y }, dmg, hits: [], word: ['악!', '으악!', '야!'][Math.floor(Math.random() * 3)] });
    tryBreakSecretWall(dir, S.speed * S.life * 0.6);
  }
  function updateSkillFx(dt) {
    const S = C.shout;
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const u = bubbles[i];
      u.t -= dt; u.x += u.vx * dt; u.y += u.vy * dt;
      const fy = u.y + 16; // 바닥 높이
      for (const e of enemies) {
        if (e.dead || e.spawnT > 0 || e.hidden || u.hits.includes(e)) continue;
        if (Math.hypot(e.x - u.x, e.y - fy) > S.radius + enemyRadius(e)) continue;
        damageEnemy(e, u.dmg, player.form.attribute, u.dir.x * S.knockback, u.dir.y * S.knockback);
        u.hits.push(e);
        if (u.hits.length >= S.pierce) u.t = Math.min(u.t, 0.06);
      }
      for (const b of bullets) if (b.active && !b.friendly && Math.hypot(b.x - u.x, b.y - fy) < S.radius + b.r) { b.active = false; splash(b); }
      for (const o of roomState.obs || []) if (!o.dead && !u.hits.includes(o) && boxPush(o, u.x, fy, S.radius)) { // 장애물: 부술 수 있으면 피해, 막히면 터진다
        u.hits.push(o); hitObstacle(o, u.dmg);
        if (obsCfg(o.kind).solid === 'all') u.t = Math.min(u.t, 0.06);
      }
      if (u.x < FLOOR.x0 || u.x > FLOOR.x1 || fy < FLOOR.y0 || fy > FLOOR.y1 + 4) u.t = Math.min(u.t, 0.06);
      if (u.t <= 0) { bubbles.splice(i, 1); splashes.push({ x: u.x, y: u.y, r: 8, t: 0.15, color: '#ffffff' }); }
    }
    for (let i = crumbs.length - 1; i >= 0; i--) {
      const c = crumbs[i];
      c.t -= dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= 0.9; c.vy *= 0.9;
      if (c.t <= 0) crumbs.splice(i, 1);
    }
  }
  function addCrumbs(x, y, n, dust) { // dust: 태클로 이는 흙먼지(분홍 가루 없이 회색만)
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2, v = 10 + Math.random() * 30;
      crumbs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, t: 0.4 + Math.random() * 0.3, c: dust ? (Math.random() < 0.5 ? '#a8a29e' : '#d6d3d1') : k % 3 ? '#e7e5e4' : '#fda4af' });
    }
  }
  // 말풍선 도트: 흰 둥근 칸 + 검은 테두리 + 꼬리(땍꾸 쪽) + 굵은 글자
  function drawBubble(u) {
    const S = C.shout, age = S.life - u.t, pop = Math.min(1, age / 0.08);
    const w = Math.round((22 + u.word.length * 4) * (0.6 + 0.4 * pop)), h = Math.round(15 * (0.6 + 0.4 * pop));
    const x = Math.round(u.x - w / 2), y = Math.round(u.y - h / 2);
    ctx.globalAlpha = Math.min(1, u.t / 0.08 + 0.2);
    // 꼬리: 날아온 쪽(뒤)으로
    const tx = Math.round(u.x - u.dir.x * (w / 2 + 3)), ty = Math.round(u.y - u.dir.y * (h / 2 + 3) + 4);
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.moveTo(u.x - 4, u.y + 2); ctx.lineTo(tx, ty); ctx.lineTo(u.x + 4, u.y + 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111'; ctx.fillRect(x + 1, y - 1, w - 2, h + 2); ctx.fillRect(x - 1, y + 1, w + 2, h - 2); ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 1, y + 1, w - 2, h - 2); ctx.fillRect(x + 2, y, w - 4, h); ctx.fillRect(x, y + 2, w, h - 4);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(u.x - 3, u.y + 1); ctx.lineTo(tx + Math.sign(u.dir.x || 0) * 1, ty - 1); ctx.lineTo(u.x + 3, u.y + 1); ctx.closePath(); ctx.fill();
    // 외침 줄(말풍선 바깥 삐침)
    ctx.fillStyle = '#111';
    ctx.fillRect(x - 3, y - 2, 2, 1); ctx.fillRect(x + w + 1, y - 2, 2, 1); ctx.fillRect(x + Math.round(w / 2) - 1, y - 4, 1, 2);
    ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#dc2626'; ctx.fillText(u.word, Math.round(u.x), Math.round(u.y + 1));
    ctx.globalAlpha = 1;
  }
  // 보스 등장 집중선: 방 둘레에서 보스 쪽으로 몰리는 검은 만화 집중선
  function drawDeadlineFx() {
    const L = C.deadline_lines, fx = deadlineFx, k = fx.t / L.fx_time, age = L.fx_time - fx.t;
    const cx = fx.x, cy = fx.y;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2.5);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(FLOOR.x0 - 40, FLOOR.y0 - 40, FLOOR.x1 - FLOOR.x0 + 80, FLOOR.y1 - FLOOR.y0 + 80);
    ctx.fillStyle = '#0a0a0a';
    for (let i = 0; i < 56; i++) {
      const a = i / 56 * Math.PI * 2 + (i % 2) * 0.03, wob = ((i * 37) % 11) / 11;
      const r0 = 34 + wob * 26 + (1 - Math.min(1, age * 5)) * 60, r1 = 420, wd = 0.012 + (i % 3) * 0.008;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a - wd) * r1, cy + Math.sin(a - wd) * r1);
      ctx.lineTo(cx + Math.cos(a + wd) * r1, cy + Math.sin(a + wd) * r1);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function drawSkillFx() {
    for (const c of crumbs) { ctx.globalAlpha = Math.min(1, c.t / 0.3); ctx.fillStyle = c.c; ctx.fillRect(Math.round(c.x), Math.round(c.y), 2, 1); }
    ctx.globalAlpha = 1;
    for (const u of bubbles) drawBubble(u);
    if (deadlineFx) drawDeadlineFx();
    drawBoltFx();
  }

  // 금 간 벽: 비밀 방 쪽 벽을 근접 공격으로 치면 문이 열린다
  function doorPoint(dir) {
    if (dir === 'up') return { x: FCX, y: FLOOR.y0 };
    if (dir === 'down') return { x: FCX, y: FLOOR.y1 };
    if (dir === 'left') return { x: FLOOR.x0, y: FCY };
    return { x: FLOOR.x1, y: FCY };
  }
  function hiddenSecretDirs() {
    return Object.entries(room.doors)
      .filter(([d, to]) => floor.map.rooms[to].type === 'secret' && !floor.state[to].found)
      .map(([d]) => d);
  }
  function tryBreakSecretWall(dir, reach) {
    for (const d of hiddenSecretDirs()) {
      const pt = doorPoint(d), dx = pt.x - player.x, dy = pt.y - player.y, dist = Math.hypot(dx, dy) || 1;
      if (dist > reach + 10 || (dx * dir.x + dy * dir.y) / dist < 0.5) continue;
      const to = room.doors[d];
      floor.state[to].found = floor.state[to].known = true;
      SFX.bossPhase();
      showMsg('벽이 무너지고 숨은 방이 열렸습니다', 1.4);
    }
  }

  function useMoveSkill(mv) {
    // 땍꾸는 형태와 상관없이 늘 지우개 대시
    const p = player, S = C.move_skills.dash, hb = run.mods.headband;
    const catAgain = hb === 'cat' && p.catT > 0; // 고양이: 대시 끝나고 잠깐 동안 한 번 더
    if ((p.moveCd > 0 && !catAgain) || p.dashT > 0 || p.flyT > 0) return;
    const d = (mv.x || mv.y) ? Core.normalizeMove(mv.x * 10, mv.y * 10) : p.inputDir; // 멈춰 있으면 마지막 입력 방향
    p.dashDir = { x: d.x, y: d.y };
    p.dashT = S.duration * (hb === 'rabbit' ? HB.rabbit_time : 1);
    p.dashHits.length = 0; tutMark('dash');
    breath(0.18, 2600, 1200, 0.7, false);
    addCrumbs(p.x, p.y, 4, true);
    if (catAgain) p.catT = 0;
    else { p.moveCd = S.cooldown * run.mods.move_cd; p.catT = hb === 'cat' ? S.duration + HB.cat_window : 0; }
    if (hb === 'fox') { // 여우: 뒤로 여우불 3발
      const a0 = Math.atan2(-d.y, -d.x), sp = C.player.base_bullet_speed * 0.8;
      for (let i = -1; i <= 1; i++) {
        const a = a0 + i * 0.35;
        spawnBullet({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, r: 3, dmg: baseDamage() * HB.fox_dmg,
          attr: p.form.attribute, el: 'fire', friendly: true, pierce: 0, homing: 0, kb: 1, big: false });
      }
    } else if (hb === 'bolt') { // 번개: 아주 빠르게 보통 대시의 2배 거리를 달리고, 지나간 자리에 번개 잔상만 남긴다
      p.dashT = HB.bolt_time;
      boltFx = { t: HB.bolt_time + 0.22, x0: p.x, y0: p.y, x1: p.x, y1: p.y };
    }
  }
  // 머리띠 기믹 수치
  const HB = { cat_window: 0.6, rabbit_time: 1.6, rabbit_radius: 30, rabbit_dmg: 1.4, rabbit_dist: 1.5, fox_dmg: 0.6, bolt_dist: 2, bolt_time: 0.08, bolt_dmg: 1.6 };
  let boltFx = null;
  function drawBoltFx() {
    if (!boltFx) return;
    const f = boltFx, n = 6;
    ctx.strokeStyle = '#f6cf45'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(f.x0, f.y0 - 14);
    for (let i = 1; i <= n; i++) ctx.lineTo(f.x0 + (f.x1 - f.x0) * i / n + (i < n ? (i % 2 ? 4 : -4) : 0), f.y0 + (f.y1 - f.y0) * i / n - 14 + (i < n ? (i % 2 ? -3 : 3) : 0));
    ctx.stroke();
  }

  // 1 · 2 · 3: 쓰는 도구(펜 · 지우개 · 붓). 탄 모양 위에 도구 배율을 곱한다
  function curTool() { return C.tools[(player && player.tool) || 0]; }
  function fireInterval() { return 1 / (C.player.base_fire_rate * stat('fire_rate') / 100 * curTool().rate); }
  function firePlayer(dir, chargeMult) {
    tutMark('fire');
    const P = C.player, tl = curTool();
    const pat = C.shot_patterns[shotId()];
    const speed = P.base_bullet_speed * (pat.speed_mult || 1) * tl.speed;
    const life = (P.base_range * stat('range') / 100 * (pat.range_mult || 1)) * tl.range / speed;
    const cm = chargeMult || 1;
    const dmg = baseDamage() * cm * tl.dmg;
    const base = Math.atan2(dir.y, dir.x);
    const count = tl.count || pat.count, spread = tl.count ? tl.spread : pat.spread_deg;
    for (let i = 0; i < count; i++) {
      const a = base + (i - (count - 1) / 2) * spread * Math.PI / 180;
      // 걸으면서 쏘면 이동 속도 일부가 탄에 더해진다
      spawnBullet({ x: player.x + dir.x * 5, y: player.y + dir.y * 3,
        vx: Math.cos(a) * speed + player.vx * P.shot_inherit, vy: Math.sin(a) * speed + player.vy * P.shot_inherit,
        life, r: (pat.radius || P.bullet_radius) * tl.radius * (cm > 1 ? 1 + (cm - 1) * 0.6 : 1), dmg, attr: player.form.attribute, el: playerElement(),
        friendly: true, pierce: pat.pierce + run.mods.pierce + tl.pierce, homing: pat.homing || 0, kb: (pat.knockback_mult || 1) * tl.kb, big: cm > 1.5, tool: tl.id });
    }
    SFX.shoot();
  }

  // ---------- 붓(3번 도구로 왼쪽 버튼, 아무 도구든 오른쪽 버튼): 누른 채 끌면 먹선이 그어지고, 선에 닿은 적은 피해 ----------
  // 선은 그리는 동안 + 뗀 뒤 잠깐 남는다. 같은 적은 tick초마다 한 번씩만 맞는다. 잉크(max_len)를 다 쓰면 더 안 그어진다
  let stroke = null, strokes = [];
  function updateStroke(dt) {
    const p = player, B = C.brush;
    p.brushCd = Math.max(0, (p.brushCd || 0) - dt);
    const btn = mouse.right || (mouse.left && curTool().id === 'brush');
    if (btn && !stroke && p.brushCd <= 0 && !p.guarding) { stroke = { pts: [], len: 0, life: B.life, hit: new Map() }; strokes.push(stroke); }
    if (stroke && btn) {
      const m = mouseWorld(), last = stroke.pts[stroke.pts.length - 1];
      const d = last ? Math.hypot(m.x - last.x, m.y - last.y) : 0;
      if (!last || (d >= 2 && stroke.len + d <= B.max_len)) { stroke.pts.push(m); stroke.len += d; if (last && Math.random() < 0.3) SFX.brush(); }
    } else if (stroke && !btn) { p.brushCd = B.cooldown; p.brushUsed = true; stroke = null; tutMark('brush'); }
    for (let i = strokes.length - 1; i >= 0; i--) {
      const st = strokes[i];
      if (st !== stroke && (st.life -= dt) <= 0) { strokes.splice(i, 1); continue; }
      if (st.pts.length < 2) continue;
      for (const e of enemies) { // 선분까지의 거리
        if (e.dead || e.spawnT > 0 || e.hidden) continue;
        const ht = st.hit.get(e) || 0;
        if (ht > 0) { st.hit.set(e, ht - dt); continue; }
        const r = enemyRadius(e) + B.width, ex = e.x, ey = e.y - 4;
        let touch = false;
        for (let k = 1; k < st.pts.length && !touch; k++) {
          const q0 = st.pts[k - 1], q1 = st.pts[k], vx = q1.x - q0.x, vy = q1.y - q0.y, L2 = vx * vx + vy * vy || 1;
          const t = Math.max(0, Math.min(1, ((ex - q0.x) * vx + (ey - q0.y) * vy) / L2));
          if (Math.hypot(ex - (q0.x + vx * t), ey - (q0.y + vy * t)) < r) touch = true;
        }
        if (touch) { damageEnemy(e, baseDamage() * B.dmg_mult, player.form.attribute, 0, 0, playerElement()); st.hit.set(e, B.tick); }
      }
    }
  }
  // 먹선: 화면 픽셀(1:1)로 굵은 검정 + 가운데 짙은 남색 줄. 사라질 때는 끝에서부터 깜빡이며 끊긴다
  function drawStrokes() {
    if (!strokes.length) return;
    ctx.save(); ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    const w = Math.max(2, Math.round(C.brush.width * VIEW.z * 0.75));
    for (const st of strokes) {
      if (st.pts.length < 2) continue;
      if (st !== stroke && st.life < 0.35 && Math.floor(st.life * 20) % 2) continue;
      const S = st.pts.map(q => [Math.round(VIEW.cx + (q.x - cam.x) * VIEW.z), Math.round(VIEW.cy + (q.y - cam.y) * VIEW.z)]);
      for (const [size, col] of [[w + 2, PX.line], [Math.max(1, w - 2), '#1e293b']]) {
        ctx.fillStyle = col;
        for (let i = 1; i < S.length; i++) {
          const a = S[i - 1], b2 = S[i], n = Math.max(Math.abs(b2[0] - a[0]), Math.abs(b2[1] - a[1]), 1);
          for (let k = 0; k <= n; k++) ctx.fillRect(Math.round(a[0] + (b2[0] - a[0]) * k / n - size / 2), Math.round(a[1] + (b2[1] - a[1]) * k / n - size / 2), size, size);
        }
      }
    }
    if (stroke) { // 남은 잉크 막대
      const k2 = 1 - stroke.len / C.brush.max_len, mx = Math.round(mouse.sx), my = Math.round(mouse.sy);
      ctx.fillStyle = PX.line; ctx.fillRect(mx + 8, my + 8, 22, 4);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(mx + 9, my + 9, Math.round(20 * k2), 2);
    }
    ctx.restore();
  }
  // 펜촉 커서: 판 안에서만(시스템 커서는 숨긴다). 붓으로 그을 때는 붓끝 모양
  function drawCursor() {
    const show = mode === 'run' && mouse.on && !talk && !evoMenu && !choiceMenu;
    canvas.style.cursor = show ? 'none' : '';
    if (!show) return;
    const x = Math.round(mouse.sx), y = Math.round(mouse.sy), las = curTool().id === 'brush' || mouse.right;
    const px = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
    if (las) { // 붓: 비스듬한 붓대 + 끝의 둥근 먹
      for (let i = 0; i < 7; i++) px(2 + i, -3 - i, 3, 3, PX.line);
      for (let i = 0; i < 7; i++) px(3 + i, -2 - i, 1, 1, '#a16207');
      px(-2, -2, 5, 5, PX.line); px(-1, -1, 3, 3, '#1e293b');
    } else { // 십자 + 가운데 점
      px(-6, -1, 5, 3, PX.line); px(2, -1, 5, 3, PX.line); px(-1, -6, 3, 5, PX.line); px(-1, 2, 3, 5, PX.line);
      px(-5, 0, 4, 1, PX.white); px(2, 0, 4, 1, PX.white); px(0, -5, 1, 4, PX.white); px(0, 2, 1, 4, PX.white);
      px(0, 0, 1, 1, PX.red);
    }
  }
  // 필살기 전자담배의 호흡 (E): 뿌연 안개가 깔리고 C.vape.time초 동안 땍꾸와 땍꾸의 공격만 빼고 모두 C.vape.slow배로 느려진다
  // (적 · 적 탄 · 장애물 · 바닥 기믹). 쿨타임은 안개가 걷힌 뒤부터 센다
  function useSpecial() {
    const V = C.vape;
    player.vapeT = V.time; tutMark('special');
    player.specialCd = V.time + player.form.special.cooldown * run.mods.special_cd;
    breath(0.35, 1400, 2600, 0.7, true); setTimeout(() => breath(1.6, 1500, 500, 1, false), 380);
    voice('vape');
    cutIn = { t: 0.9, title: '필살기 · E', text: (PARTNER.skill_names && PARTNER.skill_names.special) || '전자담배의 호흡!' };
  }
  const worldSlow = () => player && player.vapeT > 0 ? C.vape.slow : 1;
  // 안개 덩이: 가운데가 짙은 둥근 구름을 도트로 한 번 그려 두고 여러 개를 흘려보낸다
  const puffImg = [];
  function fogPuff(dark) { // dark: 흰 원고 위에서도 보이는 회색 구름
    const at = dark ? 1 : 0;
    if (puffImg[at]) return puffImg[at];
    const n = 48, cv = document.createElement('canvas'); cv.width = cv.height = n;
    const g = cv.getContext('2d');
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x - n / 2 + 0.5, dy = y - n / 2 + 0.5, a = Math.atan2(dy, dx);
      const d = Math.hypot(dx, dy) / (n / 2) / (0.86 + 0.08 * Math.sin(a * 5) + 0.06 * Math.sin(a * 3 + 1));
      const lv = Math.ceil(Math.max(0, 1 - d) * 5) / 5; // 다섯 단계로 끊어 도트 느낌
      if (lv > 0) { g.fillStyle = `rgba(${dark ? '130,143,163' : '241,245,249'},${lv * (dark ? 0.4 : 0.5)})`; g.fillRect(x, y, 1, 1); }
    }
    return (puffImg[at] = cv);
  }
  function drawVapeFog() {
    const V = C.vape, p = player;
    if (!(p.vapeT > 0)) return;
    const age = V.time - p.vapeT, spread = Math.min(1, age / 0.9), k = Math.min(1, age / 0.5, p.vapeT / 1.2);
    const ease = 1 - (1 - spread) * (1 - spread), x0 = cam.x - VIEW.cx / VIEW.z, y0 = cam.y - VIEW.cy / VIEW.z;
    const w = W / VIEW.z, h = H / VIEW.z, mx = p.x + p.look.x * 8, my = p.y - 26;
    ctx.save();
    ctx.fillStyle = `rgba(203,211,222,${0.4 * k})`; ctx.fillRect(x0, y0, w, h);
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < 34; i++) { // 입에서 뿜어져 나와 화면 전체로 퍼진 뒤 천천히 흐른다
      const s = 70 + (i * 37) % 60, drift = age * (4 + i % 5) * (i % 2 ? 1 : -1);
      const tx = x0 - 60 + (((i * 97.3 + drift) % (w + 120)) + w + 120) % (w + 120), ty = y0 - 20 + (i * 61.7) % (h + 40) + Math.sin(age * 0.6 + i) * 5;
      const r = s * (0.25 + 0.75 * ease);
      ctx.globalAlpha = k * (0.55 + (i % 4) * 0.12);
      ctx.drawImage(fogPuff(i % 2 === 0), Math.round(mx + (tx - mx) * ease - r / 2), Math.round(my + (ty - my) * ease - r / 2), Math.round(r), Math.round(r));
    }
    // 안개 속에서도 적 탄은 보이게 짙은 테를 둘러 준다
    ctx.globalAlpha = k; ctx.strokeStyle = 'rgba(127,29,29,0.85)'; ctx.lineWidth = 1;
    for (const b of bullets) if (b.active && !b.friendly) { ctx.beginPath(); ctx.arc(Math.round(b.x), Math.round(b.y - 4), b.r + 1, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  // 전자담배 한 모금: 입에 문 작은 기기(끝에 불빛)
  function drawVapePen(p) {
    const s = p.look.x < 0 ? -1 : 1, x = Math.round(p.x + s * 5), y = Math.round(p.y - 25);
    const r = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(s > 0 ? x + a : x - a - w, y + b, w, h); };
    r(-1, -1, 12, 4, '#111'); r(0, 0, 2, 2, '#e7e5e4'); r(2, 0, 7, 2, '#64748b'); r(9, 0, 1, 2, '#38bdf8');
  }

  // 동기화 합체: 정점형 + 짝 두 사람의 유대 물건을 모두 가졌을 때
  function syncReady() {
    const sy = PARTNER.sync;
    if (!sy || player.baseForm.stage < 4) return false;
    return [PARTNER.id, sy.with].every(pid => run.items.some(id => ITEM[id].partner === pid));
  }
  function tryTempEvolve() {
    if (player.tempT > 0 || player.bond < C.bond.max) return;
    if (syncReady()) {
      const m = MON[PARTNER.sync.form];
      player.form = m; player.tempT = C.bond.sync_duration; player.bond = 0;
      if (!run.forms.includes(m.id)) run.forms.push(m.id);
      flashT = 0.4; SFX.evolve();
      showMsg(`동기화 합체 — ${m.name}<br><span style="font-size:0.6em">${PARTNER.child} × ${PARTNER_BY[PARTNER.sync.with].child}</span>`, 1.8);
      return;
    }
    const nextId = Core.Evolution.nextForm(PARTNER, player.route, player.baseForm.id);
    if (!nextId) { showMsg('더 올라갈 형태가 없습니다', 1.2); return; }
    player.form = MON[nextId];
    player.tempT = C.bond.temp_duration;
    player.bond = 0;
    flashT = 0.25;
    SFX.evolve();
    cutIn = { t: 0.9, title: '몰입 게이지 가득!', text: (PARTNER.skill_names && PARTNER.skill_names.temp) || MON[nextId].name };
  }

  // 앉아 막기로 막았으면 true. 방어 칸이 다 닳으면 잠깐 막을 수 없다.
  function guardBlock(from) {
    const p = player;
    if (!p.guarding || p.guardHp < 1) return false;
    p.guardHp -= 1; p.guardFlash = 0.15;
    SFX.uiSelect(); floatText(p.x, p.y - 34, '막음!', '#93c5fd');
    if (from && from.def) { // 몸으로 부딪친 적은 밀어낸다
      const dx = from.x - p.x, dy = from.y - p.y, d = Math.hypot(dx, dy) || 1;
      from.kx = (from.kx || 0) + dx / d * C.guard.push; from.ky = (from.ky || 0) + dy / d * C.guard.push;
      from.x += dx / d * 6; from.y += dy / d * 6;
    }
    if (p.guardHp < 1) { p.guardBreak = C.guard.break_time; p.guardHp = 0; showMsg('방어가 풀렸어요!', 0.9); }
    return true;
  }
  function hurtPlayer(dmg, by) {
    if (player.invuln > 0 || player.dead || player.dashT > 0 || evoMenu || choiceMenu) return;
    player.hp = Math.max(0, player.hp - dmg); setExpr('angry', 0.7);
    chatEvent(`${by ? by + '의 공격!' : '공격받음!'} 체력 -${+dmg.toFixed(1)}`, 'hit');
    const calm = virtue('calm_invuln');
    player.invuln = C.player.invuln_time + run.mods.invuln_add + (calm ? calm.add : 0);
    hitThisRoom = true; hurtFlashT = C.hurt_flash.time; // 맞으면 화면이 잠깐 붉게
    SFX.hurt();
    // 처음 맞으면 '아!', hurt_combo_time초 안에 또 맞으면(2번째 · 3번째 …) '아오 빡쳐'
    const now = time;
    player.hurtCombo = now - (player.lastHurtT ?? -99) <= (VOICE.hurt_combo_time || 8) ? (player.hurtCombo || 0) + 1 : 1;
    player.lastHurtT = now;
    // 맞는 소리는 스테이지 · 보스 대사(7)보다 먼저: hurt 8, hurt_again 8.5('아!'를 끊고 '아오 빡쳐'). 같은 소리가 나오는 중이면 겹치지 않고 건너뛴다
    if (player.hp > 0) voice(player.hurtCombo >= 2 ? 'hurt_again' : 'hurt');
    if (player.hp > 0 && player.hp <= 1) voice('low_hp', true); // 체력 1칸: '아오 힘들다'(맞는 소리 뒤에)
    const faith = virtue('revive_once');
    if (player.hp <= 0 && faith && !run.revived) {
      run.revived = true;
      player.hp = Math.min(maxHp(), faith.hp);
      player.invuln = 2;
      clearEnemyBullets();
      flashT = 0.3; SFX.evolve();
      showMsg('믿음 — 다시 일어났습니다', 1.6);
      return;
    }
    if (player.hp <= 0) {
      player.dead = true;
      deathT = 1.6;
      chatEvent('땍꾸가 쓰러졌습니다', 'dead'); voice('dead');
      showMsg('쓰러졌습니다<br><span style="font-size:0.6em">작업실로 돌아갑니다</span>', 9999);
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
    let speed = P.base_move_speed * stat('speed') / 100 * inkSlow() * zoneSlow(p.x, p.y);
    // 앉아 막기 (Shift 꾹): 느려지고 공격은 못 하지만 날아오는 탄 · 몸 닿기를 막는다. 막을 때마다 방어 칸이 준다.
    const G = C.guard;
    if (p.guardHp == null) { p.guardHp = G.max; p.guardBreak = 0; p.guardRest = 0; }
    p.guardBreak = Math.max(0, p.guardBreak - dt);
    const wasGuard = p.guarding;
    p.guarding = held('guard') && p.guardBreak <= 0 && !(p.dashT > 0) && !(p.flyT > 0);
    if (p.guarding && !wasGuard) voice('guard');
    if (p.guarding) { speed *= G.speed_mult; p.guardRest = G.regen_delay; }
    else if ((p.guardRest -= dt) <= 0) p.guardHp = Math.min(G.max, p.guardHp + G.regen * dt);
    if (p.guardFlash > 0) p.guardFlash -= dt;
    if (p.exhaustT > 0) speed *= C.bond.exhaust_speed_mult;
    if (p.flyT <= 0 && (roomState.dust || []).some(d => Math.hypot(p.x - d.x, (p.y - d.y) * 1.6) < d.r)) speed *= C.eraser.slow;

    // 이동 기술: 돌진 / 날기
    p.moveCd = Math.max(0, p.moveCd - dt);
    // 마지막으로 직접 입력한 방향(이동 키 · 쏘기 입력). 자동 조준(p.aim)은 적을 따라 뒤를 볼 수도 있어서 대시 · 먹물은 이것을 쓴다
    if (mv.x || mv.y) p.inputDir = Core.normalizeMove(mv.x * 10, mv.y * 10);
    if (pressed('move_skill')) useMoveSkill(mv);
    const FLY = C.move_skills.fly;
    if (p.flyT > 0) { p.flyT = Math.max(0, p.flyT - dt); speed *= FLY.speed_mult; }
    p.h += ((p.flyT > 0 ? FLY.height : 0) - p.h) * Math.min(1, dt * 12);

    if (p.catT > 0) p.catT = Math.max(0, p.catT - dt);
    if (boltFx && (boltFx.t -= dt) <= 0) boltFx = null;
    if (p.dashT > 0) {
      const S = C.move_skills.dash, hop = run.mods.headband === 'rabbit', bolt = run.mods.headband === 'bolt';
      const T = S.duration * (hop ? HB.rabbit_time : 1);
      const step = Math.min(dt, p.dashT); // 마지막 프레임에 남은 시간만큼만 가야 거리가 정확하다
      p.dashT = Math.max(0, p.dashT - dt);
      if (hop) { // 토끼: 포물선으로 뛰고(속도는 낮게) 착지할 때 주변을 친다
        p.h = Math.sin(Math.PI * (1 - p.dashT / T)) * 14;
        if (p.dashT === 0) {
          p.h = 0; addCrumbs(p.x, p.y, 8, true); SFX.lobLand();
          for (const e of enemies) if (!e.dead && !(e.spawnT > 0) && !e.hidden && Math.hypot(e.x - p.x, e.y - p.y) < HB.rabbit_radius + enemyRadius(e)) {
            const dx = e.x - p.x, dy = e.y - p.y, nn = Math.hypot(dx, dy) || 1;
            damageEnemy(e, baseDamage() * HB.rabbit_dmg, p.form.attribute, dx / nn * 140, dy / nn * 140);
          }
        }
      }
      // 이동 거리: 토끼는 보통 대시의 1.5배(오래 떠 있음), 번개는 2배를 아주 짧은 시간에
      const dm = hop ? S.speed_mult * HB.rabbit_dist / HB.rabbit_time
        : bolt ? S.speed_mult * HB.bolt_dist * S.duration / HB.bolt_time : S.speed_mult;
      p.x += p.dashDir.x * speed * dm * step;
      p.y += p.dashDir.y * speed * dm * step;
      if (bolt && boltFx) { clampPlayerToRoom(); boltFx.x1 = p.x; boltFx.y1 = p.y; }
      const dmg = baseDamage() * (bolt ? HB.bolt_dmg : S.damage_mult);
      // 지나가는 길의 적 탄을 지우고 흙먼지를 남긴다
      for (const b of bullets) if (b.active && !b.friendly && Math.hypot(b.x - p.x, b.y - p.y) < S.erase_radius + b.r) { b.active = false; addCrumbs(b.x, b.y, 3, true); }
      if (Math.random() < 0.8) addCrumbs(p.x - p.dashDir.x * 6, p.y, 1, true);
      for (const e of enemies) {
        if (e.dead || e.spawnT > 0 || e.hidden || p.dashHits.includes(e)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) < enemyRadius(e) + P.hit_radius + 4) {
          damageEnemy(e, dmg, p.form.attribute, p.dashDir.x * S.knockback, p.dashDir.y * S.knockback, bolt ? 'thunder' : undefined);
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
    p.stride = (p.stride || 0) + Math.hypot(p.vx, p.vy) * dt * (p.dashT > 0 ? 0.6 : 1);
    if (p.exprT > 0) p.exprT -= dt;
    if (mv.x) p.facing = Math.sign(mv.x);
    if (mv.x || mv.y) p.look = { x: mv.x, y: mv.y };

    updateStroke(dt);
    const manual = stroke ? null : shootInput(), dir = manual || (stroke ? null : autoAim());
    const shotPat = C.shot_patterns[shotId()];
    p.fireCd -= dt;
    if (manual) p.inputDir = { x: manual.x, y: manual.y };
    if (shotPat.charge_time && manual) { // 충전형: 누르는 동안 모으고, 떼면 쏜다
      p.aim = manual; p.look = manual;
      if (manual.x) p.facing = Math.sign(manual.x);
      p.holdT = (p.holdT || 0) + dt;
    } else if (shotPat.charge_time && p.holdT > 0) {
      const k = Math.min(1, p.holdT / shotPat.charge_time);
      if (p.fireCd <= 0) {
        firePlayer(p.aim, 1 + (shotPat.charge_mult - 1) * k);
        p.fireCd = fireInterval();
      }
      p.holdT = 0;
    } else if (dir) {
      p.aim = dir; p.look = dir;
      if (dir.x) p.facing = Math.sign(dir.x);
      if (p.fireCd <= 0 && !p.guarding) {
        firePlayer(dir);
        p.fireCd = fireInterval();
      }
    }
    if (p.fireCd < 0 && !dir) p.fireCd = 0;

    // 간접 공격 (F): 마지막으로 입력한 방향(이동 키 · 쏘기)
    p.lobCd = Math.max(0, (p.lobCd || 0) - dt);
    if (held('lob') && p.lobCd <= 0 && !p.guarding) fireLob(p.inputDir);
    // 근접 공격 (Shift): 마지막 공격 방향
    p.meleeCd = Math.max(0, p.meleeCd - dt);
    // 외침 말풍선 (Q): 숨 한 번 모았다가(아주 짧게) 마지막으로 입력한 방향으로
    if (held('melee') && p.meleeCd <= 0 && !(p.shoutT > 0) && !p.guarding) {
      p.shoutT = C.shout.windup; p.shoutDir = { x: p.inputDir.x, y: p.inputDir.y }; p.meleeCd = C.shout.cooldown; tutMark('shout');
    }
    if (p.shoutT > 0) { p.shoutT -= dt; if (p.shoutT <= 0) { shoutBubble(p.shoutDir); voice('shout'); } }

    if (run.cartT > 0) { run.cartT -= dt; if (run.cartT <= 0) { run.cartForm = null; showMsg('카트리지가 다 닳았습니다', 1); } }
    for (let k = 0; k < C.tools.length; k++) if (pressed('item_' + (k + 1))) { // 숫자로 도구 바꾸기(같은 도구를 다시 눌러도 이름을 말한다)
      voice('tool_' + C.tools[k].id);
      if (p.tool === k) continue;
      p.tool = k; p.toolSwapped = true; SFX.item(); tutMark('tool');
      floatText(p.x, p.y - 46, C.tools[k].label, '#fde68a');
    }
    for (let i = run.buffs.length - 1; i >= 0; i--) if ((run.buffs[i].t -= dt) <= 0) run.buffs.splice(i, 1);
    if (sipT > 0) sipT -= dt;
    p.specialCd = Math.max(0, p.specialCd - dt); if (p.vapeT > 0) p.vapeT -= dt;
    if (pressed('special') && p.specialCd <= 0) useSpecial();
    if (p.bond >= C.bond.max && p.tempT <= 0 && enemies.some(e => !e.dead)) tryTempEvolve(); // 몰입은 저절로
    if (p.invuln > 0) p.invuln -= dt;
    if (p.swing) { p.swing.t -= dt; if (p.swing.t <= 0) p.swing = null; }

    collectPickups();
    updateShop();
    updateEventTouch();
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
    // 이미 문 틈(벽 두께) 안에 들어가 있으면 옆으로 비켜도 문 안으로 본다
    const up = open && doorVisible('up') && (inDoorX || p.y < FLOOR.y0);
    const down = open && doorVisible('down') && (inDoorX || p.y > FLOOR.y1);
    const left = open && doorVisible('left') && (inDoorY || p.x < FLOOR.x0);
    const right = open && doorVisible('right') && (inDoorY || p.x > FLOOR.x1);
    const minY = up ? FLOOR.y0 - T : FLOOR.y0 + r, maxY = down ? FLOOR.y1 + T : FLOOR.y1 - r;
    const minX = left ? FLOOR.x0 - T : FLOOR.x0 + r, maxX = right ? FLOOR.x1 + T : FLOOR.x1 - r;
    // 문 안쪽(벽 두께 안)에서는 옆으로 못 비켜 가게
    // (문 틈 안에 있을 때만. 벽에 부딪힌 것만으로 문 쪽으로 끌어당기면 순간이동처럼 보인다)
    if ((up && p.y < FLOOR.y0 + r) || (down && p.y > FLOOR.y1 - r)) p.x = Math.min(FCX + DOOR_HALF - r, Math.max(FCX - DOOR_HALF + r, p.x));
    if ((left && p.x < FLOOR.x0 + r) || (right && p.x > FLOOR.x1 - r)) p.y = Math.min(FCY + DOOR_HALF - r, Math.max(FCY - DOOR_HALF + r, p.y));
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
      def, x, y, hp: def.hp * DIFF.enemy_hp, maxHp: def.hp * DIFF.enemy_hp, attr: def.attribute, el: def.element, spawnT: C.enemy.spawn_telegraph,
      state: { flyer: 'drift', charge: 'chase', burrower: 'under' }[def.behavior] || 'move',
      hidden: def.behavior === 'burrower',
      t: 0, vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, h: def.behavior === 'flyer' ? def.params.hover_height : 0,
      fireT: def.params && def.params.fire_interval ? def.params.fire_interval * (0.5 + Math.random() * 0.5) : 0,
      diveT: def.params && def.params.dive_interval ? def.params.dive_interval * (0.5 + Math.random() * 0.5) : 0,
      tx: 0, ty: 0, sizeMult: def.size_mult || 1
    };
  }

  function spawnEnemy(id, at, rng) {
    const def = ENEMY[id];
    const pt = at || randomSpawnPoint(rng);
    const e = makeEnemy(def, pt.x, pt.y);
    if (run && run.late) { e.hp *= C.deadline.late_enemy_hp; e.maxHp *= C.deadline.late_enemy_hp; }
    if (def.behavior === 'burrower') e.t = def.params.hide_time * (0.4 + Math.random() * 0.6);
    if (def.behavior === 'summoner') e.t = def.params.interval * 0.5;
    if (def.behavior === 'flyer') driftDiagonal(e);
    enemies.push(e);
    return e;
  }

  function driftDiagonal(e) {
    const a = Math.PI / 4 + Math.floor(Math.random() * 4) * Math.PI / 2;
    e.vx = Math.cos(a) * e.def.speed; e.vy = Math.sin(a) * e.def.speed;
  }

  function spawnBoss(def) {
    const scale = 1 + floor.index * C.dungeon.boss_hp_per_floor;
    const e = makeEnemy({ ...def, behavior: 'boss', params: {} }, FCX, FCY); // 맵 한가운데서 등장
    e.isBoss = true; voice('boss'); warnT = C.boss_warning.time; SFX.warning();
    e.hp = e.maxHp = def.hp * scale * DIFF.enemy_hp * (C.boss.hp_mult || 1);
    e.phase = 0; e.attr = def.phases[0].attribute; e.el = def.phases[0].element; e.invulnT = 0;
    e.name = def.phases[0].name || def.name;
    chatEvent(`보스 ${e.name} 등장!`, 'boss');
    e.patternIdx = 0; e.waitT = 1.2; e.act = null;
    e.spawnT = 0.8;
    enemies.push(e);
    deadlineFx = { t: C.deadline_lines.fx_time, x: e.x, y: e.y - (def.size || 48) / 2 };
  }

  // 적 탄 속도 = 패턴 값 × 난이도 × 접근성(느린 탄)
  function bulletMult() { return DIFF.bullet_speed * (save.options.slow_bullets ? C.options.slow_bullets.mult : 1); }
  // 적 탄 한 발. 화면에 적 탄이 가득하면 쏘지 않고 null
  function enemyBullet(x, y, a, speed, o) {
    if (enemyBulletCount() >= C.boss.max_bullets_on_screen) return null;
    return spawnBullet(Object.assign({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      life: 5, r: C.enemy_bullet.radius, dmg: C.enemy_bullet.damage, friendly: false }, o));
  }
  function fireFan(x, y, angle, n, spreadDeg, speed, attr) {
    for (let i = 0; i < n; i++) if (!enemyBullet(x, y, angle + (i - (n - 1) / 2) * spreadDeg * Math.PI / 180, speed * bulletMult(), { attr })) return;
  }
  function fireRing(x, y, n, speed, offset, attr, o) {
    for (let i = 0; i < n; i++) if (!enemyBullet(x, y, offset + i / n * Math.PI * 2, speed * bulletMult(), Object.assign({ attr }, o))) return;
  }

  // ---------- 주황문어의 먹물: 던진 덩이(inkLobs) · 바닥 웅덩이(inkPools) · 화면 연막(inkCloud) ----------
  const inkLobs = [], inkPools = [];
  let inkCloud = null; // { t, T, clear }
  function clearInk() { inkLobs.length = 0; inkPools.length = 0; inkCloud = null; }
  function updateInk(dt) {
    for (let i = inkLobs.length - 1; i >= 0; i--) {
      const L = inkLobs[i];
      L.t += dt;
      if (L.t < L.T) continue;
      inkLobs.splice(i, 1);
      if (Math.hypot(player.x - L.tx, player.y - L.ty) < L.r + C.player.hit_radius && player.flyT <= 0) hurtPlayer(L.dmg, L.who);
      inkPools.push({ x: L.tx, y: L.ty, r: L.r, t: L.pool, T: L.pool, slow: L.slow, seed: Math.random() * 6 });
      splashes.push({ x: L.tx, y: L.ty, r: L.r * 0.8, t: 0.4, kind: 'ink', seed: Math.random() * 6 });
      SFX.lobLand();
    }
    for (let i = inkPools.length - 1; i >= 0; i--) if ((inkPools[i].t -= dt) <= 0) inkPools.splice(i, 1);
    if (inkCloud && (inkCloud.t += dt) >= inkCloud.T) inkCloud = null;
  }
  // 웅덩이를 밟고 있으면 이동 속도 배율(겹쳐도 가장 느린 것 하나)
  function inkSlow() {
    let m = 1;
    if (player.flyT > 0) return m;
    for (const P of inkPools) if (Math.hypot((player.x - P.x) / P.r, (player.y - P.y) / (P.r * 0.55)) < 1) m = Math.min(m, P.slow);
    return m;
  }
  function drawInkPools() {
    for (const P of inkPools) {
      const k = Math.min(1, P.t / 0.6, (P.T - P.t) / 0.15 + 0.2);
      ctx.globalAlpha = 0.8 * k;
      ctx.fillStyle = '#0b0a12';
      ctx.beginPath(); ctx.ellipse(P.x, P.y, P.r, P.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = P.seed + i * 1.05, d = P.r * (0.85 + (i % 3) * 0.12);
        ctx.beginPath(); ctx.ellipse(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d * 0.55, 3 + (i % 2) * 2, 2 + (i % 2), 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(148,163,184,0.45)';
      ctx.fillRect(Math.round(P.x - P.r * 0.4), Math.round(P.y - P.r * 0.2), 4, 1);
      ctx.globalAlpha = 1;
    }
    for (const L of inkLobs) { // 떨어질 자리 예고: 점점 진해지는 그림자 + 테
      const k = Math.max(0, L.t / L.T);
      ctx.fillStyle = `rgba(0,0,0,${0.15 + 0.3 * k})`;
      ctx.beginPath(); ctx.ellipse(L.tx, L.ty, L.r * (0.4 + 0.6 * k), L.r * 0.55 * (0.4 + 0.6 * k), 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(239,68,68,${0.5 + 0.5 * Math.sin(time * 25)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(L.tx, L.ty, L.r, L.r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
  function drawInkLobs() { // 날아가는 먹물 덩이(포물선)
    for (const L of inkLobs) {
      if (L.t < 0) continue;
      const k = L.t / L.T, x = L.sx + (L.tx - L.sx) * k, y = L.sy + (L.ty - L.sy) * k - 70 * 4 * k * (1 - k) - 20 * (1 - k);
      ctx.fillStyle = '#0b0a12';
      ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(Math.round(x - 2), Math.round(y + 3), 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#64748b'; ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 1, 1);
    }
  }
  // 연막: 플레이어 둘레 clear만 남기고 바닥 전체를 먹물로 덮는다(들어올 때 0.4초, 걷힐 때 0.5초에 걸쳐)
  function drawInkCloud() {
    if (!inkCloud) return;
    const c = inkCloud, a = Math.min(1, c.t / 0.4, (c.T - c.t) / 0.5);
    const wob = Math.sin(time * 6) * 3, r0 = c.clear * 0.55, r1 = c.clear + wob;
    const g = ctx.createRadialGradient(player.x, player.y - 10, r0, player.x, player.y - 10, r1);
    g.addColorStop(0, 'rgba(8,7,14,0)'); g.addColorStop(1, `rgba(8,7,14,${0.93 * a})`);
    ctx.fillStyle = g;
    ctx.fillRect(FLOOR.x0 - 40, FLOOR.y0 - 60, FLOOR.x1 - FLOOR.x0 + 80, FLOOR.y1 - FLOOR.y0 + 100);
    // 어둠 속 적 탄은 흰 테만 보이게 다시 그린다(피할 수는 있게)
    ctx.strokeStyle = `rgba(226,232,240,${0.7 * a})`; ctx.lineWidth = 1;
    for (const b of bullets) if (b.active && !b.friendly) { ctx.beginPath(); ctx.arc(Math.round(b.x), Math.round(b.y - 4), b.r + 1, 0, Math.PI * 2); ctx.stroke(); }
  }

  // 보스 이동 'scamper'(너굴): 8방향 중 하나로 짧고 빠르게 뛰고 잠깐 멈추기를 되풀이. 좌우를 가장 자주 고르고,
  // 플레이어와 너무 가까우면 멀어지는 쪽, 너무 멀면 다가가는 쪽, 벽으로 가는 쪽은 덜 고른다
  const SCAMPER_DIRS = [[1, 0, 3], [-1, 0, 3], [0.71, 0.71, 2], [-0.71, 0.71, 2], [0.71, -0.71, 2], [-0.71, -0.71, 2], [0, 1, 1], [0, -1, 1]];
  function scamper(e, dt, mv, d) {
    const mult = e.phase > 0 ? (mv.phase_mult || 1) : 1;
    e.runT = (e.runT || 0) - dt;
    if (e.runT <= 0) {
      if (e.running) { e.running = false; e.runT = mv.pause; }
      else {
        const tx = (player.x - e.x) / (d || 1), ty = (player.y - e.y) / (d || 1), want = d < mv.near ? -1 : d > mv.far ? 1 : 0;
        const run = mv.speed * mult * mv.dash;
        let sum = 0;
        const ws = SCAMPER_DIRS.map(([x, y, w]) => {
          const ex = e.x + x * run, ey = e.y + y * run;
          if (ex < FLOOR.x0 + 16 || ex > FLOOR.x1 - 16 || ey < FLOOR.y0 + 16 || ey > FLOOR.y1 - 16) w *= 0.1;
          if (want) w *= Math.max(0.15, 1 + want * (x * tx + y * ty));
          if (e.mvx && x * e.mvx + y * e.mvy < -0.5) w *= 1.6; // 왔던 쪽으로 꺾어 뛰기: 좌우로 오가 보이게
          sum += w; return w;
        });
        let r = Math.random() * sum, i = 0;
        while (i < ws.length - 1 && (r -= ws[i]) > 0) i++;
        const sp = mv.speed * mult;
        e.mvx = SCAMPER_DIRS[i][0] * sp; e.mvy = SCAMPER_DIRS[i][1] * sp;
        if (e.mvx) e.faceX = e.mvx < 0 ? -1 : 1;
        e.running = true; e.runT = mv.dash * (0.7 + Math.random() * 0.6);
      }
    }
    if (!e.running) return;
    e.x += e.mvx * dt; e.y += e.mvy * dt;
    if (e.x < FLOOR.x0 + 10 || e.x > FLOOR.x1 - 10) { e.mvx = -e.mvx; e.faceX = e.mvx < 0 ? -1 : 1; e.x = Math.max(FLOOR.x0 + 10, Math.min(FLOOR.x1 - 10, e.x)); }
    if (e.y < FLOOR.y0 + 10 || e.y > FLOOR.y1 - 10) { e.mvy = -e.mvy; e.y = Math.max(FLOOR.y0 + 10, Math.min(FLOOR.y1 - 10, e.y)); }
  }
  // 보스 이동 'flap'(목버드): 날개를 퍼덕이며 떠서, 플레이어 둘레(near~far)의 한 점으로 미끄러지듯 날아가고,
  // 다다르거나 mv.leg초가 지나면 다음 점을 고른다. 패턴을 쓰는 동안은 내려앉는다(높이는 flapHeight)
  function flapFly(e, dt, mv) {
    const mult = e.phase > 0 ? (mv.phase_mult || 1) : 1;
    e.wpT = (e.wpT || 0) - dt;
    if (!e.wp || e.wpT <= 0 || Math.hypot(e.wp.x - e.x, e.wp.y - e.y) < 8) {
      const a = Math.random() * Math.PI * 2, r = mv.near + Math.random() * (mv.far - mv.near);
      e.wp = { x: Math.max(FLOOR.x0 + 20, Math.min(FLOOR.x1 - 20, player.x + Math.cos(a) * r)),
        y: Math.max(FLOOR.y0 + 20, Math.min(FLOOR.y1 - 20, player.y + Math.sin(a) * r)) };
      e.wpT = mv.leg * (0.7 + Math.random() * 0.6);
    }
    const dx = e.wp.x - e.x, dy = e.wp.y - e.y, d = Math.hypot(dx, dy) || 1, sp = mv.speed * mult;
    const k = Math.min(1, dt * 3);   // 방향을 천천히 틀어 곡선으로 난다
    e.mvx = (e.mvx || 0) + (dx / d * sp - (e.mvx || 0)) * k; e.mvy = (e.mvy || 0) + (dy / d * sp - (e.mvy || 0)) * k;
    e.x = Math.max(FLOOR.x0 + 16, Math.min(FLOOR.x1 - 16, e.x + e.mvx * dt));
    e.y = Math.max(FLOOR.y0 + 16, Math.min(FLOOR.y1 - 16, e.y + e.mvy * dt));
    if (Math.abs(e.mvx) > 4) e.faceX = e.mvx < 0 ? -1 : 1;
    e.running = true;                // 날갯짓 칸(4~7)을 그린다
  }
  // 'flap' 보스의 높이: 날 때(패턴 밖, 덮치기 전 옆자리로 갈 때)는 mv.height에서 날갯짓에 맞춰 출렁이고, 아니면 내려앉는다
  function flapHeight(e, dt, mv) {
    const A = e.act, flying = !A || (A.pat.type === 'pounce' && A.stage === 'hop');
    const want = flying ? mv.height + Math.sin(wtime * 22) * (mv.bob || 0) : 0;
    e.h = (e.h || 0) + (want - (e.h || 0)) * Math.min(1, dt * 8);
  }
  // 보스가 지금 달리는 중인가(달리기 칸을 그린다): 뛰어다니는 이동, 덮치기 전에 옆자리로 뛰어가는 때
  function bossRuns(e) {
    const A = e.act;
    return A ? A.pat.type === 'pounce' && A.stage === 'hop' : !!e.running;
  }
  // 'pounce' 한 번: 플레이어의 왼쪽 · 오른쪽(A.side) 옆자리로 뛰어간다
  function pounceHop(e, A) {
    const pat = A.pat;
    A.stage = 'hop'; A.t = pat.hop; A.x0 = e.x; A.y0 = e.y;
    A.x1 = Math.max(FLOOR.x0 + 12, Math.min(FLOOR.x1 - 12, player.x + A.side * pat.side));
    A.y1 = Math.max(FLOOR.y0 + 12, Math.min(FLOOR.y1 - 12, player.y + (Math.random() - 0.5) * 2 * (pat.jitter || 0)));
    e.faceX = A.x1 < e.x ? -1 : 1;
  }

  const AI = {
    charge(e, dt) {
      const P = e.def.params, dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.state === 'chase') {
        const w = pageWay(e); // 다른 컷에 있으면 컷 사이 틈으로 돌아간다
        if (w) { e.x += w.x * e.def.speed * dt; e.y += w.y * e.def.speed * dt; return; }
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
          e.state = 'drift'; e.diveT = P.dive_interval; driftDiagonal(e);
        }
      }
    },
    // 분열형: 느리게 다가온다. 쓰러지면 killEnemy에서 child로 나뉜다.
    splitter(e, dt) {
      const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
      const wob = 0.6 + 0.4 * Math.sin(time * 6 + e.x);
      e.x += dx / d * e.def.speed * wob * dt; e.y += dy / d * e.def.speed * wob * dt;
    },
    // 매복형: 모래 속(무적 · 안 보임)에서 다가와 튀어나오며 원형탄, 잠깐 뒤 다시 숨는다
    burrower(e, dt) {
      const P = e.def.params;
      e.t -= dt;
      if (e.state === 'under') {
        e.hidden = true;
        const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (d > 24) { e.x += dx / d * e.def.speed * dt; e.y += dy / d * e.def.speed * dt; }
        if (e.t <= 0) { e.state = 'emerge'; e.t = P.telegraph; }
      } else if (e.state === 'emerge') {
        if (e.t <= 0) {
          e.state = 'up'; e.hidden = false; e.t = P.up_time;
          fireRing(e.x, e.y, P.ring_count, P.ring_speed, Math.random() * Math.PI, e.attr); SFX.enemyShot();
        }
      } else if (e.t <= 0) { e.state = 'under'; e.t = P.hide_time; }
    },
    // 소환형: 제자리에서 interval마다 child를 부른다(최대 max_children)
    summoner(e, dt) {
      const P = e.def.params;
      e.t -= dt;
      if (e.state === 'move') { if (e.t <= 0) { e.state = 'tele'; e.t = P.telegraph; } }
      else if (e.t <= 0) {
        e.kids = (e.kids || []).filter(k => !k.dead);
        if (e.kids.length < P.max_children) {
          const k = spawnEnemy(P.child, { x: e.x + (Math.random() - 0.5) * 30, y: e.y + 14 });
          k.spawnT = 0.3; e.kids.push(k); SFX.enemyShot();
        }
        e.state = 'move'; e.t = P.interval;
      }
    },
    // 공용 보스 컨트롤러: 지금 페이즈의 패턴을 차례로 쓴다
    boss(e, dt) {
      e.hpLog = e.hpLog || [];
      if (!e.hpLog.length || wtime - e.hpLog[0].t > 0.5) { e.hpLog.unshift({ t: wtime, hp: e.hp }); e.hpLog.length = Math.min(e.hpLog.length, 12); }
      if (e.def.move && e.def.move.type === 'flap') flapHeight(e, dt, e.def.move);
      if (e.invulnT > 0) { e.invulnT -= dt; return; }
      const ph = e.def.phases[e.phase];
      if (!e.act) {
        const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (e.def.move && e.def.move.type === 'scamper') scamper(e, dt, e.def.move, d);
        else if (e.def.move && e.def.move.type === 'flap') flapFly(e, dt, e.def.move);
        else if (e.def.move && e.def.move.type === 'keep_away') { // 거리를 두고 먹물을 뿜는다: 가까우면 물러나고, 멀면 다가가고, 그 사이는 옆으로
          const M = e.def.move, sp = e.def.speed;
          let vx, vy;
          if (d < M.near) { vx = -dx / d * sp * 1.6; vy = -dy / d * sp * 1.6; }
          else if (d > M.far) { vx = dx / d * sp; vy = dy / d * sp; }
          else { const s = Math.sin(wtime * 0.7 + e.x * 0.01) < 0 ? -1 : 1; vx = -dy / d * sp * 0.6 * s; vy = dx / d * sp * 0.6 * s; }
          e.x = Math.max(FLOOR.x0 + 16, Math.min(FLOOR.x1 - 16, e.x + vx * dt));
          e.y = Math.max(FLOOR.y0 + 34, Math.min(FLOOR.y1 - 16, e.y + vy * dt));
        }
        else if (d > 40) { e.x += dx / d * e.def.speed * dt; e.y += dy / d * e.def.speed * dt; }
        e.waitT -= dt;
        if (e.waitT > 0) return;
        e.running = false;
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
          e.act = pat.self ? { pat, t: pat.telegraph, x: e.x, y: e.y } : { pat, t: pat.telegraph, x: player.x, y: player.y };
        } else if (pat.type === 'ink_stream') {
          e.act = { pat, stage: 'tele', t: pat.telegraph, left: pat.repeat || 1, n: 0 };
        } else if (pat.type === 'ink_lob') { // 먹물 덩이를 플레이어 주변에 던진다(첫 덩이는 플레이어 자리)
          for (let i = 0; i < pat.count; i++) {
            const a = Math.random() * Math.PI * 2, rr = i ? pat.spread * (0.5 + Math.random() * 0.5) : 0;
            const t = inFloor(player.x + Math.cos(a) * rr, player.y + Math.sin(a) * rr * 0.7, 10);
            inkLobs.push({ sx: e.x, sy: e.y - 24, tx: t.x, ty: t.y, t: -i * 0.12, T: pat.flight, r: pat.radius, pool: pat.pool_time, slow: pat.slow, dmg: pat.damage, who: enemyName(e) });
          }
          SFX.lob();
          e.act = { pat, t: 0.45 };
        } else if (pat.type === 'ink_cloud') {
          e.act = { pat, stage: 'tele', t: pat.telegraph, n: 0 };
        } else if (pat.type === 'pounce') { // 좌우로 번갈아 뛰어 옆구리에 붙은 뒤 짧게 덮친다(근접)
          e.act = { pat, n: 0, side: player.x < e.x ? 1 : -1 };
          pounceHop(e, e.act);
        } else if (pat.type === 'burrow') {
          e.act = { pat, stage: 'down', t: pat.dive };
        } else if (pat.type === 'bounce_ring') {
          fireRing(e.x, e.y, pat.count, pat.speed, Math.random() * Math.PI, e.attr, { life: 6, bounces: pat.bounces });
          SFX.enemyShot(); e.waitT = pat.wait;
        } else if (pat.type === 'stack') {
          e.act = { pat, t: 0, n: 0, list: [], stage: 'stack' };
        } else if (pat.type === 'shock') { // 방 전체 감전: 안전 지대만 남긴다
          const safe = [];
          for (let i = 0; i < pat.safe; i++) safe.push({ x: FLOOR.x0 + 30 + Math.random() * (FLOOR.x1 - FLOOR.x0 - 60), y: FLOOR.y0 + 24 + Math.random() * (FLOOR.y1 - FLOOR.y0 - 48) });
          e.act = { pat, t: pat.telegraph, safe };
        } else if (pat.type === 'rewind') {
          e.act = { pat, t: pat.telegraph };
        } else if (pat.type === 'mimic') { // 지난 런의 형태 궁극기 모양을 흉내
          const lf = MON[(save.lastBuild && save.lastBuild.form) || PARTNER.start_monster], sp = C.specials[lf.special.name];
          const n = Math.min(sp.count, 20), speed = pat.speed * bulletMult();
          for (let i = 0; i < n; i++) {
            const a = sp.kind === 'ring' ? i / n * Math.PI * 2 : toP + (i - (n - 1) / 2) * Math.max(6, sp.spread_deg) * Math.PI / 180;
            if (!enemyBullet(e.x, e.y, a, speed, { r: Math.min(6, sp.radius), attr: e.attr })) break;
          }
          floatText(e.x, e.y - 40, lf.name + ' 흉내', '#e2e8f0'); SFX.enemyShot();
          e.waitT = pat.wait;
        }
        return;
      }
      const A = e.act, pat = A.pat;
      if (pat.type === 'shock') {
        A.t -= dt;
        if (A.t <= 0) {
          const safe = A.safe.some(s => Math.hypot(player.x - s.x, player.y - s.y) < pat.safe_radius);
          if (!safe && player.flyT <= 0) hurtPlayer(pat.damage, enemyName(e));
          flashT = 0.12; SFX.bossPhase();
          e.act = null; e.waitT = pat.wait;
        }
        return;
      }
      if (pat.type === 'rewind') {
        A.t -= dt;
        if (A.t <= 0) {
          for (const b of bullets) if (b.active && !b.friendly) { b.vx = -b.vx; b.vy = -b.vy; b.life = Math.max(b.life, 1.5); }
          const old = (e.hpLog || []).find(h => wtime - h.t >= pat.back);
          if (old && old.hp > e.hp) e.hp = Math.min(e.maxHp, e.hp + Math.min(old.hp - e.hp, e.maxHp * pat.heal_max));
          floatText(e.x, e.y - 40, '되감기', '#67e8f9'); SFX.bossPhase();
          e.act = null; e.waitT = pat.wait;
        }
        return;
      }
      if (pat.type === 'stack') { // 둘레에 멈춘 탄을 쌓았다가 한꺼번에 바깥으로 터뜨린다
        A.t -= dt;
        if (A.stage === 'stack' && A.t <= 0) {
          if (A.n < pat.count && enemyBulletCount() < C.boss.max_bullets_on_screen) {
            const a = A.n / pat.count * Math.PI * 2 + A.n * 0.7, r = pat.radius * (0.6 + 0.4 * ((A.n * 37) % 10) / 10);
            const b = enemyBullet(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.7, 0, 0, { life: 9, r: C.enemy_bullet.radius + 1, attr: e.attr, stay: true });
            if (b) A.list.push(b);
            A.n++; A.t = pat.gap; beep(300 + A.n * 20, 0.04, 'square', 0.2);
          } else { A.stage = 'hold'; A.t = pat.hold; }
        } else if (A.stage === 'hold' && A.t <= 0) {
          const sp = pat.speed * bulletMult();
          for (const b of A.list) {
            if (!b.active || b.friendly) continue;
            const a = Math.atan2(b.y - e.y, b.x - e.x);
            b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.stay = false; b.life = 5;
          }
          SFX.bossPhase();
          e.act = null; e.waitT = pat.wait;
        }
      } else if (pat.type === 'ink_stream') { // 부풀었다가(예고) 한 줄로 뿜는다; repeat면 다시 겨눠 한 번 더
        A.t -= dt;
        if (A.stage === 'tele') {
          if (A.t <= 0) { A.stage = 'go'; A.t = 0; A.n = 0; A.a = Math.atan2(player.y - e.y, player.x - e.x); e.faceX = Math.cos(A.a) < 0 ? -1 : 1; }
        } else if (A.t <= 0) {
          const a = A.a + Math.sin(A.n * 1.3) * (pat.wobble_deg || 0) * Math.PI / 180;
          const mx = e.x + e.faceX * 6, my = e.y - 14;
          enemyBullet(mx, my, a, pat.speed * bulletMult(), { attr: e.attr, ink: true, r: C.enemy_bullet.radius + 1 });
          if (A.n % 2 === 0) SFX.enemyShot();
          A.n++; A.t = pat.gap;
          if (A.n >= pat.count) {
            if (--A.left > 0) { A.stage = 'tele'; A.t = Math.max(0.25, pat.telegraph * 0.6); }
            else { e.act = null; e.waitT = pat.wait; }
          }
        }
      } else if (pat.type === 'ink_lob') {
        A.t -= dt;
        if (A.t <= 0) { e.act = null; e.waitT = pat.wait; }
      } else if (pat.type === 'ink_cloud') { // 예고 뒤 연막을 깔고, 그 안에서 원형탄을 rings번
        A.t -= dt;
        if (A.stage === 'tele') {
          if (A.t <= 0) { A.stage = 'go'; inkCloud = { t: 0, T: pat.time, clear: pat.clear }; A.t = 0.5; SFX.bossPhase(); floatText(e.x, e.y - 50, '먹물 연막', '#cbd5e1'); }
        } else if (A.t <= 0) {
          if (A.n < pat.rings) {
            fireRing(e.x, e.y - 10, pat.ring_count, pat.ring_speed, A.n * Math.PI / pat.ring_count, e.attr, { ink: true }); SFX.enemyShot();
            A.n++; A.t = (pat.time - 0.7) / pat.rings;
          } else { e.act = null; e.waitT = pat.wait; }
        }
      } else if (pat.type === 'ring') {
        A.t -= dt;
        if (A.t <= 0) {
          fireRing(e.x, e.y, pat.count, pat.speed, A.n * Math.PI / pat.count, e.attr, pat.ink ? { ink: true } : undefined); SFX.enemyShot();
          A.n++; A.left--; A.t = pat.gap || 0.3;
          if (A.left <= 0) { e.act = null; e.waitT = pat.wait; }
        }
      } else if (pat.type === 'pounce') {
        A.t -= dt;
        if (A.stage === 'hop') { // 플레이어 옆자리로 빠르게 뛰어간다
          const k = Math.min(1, 1 - A.t / pat.hop);
          e.x = A.x0 + (A.x1 - A.x0) * k; e.y = A.y0 + (A.y1 - A.y0) * k;
          if (A.t <= 0) {
            A.stage = 'tele'; A.t = pat.telegraph;
            const a = Math.atan2(player.y - e.y, player.x - e.x); A.dx = Math.cos(a); A.dy = Math.sin(a);
            e.faceX = A.dx < 0 ? -1 : 1;
          }
        } else if (A.stage === 'tele') {
          if (A.t <= 0) { A.stage = 'go'; A.t = pat.time; }
        } else { // 덮치기: 짧게 돌진하고 끝에서 할퀸다
          e.x = Math.max(FLOOR.x0 + 8, Math.min(FLOOR.x1 - 8, e.x + A.dx * pat.speed * dt));
          e.y = Math.max(FLOOR.y0 + 8, Math.min(FLOOR.y1 - 8, e.y + A.dy * pat.speed * dt));
          if (A.t <= 0) {
            const sx = e.x + A.dx * 10, sy = e.y + A.dy * 6;
            if (Math.hypot(player.x - sx, player.y - sy) < pat.radius + C.player.hit_radius && player.flyT <= 0) hurtPlayer(pat.damage, enemyName(e));
            splashes.push({ x: sx, y: sy, r: pat.radius * 0.6, t: 0.15, color: '#f97316' });
            SFX.hurt();
            A.n++; A.side = -A.side;
            if (A.n < pat.count) pounceHop(e, A); else { e.act = null; e.waitT = pat.wait; }
          }
        }
      } else if (pat.type === 'charge') {
        A.t -= dt;
        if (A.stage === 'tele') { if (A.t <= 0) { A.stage = 'go'; A.t = pat.time; } }
        else {
          e.x += A.dx * pat.speed * dt; e.y += A.dy * pat.speed * dt;
          if (A.t <= 0) { e.act = null; e.waitT = pat.wait; }
        }
      } else if (pat.type === 'burrow') {
        A.t -= dt;
        if (A.stage === 'down') { if (A.t <= 0) { e.hidden = true; A.stage = 'move'; A.t = pat.travel; } }
        else if (A.stage === 'move') {
          const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
          if (d > 8) { e.x += dx / d * pat.speed * dt; e.y += dy / d * pat.speed * dt; }
          if (A.t <= 0) { A.stage = 'tele'; A.t = pat.telegraph; }
        } else if (A.t <= 0) {
          e.hidden = false;
          fireRing(e.x, e.y, pat.count, pat.ring_speed, Math.random() * Math.PI, e.attr); SFX.bossPhase();
          e.act = null; e.waitT = pat.wait;
        }
      } else if (pat.type === 'slam') {
        A.t -= dt;
        if (A.t <= 0) {
          if (Math.hypot(player.x - A.x, player.y - A.y) < pat.radius + C.player.hit_radius && player.flyT <= 0) hurtPlayer(pat.damage, enemyName(e));
          splashes.push({ x: A.x, y: A.y, r: pat.radius * 0.6, t: 0.18, color: '#ef4444' });
          SFX.hurt();
          e.x = A.x; e.y = A.y;
          e.act = null; e.waitT = pat.wait;
        }
      }
    }
  };

  function enemyRadius(e) { return e.def.size * (e.sizeMult || 1) * C.enemy.hit_radius_ratio; }

  let curEnemy = null; // 지금 움직이는 적(쏜 탄 · 몸통 박치기에 이름을 붙인다)
  function enemyName(e) { return e ? (e.name || e.def.name) : null; }
  function updateEnemies(dt) {
    for (const e of enemies) {
      if (e.spawnT > 0) { e.spawnT -= dt; continue; }
      if (e.stunSafe > 0) e.stunSafe -= dt;
      if (e.stunT > 0) { e.stunT -= dt; e.kx = e.ky = 0; if (e.flash > 0) e.flash -= dt; continue; } // 페인트에 굳음
      curEnemy = e;
      const ex0 = e.x, ey0 = e.y;
      AI[e.def.behavior](e, dt);
      if (zones.length) { const m = zoneSlow(e.x, e.y); if (m < 1 && e.def.behavior !== 'flyer') { e.x = ex0 + (e.x - ex0) * m; e.y = ey0 + (e.y - ey0) * m; } }
      e.x += e.kx * dt; e.y += e.ky * dt;
      e.kx *= Math.pow(0.001, dt); e.ky *= Math.pow(0.001, dt);
      if (e.isBoss) { e.kx = e.ky = 0; }
      if (e.flash > 0) e.flash -= dt;
      const r = enemyRadius(e);
      Object.assign(e, inFloor(e.x, e.y, r));
      if (e.def.behavior !== 'flyer' && !e.isBoss && roomState.obs && roomState.obs.length) { pushOutObstacles(e, Math.max(4, r * 0.8)); Object.assign(e, inFloor(e.x, e.y, r)); }
      // 몸 닿기 (판정은 발밑 / 그림자). 날고 있으면 지상 적은 넘어간다.
      const overGround = player.flyT > 0 && e.def.behavior !== 'flyer';
      if (!player.dead && !overGround && !e.hidden && Math.hypot(e.x - player.x, e.y - player.y) < r + C.player.hit_radius) {
        if (!(player.invuln > 0) && guardBlock(e)) player.invuln = 0.3; else hurtPlayer(e.def.contact_damage, enemyName(e));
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

  function playerElement() { return (run && run.mods.element) || player.form.element; }
  function elemBadge(el) {
    const x = C.elements[el];
    return x ? `<span class="badge el" style="background:${x.color}">${x.label}</span>` : '';
  }
  function damageEnemy(e, base, attr, kx, ky, el) {
    if (e.dead || e.hidden || (e.isBoss && e.invulnT > 0)) return;
    if (e.isBoss) { base *= run.mods.boss; const bold = virtue('boss_damage_up'); if (bold) base *= bold.mult; }
    const mult = Core.ElementCalc.total(attr, e.attr, el || playerElement(), e.el, D);
    e.hp -= base * mult;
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
        e.el = next.element || e.el;
        e.name = next.name || e.def.name;
        e.sizeMult = next.size_mult || 1;
        e.invulnT = C.boss.phase_invuln;
        e.act = null; e.waitT = 0.6;
        clearEnemyBullets();
        SFX.bossPhase();
        showMsg(`${e.name} — <span style="color:${ATTR[e.attr].color}">${ATTR[e.attr].label}</span> · <span style="color:${C.elements[e.el].color}">${C.elements[e.el].label}</span>(으)로 바뀝니다`, 1.5);
      }
    }
  }
  function clearEnemyBullets() { for (const b of bullets) if (b.active && !b.friendly) { b.active = false; splash(b); } }

  function killEnemy(e) {
    e.dead = true;
    chatEvent(e.isBoss ? `${enemyName(e)} 픽셀 해제! 방송으로 복귀` : `${enemyName(e)} 지움 → 채팅으로 복귀`, e.isBoss ? 'boss' : 'kill');
    SFX.kill();
    const P = e.def.params;
    if (e.def.behavior === 'splitter' && P && P.child) { // 분열: 작은 젤리로 나뉜다
      for (let i = 0; i < P.split_count; i++) {
        const c = spawnEnemy(P.child, { x: e.x + (i - (P.split_count - 1) / 2) * 14, y: e.y });
        c.spawnT = 0.15; c.bug = e.bug;
      }
    }
    if (e.def.code_family) run.codes[e.def.code_family] = (run.codes[e.def.code_family] || 0) + (e.bug ? 2 : 1);
    run.kills[e.def.id] = (run.kills[e.def.id] || 0) + 1;
    if (e.isBoss) {
      run.bossesKilled++;
      for (let i = 0; i < C.drops.boss_bits; i++) {
        const a = i / C.drops.boss_bits * Math.PI * 2;
        dropAt(e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 12, 'bits', 1);
      }
    } else if (run.rng() < C.drops.enemy_bit_chance) dropAt(e.x, e.y, 'bits', C.drops.enemy_bits);
    if (player.tempT <= 0) player.bond = Math.min(C.bond.max, player.bond + C.bond.per_kill * run.mods.bond);
    if (e.isBoss) { // 보스가 쓰러지면 졸개도 함께 사라진다
      for (const o of enemies) if (!o.isBoss) o.dead = true;
      clearEnemyBullets();
    }
  }

  // ---------- 탄 ----------
  function updateBullets(rdt) {
    const slow = worldSlow();
    for (let i = 0; i < POOL_SIZE; i++) {
      const b = bullets[i];
      if (!b.active) continue;
      const dt = b.friendly ? rdt : rdt * slow; // 적 탄만 느려진다
      if (b.homing && b.friendly) { // 약한 유도: 가까운 적 쪽으로 조금씩 꺾는다
        let best = null, bd = 90;
        for (const e of enemies) { if (e.dead || e.hidden || e.spawnT > 0) continue; const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < bd) { bd = d; best = e; } }
        if (best) {
          const sp = Math.hypot(b.vx, b.vy), a0 = Math.atan2(b.vy, b.vx), a1 = Math.atan2(best.y - b.y, best.x - b.x);
          let da = a1 - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          const a = a0 + Math.max(-b.homing * dt, Math.min(b.homing * dt, da));
          b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt; if (!b.stay) b.life -= dt;
      if (b.bounces > 0 && b.life > 0) { // 벽에 튕긴다
        let hit = false;
        if (b.x < FLOOR.x0 + 2) { b.x = FLOOR.x0 + 2; b.vx = Math.abs(b.vx); hit = true; }
        else if (b.x > FLOOR.x1 - 2) { b.x = FLOOR.x1 - 2; b.vx = -Math.abs(b.vx); hit = true; }
        if (b.y < FLOOR.y0 + 2) { b.y = FLOOR.y0 + 2; b.vy = Math.abs(b.vy); hit = true; }
        else if (b.y > FLOOR.y1 - 2) { b.y = FLOOR.y1 - 2; b.vy = -Math.abs(b.vy); hit = true; }
        if (hit) { b.bounces--; b.life = Math.max(b.life, 0.8); splashes.push({ x: b.x, y: b.y, r: 3, t: 0.12, color: '#e0e7ff' }); }
      }
      if (b.life <= 0 || b.x < FLOOR.x0 - 4 || b.x > FLOOR.x1 + 4 || b.y < FLOOR.y0 - 4 || b.y > FLOOR.y1 + 4) {
        b.active = false; splash(b); continue;
      }
      if (roomState.obs && roomState.obs.length && bulletVsObstacles(b)) continue;
      if (b.friendly && b.tool === 'eraser') { // 지우개 탄: 닿은 적 탄을 지운다
        for (let j = 0; j < POOL_SIZE; j++) {
          const o = bullets[j];
          if (!o.active || o.friendly || Math.hypot(o.x - b.x, o.y - b.y) > b.r + o.r + 2) continue;
          o.active = false; splashes.push({ x: o.x, y: o.y, r: 4, t: 0.15, color: '#f5f5f4' });
        }
      }
      if (b.friendly) {
        for (const e of enemies) {
          if (e.dead || e.spawnT > 0 || e.hidden || b.hits.includes(e)) continue;
          if (Math.hypot(e.x - b.x, e.y - b.y) < enemyRadius(e) + b.r) {
            const sp = Math.hypot(b.vx, b.vy) || 1;
            damageEnemy(e, b.dmg, b.attr, b.vx / sp * C.enemy.knockback * b.kb, b.vy / sp * C.enemy.knockback * b.kb, b.el);
            b.hits.push(e);
            if (b.hits.length > b.pierce) { b.active = false; splash(b); break; }
          }
        }
      } else if (!player.dead && player.invuln <= 0 && player.flyT <= 0) { // 적 탄은 바닥 높이라 날면 넘어간다
        const gr = player.guarding && player.guardHp >= 1 ? C.guard.block_radius : 0;
        if (Math.hypot(player.x - b.x, player.y - b.y) < C.player.hit_radius + b.r + gr) {
          b.active = false;
          if (!guardBlock()) hurtPlayer(b.dmg, b.src);
        }
      }
    }
    enemies = enemies.filter(e => !e.dead);
  }

  // ---------- 런 진화 선택 창 ----------
  function openEvolutionMenu() {
    const cands = Core.EvolutionResolver.resolve(PARTNER, player.baseForm.id, run.tags, codesForEvolution());
    if (!cands.length) { afterEvolution(); return; }
    const sel = Math.max(0, cands.findIndex(c => c.available));
    evoMenu = { cands, sel };
    renderEvoMenu();
    evoEl.style.display = 'block';
  }

  function reasonText(r) {
    const parts = [];
    for (const m of r.missingTags) parts.push(`${C.tags[m.tag].label} ${m.have}/${m.need}`);
    if (r.codeLock && !PARTNER.route_labels) parts.push(`${C.code_families[r.codeLock.family] || r.codeLock.family} 코드 ${r.codeLock.have}/${r.codeLock.need}`);
    return parts.join(', ');
  }

  function renderEvoMenu() {
    const { cands, sel } = evoMenu;
    const cards = cands.map((c, i) => {
      const m = MON[c.formId];
      const routes = c.reasons.map(r => {
        const lbl = (PARTNER.route_labels || C.route_labels)[r.route];
        if (r.route === 'normal') return `<div class="ok">${lbl} 루트 — 늘 열림</div>`;
        return r.ok ? `<div class="ok">${lbl} 루트 조건 충족</div>` : `<div class="no">${lbl}: ${reasonText(r)}</div>`;
      }).join('');
      return `<div class="card ${i === sel ? 'sel' : ''} ${c.available ? '' : 'locked'}">
        <div class="name">${m.name}</div>
        <div class="sub">${(PARTNER.stage_labels || C.stage_labels)[m.stage]} · ${m.attacks.shot}</div>
        ${m.style ? `<div class="sub"><b>${m.style}</b></div>` : `<div class="sub">${C.specials[m.special.name].label}</div>`}
        ${routes}
        ${c.available ? '' : '<div class="no">잠김</div>'}
      </div>`;
    }).join('');
    const tags = Object.entries(run.tags).map(([t, n]) => `${C.tags[t].label} ${n}`).join(' · ') || '없음';
    evoEl.innerHTML = `<div class="title">진화 기회 — ${player.baseForm.name}</div>
      <div class="cards">${cards}</div>
      <div class="foot">소지 태그: ${tags}<br>← → 고르기 · Enter 또는 Space 진화</div>`;
    if (PARTNER.route_labels) evoEl.querySelector('.title').textContent = `작업 스타일 고르기 — ${player.baseForm.name}`;
  }

  function updateEvoMenu() {
    if (pickCard(evoMenu, evoMenu.cands.length, renderEvoMenu)) {
      const c = evoMenu.cands[evoMenu.sel];
      if (!c.available) { SFX.uiError(); return; }
      const m = MON[c.formId];
      player.baseForm = m;
      player.form = m;
      player.route = c.route;
      if (!run.forms.includes(m.id)) run.forms.push(m.id);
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
    run.floorsCleared++;
    if (run.floorIndex + 1 >= WORLD.floors.length) {
      run.clear = true;
      roomState.trapdoor = false;
      endRun('clear');
      return;
    }
    startFloor(run.floorIndex + 1);
    showMsg(stageTitle(), 1.6);
  }

  // ---------- 그리기 ----------
  // 색을 밝게(k>0) · 어둡게(k<0)
  const shadeCache = {};
  function shade(hex, k) {
    const key = hex + k;
    if (shadeCache[key]) return shadeCache[key];
    const n = parseInt(hex.slice(1), 16), t = k < 0 ? 0 : 255, a = Math.abs(k);
    const ch = v => Math.round(v + (t - v) * a);
    return (shadeCache[key] = `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`);
  }
  function drawRoom() {
    const th = floor.theme.tiles;
    ctx.fillStyle = '#121218';
    ctx.fillRect(0, 0, W, H);
    // 방 둘레 그림자
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(RX + 3, RY - WALL_UP + 4, RW, RH + WALL_UP);
    // 벽 윗면(위에서 내려다본 두께): 위는 밝고 아래로 갈수록 어둡게
    let gr = ctx.createLinearGradient(0, RY - WALL_UP, 0, RY + RH);
    gr.addColorStop(0, shade(th.wall, 0.18)); gr.addColorStop(1, shade(th.wall, -0.12));
    ctx.fillStyle = gr; ctx.fillRect(RX, RY - WALL_UP, RW, RH + WALL_UP);
    // 바닥
    for (let ty = 0; ty < RH / T - 2; ty++) {
      for (let tx = 0; tx < RW / T - 2; tx++) {
        ctx.fillStyle = th.floor[(tx + ty) % 2];
        ctx.fillRect(FLOOR.x0 + tx * T, FLOOR.y0 + ty * T, T, T);
      }
    }
    const fw = FLOOR.x1 - FLOOR.x0, fh = FLOOR.y1 - FLOOR.y0;
    // 은근한 빛: 왼쪽 위가 밝고 오른쪽 아래가 어둡게, 가장자리는 살짝 어둡게
    gr = ctx.createLinearGradient(FLOOR.x0, FLOOR.y0, FLOOR.x1, FLOOR.y1);
    gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.55, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.10)');
    ctx.fillStyle = gr; ctx.fillRect(FLOOR.x0, FLOOR.y0, fw, fh);
    gr = ctx.createRadialGradient(FCX, FCY, Math.min(fw, fh) * 0.3, FCX, FCY, Math.max(fw, fh) * 0.62);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = gr; ctx.fillRect(FLOOR.x0, FLOOR.y0, fw, fh);
    // 벽이 바닥에 드리운 그림자(위 · 왼쪽은 진하게, 오른쪽은 옅게)
    gr = ctx.createLinearGradient(0, FLOOR.y0, 0, FLOOR.y0 + 26);
    gr.addColorStop(0, 'rgba(0,0,0,0.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(FLOOR.x0, FLOOR.y0, fw, 26);
    gr = ctx.createLinearGradient(FLOOR.x0, 0, FLOOR.x0 + 14, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(FLOOR.x0, FLOOR.y0, 14, fh);
    gr = ctx.createLinearGradient(FLOOR.x1, 0, FLOOR.x1 - 10, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(FLOOR.x1 - 10, FLOOR.y0, 10, fh);
    // 위쪽 벽 앞면(2.5D): 사다리꼴, 위가 밝고 아래가 어둡게 + 판자 이음매 + 걸레받이
    const IN = 6, top = RY - WALL_UP + 4;
    gr = ctx.createLinearGradient(0, top, 0, FLOOR.y0);
    gr.addColorStop(0, shade(th.wall_face, 0.22)); gr.addColorStop(1, shade(th.wall_face, -0.22));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(FLOOR.x0 - IN, top); ctx.lineTo(FLOOR.x1 + IN, top); ctx.lineTo(FLOOR.x1, FLOOR.y0); ctx.lineTo(FLOOR.x0, FLOOR.y0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let x = FLOOR.x0 + 24; x < FLOOR.x1; x += 24) ctx.fillRect(x, top + 2, 1, FLOOR.y0 - top - 4);
    ctx.fillStyle = shade(th.wall_face, -0.35); ctx.fillRect(FLOOR.x0, FLOOR.y0 - 2, fw, 2);
    ctx.fillStyle = shade(th.wall_face, 0.4); ctx.fillRect(FLOOR.x0 - IN, top, fw + IN * 2, 1);
    // 왼쪽 · 오른쪽 벽 옆면: 왼쪽은 빛을 받아 조금 밝고, 오른쪽은 그늘
    gr = ctx.createLinearGradient(FLOOR.x0 - IN, 0, FLOOR.x0, 0);
    gr.addColorStop(0, shade(th.wall_face, 0.05)); gr.addColorStop(1, shade(th.wall_face, -0.25));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(FLOOR.x0 - IN, top); ctx.lineTo(FLOOR.x0, FLOOR.y0); ctx.lineTo(FLOOR.x0, FLOOR.y1); ctx.lineTo(FLOOR.x0 - IN, FLOOR.y1 + 3); ctx.closePath(); ctx.fill();
    gr = ctx.createLinearGradient(FLOOR.x1, 0, FLOOR.x1 + IN, 0);
    gr.addColorStop(0, shade(th.wall_face, -0.4)); gr.addColorStop(1, shade(th.wall_face, -0.15));
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.moveTo(FLOOR.x1 + IN, top); ctx.lineTo(FLOOR.x1, FLOOR.y0); ctx.lineTo(FLOOR.x1, FLOOR.y1); ctx.lineTo(FLOOR.x1 + IN, FLOOR.y1 + 3); ctx.closePath(); ctx.fill();
    // 아래쪽 벽: 앞면은 안 보이고 윗면 모서리만 밝게
    ctx.fillStyle = shade(th.wall, 0.3); ctx.fillRect(FLOOR.x0 - IN, FLOOR.y1, fw + IN * 2, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(FLOOR.x0, FLOOR.y1 - 1, fw, 1);
    // 바깥 테두리
    ctx.strokeStyle = shade(th.wall, -0.5); ctx.lineWidth = 1; ctx.strokeRect(RX + 0.5, RY - WALL_UP + 0.5, RW - 1, RH + WALL_UP - 1);
    drawDoors();
    // 보물 받침대 / 다음 층 구멍
    if (roomState.trapdoor) {
      ctx.fillStyle = '#0a0a0a';
      ctx.fillRect(FCX - 9, trapdoorY() - 6, 18, 12);
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1; ctx.strokeRect(FCX - 9.5, trapdoorY() - 6.5, 19, 13);
    }
    if (roomState.pedestal || room.type === 'treasure' || room.type === 'secret') drawPedestalBase(FCX, pedestalY());
    drawCracks();
    if (roomState.shop) for (const sl of roomState.shop) drawShopSlot(sl);
    const ev = roomState.event;
    if (ev && !ev.done) {
      const bob = Math.sin(time * 3) * 1.5;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(FCX - 9, FCY + 4, 18, 4);
      ctx.fillStyle = ev.def.color; ctx.fillRect(FCX - 8, FCY - 12 + bob, 16, 16);
      ctx.strokeStyle = '#1d3b33'; ctx.lineWidth = 1; ctx.strokeRect(FCX - 7.5, FCY - 11.5 + bob, 15, 15);
      if (Math.floor(time * 3) % 2) { ctx.fillStyle = '#fff'; ctx.fillRect(FCX - 1, FCY - 7 + bob, 2, 5); ctx.fillRect(FCX - 1, FCY + bob, 2, 2); }
    }
    for (const it of roomState.pickups) drawPickup(it.kind, it.x, it.y, it.item);
  }

  function drawPedestalBase(x, py) {
    ctx.fillStyle = '#d4d4d8'; ctx.fillRect(x - 8, py - 2, 16, 6);
    ctx.fillStyle = '#a1a1aa'; ctx.fillRect(x - 8, py + 3, 16, 2);
  }
  // 아이템 도트 아이콘(assets/sprites/items.png, 32칸): 가운데 (x, y)에 16 크기로 그린다(화면 2배라 1:1). 그림이 없으면 false
  const ICONS = D.item_icons || { order: [] };
  const ICON_AT = Object.fromEntries(ICONS.order.map((id, i) => [id, i]));
  setTimeout(() => ICONS.sheet && sprite(ICONS.sheet), 0);
  function drawItemIcon(id, x, y) {
    const i = ICON_AT[id], img = i != null && sprite(ICONS.sheet);
    if (!img) return false;
    const c = ICONS.cell, z = ICONS.size || c;
    ctx.drawImage(img, (i % ICONS.cols) * c, Math.floor(i / ICONS.cols) * c, c, c, Math.round(x - z / 2), Math.round(y - z / 2), z, z);
    return true;
  }
  function drawItemGem(x, py, id) {
    if (drawItemIcon(id, x, py)) return;
    const def = ITEM[id];
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.moveTo(x, py - 6); ctx.lineTo(x + 6, py); ctx.lineTo(x, py + 6); ctx.lineTo(x - 6, py); ctx.closePath(); ctx.fill();
    const tag = def.tags && def.tags[0];
    ctx.strokeStyle = tag ? C.tags[tag].color : '#fff'; ctx.lineWidth = 1; ctx.stroke();
  }
  function drawPickup(kind, x, y, item) {
    const b = Math.sin(time * 4 + x) * 1;
    if (kind === 'bits' && drawItemIcon('coin', x, y + b)) return;
    if (kind === 'item' && item && drawItemIcon(item, x, y + b - 2)) return;
    if (kind === 'bits') {
      ctx.fillStyle = '#facc15'; ctx.fillRect(Math.round(x) - 2, Math.round(y + b) - 2, 4, 4);
      ctx.fillStyle = '#fef9c3'; ctx.fillRect(Math.round(x) - 1, Math.round(y + b) - 2, 1, 1);
    } else if (kind === 'heart') {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(Math.round(x) - 4, Math.round(y + b) - 3, 3, 3); ctx.fillRect(Math.round(x) + 1, Math.round(y + b) - 3, 3, 3);
      ctx.fillRect(Math.round(x) - 4, Math.round(y + b), 8, 2); ctx.fillRect(Math.round(x) - 2, Math.round(y + b) + 2, 4, 2);
    } else if (kind === 'item') {
      drawCup(Math.round(x) - 5, Math.round(y + b) - 8, 1);
    } else if (kind === 'key') {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(Math.round(x) - 5, Math.round(y + b) - 2, 4, 4);
      ctx.fillRect(Math.round(x) - 1, Math.round(y + b) - 1, 6, 2); ctx.fillRect(Math.round(x) + 3, Math.round(y + b) + 1, 2, 2);
    }
  }
  function drawShopSlot(sl) {
    drawPedestalBase(sl.x, FCY);
    const py = FCY - 10 + Math.sin(time * 3 + sl.x) * 1.5;
    if (sl.kind === 'item') { drawItemGem(sl.x, py, sl.item); analyzeLabel(sl.x, FCY - 24, sl.item); }
    else drawPickup(sl.kind === 'heal' ? 'heart' : 'key', sl.x, py);
    const can = Core.canPay(wallet(), { [sl.cur]: sl.price });
    const label = sl.cur === 'hp' ? `-${sl.price}HP` : `${sl.price}B`;
    pixelText(label, sl.x, FCY + 8, can ? (sl.cur === 'hp' ? '#fca5a5' : '#fde68a') : '#6b7280', 1, 'center');
  }
  function drawCracks() {
    ctx.strokeStyle = 'rgba(20,20,20,0.75)'; ctx.lineWidth = 1;
    for (const d of hiddenSecretDirs()) {
      const pt = doorPoint(d);
      const ox = d === 'left' ? -T / 2 : d === 'right' ? T / 2 : 0, oy = d === 'up' ? -T / 2 : d === 'down' ? T / 2 : 0;
      const x = pt.x + ox, y = pt.y + oy;
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 4); ctx.lineTo(x - 1, y); ctx.lineTo(x - 3, y + 4);
      ctx.moveTo(x - 1, y); ctx.lineTo(x + 4, y - 2); ctx.lineTo(x + 6, y + 3);
      ctx.stroke();
    }
  }

  function drawDoors() {
    const th = floor.theme.tiles, open = doorsOpen();
    for (const dir of ['up', 'down', 'left', 'right']) {
      if (!doorVisible(dir)) continue;
      const target = floor.map.rooms[room.doors[dir]];
      const frame = C.room_colors[target.type] || th.wall_face;
      let x, y, w, h;
      if (dir === 'up') { x = FCX - DOOR_HALF; y = RY - WALL_UP + 4; w = DOOR_HALF * 2; h = T + WALL_UP - 4; }
      else if (dir === 'down') { x = FCX - DOOR_HALF; y = FLOOR.y1; w = DOOR_HALF * 2; h = T; }
      // 옆벽 문: 벽 두께만큼 열린 문틀이 바닥에서 위로 서 있다(위 문과 같은 높이감). 바닥에 닿는 자리는 통로 폭 그대로
      else if (dir === 'left') { x = RX; y = FCY - DOOR_HALF - SIDE_DOOR_RISE; w = T; h = DOOR_HALF * 2 + SIDE_DOOR_RISE; }
      else { x = FLOOR.x1; y = FCY - DOOR_HALF - SIDE_DOOR_RISE; w = T; h = DOOR_HALF * 2 + SIDE_DOOR_RISE; }
      ctx.fillStyle = shade(frame.startsWith('#') ? frame : '#888888', -0.35); ctx.fillRect(x - 2, y - 1, w + 4, h + 4);
      ctx.fillStyle = frame; ctx.fillRect(x - 2, y - 2, w + 4, h + 3);
      const dg = ctx.createLinearGradient(x, y, x, y + h);
      dg.addColorStop(0, shade(th.door, 0.15)); dg.addColorStop(1, shade(th.door, -0.3));
      ctx.fillStyle = dg; ctx.fillRect(x, y, w, h);
      if (dir === 'left' || dir === 'right') { // 옆문: 안쪽 문설주(벽 두께) 한 줄 · 바닥 문턱
        const inner = dir === 'left' ? x + w - 3 : x;
        ctx.fillStyle = shade(frame.startsWith('#') ? frame : '#888888', -0.2); ctx.fillRect(inner, y, 3, h);
        ctx.fillStyle = th.floor[0]; ctx.fillRect(x, y + h - 3, w, 3);
      }
      if (!open) { // 잠긴 문: 창살
        ctx.fillStyle = '#9ca3af';
        if (dir === 'up' || dir === 'down') for (let i = 3; i < w; i += 5) ctx.fillRect(x + i, y, 2, h);
        else for (let i = 3; i < h - 3; i += 5) ctx.fillRect(x, y + i, w, 2);
      }
    }
  }

  // 그림자: 납작한 도트 타원(가장자리 계단, 번짐 없음) 두 겹 — 바깥은 옅게, 발 밑 가운데는 진하게
  // 첫 방 바닥에 흐리게 칠한 조작법: 왼쪽에 여백을 두고 위에서 아래로 한 줄씩. 키 그림 · 이름 · 설명(조금 더 흐리게)
  function guideShown() { return !!run && run.floorIndex === 0 && !!room && room.type === 'start' && guideOn; }
  function drawFloorGuide() {
    if (!guideShown()) return;
    const z = VIEW.z, base = floor.theme.tiles.floor[0], c = shade(base, -0.32), dim = shade(base, -0.28);
    const x0 = FLOOR.x0 * z + 18, y0 = FLOOR.y0 * z + 40, tx = x0 + 70, rowH = 46; // 글은 모두 tx에서 시작
    const rows = [
      ['WASD', '이동', '위아래, 왼쪽 오른쪽으로 걷습니다.'],
      ['left', '펜 쏘기', '커서 쪽으로 펜이 나갑니다.'],
      ['right', '붓', '누른 채 끌어 선을 긋습니다. 닿은 적이 다칩니다.'],
      ['Space', '대시', '빠르게 미끄러지며 지나가는 길의 탄을 지웁니다.'],
      ['Shift', '퀵마스크 막기', `누르는 동안 탄과 몸 닿기를 ${C.guard.max}번 막습니다.`],
      ['Q', '외침', '말풍선이 날아가 적을 밀치고 탄을 터뜨립니다.'],
      ['F', '페인트통', `커서 쪽으로 던집니다. 맞은 적은 ${C.lob.stun}초 동안 정지.`],
      ['E', '전자담배의 호흡', `${C.vape.time}초 동안 나만 빼고 모두 느려집니다.`],
      ['1', '펜', '기본 도구입니다. 다른 도구에서 펜으로 돌아갑니다.'],
      ['2', '지우개', '짧은 거리를 넓게 지웁니다.'],
      ['3', '붓', '왼쪽 버튼으로도 선을 긋습니다.']
    ];
    ctx.save(); ctx.scale(1 / z, 1 / z); // 화면 픽셀 단위(1:1)로 그린다
    rows.forEach(([k, name, desc], i) => {
      const y = y0 + i * rowH;
      ctx.fillStyle = c;
      if (k === 'left' || k === 'right') { // 마우스 그림: 몸통 + 누르는 쪽 칠함
        ctx.fillRect(x0 + 2, y, 14, 2); ctx.fillRect(x0, y + 2, 2, 18); ctx.fillRect(x0 + 16, y + 2, 2, 18); ctx.fillRect(x0 + 2, y + 20, 14, 2);
        ctx.fillRect(x0 + 8, y + 2, 2, 8); ctx.fillRect(x0 + 2, y + 10, 14, 2);
        ctx.fillRect(k === 'left' ? x0 + 2 : x0 + 10, y + 2, 6, 8);
      } else { // 키캡: 2px 테 + 아래 두께 2px 더
        const tw = pxWidth(k, true), w = Math.max(22, tw + 12);
        ctx.fillRect(x0, y, w, 2); ctx.fillRect(x0, y, 2, 20); ctx.fillRect(x0 + w - 2, y, 2, 20); ctx.fillRect(x0, y + 18, w, 4);
        pxText(k, x0 + Math.round((w - tw) / 2), y + 3, c, true);
      }
      pxText(name, tx, y, c, true); pxText(desc, tx, y + PXF.line + 2, dim);
    });
    ctx.restore();
  }

  function drawShadow(x, y, w) {
    const cx = Math.round(x), cy = Math.round(y) + 1;
    const ring = (rx, ry) => {
      for (let dy = -ry; dy <= ry; dy++) {
        const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy / (ry + 0.5)) ** 2)));
        if (hw > 0) ctx.fillRect(cx - hw, cy + dy, hw * 2, 1);
      }
    };
    const rx = Math.max(3, Math.round(w / 2)), ry = Math.max(1, Math.round(w / 9));
    ctx.fillStyle = 'rgba(28,25,23,0.16)'; ring(rx, ry);
    ctx.fillStyle = 'rgba(28,25,23,0.2)'; ring(Math.max(2, Math.round(rx * 0.62)), Math.max(1, ry - 1));
  }

  // 그림 모양대로 색을 입힌 사본(색마다 한 번만 만든다)
  const tints = new WeakMap();
  function tintSprite(img, color) {
    let m = tints.get(img); if (!m) tints.set(img, m = {});
    if (!m[color]) {
      const cv = m[color] = document.createElement('canvas'), c = cv.getContext('2d');
      cv.width = img.width; cv.height = img.height;
      c.drawImage(img, 0, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.6; c.fillStyle = color; c.fillRect(0, 0, cv.width, cv.height);
    }
    return m[color];
  }
  function drawBody(x, footY, size, color, attr, label, opts) {
    let img = sprite(opts.sprite);
    if (img && opts.tint) img = tintSprite(img, opts.tint);
    const cy = footY - size / 2 - (opts.h || 0);
    // 가로 4칸 움직임 시트(매니저 보스): 0 서기 · 1 걸음 · 2 힘 모으기 · 3 공격. 8칸이면 4~7은 오른쪽으로 달리기
    if (img && opts.anim != null && (img.width === img.height * 4 || img.width === img.height * 8)) {
      const fw = img.height, n = img.width / fw, f = opts.anim < n ? opts.anim : opts.anim % 2;
      ctx.save();
      if (opts.facing < 0) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      ctx.drawImage(img, f * fw, 0, fw, fw, Math.round(x - size / 2), Math.round(cy - size / 2), size, size);
      ctx.restore();
      return;
    }
    if (img) {
      // 가로 5칸 시트면 보는 방향에 맞는 칸(8방향 = 5칸 + 왼쪽 3칸 뒤집기), 한 장이면 좌우만 뒤집기
      const meta = AVATAR_SHEET[opts.sprite];
      const sheet = !!meta || img.width === img.height * 5;
      const look = opts.dir || { x: opts.facing || 1, y: 1 };
      const sf = sheet ? Core.spriteFrame(look.x, look.y) : { frame: 0, flip: opts.facing < 0 };
      const fw = meta ? meta.cell : sheet ? img.height : img.width;
      const fy = meta ? (opts.row || 0) * fw : 0;
      ctx.save();
      if (sf.flip) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      ctx.drawImage(img, sf.frame * fw, fy, fw, meta ? fw : img.height, Math.round(x - size / 2), Math.round(cy - size / 2), size, size);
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

  // Shift 컷 칸 막기 도트: 땍꾸를 감싼 만화 컷 칸(흰 여백 + 검은 칸 선). 막을 때마다 칸 선에 금이 간다
  // 막기(Shift) = 퀵마스크: 땍꾸 둘레에 분홍 마스크 칸이 덮이고, 점선 테가 흐른다. 막을 때마다 모서리에 흠집
  function drawPanelGuard(p, sz) {
    const w = 30, h = 44, x = Math.round(p.x - w / 2), y = Math.round(p.y - sz * 0.45 - h / 2) - 1;
    const lost = C.guard.max - Math.max(0, Math.floor(p.guardHp + 0.001));
    ctx.fillStyle = p.guardBreak > 0 ? 'rgba(220,38,38,0.4)' : p.guardFlash > 0 ? 'rgba(251,207,232,0.75)' : 'rgba(236,72,153,0.34)';
    ctx.fillRect(x, y, w, h);
    const step = Math.floor(performance.now() / 120) % 4; // 흐르는 점선(2칸 분홍 · 2칸 흰)
    for (let i = 0; i < w + h; i += 2) {
      ctx.fillStyle = ((i >> 1) + step) % 2 ? '#fafaf9' : '#db2777';
      if (i < w) { ctx.fillRect(x + i, y - 1, 2, 1); ctx.fillRect(x + w - 2 - i, y + h, 2, 1); }
      if (i < h) { ctx.fillRect(x - 1, y + h - 2 - i, 1, 2); ctx.fillRect(x + w, y + i, 1, 2); }
    }
    const cr = [[x + 1, y + 1, 1, 1], [x + w - 2, y + h - 2, -1, -1], [x + w - 2, y + 1, -1, 1]];
    ctx.fillStyle = '#fafaf9';
    for (let i = 0; i < Math.min(lost, cr.length); i++) {
      const [cx, cy, sx, sy] = cr[i];
      for (let j = 0; j < 5; j++) ctx.fillRect(cx + sx * j * 2, cy + sy * (j * 2 + (j % 2)), 1, 2);
    }
  }

  // 아이스 아메리카노 도트 (s배)
  function drawCup(x, y, s) {
    const r = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + a * s, y + b * s, w * s, h * s); };
    r(5, -3, 1, 4, '#111');          // 빨대
    r(1, 0, 8, 2, '#f5f5f4');        // 뚜껑
    r(1, 2, 8, 1, '#a8a29e');
    r(2, 3, 6, 7, '#cbd5e1');        // 투명 컵
    r(3, 4, 4, 6, '#78350f');        // 커피
    r(3, 4, 2, 2, '#e0f2fe'); r(5, 6, 2, 1, '#bae6fd'); // 얼음
    r(2, 10, 6, 1, '#94a3b8');
  }


  const AVATAR_SIZE = 40; // 땍꾸 그림(80×80 칸)은 단계와 상관없이 이 크기로 그린다(화면 2배라 1:1)
  // 땍꾸 자세 · 표정: 막기 = 앉기, 대시 = 태클, 빠를 때 = 뛰기, 움직이면 걷기. 걸은 거리로 프레임을 넘긴다
  // 서 있으면 숨쉬기 6칸(2.4초에 한 번), 가끔 눈을 깜빡인다(7.4초에 세 번, 0.12초씩). 숨쉬기 칸이 없는 시트는 서기 한 칸
  function idlePose(path) {
    const m = AVATAR_SHEET[path];
    if (!m || m.rows.breath == null) return ['idle', 0];
    const t = performance.now() / 1000, bt = t % 7.4; // 실제 시계: 대화로 게임이 멈춰도 숨은 쉰다
    return [bt < 0.12 || (bt > 3.7 && bt < 3.82) || (bt > 4.0 && bt < 4.12) ? 'blink' : 'breath', Math.floor(t * 2.5) % 6];
  }
  function idleRow(path, expr) { const [pose, fr] = idlePose(path); return avatarRow(path, pose, fr, expr); }
  const playerLook = p => p.dashT > 0 ? p.dashDir : p.look; // 태클은 조준이 아니라 미끄러지는 쪽을 본다
  function playerRow(p) {
    const sp = Math.hypot(p.vx, p.vy), base = C.player.base_move_speed;
    let pose = 'idle', fr = 0;
    if (p.guarding) pose = 'crouch';
    else if (p.dashT > 0) pose = run.mods.headband === 'rabbit' ? 'crouch' : 'slide'; // 대시 = 축구 태클, 토끼 귀는 무릎을 접고 깡충
    else if (sp > base * 1.12) { pose = 'run'; fr = Math.floor((p.stride || 0) / 9) % 4; }
    else if (sp > 12) { pose = 'walk'; fr = Math.floor((p.stride || 0) / 7) % 4; }
    else [pose, fr] = idlePose(PARTNER.avatar);
    const expr = p.guarding || p.shoutT > 0 || p.exprT > 0 && p.expr === 'angry' ? 'angry' : p.exprT > 0 ? p.expr : 'normal';
    return avatarRow(PARTNER.avatar, pose, fr, expr);
  }
  // 머리띠: 먹은 머리띠를 움직이는 땍꾸 머리 위에 그린다. 칸(80×80)마다 미리 재 둔 머리 꼭대기 · 폭(data/avatar_head.js)에 맞춰서 숨쉬기 · 걷기로 오르내려도 붙어 있다
  // 칸 1px = 화면 1px(땍꾸는 40으로 그리고 화면 2배). 귀 모양은 머리띠마다, 색은 아이템 색 + 어두운 테두리 + 안쪽 밝은 색
  const EARS = { // 귀 한 쪽: 줄마다 [왼쪽 끝, 폭](밑동 가운데 기준, 위로)
    fox: [[-4, 9], [-4, 8], [-3, 7], [-3, 6], [-2, 5], [-2, 4], [-1, 3], [-1, 2], [0, 1]],
    cat: [[-4, 8], [-3, 7], [-3, 6], [-2, 5], [-2, 4], [-1, 2]],
    rabbit: [[-2, 5], [-3, 6], [-3, 6], [-3, 6], [-3, 6], [-3, 6], [-3, 6], [-3, 6], [-3, 6], [-2, 5], [-2, 4], [-1, 2]],
    bolt: [[-1, 3], [0, 3], [1, 3], [2, 3], [-1, 6], [-2, 3], [-1, 3], [0, 3], [1, 2]]
  };
  function drawHeadband(p, sz) {
    const id = run.items.find(x => ITEM[x] && ITEM[x].effects.some(ef => ef.type === 'headband'));
    if (!id || !PARTNER.avatar) return;
    const kind = ITEM[id].effects.find(ef => ef.type === 'headband').gimmick, shape = EARS[kind];
    const img = sprite(PARTNER.avatar), meta = AVATAR_SHEET[PARTNER.avatar];
    if (!img || !meta || !shape) return;
    const sf = Core.spriteFrame(playerLook(p).x, playerLook(p).y), cell = meta.cell, head = D.avatar_head.cells[playerRow(p) * 5 + sf.frame];
    if (!head) return;
    const m = { top: head[0], l: head[1], r: head[2] };
    const u = sz / cell, x0 = p.x - sz / 2, y0 = p.y - sz - (p.h || 0);
    const X = cx => sf.flip ? x0 + (cell - cx) * u : x0 + cx * u; // 칸 좌표 → 세계(뒤집으면 좌우 반전)
    const px = (cx, cy, w, h, c) => { ctx.fillStyle = c; const a = X(cx), b = X(cx + w); ctx.fillRect(Math.min(a, b), y0 + cy * u, Math.abs(b - a), h * u); };
    const col = ITEM[id].color, dark = '#1c1917', inner = kind === 'rabbit' || kind === 'cat' ? '#f9a8d4' : kind === 'bolt' ? '#fef08a' : '#fde68a';
    const w = m.r - m.l, cx = Math.round((m.l + m.r) / 2), side = sf.frame === 2, base = m.top + 5;
    // 띠: 머리 꼭대기에서 3줄 아래, 머리 폭만큼(외곽선 1칸 + 색 2칸)
    px(m.l + 1, base - 1, w - 1, 1, dark); px(m.l + 1, base, w - 1, 2, col);
    const ears = kind === 'bolt' ? [cx + Math.round(w * 0.22)] : side ? [cx - Math.round(w * 0.12), cx + Math.round(w * 0.12)] : [cx - Math.round(w * 0.28), cx + Math.round(w * 0.28)];
    ears.forEach((ex, n) => {
      const far = side && n === 0 && ears.length > 1; // 옆모습: 뒤쪽 귀는 어둡게 조금 뒤로
      for (let i = 0; i < shape.length; i++) {
        const [l, ww] = shape[i], y = base - 1 - i;
        px(ex + l - 1, y, ww + 2, 1, dark);
      }
      px(ex + shape[shape.length - 1][0], base - 1 - shape.length, shape[shape.length - 1][1], 1, dark);
      for (let i = 0; i < shape.length; i++) {
        const [l, ww] = shape[i], y = base - 1 - i;
        px(ex + l, y, ww, 1, far ? '#57534e' : col);
        if (ww >= 4 && i < shape.length - 2 && kind !== 'bolt') px(ex + l + 1 + (ww >= 6 ? 1 : 0), y, Math.max(1, ww - (ww >= 6 ? 4 : 2)), 1, far ? '#78716c' : inner);
      }
    });
  }
  function setExpr(e, t) { if (player) { player.expr = e; player.exprT = t; } }
  function drawPlayer() {
    const p = player, f = p.form, sz = PARTNER.avatar ? AVATAR_SIZE : f.size;
    if (p.dead) return;
    // 무적 시간: 캐릭터를 지웠다 그렸다 하면 깜빡거려 보여서, 반투명으로만 표시한다
    const ghost = p.invuln > 0 ? 0.55 + 0.15 * Math.sin(time * 18) : 1;
    ctx.globalAlpha = ghost;
    drawShadow(p.x, p.y, sz * 0.56 * (1 - Math.min(0.45, (p.h || 0) / 30))); // 뜨면 그림자가 작아진다
    if (p.tempT > 0) {
      ctx.strokeStyle = `rgba(253,230,138,${0.5 + 0.5 * Math.sin(time * 12)})`;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y - f.size / 2 - p.h, f.size * 0.55, 0, Math.PI * 2); ctx.stroke();
    }
    if (p.dashT > 0) {
      ctx.globalAlpha = 0.35 * ghost;
      if (run.mods.headband !== 'bolt') for (let i = 1; i <= 2; i++) drawBody(p.x - p.dashDir.x * i * 8, p.y - p.dashDir.y * i * 8, sz, f.color, f.attribute, '', { sprite: PARTNER.avatar || f.sprite, facing: p.facing, dir: playerLook(p), row: playerRow(p) });
      ctx.globalAlpha = ghost;
    }
    // 주인공 그림(avatar)이 있으면 형태가 바뀌어도 그 그림으로 그린다(크기만 단계를 따름)
    drawBody(p.x, p.y, sz, f.color, f.attribute, String(f.stage), { sprite: PARTNER.avatar || f.sprite, facing: p.facing, dir: playerLook(p), h: p.h, row: playerRow(p) });
    drawHeadband(p, sz);
    if (p.guarding) drawPanelGuard(p, sz);
    if (p.shoutT > 0) { // 외치기 직전: 입 앞에 삐침 세 줄
      const d = p.shoutDir, hx = Math.round(p.x + d.x * 9), hy = Math.round(p.y - 22 + d.y * 4);
      ctx.fillStyle = '#111'; ctx.fillRect(hx - 4, hy - 4, 1, 3); ctx.fillRect(hx, hy - 6, 1, 3); ctx.fillRect(hx + 4, hy - 4, 1, 3);
    }
    if (p.vapeT > C.vape.time - 0.9) drawVapePen(p);
    if (sipT > 0) drawCup(Math.round(p.x + 8), Math.round(p.y - 26 - (0.5 - sipT) * 6), 1);
    if (p.guardHp != null && (p.guarding || p.guardHp < C.guard.max)) { // 방어 칸 표시
      for (let i = 0; i < C.guard.max; i++) {
        const full = p.guardHp >= i + 1, part = !full && p.guardHp > i;
        ctx.fillStyle = '#0f172a'; ctx.fillRect(Math.round(p.x - 9 + i * 7), Math.round(p.y + 3), 6, 3);
        ctx.fillStyle = p.guardBreak > 0 ? '#ef4444' : full ? '#93c5fd' : part ? '#475569' : '#1e293b';
        ctx.fillRect(Math.round(p.x - 8 + i * 7), Math.round(p.y + 4), 4, 1);
      }
    }
    ctx.globalAlpha = 1;
    const cp = C.shot_patterns[shotId()];
    const mod = run.items.find(id => ITEM[id].type === 'module');
    if (mod) { // 패치 모듈: 아머 테
      ctx.strokeStyle = ITEM[mod].color; ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(p.x - f.size * 0.4), Math.round(p.y - f.size * 0.85 - p.h), Math.round(f.size * 0.8), Math.round(f.size * 0.8));
    }
    if (cp.charge_time && p.holdT > 0) { // 충전 고리
      const k = Math.min(1, p.holdT / cp.charge_time);
      ctx.strokeStyle = k >= 1 ? `rgba(254,243,199,${0.6 + 0.4 * Math.sin(time * 20)})` : 'rgba(186,230,253,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x, p.y - f.size / 2 - p.h, f.size * 0.6, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
    }
    if (p.swing) {
      const sw = p.swing, a = Math.atan2(sw.dir.y, sw.dir.x), half = C.melee.arc_deg / 2 * Math.PI / 180;
      ctx.fillStyle = `rgba(255,237,180,${0.25 + sw.t / C.melee.swing_time * 0.45})`;
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.arc(p.x, p.y, sw.reach, a - half, a + half); ctx.closePath(); ctx.fill();
    }
  }

  function drawEnemy(e) {
    const def = e.def, size = def.size * (e.sizeMult || 1);
    const drawSize = (def.draw_size || def.size) * (e.sizeMult || 1); // 그림만 크게(맞는 범위는 size 그대로)
    if (e.spawnT > 0) {
      if (Math.floor(e.spawnT * 12) % 2) {
        ctx.strokeStyle = ATTR[e.attr].color; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(e.x - 5, e.y - 5); ctx.lineTo(e.x + 5, e.y + 5);
        ctx.moveTo(e.x + 5, e.y - 5); ctx.lineTo(e.x - 5, e.y + 5); ctx.stroke();
      }
      return;
    }
    const A = e.act;
    if (e.hidden) { // 모래 속: 흙먼지만 보인다. 튀어나오기 직전에는 크게 깜빡인다
      const near = e.state === 'emerge' || (A && A.stage === 'tele');
      const r = size * (near ? 0.55 + 0.1 * Math.sin(time * 30) : 0.3);
      ctx.strokeStyle = near ? 'rgba(239,68,68,0.9)' : 'rgba(80,55,20,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, r, r * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(90,60,25,0.35)'; ctx.fill();
      return;
    }
    const stun = e.stunT > 0;
    if (stun) { // 발밑에 고인 페인트
      const A = e.stunArt || (e.stunArt = paintSplat(drawSize * 0.7, e.stunColor));
      ctx.drawImage(A.fill, Math.round(e.x) - A.hw, Math.round(e.y) - A.hh);
    }
    drawShadow(e.x, e.y, drawSize * (def.behavior === 'flyer' ? 0.5 : 0.7));
    const warn = e.state === 'windup' || e.state === 'telegraph' || (e.state === 'tele' && !e.isBoss) || (A && (A.stage === 'tele' || A.pat.type === 'slam'));
    const invul = e.isBoss && e.invulnT > 0;
    if (invul) ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 30);
    drawBody(e.x, e.y, drawSize, stun ? e.stunColor : warn && Math.floor(time * 20) % 2 ? '#fca5a5' : def.color, e.attr,
      e.isBoss ? 'B' : def.behavior[0].toUpperCase(),
      { sprite: def.sprite, tint: stun && e.stunT > 0.4 || stun && Math.floor(time * 16) % 2 ? e.stunColor : null, facing: stun ? e.stunFace : bossRuns(e) || (A && (A.pat.type === 'pounce' || (A.pat.type === 'ink_stream' && A.stage === 'go'))) ? e.faceX || 1 : player.x < e.x ? -1 : 1, flash: e.flash > 0, h: e.h,
        anim: e.isBoss ? (stun ? 0 : warn ? 2 : bossRuns(e) ? 4 + Math.floor(wtime * 14) % 4 : A ? 3 : Math.floor(wtime * 3) % 2) : null });
    ctx.globalAlpha = 1;
    if (e.bug) {
      ctx.strokeStyle = `rgba(239,68,68,${0.6 + 0.4 * Math.sin(time * 8)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(e.x, e.y - size / 2 - e.h, size * 0.5, 0, Math.PI * 2); ctx.stroke();
    }
    const top = e.y - drawSize - e.h - 4;
    if (stun) { // 남은 정지 시간
      const full = e.isBoss ? C.lob.boss_stun : C.lob.stun;
      ctx.fillStyle = '#1c1917'; ctx.fillRect(Math.round(e.x) - 10, Math.round(top) + 6, 20, 4);
      ctx.fillStyle = e.stunColor; ctx.fillRect(Math.round(e.x) - 9, Math.round(top) + 7, Math.round(18 * e.stunT / full), 2);
    }
    ctx.fillStyle = ATTR[e.attr].color;
    ctx.fillRect(Math.round(e.x) - 2, Math.round(top), 5, 5);
    if (!e.isBoss && virtue('analyze')) { // 분석 덕목: 적 체력 줄
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(Math.round(e.x) - 8, Math.round(top) - 4, 16, 2);
      ctx.fillStyle = '#4ade80'; ctx.fillRect(Math.round(e.x) - 8, Math.round(top) - 4, Math.round(16 * Math.max(0, e.hp) / e.maxHp), 2);
    }
    if (e.state === 'telegraph') {
      ctx.strokeStyle = 'rgba(239,68,68,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(e.tx, e.ty, 6, 0, Math.PI * 2); ctx.stroke();
    }
    if (A && A.pat.type === 'shock') {
      ctx.fillStyle = `rgba(250,204,21,${0.08 + 0.08 * Math.sin(time * 30)})`;
      ctx.fillRect(FLOOR.x0, FLOOR.y0, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0);
      ctx.strokeStyle = '#86efac'; ctx.lineWidth = 1;
      for (const s of A.safe) { ctx.beginPath(); ctx.ellipse(s.x, s.y, A.pat.safe_radius, A.pat.safe_radius * 0.6, 0, 0, Math.PI * 2); ctx.stroke(); }
    }
    if (A && A.pat.type === 'rewind') {
      ctx.strokeStyle = `rgba(103,232,249,${0.5 + 0.5 * Math.sin(time * 20)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(e.x, e.y - size / 2, size * (0.7 + A.t), 0, Math.PI * 2); ctx.stroke();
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
    if (b.friendly && b.tool === 'eraser') { // 지우개 조각: 흰 몸통 + 분홍 띠, 도트 사각
      const x = Math.round(b.x), y = Math.round(b.y - lift), r = Math.max(2, Math.round(b.r));
      ctx.fillStyle = '#1c1917'; ctx.fillRect(x - r - 1, y - r, r * 2 + 2, r * 2);
      ctx.fillStyle = '#fafaf9'; ctx.fillRect(x - r, y - r + 1, r * 2, r * 2 - 2);
      ctx.fillStyle = '#f9a8d4'; ctx.fillRect(x - r, y - r + 1, Math.max(1, r - 1), r * 2 - 2);
      return;
    }
    if (b.friendly && b.tool === 'brush') { // 붓: 굵은 먹 한 획(번지는 꼬리)
      const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, x = b.x, y = b.y - lift;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#57534e'; ctx.lineWidth = Math.max(1, b.r * 0.7);
      ctx.beginPath(); ctx.moveTo(x - ux * 16, y - uy * 16); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = '#0c0a09'; ctx.lineWidth = b.r * 1.3;
      ctx.beginPath(); ctx.moveTo(x - ux * 6, y - uy * 6); ctx.lineTo(x, y); ctx.stroke();
      ctx.lineCap = 'butt';
      return;
    }
    if (b.friendly) { // 땍꾸의 펜: 먹선 꼬리가 달린 펜촉
      const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, L = b.big ? 12 : 6 + b.r;
      const x = b.x, y = b.y - lift;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineCap = 'round';
      ctx.strokeStyle = b.big ? 'rgba(220,38,38,0.35)' : 'rgba(17,24,39,0.28)'; ctx.lineWidth = b.r * 1.7;
      ctx.beginPath(); ctx.moveTo(x - ux * L * 1.9, y - uy * L * 1.9); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = b.big ? '#dc2626' : '#111827'; ctx.lineWidth = Math.max(1.5, b.r * 1.1);
      ctx.beginPath(); ctx.moveTo(x - ux * L, y - uy * L); ctx.lineTo(x, y); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = b.big ? '#fde68a' : '#f5f5f4';
      ctx.beginPath(); ctx.arc(x + ux, y + uy, Math.max(1, b.r * 0.55), 0, Math.PI * 2); ctx.fill();
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    if (b.ink) { // 주황문어 먹물 탄: 검은 방울 + 흰 테(어두운 바닥에서도 보이게) + 반짝임
      const x = Math.round(b.x), y = Math.round(b.y - lift);
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(x, y, b.r + 1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0b0a12'; ctx.beginPath(); ctx.arc(x, y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(x - 1, y - 2, 1, 1);
      return;
    }
    ctx.fillStyle = b.friendly ? (b.big ? '#fde68a' : '#fb923c') : '#f472b6';
    ctx.beginPath(); ctx.arc(b.x, b.y - lift, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = ATTR[b.attr].color; ctx.lineWidth = 1; ctx.stroke();
  }

  function drawPedestalItem() {
    const ped = roomState.pedestal;
    if (!ped) return;
    drawItemGem(FCX, pedestalY() - 10 + Math.sin(time * 3) * 1.5, ped.item);
    analyzeLabel(FCX, pedestalY() - 22, ped.item);
  }
  // 분석 덕목: 가까이 가면 아이템 이름과 설명을 미리 보여 준다
  function analyzeLabel(x, y, id) {
    if (!virtue('analyze') || Math.hypot(player.x - x, player.y - y) > 60) return;
    const it = ITEM[id];
    ctx.font = 'bold 7px sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    const w = Math.max(ctx.measureText(it.name).width, ctx.measureText(it.desc).width) + 6;
    ctx.fillRect(Math.round(x - w / 2), Math.round(y - 16), Math.round(w), 18);
    ctx.fillStyle = '#fde68a'; ctx.fillText(it.name, Math.round(x), Math.round(y - 8));
    ctx.fillStyle = '#e5e7eb'; ctx.fillText(it.desc, Math.round(x), Math.round(y));
  }

  const drawList = [];
  function drawWorld() {
    drawList.length = 0;
    if (!player.dead) drawList.push({ y: player.y, k: 0, o: player });
    for (const e of enemies) drawList.push({ y: e.y, k: 1, o: e });
    for (let i = 0; i < POOL_SIZE; i++) if (bullets[i].active) drawList.push({ y: bullets[i].y, k: 2, o: bullets[i] });
    if (roomState.pedestal) drawList.push({ y: pedestalY(), k: 3, o: null });
    for (const o of roomState.obs || []) if (!o.dead) drawList.push({ y: o.y + o.h / 2, k: 4, o });
    drawList.sort((a, b) => a.y - b.y); // Y좌표 정렬: 아래쪽이 앞
    for (const d of drawList) {
      if (d.k === 0) drawPlayer(); else if (d.k === 1) drawEnemy(d.o); else if (d.k === 2) drawBullet(d.o); else if (d.k === 4) drawObstacle(d.o); else drawPedestalItem();
    }
    if (showHitbox) {
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(player.x, player.y, C.player.hit_radius, 0, Math.PI * 2); ctx.stroke();
      for (const e of enemies) { ctx.beginPath(); ctx.arc(e.x, e.y, enemyRadius(e), 0, Math.PI * 2); ctx.stroke(); }
    }
    for (const s of splashes) {
      if (s.kind === 'paint') continue; // 바닥에 이미 그렸다(drawPaintSplats)
      if (s.kind === 'ink') {
        ctx.globalAlpha = Math.min(1, s.t / 0.4) * 0.85;
        ctx.fillStyle = s.color || '#0f172a';
        ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 0.75, s.r * 0.38, 0, 0, Math.PI * 2); ctx.fill();
        for (let i = 0; i < 7; i++) {
          const a = s.seed + i * 0.9, d = s.r * (0.8 + (i % 3) * 0.2);
          ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d * 0.45, 1 + (i % 2), 0, Math.PI * 2); ctx.fill();
        }
        continue;
      }
      const k = s.t / 0.18;
      ctx.globalAlpha = Math.max(0, k);
      ctx.strokeStyle = s.color; ctx.lineWidth = 1;
      const rr = Math.max(0.5, s.r + (1 - Math.min(1, k)) * 5); // 오래 남는 물보라도 반지름이 음수가 되지 않게
      ctx.beginPath(); ctx.ellipse(s.x, s.y, rr, rr * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
    }
    for (const f of floaters) {
      ctx.globalAlpha = Math.min(1, f.t * 3);
      ctx.fillStyle = f.color; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
      ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 모래 폭풍 (월드 1 고유 장치) ----------
  // period초마다 마지막 duration초 동안 시야가 플레이어 둘레로 좁아진다.
  // 층 붕괴: 싸우는 동안 period초마다 바닥이 꺼질 자리를 알리고(warn), 구멍이 되면 밟을 때 피해. 아래층 적이 하나 올라온다.
  const holes = [];
  // 마감 시계: 실제 시간 seconds_per_hour초 = 게임 속 1시간. 막판 스테이지는 rush_mult배로 빨라진다.
  function updateDeadline(dt) {
    if (run.deadline == null || run.late || evoMenu || choiceMenu) return;
    const D = C.deadline;
    run.deadline -= dt / D.seconds_per_hour * (gimmick() === 'deadline' ? D.rush_mult : 1);
    if (run.deadline <= 0) {
      run.deadline = 0; run.late = true;
      for (const e of enemies) { e.hp *= D.late_enemy_hp; e.maxHp *= D.late_enemy_hp; }
      showMsg('휴재… 마감을 넘겼습니다<br><span style="font-size:0.6em">적이 강해지고 보상이 줄어듭니다</span>', 2.2);
      SFX.bossPhase();
    }
  }
  function addDeadline(h, label) {
    if (run.deadline == null || run.late) return;
    run.deadline += h;
    floatText(player.x, player.y - 46, `${label} +${h}시간`, '#fde68a');
  }
  function deadlineText() {
    if (run.deadline == null) return '';
    if (run.late) return '<span style="color:#f87171">휴재 중</span>';
    const h = Math.floor(run.deadline), m = Math.floor((run.deadline - h) * 60);
    const warn = run.deadline < C.deadline.warn_hours;
    return `<span style="color:${warn ? '#f87171' : '#fde68a'}">마감까지 ${h}시간 ${String(m).padStart(2, '0')}분</span>`;
  }
  // ---------- 장애물 (원고 1화: 공정마다 다른 물건, config obstacles · 층의 obstacle) ----------
  // roomState.obs: [{ kind, x, y(가운데), w, h(전체 크기), hp, flash, vx, vy, seed, color }]. 일반 방에서 처음 들어갈 때 한 번 놓는다.
  // solid 'all' = 몸과 탄을 막음, 'bullet' = 탄만 막음. hp가 있으면 내 탄 · 외침으로 부수고, 부서지면 웅덩이(zones)를 남긴다.
  const zones = []; // 웅덩이 · 밑색: { x, y, rx, ry, rect, t, T, warn, slow, dmg, edmg, tick, color }
  let beam = null, obsClock = 0;
  function obsCfg(k) { return C.obstacles[k] || {}; }
  function stageObstacle() { return WORLD && WORLD.deadline && floor && floor.theme.obstacle; }
  function setupObstacles() {
    zones.length = 0; beam = null; obsClock = 0;
    if (roomState.obs) return;
    roomState.obs = [];
    const kind = stageObstacle(), O = obsCfg(kind);
    if (kind === 'conti_wall') { // 방 바닥 = 만화 한 쪽. 싸우는 방은 크기가 다른 컷으로 나누고, 나머지 방은 통컷 하나
      const n = room.type === 'normal' ? O.count[0] + Math.floor(Math.random() * (O.count[1] - O.count[0] + 1)) : 1;
      roomState.page = Core.comicPage(Math.random, { ...FLOOR }, O, n);
      for (const w of roomState.page.walls) roomState.obs.push({ kind, ...w });
      return;
    }
    if (!kind || room.type !== 'normal' || !O.solid) return;
    const fw = FLOOR.x1 - FLOOR.x0, fh = FLOOR.y1 - FLOOR.y0, obs = roomState.obs;
    const n = O.count[0] + Math.floor(Math.random() * (O.count[1] - O.count[0] + 1));
    const paints = C.basecoat.colors;
    for (let tries = 0; obs.length < n && tries < 120; tries++) {
      const turn = kind === 'clip_plate' && Math.random() < 0.5, w = turn ? O.h : O.w, h = turn ? O.w : O.h;
      const x = Math.round(FLOOR.x0 + 24 + w / 2 + Math.random() * (fw - 48 - w)), y = Math.round(FLOOR.y0 + 30 + h / 2 + Math.random() * (fh - 60 - h));
      if (Math.abs(x - FCX) < 24 + w / 2 || Math.abs(y - FCY) < 24 + h / 2) continue; // 문에서 가운데로 가는 십자 길은 비운다
      if (obs.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 18 && Math.abs(o.y - y) < (o.h + h) / 2 + 18)) continue;
      const a = Math.random() * Math.PI * 2, sp = O.speed || 0;
      obs.push({ kind, x, y, w, h, hp: O.hp || 0, flash: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, seed: Math.random() * 100,
        color: paints[Math.floor(Math.random() * paints.length)] });
    }
  }
  // 원(x, y, r)이 상자와 겹치면 밀어낼 만큼의 벡터, 아니면 null
  function boxPush(o, x, y, r) {
    const hx = o.w / 2, hy = o.h / 2;
    const cx = Math.max(o.x - hx, Math.min(o.x + hx, x)), cy = Math.max(o.y - hy, Math.min(o.y + hy, y));
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d >= r) return null;
    if (d > 0) return { x: dx / d * (r - d), y: dy / d * (r - d) };
    const l = x - (o.x - hx), rt = o.x + hx - x, t = y - (o.y - hy), b = o.y + hy - y, m = Math.min(l, rt, t, b);
    return m === l ? { x: -(l + r), y: 0 } : m === rt ? { x: rt + r, y: 0 } : m === t ? { x: 0, y: -(t + r) } : { x: 0, y: b + r };
  }
  function pushOutObstacles(ent, r) {
    for (const o of roomState.obs || []) {
      if (o.dead || obsCfg(o.kind).solid !== 'all') continue;
      const v = boxPush(o, ent.x, ent.y, r);
      if (v) { ent.x += v.x; ent.y += v.y; }
    }
  }
  // 땍꾸가 몸으로 미는 장애물(config push: 밀 때 걷는 속도 비율). 벽에서 OBS_EDGE만큼은 떨어져 있어 문이 막히지 않는다
  const OBS_EDGE = 14;
  function shiftObstacle(o, dx, dy) {
    const hit = (x, y, q) => Math.abs(q.x - x) < (q.w + o.w) / 2 && Math.abs(q.y - y) < (q.h + o.h) / 2;
    const x = Math.min(FLOOR.x1 - OBS_EDGE - o.w / 2, Math.max(FLOOR.x0 + OBS_EDGE + o.w / 2, o.x + dx));
    const y = Math.min(FLOOR.y1 - OBS_EDGE - o.h / 2, Math.max(FLOOR.y0 + OBS_EDGE + o.h / 2, o.y + dy));
    const free = (nx, ny) => !roomState.obs.some(q => q !== o && !q.dead && hit(nx, ny, q) && !hit(o.x, o.y, q)); // 이미 겹친 것끼리는 빠져나올 수 있게
    if (free(x, o.y)) o.x = x;
    if (free(o.x, y)) o.y = y;
  }
  function pushObstacles(p, r) {
    if (p.dead || p.flyT > 0) return;
    for (const o of roomState.obs || []) {
      const k = obsCfg(o.kind).push, v = !o.dead && k && boxPush(o, p.x, p.y, r);
      if (!v) continue;
      const m = Math.min(1, 6 / (Math.hypot(v.x, v.y) || 1)) * k; // 한 번에 6px까지
      shiftObstacle(o, -v.x * m, -v.y * m);
      if (o.vx * v.x > 0) o.vx = -o.vx; // 떠다니는 말풍선은 밀린 쪽으로 간다
      if (o.vy * v.y > 0) o.vy = -o.vy;
    }
  }
  function hitObstacle(o, dmg) {
    if (o.dead || !(o.hp > 0)) return;
    o.hp -= dmg; o.flash = 0.1;
    if (o.hp > 0) return;
    o.dead = true; SFX.lobLand(); addCrumbs(o.x, o.y, 8);
    splashes.push({ x: o.x, y: o.y, r: 10, t: 0.18, color: '#ffffff' });
    const P = obsCfg(o.kind).pool;
    if (P) zones.push({ x: o.x, y: o.y + o.h / 2 - 2, rx: P.r, ry: P.r * 0.55, t: P.time, T: P.time, slow: P.slow || 1,
      dmg: P.damage || 0, edmg: P.enemy_dmg || 0, tick: 0, color: P.color || o.color, seed: o.seed });
  }
  // 탄이 장애물에 닿으면: 튕기는 탄은 튕기고, 아니면 사라진다(내 탄은 부술 수 있는 것에 피해). 사라졌으면 true
  function bulletVsObstacles(b) {
    for (const o of roomState.obs || []) {
      if (o.dead || Math.abs(b.x - o.x) > o.w / 2 + b.r || Math.abs(b.y - o.y) > o.h / 2 + b.r) continue;
      if (b.bounces > 0) {
        const ox = o.w / 2 + b.r - Math.abs(b.x - o.x), oy = o.h / 2 + b.r - Math.abs(b.y - o.y);
        if (ox < oy) { const s = Math.sign(b.x - o.x) || 1; b.x += s * ox; b.vx = s * Math.abs(b.vx); }
        else { const s = Math.sign(b.y - o.y) || 1; b.y += s * oy; b.vy = s * Math.abs(b.vy); }
        b.bounces--; splashes.push({ x: b.x, y: b.y, r: 3, t: 0.12, color: '#e0e7ff' });
        return false;
      }
      if (b.friendly) hitObstacle(o, b.dmg);
      b.active = false; splash(b);
      return true;
    }
    return false;
  }
  function inZone(z, x, y) { return z.rect ? Math.abs(x - z.x) < z.rx && Math.abs(y - z.y) < z.ry : Math.hypot((x - z.x) / z.rx, (y - z.y) / z.ry) < 1; }
  // 밟고 있는 웅덩이 · 밑색의 이동 배율(가장 느린 것 하나)
  function zoneSlow(x, y) { let m = 1; for (const z of zones) if (!z.warn && z.slow < 1 && inZone(z, x, y)) m = Math.min(m, z.slow); return m; }
  function fighting() { return room.type === 'normal' && !roomState.cleared && enemies.some(e => !e.dead); }
  function updateObstacles(dt) {
    for (const o of roomState.obs || []) {
      if (o.flash > 0) o.flash -= dt;
      if (o.dead || !(o.vx || o.vy)) continue; // 말풍선: 천천히 떠다니다 벽에 튕긴다
      o.x += o.vx * dt; o.y += o.vy * dt;
      if (o.x - o.w / 2 < FLOOR.x0 + OBS_EDGE) { o.x = FLOOR.x0 + OBS_EDGE + o.w / 2; o.vx = Math.abs(o.vx); }
      if (o.x + o.w / 2 > FLOOR.x1 - OBS_EDGE) { o.x = FLOOR.x1 - OBS_EDGE - o.w / 2; o.vx = -Math.abs(o.vx); }
      if (o.y - o.h / 2 < FLOOR.y0 + OBS_EDGE) { o.y = FLOOR.y0 + OBS_EDGE + o.h / 2; o.vy = Math.abs(o.vy); }
      if (o.y + o.h / 2 > FLOOR.y1 - OBS_EDGE) { o.y = FLOOR.y1 - OBS_EDGE - o.h / 2; o.vy = -Math.abs(o.vy); }
    }
    if (roomState.obs && roomState.obs.length) { pushObstacles(player, 5); pushOutObstacles(player, 5); clampPlayerToRoom(); }
    for (let i = zones.length - 1; i >= 0; i--) {
      const z = zones[i];
      z.t -= dt;
      if (z.warn) { if (z.t <= 0) { z.warn = false; z.t = z.T; SFX.lobLand(); } continue; }
      if (z.t <= 0) { zones.splice(i, 1); continue; }
      if (z.dmg && player.flyT <= 0 && player.dashT <= 0 && inZone(z, player.x, player.y)) hurtPlayer(z.dmg, '잉크');
      if (z.edmg && (z.tick -= dt) <= 0) {
        z.tick = 0.5;
        for (const e of enemies) if (!e.dead && !(e.spawnT > 0) && !e.hidden && e.def.behavior !== 'flyer' && inZone(z, e.x, e.y)) damageEnemy(e, z.edmg, 'mixed', 0, 0);
      }
    }
    const kind = stageObstacle();
    if (gimmick() === 'basecoat' && WORLD.deadline && fighting()) { // 밑색: 점선(자동 선택)이 깜박인 뒤 밑색이 부어진다
      const B = C.basecoat;
      if ((obsClock += dt) >= B.period) {
        obsClock = 0;
        for (let k = 0; k < B.count; k++) {
          const w = B.w[0] + Math.random() * (B.w[1] - B.w[0]), h = B.h[0] + Math.random() * (B.h[1] - B.h[0]);
          const near = k === 0, cx = near ? player.x + (Math.random() - 0.5) * 40 : FLOOR.x0 + w / 2 + Math.random() * (FLOOR.x1 - FLOOR.x0 - w);
          const cy = near ? player.y + (Math.random() - 0.5) * 30 : FLOOR.y0 + h / 2 + Math.random() * (FLOOR.y1 - FLOOR.y0 - h);
          const c = inFloor(cx, cy, 0);
          zones.push({ x: Math.min(FLOOR.x1 - w / 2, Math.max(FLOOR.x0 + w / 2, c.x)), y: Math.min(FLOOR.y1 - h / 2, Math.max(FLOOR.y0 + h / 2, c.y)),
            rx: w / 2, ry: h / 2, rect: true, warn: true, t: B.warn, T: B.time, slow: B.slow, dmg: 0, edmg: 0, tick: 0, color: B.colors[Math.floor(Math.random() * B.colors.length)] });
        }
        showMsg(B.msg, 0.8);
      }
    }
    if (kind === 'light_beam') { // 후보정: 경고선이 깜박인 뒤 빛 줄기가 방을 가로지른다(적도 맞는다)
      const L = obsCfg(kind);
      if (!beam && fighting() && (obsClock += dt) >= L.period) {
        obsClock = 0;
        const horiz = Math.random() < 0.5, off = (Math.random() - 0.5) * 2 * L.aim;
        beam = { horiz, pos: horiz ? Math.min(FLOOR.y1 - 10, Math.max(FLOOR.y0 + 10, player.y + off)) : Math.min(FLOOR.x1 - 10, Math.max(FLOOR.x0 + 10, player.x + off)), t: L.warn, on: false, hits: [] };
      }
      if (beam) {
        beam.t -= dt;
        if (!beam.on && beam.t <= 0) { beam.on = true; beam.t = L.on; SFX.bossPhase(); }
        else if (beam.on) {
          const half = L.width / 2, inB = (x, y, r) => (beam.horiz ? Math.abs(y - beam.pos) : Math.abs(x - beam.pos)) < half + r;
          if (player.flyT <= 0 && inB(player.x, player.y, 3)) hurtPlayer(L.damage, '빛 번짐');
          for (const e of enemies) if (!e.dead && !(e.spawnT > 0) && !e.hidden && !beam.hits.includes(e) && inB(e.x, e.y, enemyRadius(e))) { damageEnemy(e, L.enemy_dmg, 'mixed', 0, 0); beam.hits.push(e); }
          if (beam.t <= 0) beam = null;
        }
      }
    }
  }
  // 컷으로 나뉜 방에서 e가 땍꾸에게 가는 방향(단위 벡터). 같은 컷이거나 컷이 없으면 null
  function pageWay(e) {
    const pg = roomState.page;
    if (!pg || !pg.gaps.length) return null;
    const st = Core.comicStep(pg, Core.comicPanelAt(pg, e.x, e.y), Core.comicPanelAt(pg, player.x, player.y));
    if (!st) return null;
    const G = st.gap, s = (st.next === G.b ? 1 : -1) * 22, dx = G.x + (G.vert ? s : 0) - e.x, dy = G.y + (G.vert ? 0 : s) - e.y, d = Math.hypot(dx, dy) || 1;
    return { x: dx / d, y: dy / d };
  }
  // 콘티 방 바닥: 흰 종이에 먹선 컷 칸. 컷마다 옅은 망점 · 집중선 · 효과선 · 파란 연필 밑그림. 한 번 그려 두고 다시 쓴다
  const pageArt = new WeakMap();
  function drawPage() {
    const pg = roomState.page;
    if (!pg) return;
    let cv = pageArt.get(pg);
    if (!cv) { cv = paintPage(pg); pageArt.set(pg, cv); }
    ctx.drawImage(cv, FLOOR.x0, FLOOR.y0);
  }
  function paintPage(pg) {
    const cv = document.createElement('canvas'), INK = '#1c1917', PEN = '#a5c8f0', X = FLOOR.x0, Y = FLOOR.y0;
    cv.width = FLOOR.x1 - X; cv.height = FLOOR.y1 - Y;
    const c = cv.getContext('2d'), px = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const line = (x0, y0, x1, y1, col) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, 1, 1, col); };
    const ring = (x, y, rx, ry, col) => { for (let i = 0; i < 80; i++) px(x + Math.cos(i * Math.PI / 40) * rx, y + Math.sin(i * Math.PI / 40) * ry, 1, 1, col); };
    const PAPER = ['#ebe9e6', '#e4e7eb', '#efebe2'], TONE = '#d3d1ce', M = 5;
    px(0, 0, cv.width, cv.height, '#ffffff');
    pg.panels.forEach((P, i) => {
      const x0 = P.x0 - X + (P.x0 <= FLOOR.x0 ? M : 0), y0 = P.y0 - Y + (P.y0 <= FLOOR.y0 ? M : 0), x1 = P.x1 - X - (P.x1 >= FLOOR.x1 ? M : 0), y1 = P.y1 - Y - (P.y1 >= FLOOR.y1 ? M : 0);
      const w = x1 - x0, h = y1 - y0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      px(x0, y0, w, h, INK);
      c.save(); c.beginPath(); c.rect(Math.round(x0) + 2, Math.round(y0) + 2, Math.round(w) - 4, Math.round(h) - 4); c.clip();
      px(x0, y0, w, h, PAPER[i % PAPER.length]);
      const art = pg.panels.length === 1 ? 4 : i % 5;
      if (art === 0) { // 밑그림: 지평선과 동그라미 얼굴 사람
        const k = Math.min(w, h) * 0.16;
        line(x0, y1 - h * 0.28, x1, y1 - h * 0.34, PEN);
        ring(mx, my - k, k, k * 1.1, PEN); line(mx - k, my - k, mx + k, my - k * 0.8, PEN); line(mx, my - k * 2.1, mx, my, PEN);
        line(mx - k * 1.6, y1, mx - k * 0.5, my + k * 0.3, PEN); line(mx + k * 1.6, y1, mx + k * 0.5, my + k * 0.3, PEN);
      } else if (art === 1) { // 망점: 아래로 갈수록 굵게
        for (let y = y0 + h * 0.35, j = 0; y < y1; y += 5, j++) for (let x = x0 + (j % 2) * 3; x < x1; x += 6) { const d = y > y0 + h * 0.7 ? 3 : y > y0 + h * 0.5 ? 2 : 1; px(x, y, d, d, TONE); }
      } else if (art === 2) { // 집중선: 가장자리에서 가운데로
        for (let k = 0; k < 44; k++) { const a = k * Math.PI / 22 + (k % 3) * 0.04, f = 0.62 + (k * 7 % 5) * 0.06; line(mx + Math.cos(a) * w * 0.75, my + Math.sin(a) * h * 0.75, mx + Math.cos(a) * w * 0.5 * f, my + Math.sin(a) * h * 0.5 * f, TONE); }
      } else if (art === 3) { // 효과선: 옆으로 흐르는 선
        for (let y = y0 + 8, k = 0; y < y1; y += 5 + k * 3 % 7, k++) { const a = (k * 37 % 50) / 100; px(k % 2 ? x0 : x0 + w * (0.5 + a / 2), y, w * (0.2 + a * 0.6), 1, TONE); }
      } else { // 밑그림: 말풍선 자리와 대각선 구도
        line(x0, y0, x1, y1, PEN); line(x1, y0, x0, y1, PEN);
        const bx = x0 + w * 0.7, by = y0 + h * 0.2, rx = Math.min(30, w * 0.2), ry = Math.min(16, h * 0.12);
        ring(bx, by, rx, ry, PEN); line(bx - rx * 0.4, by + ry, bx - rx * 0.7, by + ry * 1.7, PEN); line(bx - rx * 0.7, by + ry * 1.7, bx, by + ry, PEN);
      }
      c.restore();
    });
    for (const G of pg.gaps) { // 지나가는 틈: 먹선이 끊기고 파란 연필 점선만 남는다
      const x = G.x - G.w / 2 - X, y = G.y - G.h / 2 - Y, v = G.vert;
      px(v ? x - 2 : x, v ? y : y - 2, G.w + (v ? 4 : 0), G.h + (v ? 0 : 4), PAPER[0]);
      for (const s of [-2, v ? G.w : G.h]) for (let k = 2; k < (v ? G.h : G.w) - 2; k += 6) v ? px(x + s + (s < 0 ? 0 : 1), y + k, 1, 3, PEN) : px(x + k, y + s + (s < 0 ? 0 : 1), 3, 1, PEN);
      for (const e of [0, 1]) v ? px(x - 2, e ? y + G.h : y - 2, G.w + 4, 2, INK) : px(e ? x + G.w : x - 2, y - 2, 2, G.h + 4, INK); // 끊긴 자리 마감선
    }
    return cv;
  }
  function drawZones() {
    for (const z of zones) {
      if (z.rect) {
        const x = Math.round(z.x - z.rx), y = Math.round(z.y - z.ry), w = Math.round(z.rx * 2), h = Math.round(z.ry * 2);
        if (z.warn) { // 자동 선택 점선(개미 행렬)
          ctx.save(); ctx.setLineDash([3, 3]); ctx.lineDashOffset = -Math.floor(time * 20);
          ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
          ctx.lineDashOffset = -Math.floor(time * 20) + 3; ctx.strokeStyle = '#ffffff'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
          ctx.restore();
          if (Math.floor(time * 8) % 2) { ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y, w, h); }
          continue;
        }
        const k = Math.min(1, (z.T - z.t) / 0.25, z.t / 0.4);
        ctx.globalAlpha = 0.62 * k; ctx.fillStyle = z.color; ctx.fillRect(x, y, w, h);
        ctx.globalAlpha = 0.35 * k; ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y + 2, w - 4, 1); ctx.fillRect(x + 2, y + 3, 1, h - 6);
        ctx.globalAlpha = 1;
        continue;
      }
      const k = Math.min(1, (z.T - z.t) / 0.3, z.t / 0.5);
      ctx.globalAlpha = (z.dmg ? 0.85 : 0.6) * k; ctx.fillStyle = z.color;
      ctx.beginPath(); ctx.ellipse(z.x, z.y, z.rx, z.ry, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const a = z.seed + i * 1.3, d = z.rx * (0.9 + (i % 2) * 0.15);
        ctx.beginPath(); ctx.ellipse(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d * 0.55, 2 + (i % 2), 1.5, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.4 * k; ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(z.x - z.rx * 0.4), Math.round(z.y - z.ry * 0.3), 4, 1);
      ctx.globalAlpha = 1;
    }
  }
  function drawBeam() {
    if (!beam) return;
    const L = obsCfg('light_beam'), hz = beam.horiz, p = Math.round(beam.pos);
    const span = hz ? [FLOOR.x0, FLOOR.x1 - FLOOR.x0] : [FLOOR.y0, FLOOR.y1 - FLOOR.y0];
    const rect = (c, half) => hz ? ctx.fillRect(span[0], p - half, span[1], half * 2) : ctx.fillRect(p - half, span[0], half * 2, span[1]);
    if (!beam.on) {
      const k = 1 - Math.max(0, beam.t) / L.warn; // 터질 때가 가까울수록 진하게
      ctx.fillStyle = `rgba(250,204,21,${0.12 + 0.25 * k})`; rect(0, L.width / 2);
      if (Math.floor(time * (8 + 16 * k)) % 2) { ctx.fillStyle = 'rgba(234,88,12,0.95)'; rect(0, 1); }
      return;
    }
    ctx.fillStyle = 'rgba(254,249,195,0.45)'; rect(0, L.width / 2 + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.95)'; rect(0, L.width / 2);
    ctx.fillStyle = '#fde68a'; rect(0, 1);
  }
  // 장애물 그림(가운데 아래가 바닥). 맞으면 잠깐 하얗게
  function drawObstacle(o) {
    const x0 = Math.round(o.x - o.w / 2), y0 = Math.round(o.y - o.h / 2), w = Math.round(o.w), h = Math.round(o.h), px = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    if (o.kind === 'conti_wall') return; // 컷 사이 흰 틈은 바닥(drawPage)에 그려져 있다
    if (o.kind !== 'clip_plate') { ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(o.x, y0 + h, w / 2 + 1, 2.5, 0, 0, Math.PI * 2); ctx.fill(); } // 그림자
    if (o.kind === 'scribble') { // 연필 낙서 뭉치: 흑연 덩어리에 엉킨 선
      ctx.fillStyle = '#9ca3af'; ctx.beginPath(); ctx.ellipse(o.x, o.y - 3, w / 2, h / 2 + 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d1d5db'; ctx.beginPath(); ctx.ellipse(o.x - 3, o.y - 6, w / 3, h / 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#374151'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i < 7; i++) { const a = o.seed + i * 2.3; ctx[i ? 'lineTo' : 'moveTo'](Math.round(o.x + Math.cos(a) * w * 0.38) + 0.5, Math.round(o.y - 3 + Math.sin(a * 1.3) * h * 0.4) + 0.5); }
      ctx.stroke();
      px(Math.round(o.x + w / 2 - 4), y0 - 8, 2, 7, '#f59e0b'); px(Math.round(o.x + w / 2 - 4), y0 - 1, 2, 2, '#1f2937'); // 꽂힌 몽당연필
    } else if (o.kind === 'ink_bottle') { // 잉크병: 남색 병 · 흰 상표 · 코르크
      px(x0 + 1, y0 - 4, w - 2, h + 4, '#1e1b4b'); px(x0, y0 - 2, w, h + 1, '#1e1b4b');
      px(x0 + 2, y0 + 1, w - 4, 5, '#e0e7ff'); px(x0 + 3, y0 + 3, w - 6, 1, '#1e1b4b');
      px(x0 + 3, y0 - 8, w - 6, 4, '#312e81'); px(x0 + 3, y0 - 11, w - 6, 3, '#a16207');
      px(x0 + 2, y0 - 3, 1, 3, '#6366f1');
    } else if (o.kind === 'paint_bucket') { // 물감 양동이: 철통 · 손잡이 · 위에 물감
      px(x0, y0 - 4, w, h + 3, '#9ca3af'); px(x0, y0 - 4, 2, h + 3, '#d1d5db'); px(x0 + w - 2, y0 - 4, 2, h + 3, '#6b7280');
      px(x0, y0 - 6, w, 3, o.color); px(x0 + 1, y0 - 2, 3, 4, o.color);
      ctx.strokeStyle = '#4b5563'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(o.x, y0 - 5, w / 2 - 1, Math.PI, 0); ctx.stroke();
      px(x0, y0 + 2, w, 1, '#6b7280');
    } else if (o.kind === 'clip_plate') { // 클리핑 레이어 판: 바닥에서 살짝 뜬 반투명 판
      const lift = 6;
      ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x0, y0 + 2, w, h);
      ctx.fillStyle = 'rgba(196,181,253,0.55)'; ctx.fillRect(x0, y0 - lift, w, h + 2);
      ctx.strokeStyle = 'rgba(124,58,237,0.9)'; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 - lift + 0.5, w - 1, h + 1);
      px(x0 + 2, y0 - lift + 1, Math.max(1, Math.floor(w / 3)), 1, 'rgba(255,255,255,0.8)');
      px(x0 + 2, y0 - lift + 2, 3, 2, '#7c3aed'); // 클리핑 표시 갈고리
    } else if (o.kind === 'speech_bubble') { // 떠다니는 말풍선: 흰 몸 · 검은 테 · 꼬리 · 말줄임
      const by = y0 - 3; // 판정 상자와 거의 같은 자리(살짝 떠 있게)
      px(x0 + 2, by, w - 4, h, '#1c1917'); px(x0, by + 2, w, h - 4, '#1c1917');
      px(x0 + 2, by + 1, w - 4, h - 2, '#ffffff'); px(x0 + 1, by + 2, w - 2, h - 4, '#ffffff');
      const tx = o.vx >= 0 ? x0 + 8 : x0 + w - 12;
      px(tx, by + h - 1, 4, 2, '#ffffff'); px(tx + 1, by + h + 1, 2, 2, '#ffffff'); px(tx - 1, by + h - 1, 1, 3, '#1c1917'); px(tx + 4, by + h - 1, 1, 2, '#1c1917'); px(tx + 1, by + h + 3, 2, 1, '#1c1917');
      for (let i = 0; i < 3; i++) px(Math.round(o.x) - 7 + i * 6, by + Math.floor(h / 2) - 1, 2, 2, Math.floor(time * 3) % 3 >= i ? '#1c1917' : '#d6d3d1');
    }
    if (o.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x0 - 1, y0 - 12, w + 2, h + 13); }
  }

  function holeCfg() { return gimmick() === 'ink' ? C.ink : C.collapse; }
  function updateCollapse(dt) {
    for (let i = holes.length - 1; i >= 0; i--) {
      const h = holes[i];
      h.t -= dt;
      if (h.warn && h.t <= 0) {
        h.warn = false; h.t = h.cfg.hole_time;
        if (h.rise) { const pool = (WORLD.floors[Math.max(0, floor.index - 1)] || floor.theme).enemies; const k = spawnEnemy(pool[Math.floor(Math.random() * pool.length)], { x: h.x, y: h.y }); k.spawnT = 0.4; }
        SFX.hurt();
      } else if (!h.warn && h.t <= 0) holes.splice(i, 1);
      else if (!h.warn && player.flyT <= 0 && player.dashT <= 0 && Math.hypot(player.x - h.x, (player.y - h.y) * 1.6) < h.cfg.hole_radius) hurtPlayer(h.cfg.damage, '구멍');
    }
    if ((gimmick() !== 'collapse' && gimmick() !== 'ink') || room.type !== 'normal' || roomState.cleared || !enemies.length) return;
    const HC = holeCfg();
    run.collapseT += dt;
    if (run.collapseT < HC.period) return;
    run.collapseT = 0;
    for (let i = 0; i < HC.holes; i++) {
      const x = FLOOR.x0 + 20 + Math.random() * (FLOOR.x1 - FLOOR.x0 - 40), y = FLOOR.y0 + 20 + Math.random() * (FLOOR.y1 - FLOOR.y0 - 40);
      holes.push({ x, y, warn: true, t: HC.warn, rise: i < HC.rise_enemy, cfg: HC });
    }
    showMsg(HC.msg || '바닥이 흔들립니다', 0.8);
  }
  function drawHoles() {
    // 지우개 가루
    for (const d of roomState.dust || []) {
      ctx.fillStyle = C.eraser.color; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r / 1.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 6; i++) ctx.fillRect(Math.round(d.x + Math.cos(i * 2.1) * d.r * 0.6), Math.round(d.y + Math.sin(i * 1.7) * d.r * 0.35), 2, 1);
    }
    for (const h of holes) {
      const R = h.cfg.hole_radius;
      ctx.beginPath(); ctx.ellipse(h.x, h.y, R, R / 1.6, 0, 0, Math.PI * 2);
      if (h.warn) { ctx.strokeStyle = `rgba(250,204,21,${0.5 + 0.5 * Math.sin(time * 25)})`; ctx.lineWidth = 1; ctx.stroke(); }
      else { ctx.fillStyle = h.cfg.color || '#07060a'; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke(); }
    }
  }

  function stormCfg() { const g = gimmick(); return g === 'sandstorm' || g === 'blank' ? C[g] : null; }
  function stormLevel() {
    const S = stormCfg();
    if (!S) return 0;
    const ph = run.stormClock % S.period, start = S.period - S.duration;
    if (ph < start) return 0;
    return Math.min(1, (ph - start) / S.ramp, (S.period - ph) / S.ramp);
  }
  function updateStorm(dt) {
    if (!stormCfg()) return;
    run.stormClock += dt;
    const on = stormLevel() > 0;
    if (on && !run.stormOn) showMsg(stormCfg().msg || '모래 폭풍!', 1.0);
    run.stormOn = on;
  }
  function drawStorm() {
    const k = stormLevel();
    if (k <= 0) return;
    const S = stormCfg(), r = W + (S.radius_min - W) * k;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = S.color;
    ctx.beginPath();
    ctx.rect(RX - 4, RY - 4, RW + 8, RH + 8);
    ctx.arc(player.x, player.y - 8, r, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.fillStyle = gimmick() === 'blank' ? 'rgba(120,113,108,0.35)' : 'rgba(240,210,150,0.5)'; // 백지는 연필 자국
    for (let i = 0; i < 40; i++) {
      const x = RX + ((i * 53 + time * 160) % RW), y = RY + ((i * 37 + time * 25) % RH);
      ctx.fillRect(Math.round(x), Math.round(y), 5, 1);
    }
    ctx.restore();
  }

  // ---------- 링커 단말 HUD ----------
  // 화면 네 귀퉁이에 단말기 테두리 + LCD 창을 두고, 숫자·게이지는 캔버스, 한글은 DOM으로 그린다.
  const HUDC = C.hud;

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

  function playerCapacity(form) { return Core.dataCapacity(form || player.form, run.mods, C.capacity); }
  function bossCapacity(b) { return Math.round(b.def.capacity * (1 + floor.index * C.dungeon.boss_hp_per_floor)); }

  // 미니맵: 지금 방 진하게, 들어간 방 중간, 옆에 있다고 아는 방은 테두리만
  function drawMap(ox, oy, cw, ch, gap, big) {
    const map = floor.map;
    for (const r of map.rooms) {
      const st = floor.state[r.id];
      if (!st.known && !st.visited && !st.hinted) continue;
      const x = ox + r.x * (cw + gap), y = oy + r.y * (ch + gap);
      if (!st.known && !st.visited) { // 호기심(다온): 비밀 방 자리를 흐리게
        ctx.globalAlpha = 0.35 + 0.2 * Math.sin(time * 3);
        ctx.fillStyle = C.room_colors.secret; ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        ctx.globalAlpha = 1;
        continue;
      }
      if (r === room) {
        ctx.fillStyle = big ? '#ffffff' : HUDC.ink; ctx.fillRect(x, y, cw, ch);
      }
      else if (st.visited) { ctx.fillStyle = big ? '#9ca3af' : HUDC.ink_soft; ctx.fillRect(x, y, cw, ch); }
      else { ctx.strokeStyle = big ? '#6b7280' : HUDC.ink_soft; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1); }
      const c = C.room_colors[r.type];
      if (c) { ctx.fillStyle = c; ctx.fillRect(x + Math.floor(cw / 2) - 1, y + Math.floor(ch / 2) - 1, 3, 3); }
    }
    // 내 위치: 지금 방 칸 안에서 땍꾸가 있는 자리에 빨간 점(깜빡)
    const me = map.rooms.find(r => r === room);
    if (me && player) {
      const x = ox + me.x * (cw + gap), y = oy + me.y * (ch + gap), d = big ? 3 : 2;
      const fx = (player.x - FLOOR.x0) / (FLOOR.x1 - FLOOR.x0), fy = (player.y - FLOOR.y0) / (FLOOR.y1 - FLOOR.y0);
      const px = x + Math.round(Math.max(0, Math.min(1, fx)) * (cw - d)), py = y + Math.round(Math.max(0, Math.min(1, fy)) * (ch - d));
      ctx.fillStyle = '#0c0a09'; ctx.fillRect(px - 1, py - 1, d + 2, d + 2);
      ctx.fillStyle = Math.floor(performance.now() / 300) % 2 ? '#ef4444' : '#fca5a5'; ctx.fillRect(px, py, d, d);
    }
  }

  const BOSS_PANEL = { get x() { return Math.round(VP.x + (VP.w - 240) / 2); }, get y() { return VP.y + VP.h - 20; }, w: 240, h: 17 }; // 캔버스 아래쪽(화면 크기를 따라감)
  function drawBossBar() {
    const b = enemies.find(e => e.isBoss);
    if (!b || b.spawnT > 0) return;
    const p = BOSS_PANEL;
    ctx.fillStyle = 'rgba(10,12,18,0.6)'; ctx.fillRect(p.x, p.y, p.w, p.h);
    const x = p.x + 4, y = p.y + p.h - 6, w = p.w - 8;
    ctx.fillStyle = HUDC.bezel_lo; ctx.fillRect(x - 1, y - 1, w + 2, 7);
    ctx.fillStyle = '#374151'; ctx.fillRect(x, y, w, 4);
    ctx.fillStyle = ATTR[b.attr].color; ctx.fillRect(x, y, Math.round(w * Math.max(0, b.hp) / b.maxHp), 4);
    ctx.fillStyle = HUDC.accent; // 페이즈 칸
    for (let i = 1; i < b.def.phases.length; i++) ctx.fillRect(x + Math.round(w * b.def.phases[i].hp_from), y - 1, 1, 6);
  }

  function drawSegments(x, y, n, filled, segW, segH, gap, on, off) {
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i < filled ? on : off;
      ctx.fillRect(x + i * (segW + gap), y, segW, segH);
    }
  }

  function drawSkillSlot(x, y, key, ready, cdRatio, active, size) {
    const s = size || 22;
    ctx.fillStyle = HUDC.bezel_lo; ctx.fillRect(x - 1, y - 1, s + 2, s + 2);
    ctx.fillStyle = HUDC.lcd; ctx.fillRect(x, y, s, s);
    if (!ready) { ctx.fillStyle = 'rgba(29,59,51,0.45)'; ctx.fillRect(x, y, s, Math.round(s * cdRatio)); }
    if (ready || active) {
      const blink = active || Math.floor(time * 4) % 2;
      ctx.strokeStyle = blink ? HUDC.accent : HUDC.ink; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    }
    pixelText(key, x + 2, y + 2, HUDC.ink, 1);
  }

  // 클립 스튜디오풍 색
  const CSP = { bg: '#2b2b2b', panel: '#383838', row: '#414141', head: '#202020', line: '#141414', sel: '#3b6fb6', icon: '#e5e5e5', dim: '#7a7a7a' };
  function cspBox(x, y, w, h) {
    ctx.fillStyle = CSP.panel; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = CSP.head; ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = CSP.line; ctx.fillRect(x, y + 10, w, 1); ctx.strokeStyle = CSP.line; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  function drawToolIcon(kind, x, y, c) {
    ctx.fillStyle = c;
    const r = (a, b, w, h) => ctx.fillRect(x + a, y + b, w, h);
    if (kind === 'bubble') { r(1, 0, 8, 1); r(0, 1, 10, 5); r(1, 6, 8, 1); r(2, 7, 2, 2); r(1, 9, 1, 1); ctx.fillStyle = '#262626'; r(4, 2, 1, 2); r(4, 5, 1, 1); r(6, 2, 1, 2); r(6, 5, 1, 1); }
    else if (kind === 'frame') { r(0, 0, 10, 2); r(0, 8, 10, 2); r(0, 0, 2, 10); r(8, 0, 2, 10); r(4, 4, 2, 2); }
    else if (kind === 'eraser') { r(0, 3, 10, 5); ctx.fillStyle = '#262626'; r(4, 4, 1, 3); r(5, 4, 1, 3); ctx.fillStyle = c; r(1, 9, 1, 1); r(4, 9, 1, 1); r(7, 9, 1, 1); }
    else if (kind === 'stamp') { r(0, 0, 10, 1); r(0, 9, 10, 1); r(0, 0, 1, 10); r(9, 0, 1, 10); r(2, 2, 2, 6); r(6, 2, 2, 6); r(3, 4, 4, 2); }
    else if (kind === 'pen') { for (let i = 0; i < 7; i++) r(1 + i, 8 - i, 2, 1); r(0, 9, 1, 1); r(7, 0, 3, 2); }
    else if (kind === 'bucket') { r(2, 3, 7, 6); r(3, 1, 5, 1); r(2, 1, 1, 2); r(8, 1, 1, 2); r(9, 5, 1, 3); }
    else if (kind === 'brush') { r(7, 0, 3, 3); for (let i = 0; i < 4; i++) r(4 + i - 1, 6 - i, 2, 1); r(0, 6, 4, 2); r(1, 8, 3, 1); r(0, 9, 2, 1); }
    else if (kind === 'dash') { for (let i = 0; i < 4; i++) { r(i, i + 1, 2, 1); r(i, 8 - i, 2, 1); r(i + 4, i + 1, 2, 1); r(i + 4, 8 - i, 2, 1); } }
    else if (kind === 'bolt') { r(5, 0, 3, 2); r(4, 2, 3, 2); r(2, 4, 6, 2); r(4, 6, 2, 2); r(3, 8, 2, 2); }
  }
  function drawTool(x, y, t) {
    const s = 20;
    ctx.fillStyle = t.active ? CSP.sel : CSP.row; ctx.fillRect(x, y, s, s);
    if (!t.ready) { ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x, y, s, Math.round(s * Math.min(1, t.cd))); }
    ctx.strokeStyle = t.ready && !t.active ? '#5b5b5b' : CSP.line; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    drawToolIcon(t.icon, x + 5, y + 3, t.ready ? CSP.icon : CSP.dim);
    pixelText(t.key, x + s - 2, y + s - 7, t.ready ? '#fde047' : CSP.dim, 1, 'right');
  }

  // 궁극기 · 몰입 컷인: 만화 집중선 띠가 캔버스를 가로지른다
  function drawCutIn() {
    const T0 = 0.9, k = cutIn.t, e = T0 - k, cy = VP.y + Math.round(VP.h * 0.4);
    ctx.save();
    ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    ctx.globalAlpha = Math.min(1, k * 5);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(VP.x, cy - 26, VP.w, 52);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.moveTo(VP.x, cy - 16); ctx.lineTo(VP.x + VP.w, cy - 24); ctx.lineTo(VP.x + VP.w, cy + 14); ctx.lineTo(VP.x, cy + 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 16; i++) ctx.fillRect(VP.x + ((i * 61 + e * 1100) % VP.w), cy - 18 + (i * 7) % 36, 14 + (i % 3) * 6, 1);
    const slide = Math.max(0, 1 - e * 6) * 80;
    const ava = sprite(PARTNER.avatar);
    const am = AVATAR_SHEET[PARTNER.avatar], ac = am ? am.cell : 40;
    if (ava) ctx.drawImage(ava, 0, avatarRow(PARTNER.avatar, 'idle', 0, 'angry') * ac, ac, ac, VP.x + 20 - slide, cy - 34, 80, 80);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 9px sans-serif'; ctx.fillStyle = '#fde047'; ctx.fillText(cutIn.title, VP.x + 110 + slide, cy - 10);
    ctx.font = 'bold 18px sans-serif'; ctx.fillStyle = '#000'; ctx.fillText(cutIn.text, VP.x + 111 + slide, cy + 6);
    ctx.fillStyle = '#fff'; ctx.fillText(cutIn.text, VP.x + 110 + slide, cy + 5);
    ctx.restore();
  }

  function drawHud() {
    const p = player, mh = maxHp();
    // 캔버스 바깥 작업 화면
    ctx.fillStyle = CSP.bg;
    ctx.fillRect(0, 0, W, UI.top); ctx.fillRect(0, H - UI.bottom, W, UI.bottom);
    ctx.fillRect(0, 0, UI.left, H); ctx.fillRect(W - UI.right, 0, UI.right, H);
    ctx.fillStyle = CSP.line;
    ctx.fillRect(0, UI.top - 1, W, 1); ctx.fillRect(0, H - UI.bottom, W, 1);
    ctx.fillRect(UI.left - 1, UI.top, 1, VP.h); ctx.fillRect(W - UI.right, UI.top, 1, VP.h);
    // 왼쪽 도구 팔레트
    const mvS = C.move_skills.dash;
    const full = p.bond >= C.bond.max && p.tempT <= 0;
    const tools = [
      { icon: 'bubble', key: 'Q', ready: p.meleeCd <= 0, cd: p.meleeCd / C.shout.cooldown, active: p.shoutT > 0 || bubbles.length > 0 },
      { icon: 'frame', key: 'SH', ready: !(p.guardBreak > 0), cd: 1 - (p.guardHp == null ? 1 : p.guardHp / C.guard.max), active: !!p.guarding },
      { icon: 'bucket', key: 'F', ready: !(p.lobCd > 0), cd: (p.lobCd || 0) / C.lob.cooldown, active: false },
      { icon: 'dash', key: 'SP', ready: p.moveCd <= 0, cd: p.moveCd / (mvS.cooldown * run.mods.move_cd), active: p.dashT > 0 },
      { icon: 'stamp', key: 'E', ready: p.specialCd <= 0, cd: Math.min(1, p.specialCd / (p.form.special.cooldown * run.mods.special_cd)), active: p.vapeT > 0 },
      { icon: 'bolt', key: '', ready: full, cd: 1 - Math.min(1, p.bond / C.bond.max), active: p.tempT > 0 }
    ];
    tools.forEach((t, i) => drawTool(3, UI.top + 4 + i * 21, t));
    // 도구 1 · 2 · 3: 펜 · 지우개 · 붓 (지금 든 도구는 밝게)
    const sy0 = UI.top + 4 + tools.length * 21 + 5;
    ctx.fillStyle = CSP.line; ctx.fillRect(3, sy0 - 3, 20, 1);
    C.tools.forEach((tl, i) => { const cd = tl.id === 'brush' ? (p.brushCd || 0) / C.brush.cooldown : 0; drawTool(3, sy0 + i * 21, { icon: tl.id, key: String(i + 1), ready: cd <= 0, cd, active: (p.tool || 0) === i }); });
    // 오른쪽: 내비게이터(지도)
    const rx = W - UI.right + 3, rw = UI.right - 6;
    cspBox(rx, UI.top + 3, rw, 70);
    const g = floor.map, cell = Math.min(14, Math.floor((rw - 6) / g.grid_w), Math.floor(56 / g.grid_h / 0.65));
    const cw = cell - 2, ch = Math.max(2, Math.round(cell * 0.65) - 2);
    const mw = g.grid_w * (cw + 2), mhh = g.grid_h * (ch + 2);
    ctx.fillStyle = '#262626'; ctx.fillRect(rx + 2, UI.top + 15, rw - 4, 56);
    drawMap(rx + Math.round((rw - mw) / 2) + 1, UI.top + 15 + Math.max(0, Math.round((56 - mhh) / 2)), cw, ch, 2, true);
    // 레이어 패널: 땍꾸 · 몰입 · 재료 · 아이템
    const ly = UI.top + 77;
    cspBox(rx, ly, rw, 70);
    for (let i = 0; i < 4; i++) {
      const y = ly + 11 + i * 14.5 | 0;
      ctx.fillStyle = i === 0 ? CSP.sel : CSP.row; ctx.fillRect(rx + 1, y, rw - 2, 14);
      ctx.fillStyle = CSP.line; ctx.fillRect(rx + 1, y + 14, rw - 2, 1);
      ctx.fillStyle = CSP.icon; ctx.fillRect(rx + 3, y + 6, 3, 2); ctx.fillRect(rx + 4, y + 5, 1, 4); // 눈 아이콘
      ctx.fillStyle = '#f5f5f5'; ctx.fillRect(rx + 9, y + 2, 11, 11); // 썸네일
    }
    const ava = sprite(PARTNER.avatar);
    if (ava) { const k = (AVATAR_SHEET[PARTNER.avatar] || { cell: 40 }).cell / 40; ctx.drawImage(ava, 8 * k, 2 * k, 24 * k, 24 * k, rx + 9, ly + 13, 11, 11); }
    for (let i = 0; i < Math.ceil(mh); i++) { // HP 칸
      const x = rx + 23 + i * 8, y = ly + 19;
      const cap = Math.min(1, mh - i), fill = Math.max(0, Math.min(cap, p.hp - i));
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, Math.round(6 * cap), 4);
      ctx.fillStyle = '#f87171'; ctx.fillRect(x + 2, y + 2, Math.max(0, Math.round((6 * cap - 3) * (fill / cap || 0))), 1);
    }
    const syncRatio = p.tempT > 0 ? p.tempT / C.bond.temp_duration : p.bond / C.bond.max;
    ctx.fillStyle = '#f9a8d4'; ctx.fillRect(rx + 11, ly + 34, 7, 7);
    drawSegments(rx + 23, ly + 34, 10, Math.round(syncRatio * 10), 7, 3, 1, full && Math.floor(time * 6) % 2 ? '#fde047' : '#f9a8d4', '#262626');
    ctx.fillStyle = '#facc15'; ctx.fillRect(rx + 12, ly + 48, 5, 5);
    ctx.fillStyle = '#a78bfa'; ctx.fillRect(rx + 12, ly + 62, 5, 5);
    // 강좌 패널
    const ty = ly + 74;
    drawChat(rx, ty, rw, H - UI.bottom - ty - 3); // 실시간 채팅(대사 · 강좌)
    if (tut && !talk) { // 튜토리얼 말상자(대사 중에는 숨김): 캔버스 위쪽
      const ty0 = VP.y + TUT_Y;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(VP.x + 9, ty0 + 2, VP.w - 16, 18);
      ctx.fillStyle = tut.okT > 0 ? '#dcfce7' : '#fffbeb'; ctx.fillRect(VP.x + 7, ty0, VP.w - 16, 18);
      ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 1; ctx.strokeRect(VP.x + 7.5, ty0 + 0.5, VP.w - 17, 17);
      ctx.fillStyle = '#d6d3d1'; ctx.fillRect(VP.x + 8, ty0 + 16, Math.round((VP.w - 18) * (tut.i + (tut.okT > 0 ? 1 : 0)) / TUT.length), 1);
    }
    drawLiveHud();
    if (cutIn) drawCutIn();
    drawBossBar();
  }
  const TUT_Y = 30; // 튜토리얼 말상자: LIVE 배지 · 하트 줄 아래
  // 게임 화면 왼쪽 위: LIVE 배지(점 깜빡) · 시청자 수 / 오른쪽 위: 체력 하트
  const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
  function drawHeart(x, y, z, fill, blink) { // fill 0~1: 왼쪽부터 채운다(반 칸 = 0.5)
    const fx = Math.round(7 * fill);
    ctx.fillStyle = '#0c0a09';
    HEART.forEach((row, j) => { for (let k = 0; k < 7; k++) if (row[k] === 'X') ctx.fillRect(x + k * z - 1, y + j * z - 1, z + 2, z + 2); });
    HEART.forEach((row, j) => { for (let k = 0; k < 7; k++) if (row[k] === 'X') {
      ctx.fillStyle = k < fx ? (blink ? '#fca5a5' : '#ef4444') : '#44403c';
      ctx.fillRect(x + k * z, y + j * z, z, z);
    } });
    if (fx >= 2) { ctx.fillStyle = '#fecaca'; ctx.fillRect(x + z, y + z, z, z); } // 반짝이
  }
  function drawLiveHud() {
    if (mode !== 'run' || !player) return;
    const fx = talkFx();
    if (fx !== 'live' && fx !== 'suck') { // 방송 연출 중에는 그쪽 배지가 대신 그려진다
      const bx = VP.x + 8, by = VP.y + 8, lw = pxWidth('LIVE', true) + 16;
      ctx.fillStyle = PX.selLine; ctx.fillRect(bx, by, lw, 15);
      if (Math.floor(time * 2) % 2 === 0) { ctx.fillStyle = PX.white; ctx.fillRect(bx + 4, by + 6, 4, 3); ctx.fillRect(bx + 5, by + 5, 2, 5); }
      pxText('LIVE', bx + 11, by + 1, PX.white, true);
      const v = `시청 ${viewerCount(time)}명`, vw = pxWidth(v) + 8;
      ctx.fillStyle = 'rgba(12,10,9,0.8)'; ctx.fillRect(bx + lw + 2, by, vw, 15);
      pxText(v, bx + lw + 6, by + 1, PX.white);
    }
    const mh = maxHp(), n = Math.ceil(mh - 1e-6), z = 3, gap = 4, hw = 7 * z;
    const low = player.hp <= 1 && player.hp > 0 && Math.floor(time * 4) % 2 === 0;
    for (let i = 0; i < n; i++) {
      const x = VP.x + VP.w - 10 - (n - i) * (hw + gap) + gap, y = VP.y + 7;
      drawHeart(x, y, z, Math.max(0, Math.min(1, player.hp - i)) / Math.min(1, mh - i) * Math.min(1, mh - i), low);
    }
  }

  // Tab: 큰 지도
  function drawBigMap() {
    const g = floor.map, cw = 22, ch = 14, gap = 3;
    const w = g.grid_w * (cw + gap), h = g.grid_h * (ch + gap);
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0, 0, W, H);
    drawMap(Math.round((W - w) / 2) + 50, Math.round((H - h) / 2), cw, ch, gap, true);
  }

  // 원소 상성 한 줄: 강한 상대 · 약한 상대
  function elemLine(el) {
    const st = D.element_chart.strong, lab = x => C.elements[x].label;
    const strong = (st[el] || []).map(lab), weak = Object.keys(st).filter(k => st[k].includes(el)).map(lab);
    return `<span class="dim">강함 ${strong.join(' · ') || '없음'} / 약함 ${weak.join(' · ') || '없음'}</span>`;
  }
  function attrBadge(attr) {
    const a = ATTR[attr];
    return `<span class="badge" style="background:${a.color}">${a.label}</span>`;
  }

  function slotText() {
    const parts = [];
    const mod = run.items.find(id => ITEM[id].type === 'module');
    if (mod) parts.push(ITEM[mod].name);
    if (run.cartT > 0) parts.push(`${MON[run.cartForm].name} ${run.cartT.toFixed(0)}초`);
    for (const b of run.buffs) parts.push(`${b.name || (ITEM[b.id] && ITEM[b.id].name) || '버프'} ${Math.ceil(b.t)}초`); // 룰렛 버프는 아이템이 아니다
    if (run.fusion) parts.push(`융합 ${MON[run.fusion].name}`);
    if (syncReady()) parts.push('합체 가능');
    return parts.length ? ' · ' + parts.join(' · ') : '';
  }
  // 마우스를 올리면 뜨는 설명: 바닥 · 받침대 · 상점 아이템, 왼쪽 도구 1 · 2 · 3, 레이어 패널의 아이템 줄
  const tipText = (name, desc) => `<b>${name}</b><br><span class="dim">${desc}</span>`;
  function hoverTip() {
    if (mode !== 'run' || talk || !player || player.dead) return null;
    const mx = mouse.sx, my = mouse.sy;
    if (mouse.on && room) {
      const w = mouseWorld(), R = C.item_tip_radius;
      const near = (x, y) => Math.hypot(w.x - x, w.y - y) < R;
      const ped = roomState.pedestal;
      if (ped && near(FCX, pedestalY() - 10)) return tipText(ITEM[ped.item].name, ITEM[ped.item].desc);
      for (const sl of roomState.shop || []) if (sl.kind === 'item' && near(sl.x, FCY - 10))
        return tipText(ITEM[sl.item].name, ITEM[sl.item].desc) + `<br><span class="dim">${sl.cur === 'hp' ? `체력 ${sl.price}` : `${sl.price}B`}</span>`;
      for (const it of roomState.pickups) if (it.kind === 'item' && it.item && near(it.x, it.y - 2)) return tipText(ITEM[it.item].name, ITEM[it.item].desc);
      return null;
    }
    const sy0 = UI.top + 4 + 6 * 21 + 5; // 도구 1 · 2 · 3 칸(drawHud와 같은 자리: 위 도구 6칸 아래)
    if (mx >= 3 && mx < 23) for (let i = 0; i < C.tools.length; i++) if (my >= sy0 + i * 21 && my < sy0 + i * 21 + 20) return tipText(`${i + 1} ${C.tools[i].label}`, C.tools[i].desc);
    const rx = W - UI.right + 3, rw = UI.right - 6, iy = (UI.top + 77 + 11 + 3 * 14.5) | 0;
    if (mx >= rx && mx < rx + rw && my >= iy && my < iy + 14)
      return run.items.length ? run.items.map(id => tipText(ITEM[id].name, ITEM[id].desc)).join('<br>') : tipText('아이템', '아직 없음');
    return null;
  }
  function updateInfo() {
    const p = player, f = p.form;
    const state = p.tempT > 0 ? `몰입 ${p.tempT.toFixed(1)}초`
      : p.exhaustT > 0 ? `지침 ${p.exhaustT.toFixed(1)}초`
      : p.bond >= C.bond.max ? '몰입 직전' : '작업 중';
    const boss = enemies.find(e => e.isBoss && e.spawnT <= 0), tip = hoverTip();
    const rx = W - UI.right + 3, rw = UI.right - 6, ly = UI.top + 77, ty = ly + 74;
    const rows = [
      { l: 4, t: 2.5, s: '파일　편집　페이지 관리　레이어　선택 범위　필터　창　도움말', c: 'tiny menu' },
      { l: 236, t: 2.5, s: `<b>${stageTitle()}.clip</b> <span class="ttl">(${VIEW.z * 100}%)</span>`, c: 'tiny' },
      { r: 4, t: 2.5, s: deadlineText() || '', c: 'tiny' },
      { l: 4, t: H - UI.bottom + 2.5, s: `${VIEW.z * 100}%`, c: 'tiny ttl' },
      { l: rx + 3, t: UI.top + 4, s: '내비게이터', c: 'tiny ttl' },
      { l: rx + 3, t: ly + 1, s: '레이어', c: 'tiny ttl' },
      { l: rx + 23, t: ly + 11.5, s: `<b>${PARTNER.child}</b> <span class="ttl">${state}</span>`, c: 'tiny' },
      { l: rx + 23, t: ly + 26, s: '몰입', c: 'tiny ttl' },
      { l: rx + 23, t: ly + 41, s: `BIT ${run.bits} · KEY ${run.keys}`, c: 'tiny' },
      { l: rx + 23, t: ly + 55.5, s: `아이템 ${run.items.length}${slotText()}`, c: 'tiny' },
      { l: VP.x + 11, t: VP.y + 7.5, s: tut && !talk ? `<span class="tipn">튜토리얼 ${tut.i + 1}/${TUT.length}</span>땍꾸: ${TUT[tut.i].text}${tut.okT > 0 ? ' ✔' : ''}` : '', c: 'small tip' },
      tip && (mouse.sx > W / 2 ? { r: W - mouse.sx + 6, t: Math.min(mouse.sy + 8, H - 40), s: tip, c: 'tiny hov' } : { l: mouse.sx + 8, t: Math.min(mouse.sy + 8, H - 40), s: tip, c: 'tiny hov' }),
      { l: BOSS_PANEL.x + 4, t: BOSS_PANEL.y + 1, s: boss ? `${boss.name || boss.def.name} ${attrBadge(boss.attr)} ${elemBadge(boss.el)}` : '', c: 'tiny' }
    ];
    const html = rows.filter(r => r && r.s).map(r =>
      `<div class="row ${r.c || ''}" style="${r.r != null ? `right:${r.r * K}px` : `left:${r.l * K}px`};top:${r.t * K}px${r.w ? `;width:${r.w * K}px` : ''}">${r.s}</div>`).join('');
    if (html !== infoEl._last) { infoEl.innerHTML = html; infoEl._last = html; }
  }

  // 형태의 기술 이름 목록 (Tab 창 · 도감)
  function skillLines(f) {
    const next = PARTNER_OF[f.id] ? Core.Evolution.nextForm(PARTNER_OF[f.id], player && player.route || 'normal', f.id) : null;
    const N = Object.assign({}, f.attacks, PARTNER && PARTNER.skill_names || {});
    return `원거리 (방향키) <b>${N.shot}</b> <span class="dim">${C.shot_labels[f.shot]}</span><br>
      Q <b>${N.melee}</b> <span class="dim">"악!" 말풍선이 날아가 적을 밀치고 적 탄을 터뜨림</span><br>
      Shift <b>${N.guard || '컷 칸 막기'}</b> <span class="dim">꾹 누르는 동안 컷 칸 안에서 탄 · 몸 닿기를 ${C.guard.max}번 막음</span><br>
      Space <b>${N.move || C.move_skills.dash.label}</b> <span class="dim">미끄러지며 지나가는 길의 적 탄을 지움</span><br>
      E <b>${N.special || '전자담배의 호흡!'}</b> <span class="dim">안개가 깔리고 ${C.vape.time}초 동안 나만 빼고 모두 ${C.vape.slow * 100}% 속도 · 쿨타임 ${f.special.cooldown}초</span><br>
      F <b>${N.lob}</b> <span class="dim">커서 쪽으로 던짐 · 맞은 적은 ${C.lob.stun}초 정지(보스 ${C.lob.boss_stun}초) · 숨은 적을 끌어냄</span><br>
      1 · 2 · 3 <b>아이템 칸</b> <span class="dim">주운 소모품을 숫자 키로 씀</span>`;
  }

  // Tab 창 아이템 줄 앞 아이콘(시트를 2배로 잘라 보인다)
  function iconHtml(id) {
    const i = ICON_AT[id];
    if (i == null) return '';
    const c = 1.5, rows = Math.ceil(ICONS.order.length / ICONS.cols); // 글자 크기에 맞춘 em 단위
    return `<span style="display:inline-block;width:${c}em;height:${c}em;vertical-align:middle;margin-right:0.3em;image-rendering:pixelated;` +
      `background:url('${ICONS.sheet}') -${(i % ICONS.cols) * c}em -${Math.floor(i / ICONS.cols) * c}em / ${ICONS.cols * c}em ${rows * c}em no-repeat"></span>`;
  }
  // Tab: 형태 정보 · 아이템 · 소스 코드
  function updatePanel(show) {
    if (!show) { if (panelEl.style.display !== 'none') panelEl.style.display = 'none'; return; }
    const f = player.form;
    const st = k => Math.round(f.stats[k] * (run.mods[k] || 1));
    const items = run.items.map(id => `${iconHtml(id)}${ITEM[id].name} <span class="dim">${ITEM[id].desc}</span>`).join('<br>') || '없음';
    const codes = Object.keys(C.code_families).map(k =>
      `${C.code_families[k]} ${run.codes[k] || 0} <span class="dim">(저장 ${save.codes[k] || 0})</span>`).join(' · ');
    const html = `<div class="ptitle">형태 정보</div>
      <b>${f.name}</b><br>
      단계 ${C.stage_labels[f.stage]} · 속성 ${attrBadge(f.attribute)} · 원소 ${elemBadge(playerElement())}${run.mods.element ? ' <span class="dim">(칩)</span>' : ''}<br>
      ${elemLine(playerElement())}<br>

      공격 ${st('attack')} · 연사 ${st('fire_rate')} · 이동 ${st('speed')} · 사거리 ${st('range')}<br>
      용량 <b>${playerCapacity()}${C.capacity.unit}</b> <span class="dim">(강함을 한 숫자로 본 값)</span>
      <div class="ptitle">기술</div>${skillLines(f)}
      <div class="ptitle">아이템</div>${items}
      <div class="ptitle">소스 코드 · 비트 ${run.bits} · 열쇠 ${run.keys}</div>${codes}
      <div class="dim">시드 ${run.seed}</div>`;
    if (panelEl._last !== html) { panelEl.innerHTML = html; panelEl._last = html; }
    panelEl.style.display = 'block';
  }

  // ---------- 캐시 섬 거점 · 타이틀 · 결과 ----------
  const HUB_MAIN_ALL = [
    { id: 'continue', label: '이어하기', sub: () => `${checkpointLabel()}부터 (Ctrl+S로 저장한 곳)` },
    { id: 'go', label: '원정 떠나기', sub: () => {
      const sp = setupPick();
      return `${sp.partner.child} / ${sp.world.name} / ${sp.diff.label}`;
    } },
    { id: 'upgrade', label: '영구 강화', sub: () => `기록 조각 ${save.fragments}` },
    { id: 'dex', label: '도감', sub: () => `소스 코드 · 형태 · 적` },
    { id: 'options', label: '설정', sub: () => '적 탄 속도 · 피격 판정 · 자동 사격' },
    { id: 'wipe', label: '기록 지우기', sub: () => '저장을 처음으로' }
  ];
  function hubMain() { return HUB_MAIN_ALL.filter(m => m.id !== 'continue' || checkpointLabel()); }
  // 원정 준비: 열린 파트너 · 월드 · 난이도 중에서 고른다 (save.last에 남긴다)
  // 고를 수 있는 것: 땍꾸 팬게임에 맞는 파트너(땍꾸)와 월드(원고 · 땍꾸 아이템 세트)만. 나머지 옛 데이터는 고르는 목록에서 뺀다
  const FAN_PARTNERS = D.partners.filter(p => p.child === '땍꾸');
  const FAN_WORLDS = D.worlds.filter(w => w.item_set === 'ttaekku');
  function setupLists() {
    return {
      partners: FAN_PARTNERS.filter(p => Core.Meta.isUnlocked(save, p.unlock)),
      worlds: FAN_WORLDS.filter(w => Core.Meta.isUnlocked(save, w.unlock)),
      diffs: Object.keys(C.difficulty).filter(id => Core.Meta.difficultyUnlocked(save, C.difficulty[id]))
    };
  }
  function setupPick() {
    const L = setupLists(), last = save.last;
    const partner = L.partners.find(p => p.id === last.partner) || L.partners[0];
    const world = L.worlds.find(w => w.id === last.world) || L.worlds[0];
    const diffId = L.diffs.includes(last.difficulty) ? last.difficulty : 'normal';
    return { partner, world, diffId, diff: C.difficulty[diffId] };
  }
  function cycleSetup(row, step) {
    const L = setupLists(), sp = setupPick();
    const turn = (list, cur) => list[(list.indexOf(cur) + step + list.length) % list.length];
    if (row === 0) save.last.partner = turn(L.partners, sp.partner).id;
    if (row === 1) save.last.world = turn(L.worlds, sp.world).id;
    if (row === 2) save.last.difficulty = turn(L.diffs, sp.diffId);
    PARTNER = setupPick().partner;
    writeSave();
  }
  const OPTION_IDS = Object.keys(C.options);
  function unlockText(u) {
    if (u.world_clear != null) return `${D.worlds[u.world_clear].name} 클리어`;
    if (u.world_enter != null) return `${D.worlds[u.world_enter].name} 첫 진입`;
    const ev = EVENTS.find(e => e.once_flag === u.flag);
    return ev ? `${D.worlds[ev.worlds[0]].name} · ${ev.name}` : '?';
  }

  function goHub() {
    mode = 'hub';
    hub = { page: 'main', sel: 0, wipeArm: false, line: '' };
    PARTNER = setupPick().partner;
    infoEl.innerHTML = ''; infoEl._last = null;
    panelEl.style.display = 'none'; evoEl.style.display = 'none';
    msgEl.textContent = ''; msgT = 0;
    renderHub();
  }
  // ---------- 도트 UI (작업실 · 도감) ----------
  // 화면 글자를 웹 글꼴 대신 도트 글자판(tools/make_font.py, 굴림 12px 1비트)으로 캔버스에 그린다.
  // 내용은 예전 HTML 조각을 그대로 받아(제목 ptitle · 줄 opt/sel · 흐림 dim · 굵게 b · 큰 글 big · 두 단 cols · 배지 badge)
  // 같은 뜻으로 도트 창에 놓는다. 색은 정해진 몇 가지 단색만(반투명 없음).
  const PXF = D.font, PXF_AT = {};
  if (PXF) for (let i = 0; i < PXF.chars.length; i++) PXF_AT[PXF.chars[i]] = i;
  const fontTint = {};
  function fontSheet(color) {
    const base = sprite(PXF.src);
    if (!base) return null;
    let c = fontTint[color];
    if (!c) {
      c = fontTint[color] = document.createElement('canvas');
      c.width = base.width; c.height = base.height;
      const g = c.getContext('2d');
      g.drawImage(base, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    }
    return c;
  }
  function pxAdv(ch) { const i = PXF_AT[ch]; return i == null ? PXF.cw - 1 : PXF.adv[i]; }
  // 보스 등장: 판이 붉게 깜빡이고(0.3초마다 켜고 끔) 가운데 위아래로 WARNING 띠. 흰 글자 · 검은 테두리, 2배 크기
  function drawWarning() {
    if (warnT <= 0 || mode !== 'run') return;
    const on = Math.floor(warnT / 0.3) % 2 === 0;
    ctx.save(); ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    if (on) { ctx.fillStyle = 'rgba(220,38,38,0.28)'; ctx.fillRect(VP.x, VP.y, VP.w, VP.h); }
    const z = 2, txt = 'WARNING  WARNING', tw = pxWidth(txt, true) * z, cy = Math.round(VP.y + VP.h / 2 - 40);
    for (const yy of [cy - 14, cy + PXF.line * z + 6]) { ctx.fillStyle = on ? '#dc2626' : '#7f1d1d'; ctx.fillRect(VP.x, yy, VP.w, 4); }
    ctx.fillStyle = 'rgba(17,24,39,0.82)'; ctx.fillRect(VP.x, cy - 10, VP.w, PXF.line * z + 16);
    const x0 = Math.round(VP.x + (VP.w - tw) / 2);
    pxText(txt, x0, cy, on ? '#fef2f2' : '#f87171', true, z);
    ctx.restore();
  }
  function pxWidth(str, bold) { let w = 0; for (const ch of str) w += pxAdv(ch); return w + (bold && str ? 1 : 0); }
  function pxText(str, x, y, color, bold, scale) {
    const sh = fontSheet(color), z = scale || 1;
    if (!sh) return;
    for (const ch of str) {
      const i = PXF_AT[ch] != null ? PXF_AT[ch] : PXF_AT['?'];
      const sx = (i % PXF.cols) * PXF.cw, sy = Math.floor(i / PXF.cols) * PXF.ch;
      for (let b = 0; b <= (bold ? 1 : 0); b++) ctx.drawImage(sh, sx, sy, PXF.cw, PXF.ch, x + b * z, y, PXF.cw * z, PXF.ch * z);
      x += pxAdv(ch) * z;
    }
  }
  const PX = { ink: '#1c1917', dim: '#78716c', red: '#b91c1c', paper: '#fafaf9', bar: '#e7e5e4', line: '#0c0a09',
    shadow: '#2a2522', sel: '#fde0dc', selLine: '#dc2626', white: '#ffffff' };
  const docCache = {};
  function parseDoc(html) {
    if (!docCache[html]) {
      const keys = Object.keys(docCache); if (keys.length > 40) delete docCache[keys[0]];
      docCache[html] = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstChild;
    }
    return docCache[html];
  }
  // HTML 조각 → 그리기 목록(글자 · 네모). 단어(띄어쓰기) 단위로 줄을 바꾸고, 너무 긴 단어는 글자 단위로 자른다.
  function layoutDoc(root, x0, y0, w) {
    const ops = [];
    let x = x0, y = y0, lineH = PXF.line, lineStart = true;
    const newline = () => { if (!lineStart) { y += lineH; } x = x0 + indent; lineStart = true; lineH = PXF.line; };
    let indent = 0;
    function word(str, st) {
      const z = st.big ? 2 : 1, ww = pxWidth(str, st.bold) * z;
      if (!lineStart && x + ww > x0 + w) { y += lineH; x = x0 + indent; lineStart = true; lineH = PXF.line; if (str === ' ') return; }
      if (ww > w - indent) { for (const ch of str) word(ch, st); return; }
      ops.push({ t: str, x, y, c: st.color, b: st.bold, z });
      x += ww; lineStart = false; lineH = Math.max(lineH, PXF.line * z);
    }
    function text(str, st) {
      for (const part of str.replace(/\s+/g, ' ').split(/( )/)) if (part) {
        if (part === ' ' && lineStart) continue;
        word(part, st);
      }
    }
    function walk(node, st) {
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { text(n.textContent, st); continue; }
        if (n.nodeType !== 1) continue;
        const cl = n.classList, tag = n.tagName;
        if (tag === 'BR') { newline(); continue; }
        if (cl.contains('cols')) { // 두 단: 왼쪽 목록 34% · 오른쪽 자세히
          newline();
          const kids = [...n.children], lw = Math.floor(w * 0.34);
          const a = layoutDoc(kids[0], x0, y, lw - 8), b = layoutDoc(kids[1] || kids[0], x0 + lw, y, w - lw);
          ops.push(...a.ops, ...b.ops); y = Math.max(a.y, b.y); x = x0; lineStart = true;
          continue;
        }
        const s2 = Object.assign({}, st);
        if (tag === 'B') { s2.bold = true; if (st.color === PX.dim) s2.color = PX.ink; }
        if (cl.contains('dim') || cl.contains('tag')) s2.color = PX.dim;
        if (cl.contains('red')) s2.color = PX.red;
        if (cl.contains('blue')) s2.color = '#1d4ed8';
        if (cl.contains('gold')) s2.color = '#a16207';
        if (cl.contains('big')) { s2.big = true; s2.bold = true; }
        if (cl.contains('ptitle')) { s2.color = PX.red; s2.bold = true; }
        if (cl.contains('foot')) s2.color = st.color;
        const pc = /\bpc(\d)\b/.exec(n.className); if (pc) s2.color = NICK_COLORS[+pc[1]]; // 시청자 이름: 옅은 색
        if (cl.contains('shield')) { // 매니저 방패 배지(파란 방패 · 밝은 테두리)
          const sx = x + 2, sy = y + 1, S = ['XXXXXXXXX', 'XXXXXXXXX', 'XXXXXXXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'];
          S.forEach((row, j) => { for (let k = 0; k < 9; k++) if (row[k] === 'X') ops.push({ r: [sx + k, sy + j, 1, 1], c: (j > 0 && j < 5 && k > 0 && k < 4) ? '#bfdbfe' : '#3b82f6' }); });
          x += 13; lineStart = false; continue;
        }
        if (cl.contains('badge')) { // 속성 · 원소 배지: 단색 네모에 흰 글자
          const str = n.textContent, bw = pxWidth(str, true) + 6;
          if (!lineStart && x + bw > x0 + w) newline();
          ops.push({ r: [x, y + 1, bw, PXF.line - 1], c: n.style.background || PX.dim });
          ops.push({ t: str, x: x + 3, y, c: PX.white, b: true, z: 1 });
          x += bw + 2; lineStart = false; continue;
        }
        const block = tag === 'DIV' || (cl.contains('dim') && node.classList && node.classList.contains('opt'));
        if (!block) { walk(n, s2); continue; }
        newline();
        if (cl.contains('ptitle') && y > y0) y += 4;
        if (cl.contains('foot')) y += 6;
        if (cl.contains('opt')) y += 1;
        const at = ops.length, top = y, ind0 = indent;
        if (cl.contains('opt')) { indent = ind0 + 10; x = x0 + indent; }
        if (cl.contains('dim') && node.classList.contains('opt')) { indent = ind0 + 10; x = x0 + indent; }
        walk(n, s2);
        newline();
        if (cl.contains('talk')) y = Math.max(y, top + PXF.line * 4);
        if (cl.contains('ptitle')) { ops.push({ r: [x0, y, w, 1], c: PX.ink }); y += 3; }
        if (cl.contains('opt')) {
          y += 1;
          if (cl.contains('sel')) { // 고른 줄: 옅은 빨강 단색 + 빨간 1px 테 + ▶
            ops.splice(at, 0, { r: [x0, top - 1, w, y - top + 1], c: PX.selLine }, { r: [x0 + 1, top, w - 2, y - top - 1], c: PX.sel });
            for (let k = 0; k < 4; k++) ops.push({ r: [x0 + 3 + k, top + 3 + k, 1, 7 - k * 2], c: PX.selLine }); // ▶ 도트 삼각형
          }
          indent = ind0;
        }
        if (cl.contains('dim') && node.classList.contains('opt')) indent = ind0 + 0;
        x = x0 + indent;
      }
    }
    walk(root, { color: PX.ink, bold: false, big: false });
    newline();
    return { ops, y };
  }
  // 클립 스튜디오풍 도트 창: 1px 검은 테 · 회색 제목 줄(신호등 점 셋) · 흰 종이 · 2px 단색 그림자
  function pxWindow(x, y, w, h) {
    ctx.fillStyle = PX.shadow; ctx.fillRect(x + 3, y + 3, w, h);
    ctx.fillStyle = PX.line; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = PX.paper; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PX.bar; ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = PX.line; ctx.fillRect(x, y + 10, w, 1);
    [['#ef4444', 5], ['#f59e0b', 13], ['#22c55e', 21]].forEach(([c, dx]) => {
      ctx.fillStyle = c; ctx.fillRect(x + dx - 2, y + 3, 5, 4); ctx.fillRect(x + dx - 1, y + 2, 3, 6);
    });
  }
  let pxDoc = null;
  function drawPxDoc() {
    if (!pxDoc || !PXF) return;
    const full = pxDoc.cls === 'dex';
    const bx = full ? 12 : Math.round(W * 0.52), by = full ? 12 : 12;
    const bw = (full ? W - 24 : W - bx - 12), bh = H - 24;
    const lay = layoutDoc(parseDoc(pxDoc.html), bx + 8, by + 15, bw - 16);
    const h = full ? bh : Math.min(bh, lay.y - by + 8);
    pxWindow(bx, by, bw, h);
    ctx.save(); ctx.beginPath(); ctx.rect(bx, by + 11, bw, h - 11); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    for (const o of lay.ops) drawOp(o);
    ctx.restore();
  }
  function drawOp(o) {
    if (o.r) { ctx.fillStyle = o.c; ctx.fillRect(o.r[0], o.r[1], o.r[2], o.r[3]); }
    else pxText(o.t, o.x, o.y, o.c, o.b, o.z);
  }
  function screenShow(cls, html) {
    if ((cls === 'hub' || cls === 'dex') && PXF) { pxDoc = { cls, html }; screenEl.style.display = 'none'; return; }
    screenEl.className = cls;
    if (screenEl._last !== html) { screenEl.innerHTML = html; screenEl._last = html; }
    screenEl.style.display = 'block';
  }
  function menuKeys() {
    const k = menuKeysRaw();
    if (k.up || k.down || k.left || k.right) SFX.uiMove();
    if (k.ok) SFX.uiSelect();
    else if (k.back) SFX.uiBack();
    return k;
  }
  function menuKeysRaw() {
    const tap = c => frameTaps.has(c);
    return {
      up: tap('ArrowUp') || tap('KeyW') || padDpadTap[0],
      down: tap('ArrowDown') || tap('KeyS') || padDpadTap[1],
      left: tap('ArrowLeft') || tap('KeyA') || padDpadTap[2],
      right: tap('ArrowRight') || tap('KeyD') || padDpadTap[3],
      ok: tap('Enter') || tap('NumpadEnter') || tap('Space') || (pad && pressed('move_skill')),
      back: tap('Escape') || tap('Backspace')
    };
  }



  // ---------- 도감 ----------
  // 왼쪽: 목록(형태 → 적 → 보스), 오른쪽: 고른 항목의 자세한 내용. 못 본 것은 ？？？
  function dexEntries() {
    const out = [];
    for (const p of D.partners) {
      const ids = [p.start_monster].concat(...Object.values(p.routes).map(r => r.forms)).filter((id, i, a) => a.indexOf(id) === i);
      for (const id of ids) out.push({ kind: 'form', id, partner: p });
    }
    for (const m of D.monsters) if (m.sync) out.push({ kind: 'form', id: m.id, partner: D.partners.find(p => p.sync && p.sync.form === m.id) });
    for (const e of D.enemies) if (!/_small$/.test(e.id)) out.push({ kind: 'enemy', id: e.id });
    for (const b of D.bosses) out.push({ kind: 'boss', id: b.id });
    return out;
  }
  function dexSeen(en) {
    if (en.kind === 'form') return !!save.dex.forms[en.id] || (en.id === en.partner.start_monster && Core.Meta.isUnlocked(save, en.partner.unlock));
    return !!save.dex.enemies[en.id];
  }
  function routeOf(partner, formId) {
    const hits = Object.entries(partner.routes).filter(([, r]) => r.forms.includes(formId));
    return hits.find(([n]) => n === 'normal') || hits[0] || null;
  }
  function renderDex() {
    const list = dexEntries(), sel = Math.min(hub.sel, list.length - 1), en = list[sel];
    const from = Math.max(0, Math.min(sel - 7, list.length - 15));
    const items = list.slice(from, from + 15).map((x, i) => {
      const def = x.kind === 'form' ? MON[x.id] : x.kind === 'enemy' ? ENEMY[x.id] : BOSS[x.id];
      const name = dexSeen(x) ? def.name : '？？？';
      const tag = x.kind === 'form' ? C.stage_labels[def.stage] : x.kind === 'boss' ? '보스' : '적';
      return `<div class="opt ${from + i === sel ? 'sel' : ''}">${name} <span class="tag">${tag}</span></div>`;
    }).join('');
    let detail;
    if (en.kind === 'form') {
      const m = MON[en.id], seen = dexSeen(en), rr = routeOf(en.partner, en.id);
      const routeTxt = !rr ? '시작 형태' : (() => {
        const [name, r] = rr, cu = r.code_unlock;
        const cond = name === 'normal' ? '조건 없음' :
          `태그 ${Object.entries(r.tags).map(([t, n]) => `${C.tags[t].label} ${n}`).join(' · ')} + ${C.code_families[cu.family]} 코드 ${Math.min(save.codes[cu.family] || 0, cu.count)}/${cu.count}`;
        return `${C.route_labels[name]} 루트 · ${cond}`;
      })();
      detail = seen ? `<div class="big">${m.name}</div>
        <div>${en.partner.child}의 파트너 · ${C.stage_labels[m.stage]} · ${attrBadge(m.attribute)} ${elemBadge(m.element)} · 용량 ${Core.dataCapacity(m, {}, C.capacity)}${C.capacity.unit}</div>
        <div class="dim">체력 ${m.stats.hp} · 이동 ${m.stats.speed} · 공격 ${m.stats.attack} · 연사 ${m.stats.fire_rate} · 사거리 ${m.stats.range}</div>
        <div class="ptitle">기술</div>${skillLines(m)}
        <div class="ptitle">진화</div>${routeTxt}`
        : `<div class="big">？？？</div><div>${C.stage_labels[m.stage]} · ${en.partner.child}의 파트너</div>
        <div class="ptitle">여는 법</div>${Core.Meta.isUnlocked(save, en.partner.unlock) ? routeTxt + '에서 진화하면 기록됩니다' : `${unlockText(en.partner.unlock)}에 파트너가 열립니다`}`;
    } else {
      const def = en.kind === 'enemy' ? ENEMY[en.id] : BOSS[en.id], n = save.dex.enemies[en.id] || 0;
      const where = D.worlds.filter(w => w.floors.some(f => (f.enemies || []).includes(en.id) || f.boss === en.id)).map(w => w.name).join(' · ');
      if (!dexSeen(en)) detail = `<div class="big">？？？</div><div>${en.kind === 'boss' ? '보스' : '적'} · 나오는 곳 ${where || '-'}</div><div class="dim">쓰러뜨리면 기록됩니다</div>`;
      else if (en.kind === 'enemy') detail = `<div class="big">${def.name}</div>
        <div>${C.behavior_labels[def.behavior]} · ${attrBadge(def.attribute)} ${elemBadge(def.element)} · 체력 ${def.hp} · ${C.code_families[def.code_family]} 코드</div>
        <div class="dim">나오는 곳 ${where} · 쓰러뜨린 수 ${n}</div>`;
      else detail = `<div class="big">${def.name}</div>
        <div>${def.role === 'world' ? '월드 보스' : '중간 보스'} · 체력 ${def.hp} · 용량 ${def.capacity}${C.capacity.unit} · 쓰러뜨린 수 ${n}</div>
        <div class="dim">나오는 곳 ${where}</div>
        ${def.phases.map((ph, i) => `<div class="ptitle">${i + 1}페이즈 ${attrBadge(ph.attribute)} ${elemBadge(ph.element)}</div>${ph.patterns.map(pt => C.pattern_labels[pt.type]).filter((x, j, a) => a.indexOf(x) === j).join(' · ')}`).join('')}`;
    }
    const codes = Object.keys(C.code_families).map(k => `${C.code_families[k]} ${save.codes[k] || 0}`).join(' · ');
    const seenN = list.filter(dexSeen).length;
    screenShow('dex', `<div class="ptitle">도감 ${seenN}/${list.length} · 소스 코드 ${codes}</div>
      <div class="cols"><div class="list">${items}</div><div class="detail">${detail}</div></div>
      <div class="dim foot">↑↓ 고르기 · Esc 돌아가기</div>`);
  }

  function renderHub() {
    const h = hub;
    let body = '';
    if (h.page === 'main') {
      body = hubMain().map((m, i) => `<div class="opt ${i === h.sel ? 'sel' : ''}">${m.label}
        <span class="dim">${m.id === 'wipe' && h.wipeArm ? '한 번 더 누르면 지웁니다' : m.sub()}</span></div>`).join('');
      body = `<div class="ptitle">땍꾸의 작업실</div>${body}
        <div class="dim foot">원정 ${save.runs}회 · 클리어 ${save.clears}회 · ↑↓ 고르기 · Enter 결정</div>`;
    } else if (h.page === 'upgrade') {
      body = HUB.upgrades.map((up, i) => {
        const lv = Core.Meta.level(save, up.id), cost = Core.Meta.nextCost(save, up);
        const tail = cost == null ? '최대' : `${cost} 조각${save.fragments < cost ? ' (모자람)' : ''}`;
        return `<div class="opt ${i === h.sel ? 'sel' : ''}">${up.name} <b>Lv ${lv}/${up.costs.length}</b>
          <span class="dim">${up.desc} · ${tail}</span></div>`;
      }).join('');
      body = `<div class="ptitle">영구 강화 · 기록 조각 ${save.fragments}</div>${body}
        <div class="dim foot">Enter 사기 · Esc 돌아가기</div>`;
    } else if (h.page === 'dex') {
      renderDex(); return;
    } else if (h.page === 'setup') {
      const sp = setupPick(), L = setupLists();
      const lockedP = FAN_PARTNERS.filter(p => !L.partners.includes(p)).map(p => `${p.child}(${unlockText(p.unlock)})`);
      const lockedW = FAN_WORLDS.filter(w => !L.worlds.includes(w)).map(w => `${w.name}(${w.unlock.world_clear_all ? w.unlock.world_clear_all.map(n => D.worlds[n].name).join(' · ') : D.worlds[w.unlock.world_clear].name} 클리어)`);
      const lockedD = Object.entries(C.difficulty).filter(([id]) => !L.diffs.includes(id)).map(([, d]) => `${d.label}(${C.difficulty[d.unlock.clear_on].label}로 클리어)`);
      const rows = [
        ['파트너', sp.partner.child, C.virtue_labels[sp.partner.virtue_passive.id], lockedP],
        ['월드', sp.world.name, `${ATTR[sp.world.main_attribute].label} 속성이 많음 · ${C.gimmick_labels[sp.world.gimmick]}`, lockedW],
        ['난이도', sp.diff.label, sp.diff.desc, lockedD],
        ['출발', '', 'Enter', []]
      ];
      body = `<div class="ptitle">원정 준비</div>` + rows.map((r, i) => `<div class="opt ${i === h.sel ? 'sel' : ''}">
        ${r[0]} ${r[1] ? ([L.partners, L.worlds, L.diffs][i].length > 1 ? `<b>◀ ${r[1]} ▶</b>` : `<b>${r[1]}</b>`) : ''}<span class="dim">${r[2]}${r[3].length ? ' · 잠김: ' + r[3].join(', ') : ''}</span></div>`).join('') +
        `<div class="dim foot">↑↓ 줄 · ←→ 바꾸기 · Enter 출발 · Esc 돌아가기</div>`;
    } else if (h.page === 'options') {
      body = `<div class="ptitle">설정 (접근성)</div>` + OPTION_IDS.map((id, i) => `<div class="opt ${i === h.sel ? 'sel' : ''}">
        ${C.options[id].label} <b>${save.options[id] ? '켬' : '끔'}</b></div>`).join('') +
        `<div class="dim foot">Enter 켜고 끄기 · Esc 돌아가기</div>`;
    }
    screenShow('hub', body);
  }

  function updateHub() {
    const h = hub, k = menuKeys();
    const n = h.page === 'main' ? hubMain().length : h.page === 'upgrade' ? HUB.upgrades.length
      : h.page === 'setup' ? 4 : h.page === 'options' ? OPTION_IDS.length : h.page === 'dex' ? dexEntries().length : 1;
    if (k.up) { h.sel = (h.sel + n - 1) % n; h.wipeArm = false; }
    if (k.down) { h.sel = (h.sel + 1) % n; h.wipeArm = false; }
    if (h.page === 'setup' && h.sel < 3 && (k.left || k.right)) cycleSetup(h.sel, k.left ? -1 : 1);
    if (k.back && h.page !== 'main') { h.page = 'main'; h.sel = 0; }
    if (k.ok) {
      if (h.page === 'main') {
        const id = hubMain()[h.sel].id;
        if (id === 'go') { h.page = 'setup'; h.sel = 3; }
        if (id === 'continue') { resumeCheckpoint(); return; }
        if (['options', 'upgrade', 'dex'].includes(id)) { h.page = id; h.sel = 0; }
        if (id === 'wipe') {
          if (h.wipeArm) { save = Core.Meta.newSave(); writeSave(); h.wipeArm = false; beep(200, 0.3, 'sawtooth', 0.5, 60); }
          else h.wipeArm = true;
        }
      } else if (h.page === 'upgrade') {
        const out = Core.Meta.buy(save, HUB.upgrades[h.sel]);
        if (out.ok) { save = out.save; writeSave(); SFX.item(); } else SFX.uiError();
      } else if (h.page === 'setup') { newRun(randomSeed()); return; }
      else if (h.page === 'options') { const id = OPTION_IDS[h.sel]; save.options[id] = !save.options[id]; writeSave(); }
    }
    renderHub();
  }

  function renderResult() {
    const r = result;
    const head = r.how === 'clear' ? (r.deadline != null ? `${r.world.name} 업로드 완료!` : `${r.world.name} 클리어!`) : r.how === 'dead' ? '쓰러짐 — 작업실로' : '원정 포기';
    const opened = r.unlocked.length ? `<div class="ptitle">새로 열림</div><div><b>${r.unlocked.join(' · ')}</b></div>` : '';
    const codes = Object.entries(r.res.codes).map(([k, n]) => `${C.code_families[k] || k} +${n}`).join(' · ') || '없음';
    screenShow('result', `<div class="big">${head}</div>
      <div class="dim">${r.partner.child} · ${r.world.name} · ${r.diff.label}</div>
      <div>도달 ${r.floor}층 · 형태 ${r.form.name}(${C.stage_labels[r.form.stage]}) · 용량 ${Core.dataCapacity(r.form, {}, C.capacity)}${C.capacity.unit}</div>
      ${r.deadline != null ? `<div>${r.late ? '<b style="color:#f87171">휴재</b> · 기록 조각 절반' : r.how === 'clear' ? `마감 ${Math.floor(r.deadline)}시간 전 업로드 · 조각 +${Math.floor(r.deadline) * C.deadline.fragments_per_hour}` : `남은 마감 ${Math.floor(r.deadline)}시간`}</div>` : ''}
      <div>처치 ${r.killTotal} · 보스 ${r.res.bossesKilled} · 아이템 ${r.items}개</div>
      <div>소스 코드 ${codes} <span class="dim">(저장됨)</span></div>
      <div>기록 조각 <b>+${r.fragments}</b> <span class="dim">(가진 조각 ${save.fragments})</span></div>
      <div class="dim">남은 비트 ${r.bitsLost}개는 사라집니다 · 시드 ${r.seed}</div>${opened}
      <div class="foot">R 바로 다시 하기 · Enter 작업실로</div>`);
  }

  function drawIsland(focusX) {
    // 땍꾸의 작업실: 회색 채널아트를 어둡게 깔고 땍꾸만 세운다
    drawBg('hub'); // 어둡게 한 색은 그림에 구워 둠(tools/make_title.py), 반투명 덧칠 없음
    drawBody(Math.round(focusX), H - 34, 160, '#000', 'mixed', '', { sprite: PARTNER.avatar || MON[PARTNER.start_monster].sprite, facing: 1, dir: { x: 1, y: 1 }, row: idleRow(PARTNER.avatar) }); // 시트 2배(정수배)
    D.worlds.filter(w => w.npc && Core.Meta.worldCleared(save, w.id)).forEach((w, i) => {
      drawBody(Math.round(focusX) - 80 + i * 18, H - 34, 20, ['#94a3b8', '#f472b6', '#a8a29e'][i % 3], 'mixed', '', { facing: 1 });
    });
  }

  // 노멀 엔딩: 쪽마다 Enter로 넘긴다
  let ending = null;
  function renderEnding() {
    const d = ending.def, pg = d.pages[ending.page];
    screenShow('result', `<div class="ptitle">${d.title}</div>
      <div style="line-height:1.7;margin:0.6em 0">${pg.map(l => `<div>${l}</div>`).join('')}</div>
      <div class="dim foot">${ending.page + 1} / ${d.pages.length} · Enter 다음</div>`);
  }
  function drawEndingSky() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1026'); g.addColorStop(1, '#3b2a55');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) { // 다시 나뉘어 흩어지는 세계 조각
      const x = (i * 97 + time * (6 + i % 5)) % W, y = (i * 53) % H;
      ctx.fillStyle = `rgba(${150 + i % 100},${180 + i % 60},255,${0.3 + 0.3 * Math.sin(time * 2 + i)})`;
      ctx.fillRect(Math.round(x), Math.round(y), 1 + i % 3, 1 + i % 3);
    }
  }

  function frameScreens(dt) {
    time += dt;
    if (msgT > 0 && msgT < 9000) { msgT -= dt; if (msgT <= 0) msgEl.textContent = ''; }
    infoEl.innerHTML = ''; infoEl._last = null;
    panelEl.style.display = 'none';
    if (mode === 'title') {
      // 오프닝: 도트 배경 + 정수배 땍꾸(2배, 숨쉬기 · 깜빡임) + 1비트 글자(tools/make_title.py). 글자 띠 · 웹 글꼴 없음
      drawBg('title');
      screenEl.style.display = 'none';
      helpEl.style.visibility = 'hidden'; // 조작 안내 줄은 오프닝 글자와 겹쳐서 오프닝에서만 숨긴다
      drawBody(Math.round(W * 0.16), H - 8, 160, '#000', 'mixed', '', { sprite: PARTNER.avatar, facing: 1, dir: { x: 1, y: 1 }, row: idleRow(PARTNER.avatar, 'smile') });
      const logo = sprite(UI_IMG.logo), sub = sprite(UI_IMG.sub), press = sprite(UI_IMG.press);
      ctx.imageSmoothingEnabled = false;
      let ty = H - 8 - (logo ? logo.height * 2 : 0) - (sub ? sub.height + 6 : 0) - (press ? press.height : 0); // 아래에서부터 쌓는다
      if (logo) { ctx.drawImage(logo, Math.round(W / 2 - logo.width), ty, logo.width * 2, logo.height * 2); ty += logo.height * 2; }
      if (sub) { ctx.drawImage(sub, Math.round(W / 2 - sub.width / 2), ty); ty += sub.height + 6; }
      if (press && Math.floor(time * 2) % 2 === 0) ctx.drawImage(press, Math.round(W / 2 - press.width / 2), ty);
      if (menuKeys().ok) goHub();
    } else if (mode === 'hub') {
      helpEl.style.visibility = 'hidden'; // 게임 조작 안내는 원정 중에만
      drawIsland(Math.round(W * 0.26));
      updateHub();
      if (mode === 'hub') drawPxDoc();
    } else if (mode === 'ending') {
      drawEndingSky();
      const k = menuKeys();
      if (k.ok) {
        ending.page++;
        if (ending.page >= ending.def.pages.length) { mode = 'result'; renderResult(); }
        else renderEnding();
      }
    } else if (mode === 'result') {
      drawBg('title', 0.55);
      if (result && (result.how === 'dead' || result.late)) {
        const mug = sprite(UI_IMG.mug);
        if (mug) { ctx.fillStyle = '#000'; ctx.fillRect(30, 60, 124, 116); ctx.drawImage(mug, 32, 62); }
      } else drawBody(110, H - 40, 160, '#000', 'mixed', '', { sprite: PARTNER.avatar, facing: 1, dir: { x: 1, y: 1 }, row: idleRow(PARTNER.avatar, 'smile') });
      if (pressed('restart')) { newRun(randomSeed()); return; } // R 한 번 더: 같은 설정으로 바로 새 판
      if (menuKeys().ok) goHub();
    }
  }

  // ---------- 루프 ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    pollActions();
    if (pressed('mute')) { muted = !muted; showMsg(muted ? '소리 끔' : '소리 켬', 0.8); }
    if (mode !== 'run') { frameScreens(dt); requestAnimationFrame(frame); return; }
    if (pressed('debug_hitbox')) showHitbox = !showHitbox;
    if (pressed('debug_bond') && player.tempT <= 0) player.bond = C.bond.max;
    if (pressed('debug_codes')) { run.debugCodes = true; showMsg('(테스트) 이번 런만 소스 코드 해금', 1); }
    if (pressed('debug_clear') && !evoMenu) for (const e of enemies) if (!e.dead) killEnemy(e);
    if (pressed('pause') && !player.dead && !evoMenu && !choiceMenu && !talk) {
      paused = !paused;
      if (paused) SFX.uiSelect(); else SFX.uiBack();
      msgEl.innerHTML = paused ? `일시정지<br><span style="font-size:0.6em">P를 다시 누르면 계속</span>` : ''; msgT = paused ? 9999 : 0; // 채팅에는 올리지 않는다
    }

    const mapOpen = held('map') && !evoMenu && !choiceMenu;
    if ((talk || evoMenu || choiceMenu) && (dono.video || dono.wheel)) closeDono();
    if (talk) {
      updateTalk();
    } else if (evoMenu) {
      updateEvoMenu();
    } else if (choiceMenu) {
      updateChoiceMenu();
    } else if (!paused) {
      if (deathT > 0) { deathT -= dt; if (deathT <= 0) { endRun('dead'); requestAnimationFrame(frame); return; } }
      time += dt;
      updatePlayer(dt);
      const wdt = dt * worldSlow(); // 전자담배의 호흡: 땍꾸 말고는 느리게
      wtime += wdt;
      updateStorm(wdt);
      updateDeadline(dt);
      updateCollapse(wdt);
      updateObstacles(wdt);
      updateEnemies(wdt);
      updateBullets(dt);
      updateLobs(dt);
      updateInk(wdt);
      updateSkillFx(dt);
      if (lectureT > 0) lectureT -= dt;
      if (cutIn) { cutIn.t -= dt; if (cutIn.t <= 0) cutIn = null; }
      updateTutorial(dt);
      updateDono(dt); if (chatFocusT > 0) chatFocusT -= dt;
      updateIdleVoice(dt);
      if (mode !== 'run') { requestAnimationFrame(frame); return; } // 마지막 층 구멍으로 런이 끝났을 때
      if (!roomState.cleared && roomState.spawned && enemies.length === 0) onRoomCleared();
      for (const f of floaters) { f.t -= dt; f.y -= 14 * dt; }
      for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].t <= 0) floaters.splice(i, 1);
      for (let i = splashes.length - 1; i >= 0; i--) { splashes[i].t -= dt; if (splashes[i].t <= 0) splashes.splice(i, 1); }
      if (msgT > 0 && msgT < 9000) { msgT -= dt; if (msgT <= 0) msgEl.textContent = ''; }
    }
    if (warnT > 0) warnT -= dt;
    if (deadlineFx && (deadlineFx.t -= dt) <= 0) deadlineFx = null; // WARNING처럼 보스 대사 중에도 지나간다
    if (flashT > 0) flashT -= dt; // 대사 연출의 번쩍임도 대화 중에 사라진다
    if (hurtFlashT > 0) hurtFlashT -= dt;
    if (fadeT > 0) fadeT -= dt; // 대화 · 메뉴 중에도 화면 전환은 끝난다
    updateGuideFade(dt);

    ctx.fillStyle = '#121218'; ctx.fillRect(0, 0, W, H);
    applyTalkFx();
    beginWorldView();
    drawRoom();
    drawPage();
    drawFloorGuide();
    if (gimmick() === 'mirror' || gimmick() === 'layer') { ctx.fillStyle = C[gimmick()].tint; ctx.fillRect(FLOOR.x0, FLOOR.y0, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0); }
    drawHoles();
    drawInkPools();
    drawZones();
    drawPaintSplats();
    drawWorld();
    drawBeam();
    drawInkLobs();
    drawInkCloud();
    drawLobs();
    drawSkillFx();
    drawVapeFog();
    drawStorm();
    ctx.restore();
    drawNameTags();
    drawStrokes();
    drawDono();
    drawHud();
    if (talk && !talk.say) { // 시청자 채팅을 볼 때: 화면을 어둡게 하고 채팅만 밝게 · 굵은 빨간 테로 강조
      ctx.fillStyle = 'rgba(12,10,9,0.62)'; ctx.fillRect(0, 0, W, H);
      if (chatRect) {
        const [x, y, w, h] = chatRect;
        ctx.fillStyle = PX.selLine; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
        drawChat(x, y, w, h);
      }
    }
    drawTalkFx();
    drawSayBubble();
    drawTalkHint();
    drawCursor();
    drawWarning();
    if (hurtFlashT > 0) { // 맞음: 게임 화면이 붉게 번쩍 → 빠르게 사라진다(가장자리가 더 진하게)
      const k = hurtFlashT / C.hurt_flash.time, a = C.hurt_flash.alpha * k;
      ctx.fillStyle = `rgba(220,38,38,${a * 0.6})`; ctx.fillRect(VP.x, VP.y, VP.w, VP.h);
      const e = 14; ctx.fillStyle = `rgba(185,28,28,${a})`;
      ctx.fillRect(VP.x, VP.y, VP.w, e); ctx.fillRect(VP.x, VP.y + VP.h - e, VP.w, e); ctx.fillRect(VP.x, VP.y + e, e, VP.h - 2 * e); ctx.fillRect(VP.x + VP.w - e, VP.y + e, e, VP.h - 2 * e);
    }
    if (flashT > 0) { ctx.fillStyle = `rgba(255,255,255,${flashT * 3})`; ctx.fillRect(0, 0, W, H); }
    if (fadeT > 0) { ctx.fillStyle = `rgba(0,0,0,${fadeT / 0.15})`; ctx.fillRect(0, 0, W, H); }
    drawGuideFade();
    if (mapOpen) drawBigMap();
    updatePanel(mapOpen);
    updateInfo();
    infoEl.style.opacity = talk && !talk.say ? '0.3' : '';
    msgEl.style.visibility = talk && talk.say ? 'hidden' : ''; // 땍꾸 말풍선 위에 층 이름이 겹치지 않게 // HTML 글자도 같이 어둡게
    requestAnimationFrame(frame);
  }

  // ?seed= 가 있으면 바로 그 시드로 런을 시작한다 (확인용)
  const urlSeed = seedFromUrl();
  if (urlSeed != null) newRun(urlSeed); else mode = 'title';
  if (dataErrors.length) showMsg('데이터 오류: 콘솔을 보세요', 9999);
  requestAnimationFrame(frame);

  // 확인용 (콘솔에서 상태 보기)
  window.__game = {
    get player() { return player; }, get enemies() { return enemies; }, get run() { return run; },
    get floor() { return floor; }, get room() { return room; }, get roomState() { return roomState; },
    get evoMenu() { return evoMenu; }, get choiceMenu() { return choiceMenu; }, get mode() { return mode; },
    get save() { return save; }, get hub() { return hub; }, get result() { return result; },
    // 점검용: 화면이 숨어 있어도 n프레임(1/60초씩)을 바로 진행한다(그동안 다음 프레임 예약은 막는다)
    step(n) { const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; try { for (let i = 0; i < n; i++) { const t = performance.now(); last = t - 1000 / 60; frame(t); } } finally { window.requestAnimationFrame = raf; } },
    bullets, spawnEnemy, enterRoom, newRun, endRun, goHub, startFloor, goNextFloor,
    spawnBoss: id => spawnBoss(BOSS[id]), pickUpItem, damageEnemy, updateDeadline, get gimmick() { return gimmick(); }, get holes() { return holes; }, get obsFx() { return { beam, zones }; }, get ending() { return ending; }, get dono() { return dono; }, get view() { return { VIEW, cam, VP }; }, get voice() { return { loaded: Object.values(voiceEl).filter(el => el.duration > 0).length, last: { ...voiceLast }, now: performance.now() / 1000, q: voiceQ.map(q => ({ s: q.s, e: q.e, pri: q.pri })) }; }
  };
})();
