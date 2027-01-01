// 화면 흐름: 타이틀 → 땍꾸의 작업실(원정 준비 · 영구 강화 · 도감 · 설정) → 원고 1화(스테이지 7개) → 결과 → 작업실.
// 원정: 스테이지마다 정해진 지도, 문 잠금, 내비게이터, 보물 · 상점 · 이벤트 · 저주 · 비밀 방, 골드 · 열쇠 · 클리피, 보스, 작업 스타일 고르기.
// 저장(기록 조각 · 강화 · 도감 · 중간 저장)은 localStorage에 남는다.
(function () {
  'use strict';

  const D = GAME_DATA, C = D.config, Core = window.Core;
  const BW = C.screen.w, BH = C.screen.h, T = C.tile; // 기본 화면 크기(이보다 작아지지 않는다)
  let W = BW, H = BH; // 실제 화면: 창을 정수배로 꽉 채우도록 fit()이 늘린다

  const dataErrors = Core.validateData(D);
  if (dataErrors.length) console.error('데이터 오류', dataErrors);

  const byId = list => Object.fromEntries(list.map(x => [x.id, x]));
  const MON = byId(D.monsters), ENEMY = byId(D.enemies), BOSS = byId(D.bosses), ITEM = byId(D.items);
  // 런마다 바뀐다: 고른 파트너 · 월드 · 난이도
  let PARTNER = D.partners[0];
  let WORLD = D.worlds[0];
  let DIFF = C.difficulty.normal;
  const EVENTS = D.events, HUB = D.hub;

  // ---------- 화면 ----------
  const canvas = document.getElementById('game');
  let ctx = canvas.getContext('2d'); // 마스크는 잠깐 다른 캔버스에 그린다(throughMask)
  const wrap = document.getElementById('wrap');
  const infoEl = document.getElementById('info');
  const msgEl = document.getElementById('msg');
  const helpEl = document.getElementById('help');
  const talkEl = document.getElementById('talk');
  const evoEl = document.getElementById('evo');
  const panelEl = document.getElementById('panel');
  const screenEl = document.getElementById('screen');
  let K = 1, fullView = false; // fullView: 인터페이스 없이 게임 화면만(마지막 이야기)
  function fit() {
    // 기기 픽셀 정수배(도트 크기가 고르게)는 그대로 두고, 남는 자리는 검은 여백 대신 화면을 넓혀 채운다
    const dpr = window.devicePixelRatio || 1;
    const dev = Math.max(1, Math.floor(Math.min(innerWidth * dpr / BW, innerHeight * dpr / BH)));
    K = dev / dpr;
    W = Math.max(BW, Math.floor(innerWidth * dpr / dev)); H = Math.max(BH, Math.floor(innerHeight * dpr / dev));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    UI.right = 116 + Math.max(0, Math.min(52, W - BW)); // 화면이 넓으면 오른쪽 패널(실시간 채팅)을 넓힌다
    const ex = Math.max(0, W - BW - 76); // 그래도 남으면 왼쪽 도구 칸과 내비게이터도 키운다
    TOOL.s = Math.max(28, Math.min(28 + Math.floor(ex / 10), 48, Math.floor((H - UI.top - UI.bottom - 12) / 9) - 3));
    NAV.w = 52 + Math.min(48, Math.floor(ex / 6)); TOOL.x = NAV.x * 2 + NAV.w;
    VP.x = UI.left = TOOL.x + TOOL.s + 4;
    VP.w = W - UI.left - UI.right; VP.h = H - UI.top - UI.bottom;
    if (fullView) Object.assign(VP, { x: 0, y: 0, w: W, h: H });
    VIEW.cx = VP.x + VP.w / 2; VIEW.cy = VP.y + VP.h / 2;
    const KF = K * BW / 480; // 글씨 크기는 기본 화면 기준(화면이 넓어져도 커지지 않게)
    for (const el of [canvas, wrap]) { el.style.width = W * K + 'px'; el.style.height = H * K + 'px'; }
    for (const [el, f] of [[talkEl, 5], [infoEl, 5.6], [msgEl, 7], [helpEl, 3.2], [evoEl, 4.5], [panelEl, 4], [screenEl, 4.5]]) el.style.fontSize = (f * KF) + 'px';
    evoEl.style.setProperty('--vl', (VP.x + VP.w * 0.04) * K + 'px'); evoEl.style.setProperty('--vr', (UI.right + VP.w * 0.04) * K + 'px'); // 상점 창은 게임 화면 폭에 맞춘다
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
  // 클립 스튜디오 같은 작업 화면: 위 메뉴줄 · 왼쪽 도구 팔레트와 내비게이터 · 오른쪽 레이어/채팅 · 아래 상태줄.
  // 가운데 캔버스에 방을 정수배(2배)로 그리고, 방이 캔버스보다 크면 땍꾸를 따라 화면이 움직인다.
  const NAV = { x: 4, w: 52 }; // 내비게이터: 맨 왼쪽의 세로 띠
  const TOOL = { x: NAV.x * 2 + NAV.w, s: 28 }; // 도구 칸(둥근 네모): 내비게이터와 게임 화면 사이
  // 도구 칸 순서: 움직임(대시 · 막기) / 도구(펜 · 퀵마스크 · 지우개) / 기술(외침 · 페인트통 · 필살기 · 몰입). 무리 사이에 줄
  const toolY = i => UI.top + 4 + i * (TOOL.s + 3) + (i > 1 ? 4 : 0) + (i > 4 ? 4 : 0);
  const TOOL_AT = [0, 2, 1]; // 셋째 칸부터 C.tools의 몇 번째 도구인지
  const UI = { top: 14, left: TOOL.x + TOOL.s + 4, right: 116, bottom: 12 };
  const VP = { x: UI.left, y: UI.top, w: W - UI.left - UI.right, h: H - UI.top - UI.bottom };
  const VIEW = { z: Math.max(1, Math.floor(Math.min(VP.w / 215, VP.h / 150))), cx: VP.x + VP.w / 2, cy: VP.y + VP.h / 2 };
  const cam = { x: RX + RW / 2, y: RY + RH / 2 };
  addEventListener('resize', fit);
  fit();
  const WALL_UP = 14; // 위쪽 벽을 방 위로 더 세워 2.5D 벽 앞면을 높게 보이게
  let camAt = null, camGlide = { x: 0, y: 0, t: 0 }; // 보스방에서 비추는 대상이 바뀌면 끊기지 않고 미끄러진다
  const GLIDE = 0.4;
  function updateCamera() {
    const px = cam.x, py = cam.y;
    const vw = VP.w / VIEW.z, vh = VP.h / VIEW.z;
    const at = bossIntro ? bossIntro.boss : bossOut && !inArena() ? bossOut.boss : finale && finale.phase === 'door' ? finale.door : inArena() ? player : talk && talk.by || player; // 보스가 등장하거나 말할 때는 보스를 비춘다
    const fx = at ? at.x : RX + RW / 2, fy = at ? at.y - 8 : RY + RH / 2;
    cam.x = RW <= vw ? RX + RW / 2 : Math.max(RX + vw / 2, Math.min(RX + RW - vw / 2, fx));
    const ry = RY - WALL_UP, rh = RH + WALL_UP;
    cam.y = rh <= vh ? ry + rh / 2 : Math.max(ry + vh / 2, Math.min(ry + rh - vh / 2, fy));
    if (at !== camAt) { camGlide = { x: px - cam.x, y: py - cam.y, t: camAt && at && (room.type === 'boss' || inArena()) ? GLIDE : 0 }; camAt = at; }
    if (camGlide.t > 0) { const k = Math.pow(camGlide.t / GLIDE, 2); cam.x += camGlide.x * k; cam.y += camGlide.y * k; }
  }
  function beginWorldView() {
    ctx.save();
    ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    ctx.imageSmoothingEnabled = false; // 확대할 때 도트가 번지지 않게(번지면 움직일 때 가장자리가 어른거림)
    updateCamera();
    let shx = 0, shy = 0; // 화면 흔들림(정수 픽셀)
    if (shakeT > 0) { shx += Math.round(Math.sin(time * 91) * shakeA); shy += Math.round(Math.cos(time * 77) * shakeA); }
    const roaring = enemies.find(e => e.act && e.act.stage === 'roar'); // 이노랑이 포효하는 동안
    if (roaring) { const a = 4 * Math.max(0, roaring.act.t / roaring.act.pat.roar); shx += Math.round(Math.sin(time * 83) * a); shy += Math.round(Math.cos(time * 67) * a); }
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
  const UI_IMG = { title: 'assets/ui/title_bg.png?v=2', hub: 'assets/ui/hub_bg.png?v=2', mug: 'assets/ui/mugshot.png', introCam: 'assets/ui/intro_cam.png?v=7', introSmile: 'assets/ui/intro_cam_smile.png?v=7',
    logo: 'assets/ui/title_logo.png?v=3', sub: 'assets/ui/title_sub.png?v=2', press: 'assets/ui/title_press.png?v=2',
    overTitle: 'assets/ui/over_title.png', overSub: 'assets/ui/over_sub.png',
    clearPhoto: 'assets/ui/clear_photo.png?v=2', clearTitle: 'assets/ui/clear_title.png?v=2', clearSub: 'assets/ui/clear_sub.png?v=2' };
  setTimeout(() => [...Object.values(UI_IMG), D.font && D.font.small && D.font.small.src].forEach(p => p && sprite(p)), 0);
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
      const ok = () => { s.ok = true; };
      s.img.onload = () => s.img.decode().then(ok, ok); // 그림을 미리 풀어 두고 쓴다(처음 그리는 순간 멈칫하지 않게)
      s.img.src = path;
    }
    return s.ok ? s.img : null;
  }

  // ---------- 소리 (간단한 합성음) ----------
  // 크기 0~1(작업실 · ESC 설정에서 바꾼 값). 꺼져 있으면 0. 효과음 · 목소리 · 배경 음악이 따로다
  let audio = null;
  const soundVol = k => save.sound[k].on ? save.sound[k].vol / 10 : 0;
  const pick = L => L[Math.floor(Math.random() * L.length)];
  let level = 1; // 지금 내는 효과음에 곱하는 크기
  const atLevel = (v, f) => { const o = level; level = v; try { return f(); } finally { level = o; } };
  const later = (f, ms) => { const v = level; return setTimeout(() => atLevel(v, f), ms); };
  const openAudio = () => { if (!audio) { audio = new (window.AudioContext || window.webkitAudioContext)(); loadClips(); } return audio; };
  // 녹음한 효과음(assets/sfx → data/sfx.js에 묶음). clips.squish = [소리, 소리 …]: 이름_번호가 같은 것끼리 모아 돌아가며 튼다
  const clips = {}, clipLast = {};
  function loadClips() {
    for (const [k, b64] of Object.entries(GAME_DATA.sfx || {})) audio.decodeAudioData(Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer, b => (clips[k.replace(/_\d+$/, '')] ||= []).push(b), () => {});
  }
  // 틀었으면(또는 소리가 꺼져 있으면) true. 아직 못 읽었거나 없으면 false → 부른 쪽이 합성음을 낸다
  function clip(name, vol, rate) {
    const sv = soundVol('sfx');
    if (!sv) return true;
    try {
      openAudio();
      const L = clips[name];
      if (!L) return false;
      const src = audio.createBufferSource(), g = audio.createGain();
      src.buffer = clipLast[name] = pick(L.length > 1 ? L.filter(b => b !== clipLast[name]) : L); // 방금 나온 것은 피한다
      src.playbackRate.value = (rate || 1) * (0.94 + Math.random() * 0.12); g.gain.value = vol * C.sound.volume * level * sv;
      src.connect(g).connect(audio.destination); src.start();
      return true;
    } catch (e) { return false; }
  }
  // 잡음 dur초. shape(i / n): 그 순간의 크기
  function noiseSource(dur, shape) {
    const n = Math.floor(audio.sampleRate * dur), buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * shape(i / n);
    const src = audio.createBufferSource(); src.buffer = buf;
    return src;
  }
  function beep(freq, dur, type, vol, slideTo, kind = 'sfx') {
    const sv = soundVol(kind);
    if (!sv) return;
    try {
      openAudio();
      const t = audio.currentTime;
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime((vol || 1) * C.sound.volume * level * sv, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + dur);
    } catch (e) { /* 소리는 없어도 된다 */ }
  }
  // 나이트봇 목소리: 작은 로봇처럼 오르내리는 삐요 소리를 글 길이만큼(목소리 크기를 따른다). 새 말을 하면 하던 말은 끊는다
  let botVoiceT = [];
  function botVoice(text) {
    for (const t of botVoiceT) clearTimeout(t);
    botVoiceT = [];
    if (!soundVol('voice')) return;
    const n = Math.max(3, Math.min(12, Math.round(String(text || '').replace(/<[^>]*>/g, '').length / 4)));
    let at = 0;
    for (let i = 0; i < n; i++) {
      const f = 430 + Math.random() * 650, up = i === n - 1 ? Math.random() < 0.7 : Math.random() < 0.55, d = 0.05 + Math.random() * 0.06;
      botVoiceT.push(setTimeout(() => { beep(f, d, 'sine', 0.5, up ? f * 1.7 : f * 0.6, 'voice'); beep(f * 2.01, d, 'square', 0.07, up ? f * 3.4 : f * 1.2, 'voice'); }, at * 1000));
      at += d + 0.025 + (i % 4 === 3 ? 0.08 : 0); // 네 소리마다 잠깐 쉰다
    }
  }
  // 땍꾸 목소리(assets/voice, TTS 녹음을 다듬은 것): 상황 이름 → 파일 여러 개 중 하나.
  // 한 번에 한 목소리만(우선순위가 높으면 끊고 튼다), 상황마다 쉬는 간격이 있다. 목소리가 꺼져 있으면 안 난다
  const VOICE = C.voice || { clips: {}, volume: 0 };
  // 바탕화면 바로가기는 file://로 여는데 거기서는 fetch가 막힌다. 그래서 <audio>로 읽고 튼다
  const voiceEl = {};
  let voiceQ = []; // 나오는 중 · 이어 틀 목소리: { el, timer, pri, s 시작, e 끝 }(초)
  const voiceLast = {}, voiceTurn = {}; // voiceTurn: in_order인 상황에서 다음에 틀 차례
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
    if (!soundVol('voice') || !v) return;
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
          stopVoices(); // 이어 틀려고 잡아 둔 것까지 모두 끊는다
        }
      }
      const turn = voiceTurn[name] || 0, el = voiceEl[v.in_order ? v.files[turn % v.files.length] : pick(v.files)];
      if (!(el.duration > 0)) return; // 아직 못 읽었으면 이번엔 건너뛴다
      voiceTurn[name] = turn + 1;
      const play = () => { if (!soundVol('voice')) return; el.volume = VOICE.volume * soundVol('voice'); el.currentTime = 0; el.play().catch(() => {}); };
      const q = { el, timer: 0, pri, s: at, e: at + el.duration };
      if (at > t) q.timer = setTimeout(play, (at - t) * 1000); else play();
      voiceQ.push(q); voiceLast[name] = at;
    } catch (e) { /* 목소리는 없어도 된다 */ }
  }
  function stopVoices() { for (const q of voiceQ) { clearTimeout(q.timer); q.el.pause(); } voiceQ = []; }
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
  // 배경 음악(assets/bgm): 지금 화면에 맞는 곡으로 서서히 바꾼다. 멈춘 곡은 멈춘 자리를 기억해서, 보스 · 룰렛 뒤에 스테이지 곡이 이어진다
  // 타이틀이 뜨자마자 틀어 보고, 브라우저가 막으면(bgmBlocked) 첫 키 · 클릭에서 바로 튼다
  const BGM = C.bgm, bgmEl = {};
  let bgmBlocked = false;
  function bgmWanted() {
    if (mode === 'title' || mode === 'hub') return BGM.intro;
    if (camEnd()) return BGM.clear; // 끝난 뒤의 캠 화면: 마감 완료 노래가 먼저 흐른다
    if (camScene()) return null; // 캠 화면은 키보드 · 마우스 소리만. 원고에 들어가면 스테이지 곡
    if (mode === 'result') return BGM[{ clear: 'clear', dead: 'over' }[result.how] || 'intro'];
    if (finale) return finale.bgm;
    if (floor.tutorial) return floor.free ? BGM.practice : BGM.lesson; // 작업실의 '연습': 택청자들과 싸우기 · 조작 배우기
    if (dono.wheel || room.type === 'roulette') return BGM.roulette;
    return room.type === 'boss' ? BGM.boss : BGM.stages[floor.index];
  }
  function updateBgm(dt) {
    if (bgmBlocked) return;
    const want = bgmWanted(), el = want && (bgmEl[want] || (bgmEl[want] = Object.assign(new Audio('assets/bgm/' + want + '.mp3'), { loop: true, volume: 0 })));
    const top = BGM.volume * soundVol('bgm') * (voiceBusy() ? BGM.voice_duck : 1), step = BGM.volume * dt / BGM.fade_time; // 목소리가 나오면 줄인다
    for (const a of Object.values(bgmEl)) {
      const to = a === el ? top * ((BGM.gain || {})[want] || 1) : 0; // gain: 곡마다 다른 음량을 평균에 맞춘다
      const now = a.volume, v = Math.max(0, Math.min(1, now + Math.max(-step, Math.min(step, to - now)))); if (v !== now) a.volume = v;
      if (to && a.paused) a.play().catch(e => { if (e.name === 'NotAllowedError') bgmBlocked = true; }); else if (!to && !a.volume && !a.paused) a.pause();
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) for (const a of Object.values(bgmEl)) a.pause(); }); // 창을 가리면 게임도 멈추니 음악도
  // 숨소리: 걸러 낸 잡음. 들이쉴 때는 점점 커지는 높은 "습", 내쉴 때는 확 퍼졌다 잦아드는 낮은 "후"
  function breath(dur, f0, f1, vol, inhale) {
    const sv = soundVol('sfx');
    if (!sv) return;
    try {
      openAudio();
      const t = audio.currentTime, src = noiseSource(dur, () => 1);
      const f = audio.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
      f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      const g = audio.createGain(), v = vol * C.sound.volume * level * sv;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + (inhale ? dur * 0.85 : 0.04));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(audio.destination);
      src.start(t); src.stop(t + dur);
    } catch (e) { /* 소리는 없어도 된다 */ }
  }
  // 퍽: 짧게 걸러 낸 잡음(때리는 소리) + 아래로 떨어지는 낮은 울림. big이면 더 크고 낮고 길다
  // 겹: 닿는 순간의 '탁' + 몸통 + 울림, 스테이지가 오를수록 으깨지는 소리와 방 울림이 더 붙는다. 칠 때마다 높낮이가 조금씩 다르다
  const thudT = {};
  function thud(vol, big) {
    const sv = soundVol('sfx');
    if (!sv) return;
    try {
      openAudio();
      const t = audio.currentTime, k = stageDepth(), pitch = 0.92 + Math.random() * 0.16, dur = (big ? 0.16 : 0.07) * (1 + 0.5 * k), v = vol * C.sound.volume * level * sv;
      if (t - thudT[vol] < 0.03) return; // 여럿이 한꺼번에 맞거나 잡혀도 같은 소리는 한 번(뭉개지고 느려지지 않게)
      thudT[vol] = t;
      const layer = (at, len, type, f0, f1, gain, q) => {
        const src = noiseSource(len, u => Math.pow(1 - u, 2)), f = audio.createBiquadFilter(), g = audio.createGain();
        f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0 * pitch, at); f.frequency.exponentialRampToValueAtTime(f1 * pitch, at + len);
        g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
        src.connect(f).connect(g).connect(audio.destination); src.start(at); src.stop(at + len);
      };
      layer(t, dur, 'lowpass', big ? 1400 : 2200, big ? 180 : 400, v, 1.2);
      layer(t, 0.018, 'highpass', 3200, 2400, v * 0.55, 0.7);
      if (k > 0) {
        layer(t + 0.012, dur * 0.8, 'bandpass', 1100, 420, v * 0.8 * k, 2.5);
        layer(t + 0.07, 0.16 + 0.12 * k, 'lowpass', 700, 160, v * 0.28 * k, 0.8);
      }
      const o = audio.createOscillator(), og = audio.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime((big ? 150 : 210 - 50 * k) * pitch, t); o.frequency.exponentialRampToValueAtTime((big ? 45 : 90 - 30 * k) * pitch, t + dur * 1.3);
      og.gain.setValueAtTime(v * (big ? 1.4 : 0.9), t); og.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.3);
      o.connect(og).connect(audio.destination); o.start(t); o.stop(t + dur * 1.3);
    } catch (e) { /* 소리는 없어도 된다 */ }
  }
  // 딱: 아주 짧은 잡음 한 겹(키보드 · 마우스)
  function tick(at, len, f0, vol, q) {
    const sv = soundVol('sfx');
    if (!sv) return;
    try {
      openAudio();
      const t = audio.currentTime + at, src = noiseSource(len, u => Math.pow(1 - u, 3)), f = audio.createBiquadFilter(), g = audio.createGain();
      f.type = 'bandpass'; f.Q.value = q; f.frequency.value = f0; g.gain.value = vol * C.sound.volume * level * sv;
      src.connect(f).connect(g).connect(audio.destination); src.start(t); src.stop(t + len);
    } catch (e) { /* 소리는 없어도 된다 */ }
  }
  // 걸러 낸 잡음 한 겹. freqs: [시각 0~1, 필터 높이] 순서로 옮겨 간다, shape(0~1): 그 순간의 크기
  function hiss(at, len, type, q, freqs, vol, shape) {
    const sv = soundVol('sfx');
    if (!sv) return;
    try {
      openAudio();
      const t = audio.currentTime + at, src = noiseSource(len, shape), f = audio.createBiquadFilter(), g = audio.createGain();
      f.type = type; f.Q.value = q; g.gain.value = vol * C.sound.volume * level * sv;
      freqs.forEach(([u, hz], i) => i ? f.frequency.exponentialRampToValueAtTime(hz, t + len * u) : f.frequency.setValueAtTime(hz, t));
      src.connect(f).connect(g).connect(audio.destination); src.start(t); src.stop(t + len);
    } catch (e) { /* 소리는 없어도 된다 */ }
  }
  const lastAt = {};
  const spaced = (name, gap) => { const t = performance.now() / 1000; if (t - (lastAt[name] ?? -9) < gap) return false; lastAt[name] = t; return true; }; // 여럿이 한꺼번에 내도 뭉개지지 않게
  const swell = u => Math.sin(Math.PI * Math.pow(u, 0.7)); // 부풀었다 잦아드는 크기
  const SFX = {
    key: () => { const p = 0.85 + Math.random() * 0.3; tick(0, 0.03, 2600 * p, 2.2, 1.2); tick(0.004, 0.05, 420 * p, 2.6, 1.5); tick(0.06, 0.02, 3400 * p, 0.7, 1.2); }, // 키보드: 눌림 · 바닥 · 올라옴
    mouse: () => { tick(0, 0.014, 4200, 3, 2); tick(0.075, 0.012, 5200, 2, 2); }, // 마우스: 딸 · 깍
    dblClick: () => { for (const at of [0, 0.19]) { tick(at, 0.016, 3600, 3, 2); tick(at, 0.02, 900, 1.6, 1.5); tick(at + 0.07, 0.013, 5000, 2.2, 2); } }, // 딸깍딸깍
    // 슬라임이 뛰어오를 때: 바닥에서 길게 늘어나며 떨어진다
    peel: () => { if (!spaced('peel', 0.09) || clip('peel', 1.2)) return; const p = 0.85 + Math.random() * 0.35;
      hiss(0, 0.16, 'bandpass', 6, [[0, 320 * p], [1, 1700 * p]], 7, u => swell(u) * (0.45 + 0.55 * Math.abs(Math.sin(u * 28)))); beep(140 * p, 0.12, 'sine', 0.6, 330 * p); },
    // 바닥에 닿을 때: 철퍽 + 끈적하게 뭉개지는 두 겹
    squish: () => { if (!spaced('squish', 0.09) || clip('squish', 1.8)) return; const p = 0.85 + Math.random() * 0.35;
      hiss(0, 0.07, 'lowpass', 1.5, [[0, 1500 * p], [1, 350 * p]], 1.6, u => 1 - u);
      hiss(0.02, 0.24, 'bandpass', 5, [[0, 300 * p], [0.3, 1200 * p], [0.55, 420 * p], [0.75, 950 * p], [1, 260 * p]], 5, u => swell(u) * (0.5 + 0.5 * Math.abs(Math.sin(u * 22)))); beep(190 * p, 0.13, 'sine', 1, 65 * p); },
    pop: k => { if (!spaced('pop', 0.03)) return; const p = (k || 1) * (0.94 + Math.random() * 0.12); beep(320 * p, 0.06, 'sine', 1.1, 1150 * p); tick(0, 0.012, 1800 * p, 0.8, 1.5); }, // 탄이 생길 때 톡 터지는 소리
    homing: () => { beep(420, 0.24, 'triangle', 0.5, 1300); hiss(0, 0.26, 'bandpass', 1.5, [[0, 700], [1, 2600]], 0.6, swell); }, // 유도탄이 출발할 때 슈웅
    slide: () => { if (clip('slide', 1.5)) return; hiss(0, 0.26, 'bandpass', 1.4, [[0, 5200], [1, 2200]], 1.5, u => Math.pow(1 - u, 1.3) * (0.75 + 0.25 * Math.sin(u * 90))); hiss(0, 0.2, 'lowpass', 0.8, [[0, 500], [1, 180]], 0.8, u => 1 - u); }, // 쉬익: 바닥에 쓸리는 마찰
    zap: () => { if (clip('zap', 1.7)) return; for (let i = 0; i < 7; i++) { const at = i * 0.035 + Math.random() * 0.02; hiss(at, 0.03, 'highpass', 0.8, [[0, 2600 + Math.random() * 2500]], 1.5, u => 1 - u); }
      beep(1900, 0.09, 'sawtooth', 0.4, 240); later(() => beep(1300, 0.16, 'square', 0.3, 110), 70); }, // 번개 대시: 파지직
    boing: () => { beep(270, 0.2, 'square', 0.6, 980); beep(270, 0.2, 'triangle', 0.8, 980); }, // 토끼 뛰기: 흔한 게임 점프
    shout: () => { beep(330, 0.16, 'sawtooth', 0.6, 520); breath(0.2, 1800, 900, 0.8, false); },
    shoot: () => beep(880, 0.05, 'square', 0.25, 660),
    bonusShot: () => { beep(1320, 0.06, 'square', 0.3, 1760); beep(1980, 0.09, 'sine', 0.5, 2640); }, // 보너스 탄: 띵 하고 높게
    hit: () => { if (!spaced('hit', 0.03)) return; const p = 0.94 + Math.random() * 0.12; tick(0, 0.018, 2900 * p, 3, 2.5); tick(0, 0.03, 1100 * p, 1.6, 3); }, // 적이 맞으면 짧고 또렷한 소리
    slimeHit: () => { if (!spaced('slimeHit', 0.04)) return; beep(170, 0.08, 'sine', 1, 70); if (!clip('splat', 1.8)) hiss(0, 0.1, 'lowpass', 1.5, [[0, 1800], [1, 350]], 2.5, u => 1 - u); }, // 슬라임이 맞으면 철퍽(뛰는 소리와 다르게)
    slimeDie: () => { if (!spaced('slimeDie', 0.04)) return; beep(120, 0.22, 'sine', 1.2, 42); if (!clip('melt', 1.9)) hiss(0, 0.3, 'lowpass', 2, [[0, 900], [1, 160]], 3, u => 1 - u); }, // 슬라임이 죽으면 낮게 철퍼덕
    rubber: (k = 1) => { if (spaced('rubber', 0.05) && !clip('rubber', 2 * k)) beep(330, 0.1, 'sine', 1.6 * k, 170); }, // 지우개가 적에게 부딪히는 소리
    dono: () => { if (!clip('jingle', 2)) SFX.coin(); }, // 후원: 동전이 짤랑
    kill: () => { beep(300, 0.15, 'sawtooth', 0.45, 80); thud(1.1, true); },
    hurt: () => beep(140, 0.25, 'sawtooth', 0.8, 60),
    ouch: () => thud(2.2, true), // 내가 맞으면 큰 퍽
    evolve: () => { beep(392, 0.12, 'square', 0.6); later(() => beep(523, 0.12, 'square', 0.6), 110); later(() => beep(784, 0.3, 'square', 0.6), 220); },
    snipe: () => { if (!clip('snipe', 2.4)) { hiss(0, 0.05, 'highpass', 0.7, [[0, 2200]], 2.2, u => Math.pow(1 - u, 2)); hiss(0, 0.24, 'lowpass', 0.8, [[0, 2600], [1, 160]], 2.1, u => Math.pow(1 - u, 2)); } beep(135, 0.28, 'sine', 1.7, 34); // 저격: 낮은 탕
      hiss(0.12, 0.6, 'bandpass', 0.7, [[0, 520], [1, 130]], 0.9, u => Math.pow(1 - u, 2)); }, // 멀리 울리는 메아리
    swing: () => { if (spaced('swing', 0.05) && !clip('swing', 1.8)) hiss(0, 0.26, 'bandpass', 1.6, [[0, 380], [0.45, 2300], [1, 600]], 2, swell); }, // 우쉬
    enemyShot: () => SFX.pop(),
    rub: () => { if (!spaced('rub', 0.14)) return; hiss(0, 0.08, 'bandpass', 1.6, [[0, 1500], [1, 2600]], 2, swell); hiss(0.1, 0.09, 'bandpass', 1.6, [[0, 2700], [1, 1300]], 1.8, swell); }, // 지우개 · 마스크로 탄을 지울 때 두 번 문지르는 소리
    slap: () => { if (!spaced('slap', 0.12)) return; hiss(0, 0.05, 'bandpass', 0.8, [[0, 2400], [1, 900]], 3.2, u => Math.pow(1 - u, 2)); hiss(0.02, 0.1, 'bandpass', 5, [[0, 500], [1, 1300]], 1.6, swell); }, // 퀵마스크에 묶일 때 달라붙는 소리
    flame: () => clip('flame', 1.8) || hiss(0, 0.42, 'bandpass', 0.8, [[0, 350], [0.3, 1300], [1, 400]], 2.4, u => swell(u) * (0.55 + 0.45 * Math.random())), // 여우불이 타오르는 소리
    meow: k => { const p = k || 1; if (clip('meow', 1.6, p)) return; beep(620 * p, 0.09, 'triangle', 0.9, 1050 * p); later(() => beep(1050 * p, 0.2, 'triangle', 0.9, 560 * p), 80); }, // 고양이 냥
    splurt: () => { if (!spaced('splurt', 0.1) || clip('ink', 1.9)) return; const p = 0.9 + Math.random() * 0.2; // 먹물 뿌직
      hiss(0, 0.3, 'bandpass', 3.5, [[0, 900 * p], [0.3, 300 * p], [1, 700 * p]], 3, u => Math.pow(1 - u, 0.8) * (0.5 + 0.5 * Math.sign(Math.sin(u * 75)))); beep(130 * p, 0.2, 'sawtooth', 0.5, 65 * p); },
    wade: () => { if (clip('wade', 1.2)) return; const p = 0.85 + Math.random() * 0.3; hiss(0, 0.05, 'bandpass', 1.2, [[0, 1700 * p], [1, 800 * p]], 1.6, u => 1 - u); hiss(0.04, 0.1, 'bandpass', 5, [[0, 420 * p], [1, 1200 * p]], 1.5, swell); }, // 먹물 웅덩이를 밟을 때 찰박
    stageDone: () => { hiss(0.2, 0.3, 'bandpass', 0.9, [[0, 2200], [0.5, 5200], [1, 3000]], 1.4, u => swell(u) * (0.6 + 0.4 * Math.random())); later(() => { if (clip('stamp', 2.4)) return; thud(2, true); beep(120, 0.18, 'sine', 1.6, 50); }, 680); }, // 원고를 넘기고(사락) 도장 쾅
    aim: k => beep(1250 + 650 * k, 0.05, 'square', 0.55), // 저격 조준: 쏠 때가 가까울수록 높은 삐
    heart: () => { for (const [at, v] of [[0, 1], [0.17, 0.7]]) { hiss(at, 0.09, 'lowpass', 1, [[0, 260], [1, 90]], 3 * v, u => Math.pow(1 - u, 2)); later(() => beep(105, 0.13, 'sine', 2.2 * v, 48), at * 1000); } }, // 두근
    graze: () => { if (spaced('graze', 0.08)) hiss(0, 0.13, 'bandpass', 2.5, [[0, 3400], [1, 1100]], 1.6, swell); }, // 탄이 스칠 때
    fuse: odd => { tick(0, 0.022, odd ? 2100 : 3000, 3.2, 5); beep(odd ? 900 : 1300, 0.025, 'square', 0.3); }, // 터지기 직전 초침
    wheel: () => { if (!spaced('wheel', 0.03)) return; const p = 0.95 + Math.random() * 0.1; tick(0, 0.014, 2300 * p, 2.6, 3); tick(0, 0.03, 760 * p, 2.2, 3); }, // 룰렛: 바늘이 못에 걸리는 소리 한 번
    door: () => clip('door', 1.6) || beep(260, 0.12, 'square', 0.4, 390),
    item: () => { beep(660, 0.1, 'square', 0.5); later(() => beep(990, 0.18, 'square', 0.5), 90); },
    roar: () => { beep(95, 0.75, 'sawtooth', 1, 48); beep(142, 0.6, 'square', 0.4, 60); breath(0.7, 900, 250, 1, false); },
    bossGone: () => { breath(1.3, 3200, 500, 0.5, false); [1568, 1319, 1047, 784, 523].forEach((f, i) => later(() => beep(f, 0.16, 'triangle', 0.5), i * 170)); }, // 도트가 부서져 흩어지는 소리
    // 보스가 터질 때: 쾅 두 번(겹치는 잡음 · 뚝 떨어지는 저음) 뒤에 파편이 흩어지며 쏟아진다
    bossBoom: () => { thud(3, true); beep(170, 0.9, 'sine', 3.2, 28); beep(90, 0.55, 'square', 0.9, 30); breath(0.9, 2600, 90, 3, false);
      later(() => { thud(2.4, true); breath(1.1, 1500, 70, 2.2, false); beep(120, 0.8, 'sine', 2.4, 26); }, 170);
      for (let i = 0; i < 7; i++) later(() => tick(0, 0.05, 1200 + Math.random() * 3200, 2.2, 3), 380 + i * 90); },
    // 페이즈 전환: 기운이 빨려 올라가다 쿵, 이어지는 낮은 울부짖음
    tv: () => { for (let i = 0; i < 6; i++) later(() => beep(420 - i * 45, 0.5, 'sine', 0.35, 90), i * 120); later(() => breath(1.4, 1400, 5200, 0.6, true), 1200); later(() => breath(4.5, 5200, 900, 0.6), 2550); }, // 방송 끄기: 퍼지는 원마다 낮아지는 울림 → TV 잡음이 커졌다가 게임오버 화면이 떠오르며 잦아든다
    phaseShift: () => { beep(70, 0.42, 'sawtooth', 0.9, 620); beep(105, 0.42, 'square', 0.4, 930); breath(0.42, 300, 3200, 1.4, true);
      later(() => { thud(2.8, true); beep(150, 0.7, 'sawtooth', 1.2, 42); beep(159, 0.7, 'sawtooth', 0.9, 45); breath(0.7, 1300, 160, 1.8, false); }, 420); },
    // 보스가 맞을 때의 목소리(악 · 으악 · 억 …). 연달아 맞으면 사이를 둔다. who: low · girl, k: 보스마다의 높낮이
    bossVoice: (who, k) => { if (spaced('bossVoice', 0.4)) clip(who || 'low', 1.8, k || 1); },
    // 보스 기술: 종류마다 다른 소리
    bossFan: () => { for (let i = 0; i < 4; i++) later(() => { hiss(0, 0.05, 'bandpass', 1.4, [[0, 1500 + i * 450], [1, 3200 + i * 450]], 1.8, swell); beep(420 + i * 120, 0.05, 'triangle', 0.6, 800 + i * 160); }, i * 32); }, // 부채꼴 탄: 차라락
    bossRing: () => { beep(520, 0.26, 'sine', 1.1, 130); beep(780, 0.2, 'triangle', 0.5, 200); hiss(0, 0.28, 'bandpass', 1, [[0, 700], [1, 3200]], 1.2, u => Math.pow(1 - u, 1.4)); }, // 둥근 탄: 퍼지는 물결
    bossBounce: () => { [[180, 420], [230, 520], [290, 640]].forEach(([a, b], i) => later(() => beep(a, 0.09, 'triangle', 1.1 - i * 0.25, b), i * 70)); }, // 튕기는 탄: 통통통
    bossCharge: () => { for (let i = 0; i < 4; i++) later(() => { beep(95 + i * 14, 0.07, 'sine', 1.6, 50); hiss(0, 0.06, 'lowpass', 1, [[0, 900], [1, 250]], 1.4, u => 1 - u); }, i * 75); }, // 돌진 예고: 발 구르기
    shield: () => { beep(1250, 0.12, 'triangle', 0.9, 900); beep(1900, 0.08, 'sine', 0.5, 1700); }, // 무적 방패에 막힘: 맑은 금속 소리
    bossRush: () => { clip('dash', 1.8) || hiss(0, 0.35, 'bandpass', 1, [[0, 300], [0.5, 1500], [1, 400]], 2, swell); beep(140, 0.3, 'sine', 1.2, 60); }, // 돌진: 낮고 무거운 바람
    bossSlam: () => { beep(120, 0.32, 'sine', 2.2, 36); if (!clip('stamp', 2)) thud(2, true); hiss(0.04, 0.35, 'lowpass', 0.8, [[0, 1100], [1, 140]], 1.4, u => Math.pow(1 - u, 2)); }, // 내려찍기: 쿵
    bossClaw: () => { for (let i = 0; i < 3; i++) hiss(i * 0.035, 0.09, 'bandpass', 2.2, [[0, 3800 - i * 500], [1, 1500 - i * 200]], 2, u => Math.pow(1 - u, 1.2)); }, // 덮쳐서 할퀴기
    bossSummon: () => { for (const [at, v] of [[0, 1], [260, 1], [520, 0.4], [780, 0.16]]) later(() => { beep(784, 0.42, 'sine', v, 780); beep(1175, 0.34, 'sine', 0.55 * v, 1170); beep(788, 0.42, 'triangle', 0.35 * v, 784); }, at); }, // 부하 부르기: 두 번 울리는 신호음 + 멀어지는 메아리
    bossCloud: () => { hiss(0, 0.7, 'lowpass', 0.8, [[0, 300], [0.4, 1600], [1, 250]], 2, swell); beep(90, 0.5, 'sine', 1, 55); }, // 먹물 연막이 퍼짐
    bossBurst: () => { beep(260, 0.12, 'square', 0.5, 1400); later(() => { hiss(0, 0.3, 'bandpass', 0.8, [[0, 3000], [1, 700]], 2.2, u => Math.pow(1 - u, 1.5)); beep(300, 0.2, 'sine', 1.2, 70); }, 90); }, // 쌓은 탄을 한꺼번에 날림
    bossGather: () => { beep(60, 0.9, 'sawtooth', 0.6, 240); breath(0.9, 250, 2400, 1.1, true); }, // 포효 앞에 힘을 모음
    bossRewind: () => { for (let i = 0; i < 9; i++) later(() => beep(1500 - i * 110 + (i % 2) * 260, 0.045, 'square', 0.4, 700 + (i % 2) * 500), i * 42); hiss(0, 0.42, 'bandpass', 3, [[0, 4200], [1, 900]], 1.2, () => 1); }, // 되감기: 테이프가 거꾸로 도는 소리
    bossLog: () => { if (clip('logthrow', 1.8)) return; beep(150, 0.22, 'triangle', 1.2, 70); hiss(0, 0.3, 'lowpass', 1, [[0, 900], [1, 250]], 1.6, swell); }, // 통나무를 던짐: 무거운 우웅
    bossLogHop: () => { if (!spaced('logroll', 0.1) || clip('logroll', 1.8)) return; beep(120, 0.08, 'triangle', 0.7, 60); hiss(0, 0.06, 'lowpass', 0.8, [[0, 700], [1, 200]], 0.8, u => 1 - u); }, // 통나무가 땅에 튀며 데구루루 구르는 소리. 땅에 닿을 때마다 이어 튼다
    // 보스마다 다른 탄 소리(SHOT_SFX). 녹음을 아직 못 읽었으면 공용 소리
    bossSpanner: () => { if (spaced('spanner', 0.08)) clip('spanner', 1.6) || SFX.bossFan(); }, // 가량: 스패너가 돌며 휙휙
    bossGear: () => { if (spaced('gearshot', 0.08)) clip('gearshot', 1.6) || SFX.bossRing(); }, // 가량: 톱니 탄이 드르르
    bossLetter: () => { if (spaced('letter', 0.08)) clip('letter', 1.6) || SFX.bossFan(); }, // 비디피아: 글자가 타다닥
    bossMaple: () => { if (spaced('maple', 0.08)) clip('maple', 1.6) || SFX.bossFan(); }, // 차세인: 단풍잎이 바스락
    bossTwig: () => { if (spaced('twig', 0.08)) clip('twig', 1.6) || SFX.bossFan(); }, // 목버드: 나무 가지가 딱
    bossGold: () => { if (spaced('gold', 0.08)) clip('gold', 1.6) || SFX.bossFan(); }, // 이노랑: 노란 탄이 반짝
    bossTooth: k => { if (spaced('tooth', 0.05)) clip('tooth', 1.6, k) || tick(0, 0.03, 2200 * k, 2, 6); }, // 톱니바퀴가 구를 때 이가 하나씩 걸린다. k: 빠를수록 높게
    bossGearRush: () => { if (!clip('gearrush', 1.8)) SFX.bossRush(); }, // 톱니바퀴가 확 튀어 나간다
    bossStep: () => { if (spaced('bossStep', 0.1)) clip('swing', 1.6, 1.25) || hiss(0, 0.16, 'bandpass', 1.4, [[0, 700], [1, 1900]], 1.6, swell); }, // 짧고 가벼운 대시(너굴의 잔걸음 대시 · 목버드가 옆자리로)
    summonRobot: () => { if (!spaced('robot', 0.2) || clip('robot', 1.6)) return; [220, 330, 185, 277].forEach((f, i) => later(() => beep(f, 0.13, 'square', 0.6), i * 170)); }, // 나체를 부를 때: 로봇 목소리
    summonCroc: () => { if (!spaced('croc', 0.2) || clip('croc', 1.8)) return; hiss(0, 0.34, 'bandpass', 6, [[0, 300], [1, 750]], 2, u => u * Math.abs(Math.sin(u * 60))); later(() => thud(1.5, true), 420); }, // 오가를 부를 때: 악어가 입을 벌렸다 다문다
    blast: () => { if (clip('blast', 2)) return; thud(2.4, true); beep(130, 0.5, 'sine', 2, 30); breath(0.7, 2200, 90, 2, false); }, // 나체가 터짐: 폭발
    doorBell: () => { if (clip('doorbell', 1.6)) return; for (let i = 0; i < 4; i++) later(() => beep(i % 2 ? 2350 : 2090, 0.3, 'sine', 0.8 - i * 0.15), i * 120); }, // 너굴의 하트 문: 문에 달린 종
    bossWall: () => { if (spaced('bossWall', 0.05)) beep(640, 0.06, 'triangle', 1, 300); }, // 튕기는 탄이 벽에 맞음: 통
    bossRaise: () => { beep(150, 0.4, 'triangle', 0.8, 520); hiss(0, 0.4, 'bandpass', 1.2, [[0, 350], [1, 1800]], 1.2, u => u * u); }, // 내려찍기 예고: 치켜든다
    bossGust: () => { hiss(0, 0.42, 'bandpass', 0.9, [[0, 300], [0.3, 1900], [1, 400]], 2.2, swell); beep(95, 0.2, 'sine', 1, 45); }, // 날갯짓: 퍼억
    bossWind: () => { hiss(0, 1.6, 'bandpass', 2.2, [[0, 350], [0.4, 900], [0.7, 600], [1, 1100]], 1.3, swell); }, // 바람: 휘이잉
    bossLeaf: () => { hiss(0, 0.2, 'highpass', 0.8, [[0, 2600], [1, 4200]], 1.3, u => swell(u) * (0.4 + 0.6 * Math.random())); hiss(0, 0.24, 'bandpass', 1.4, [[0, 600], [0.5, 1500], [1, 700]], 1.2, swell); }, // 큰 잎을 날림
    bossPhase: () => beep(120, 0.5, 'sawtooth', 0.8, 400),
    warning: () => { for (let i = 0; i < 4; i++) later(() => beep(i % 2 ? 520 : 700, 0.22, 'square', 0.35), i * 300); },
    // 메뉴: 짧고 높은 단말기 삑 소리. 이동은 한 번, 결정은 두 번 올라가는 소리, 뒤로는 내려가는 소리
    uiMove: () => beep(1480, 0.06, 'square', 0.5, 1760),
    coin: () => { beep(2093, 0.07, 'triangle', 0.8); later(() => { beep(3136, 0.3, 'triangle', 0.8); beep(4186, 0.2, 'sine', 0.4); }, 60); }, // 짤랑
    clippy: () => { beep(330, 0.11, 'triangle', 1.2, 210); breath(0.05, 500, 250, 0.6, false); }, // 탁한 '톡'
    uiSelect: () => { beep(1568, 0.05, 'square', 0.3); later(() => beep(2093, 0.08, 'square', 0.3), 55); },
    good: () => [784, 988, 1175, 1568].forEach((f, i) => later(() => { beep(f, i === 3 ? 0.28 : 0.09, 'square', 0.4); beep(f * 2, i === 3 ? 0.28 : 0.09, 'triangle', 0.35); }, i * 70)), // 조작 안내 GOOD!!
    uiBack: () => { beep(1318, 0.04, 'square', 0.25); later(() => beep(880, 0.06, 'square', 0.25), 45); },
    uiError: () => beep(196, 0.12, 'square', 0.35),
    // 페인트통 던지기: 휙 + 쇠 손잡이 달그락 + 안에서 출렁
    lob: () => { if (!clip('swing', 1.5, 0.85)) hiss(0, 0.24, 'bandpass', 1.4, [[0, 450], [0.5, 1900], [1, 800]], 1.6, swell); tick(0.01, 0.05, 2900, 2, 14); tick(0.08, 0.05, 3500, 1.4, 14);
      hiss(0.1, 0.28, 'bandpass', 4, [[0, 380], [0.5, 820], [1, 340]], 1.8, u => swell(u) * (0.6 + 0.4 * Math.sin(u * 30))); },
    // 페인트가 쏟아질 때: 통이 텅 + 넓게 퍼지는 철퍼덕 + 튀는 방울
    paintLand: () => { beep(110, 0.18, 'sine', 1.4, 50); tick(0, 0.09, 1500, 2.4, 12); if (clip('paint', 2)) return; hiss(0, 0.32, 'lowpass', 1.5, [[0, 3000], [1, 320]], 1.9, u => Math.pow(1 - u, 1.6));
      hiss(0.03, 0.22, 'bandpass', 5, [[0, 380], [0.4, 1300], [1, 420]], 1.8, swell); for (let i = 0; i < 4; i++) tick(0.2 + i * 0.06 + Math.random() * 0.03, 0.03, 900 + Math.random() * 900, 1.1, 6); },
    brush: () => breath(0.06, 2400, 1400, 0.25, false),
    lobLand: () => beep(110, 0.18, 'sawtooth', 0.5, 50)
  };
  // 소리마다 곱하는 크기(data/config.js의 sound.levels). 늦게 나는 소리도 later가 같은 크기로 낸다
  for (const [k, v] of Object.entries(C.sound.levels || {})) { const f = SFX[k]; if (f) SFX[k] = (...a) => atLevel(level * v, () => f(...a)); }

  // ---------- 입력 ----------
  const keys = new Set();
  const tapped = new Set(); // 한 프레임 안에 눌렀다 뗀 키도 놓치지 않게
  let frameClicks = []; // 이번 프레임의 왼쪽 클릭(대사 · 창이 떠 있으면 그냥 버려진다)
  let frameTaps = new Set(); // 이번 프레임에 새로 누른 키 (메뉴용)
  const prevActions = {};
  const curActions = {};
  const justPressed = {};
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') { e.preventDefault(); if (!e.repeat) saveCheckpoint(); return; } // 브라우저 '페이지 저장' 대신 게임 저장
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); if (!e.repeat && foePickOn()) undoFoe(); return; } // 소환 되돌리기
    keys.add(e.code);
    if (!e.repeat) tapped.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  // 마우스(펜 태블릿도 마우스로 들어온다): 왼쪽 버튼 하나만 쓴다 — 짧게 클릭 = 펜, 끌기 = 탄막기 마스크, 길게 눌렀다 떼기 = 지우개. 캔버스 픽셀 좌표로 바꿔 둔다
  const mouse = { sx: 0, sy: 0, on: false, left: false, clicks: [] }; // clicks: 이번 프레임에 왼쪽 버튼을 누른 맵 자리들
  function mouseAt(e) {
    const r = canvas.getBoundingClientRect();
    mouse.sx = (e.clientX - r.left) * canvas.width / r.width; mouse.sy = (e.clientY - r.top) * canvas.height / r.height;
    mouse.on = mouse.sx >= VP.x && mouse.sx < VP.x + VP.w && mouse.sy >= VP.y && mouse.sy < VP.y + VP.h;
  }
  addEventListener('mousemove', e => { // 창 밖에서 뗀 버튼은 mouseup이 안 올 수 있어서, 움직일 때 실제 버튼 상태로 맞춘다
    mouseAt(e); if (!(e.buttons & 1)) mouse.left = false;
  });
  const wakeAudio = () => { try { openAudio(); if (audio.state === 'suspended') audio.resume(); loadVoices(); } catch (e) { /* 소리는 없어도 된다 */ } };
  addEventListener('keydown', wakeAudio, { once: true }); addEventListener('mousedown', wakeAudio, { once: true });
  // 막힌 음악은 누른 그 순간에 튼다(사파리는 나중 프레임에서 틀면 또 막는다). 타이틀에서 그 첫 키는 노래만 켜고 넘어가지 않는다
  const wakeBgm = e => { if (!bgmBlocked) return; bgmBlocked = false; if (mode === 'title') tapped.clear(); updateBgm(0); };
  addEventListener('keydown', wakeBgm); addEventListener('click', wakeBgm);
  // ---------- 전체화면 ----------
  // 켜짐은 저장하지 않고 늘 브라우저의 실제 상태를 읽는다(Esc로 풀려도 설정이 맞는다). webkit 이름은 오래된 사파리
  const FS_ROOT = document.documentElement, canFull = !!(FS_ROOT.requestFullscreen || FS_ROOT.webkitRequestFullscreen);
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  function toggleFull() {
    const done = isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (FS_ROOT.requestFullscreen || FS_ROOT.webkitRequestFullscreen).call(FS_ROOT);
    if (done && done.catch) done.catch(() => {}); // 브라우저가 거절하면 그대로 둔다
  }
  // 전체화면은 설정에서만 켜고 끈다: ESC를 브라우저 대신 게임이 받는다(Chrome · Edge. 길게 누르면 풀리는 것은 브라우저가 정한 안전장치라 못 막는다)
  function lockEsc() { const kb = navigator.keyboard; if (isFull() && kb && kb.lock) kb.lock(['Escape']).catch(() => {}); }
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { lockEsc(); fit(); if (quitMenu) renderQuitMenu(); });
  addEventListener('mousedown', e => { mouseAt(e); if (e.button === 0 && sayHit()) { if (sayAge() >= SAY_WAIT) sayPass = true; return; } if (mode === 'hub' && e.button === 0 && (hub.click = hubHit())) hub.click.dbl = e.detail > 1; if (noCoolShown() && (inBox(noCoolBox()) || inBox(refillBox()))) { if (e.button === 0 && !quitMenu && !evoMenu && !choiceMenu && !player.dead) (inBox(noCoolBox()) ? toggleNoCool : refillHearts)(); return; } if (foePickOn() && inBox(foeBox())) { if (e.button === 0) clickFoe(); return; } if (mode !== 'run' || !mouse.on) return; if (e.button === 0 && nextHit() >= 0) { chooseNext(nextHit()); return; } if (e.button === 0) { mouse.left = true; if (player) mouse.clicks.push(mouseWorld()); } });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.left = false; });
  addEventListener('wheel', e => { if (mode === 'hub' && hub.page === 'dex') hub.wheel = (hub.wheel || 0) + e.deltaY * (e.deltaMode ? 20 : 1); }, { passive: true });
  addEventListener('contextmenu', e => { if (mode === 'run') e.preventDefault(); });
  addEventListener('blur', () => { mouse.left = false; });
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
    frameClicks = mouse.clicks; mouse.clicks = [];
    tapped.clear();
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
  function aimAt(m) { // 땍꾸에서 맵 자리 m 쪽으로: 탄은 shot_lift만큼 떠서 보이니 그 높이에서 재야 에임 가운데를 지난다
    const dx = m.x - player.x, dy = m.y - (player.y - C.player.shot_lift), n = Math.hypot(dx, dy);
    return n > 2 ? { x: dx / n, y: dy / n } : null;
  }
  function shootInput() {
    let x = 0, y = 0;
    if (C.player.shoot_directions === 4) return pad ? Core.snap4(pad.axes[2] || 0, pad.axes[3] || 0, C.pad.deadzone) : null;
    let dz = 0;
    if (pad) {
      const ax = pad.axes[2] || 0, ay = pad.axes[3] || 0;
      if (Math.hypot(ax, ay) > C.pad.deadzone) { x = ax; y = ay; dz = C.pad.deadzone; }
    }
    return Core.snap8(x, y, dz);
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
    const color = pick(L.colors);
    lobs.push({ color, art: paintSplat(L.radius, color), sx: player.x, sy: player.y, tx: t.x, ty: t.y, t: 0, T: L.flight_time, dmg: baseDamage() * L.damage_mult });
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
    if (e.dead || unhittable(e) || (e.isBoss && (e.invulnT > 0 || e.stunSafe > 0 || rushing(e)))) return;
    if (e.bot) tutMark('stun');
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
        damageEnemy(e, b.dmg, (e.x - b.tx) / d * 60, (e.y - b.ty) / d * 60);
        stunEnemy(e, b.color);
      }
      splashes.push({ x: b.tx, y: b.ty, t: 1.2, t0: 1.2, kind: 'paint', art: b.art }); // 바닥에 페인트가 쏟아진다
      SFX.paintLand();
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
        b.life = o.life; b.r = o.r; b.dmg = o.dmg;
        b.friendly = o.friendly; b.pierce = o.pierce || 0;
        b.homing = o.homing || 0; b.steady = o.steady || 0; // steady: 손떨림 보정(상점)
        b.kb = o.kb || 1; b.seekT = o.seekT || 0; b.stay = !!o.stay; b.ink = !!o.ink;
        b.maple = o.maple || null; b.swayT = 0; b.side = 0; b.ahead = 0; b.fast = !!o.fast; b.leaf = !!o.leaf; b.through = o.through || null; // 단풍잎(좌우로 흔들림) · 빠른 유도탄 · 뚫고 지나가는 장애물 종류
        b.range = o.range || Infinity; b.tri = !!o.tri; b.acc = o.acc || 0; b.vmax = o.vmax || 0; b.accWait = o.accWait || 0; b.gear = !!o.gear; b.spanner = !!o.spanner; b.letter = !!o.letter; b.gold = !!o.gold; b.twig = !!o.twig; b.log = o.log || 0; /* 통나무: 가운데에서 끝까지의 길이 */ b.spin = 0;
        b.doom = !!o.doom; /* 합동 공격: 끝까지 쫓아와 무조건 맞는 탄 */ b.near = 0; b.owner = o.friendly ? null : curEnemy; // 쏜 적이 쓰러지면 같이 사라진다
        b.src = o.friendly ? null : (o.src || enemyName(curEnemy));
        b.tool = o.tool || 'pen'; b.bonus = !!o.bonus;
        b.bounces = (o.bounces || 0) + mirrorBounces();
        b.hits.length = 0;
        return b;
      }
    }
    return null;
  }
  function clearBullets() { for (const b of bullets) b.active = false; }
  function gimmick() { return (floor && floor.theme && floor.theme.gimmick) || (WORLD && WORLD.gimmick); }
  function stageTitle() {
    if (floor.tutorial) return floor.theme.name;
    return WORLD.deadline ? `${WORLD.name} · ${floor.index + 1}/${WORLD.floors.length} ${floor.theme.name}` : `${WORLD.name} ${floor.index + 1}층 · ${floor.theme.name}`;
  }
  function mirrorBounces() { return WORLD && mode === 'run' && gimmick() === 'layer' ? C.layer.bounces : 0; }
  function enemyBulletCount() { let n = 0; for (const b of bullets) if (b.active && !b.friendly) n++; return n; }

  // ---------- 효과 ----------
  const splashes = [];
  function splash(b) {
    if (splashes.length > 60) splashes.shift();
    const color = b.friendly ? (b.big ? '#fde68a' : '#fb923c') : b.owner && b.owner.bot ? '#3ea6ff' : b.letter ? '#a3e635' : b.gold ? '#ffe600' : b.maple ? '#ff6a2b' : b.twig || b.log ? '#a8713a' : '#f472b6', n = Math.hypot(b.vx, b.vy) || 1;
    splashes.push({ x: b.x, y: b.y, r: b.r, t: 0.18, color });
    burst(b.x, b.y, bulletLift(b), 2 + Math.round(3 * stageDepth()), { colors: [color, '#ffffff'], speed: 45, dx: -b.vx / n, dy: -b.vy / n, size: 2, t: 0.28 }); // 온 쪽으로 튄다
  }
  // 스테이지가 오를수록 0 → 1: 명암 · 필터 · 타격 효과 · 타격 소리가 이만큼 짙어진다
  function stageDepth() { return mode === 'run' && floor && WORLD.floors.length > 1 ? Math.min(1, floor.index / (WORLD.floors.length - 1)) : 0; }
  // 튀는 도트 조각: 높이 z에서 포물선으로 떨어져 바닥에 튕긴다. img가 있으면 그림 조각이다
  const sparks = [], SPARK_MAX = 280;
  function addSpark(s) { if (sparks.length >= SPARK_MAX) sparks.shift(); sparks.push(s); }
  function burst(x, y, z, n, o) { // dx · dy: 쏠리는 방향(없으면 사방)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = o.speed * (0.35 + Math.random() * 0.65), t = o.t * (0.6 + Math.random() * 0.4);
      addSpark({ x, y, z, vx: Math.cos(a) * sp + (o.dx || 0) * sp, vy: (Math.sin(a) * sp + (o.dy || 0) * sp) * 0.6, vz: 30 + Math.random() * o.speed, t, T: t, size: Math.max(1, Math.round(o.size * (0.5 + Math.random() * 0.6))), color: pick(o.colors) });
    }
  }
  function updateSparks(dt) {
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      if ((s.t -= dt) <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vz -= 420 * dt;
      if (s.z < 0) { s.z = 0; s.vz *= -0.4; s.vx *= 0.5; s.vy *= 0.5; }
    }
  }
  function drawSparks() {
    for (const s of sparks) {
      const k = Math.min(1, s.t / s.T * 2), w = s.size, x = Math.round(s.x - w / 2), y = Math.round(s.y - s.z - w);
      ctx.globalAlpha = 0.25 * k; ctx.fillStyle = '#1c1917'; ctx.fillRect(x, Math.round(s.y), w, 1); // 바닥 그림자
      ctx.globalAlpha = k;
      if (s.img) { ctx.drawImage(s.img, s.sx, s.sy, s.sw, s.sw, x, y, w, w); continue; }
      ctx.fillStyle = s.color; ctx.fillRect(x, y, w, w);
      if (w > 2) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x, y, w - 1, 1); ctx.fillStyle = 'rgba(28,16,40,0.45)'; ctx.fillRect(x + 1, y + w - 1, w - 1, 1); ctx.fillRect(x + w - 1, y + 1, 1, w - 1); }
    }
    ctx.globalAlpha = 1;
  }
  let shakeT = 0, shakeA = 0;
  function shake(a, t) { shakeA = a; shakeT = t; }
  // 맞은 자리: 별 모양 번쩍임 + 맞은 쪽으로 튀는 조각
  function hitFx(e, kx, ky) {
    const k = stageDepth(), n = Math.hypot(kx, ky), ux = n ? kx / n : 0, uy = n ? ky / n : 0, S = drawSizeOf(e), z = S * 0.45 + (e.h || 0);
    const x = e.x - ux * S * 0.25, y = e.y - uy * S * 0.12;
    splashes.push({ kind: 'star', x, y: y - z, r: 7 + 5 * k, t: 0.14, t0: 0.14, color: '#facc15', turn: Math.random() < 0.5 });
    burst(x, y, z, Math.round((n ? 5 : 2) + 9 * k), { colors: ['#ffffff', '#fde68a', '#fb923c', shade(e.def.color, 0.2)], speed: 60 + 40 * k, dx: ux, dy: uy, size: 2 + 2 * k, t: 0.35 + 0.15 * k });
  }
  // 지워진 적: 그림이 네모 조각으로 부서져 튀고, 고리와 별이 퍼진다
  function breakFx(e, kx, ky) {
    const k = stageDepth(), S = drawSizeOf(e), z = S * 0.45 + (e.h || 0), n = Math.hypot(kx, ky) || 1, img = sprite(bossLook(e)), g = 3 + Math.round(2 * k);
    splashes.push({ kind: 'star', x: e.x, y: e.y - z, r: 13 + 9 * k, t: 0.2, t0: 0.2, color: '#fb923c', turn: true });
    for (let i = 0; i < 1 + Math.round(k); i++) splashes.push({ kind: 'wave', x: e.x, y: e.y, r: S * (0.45 + 0.25 * i), t: 0.26 + 0.1 * i, t0: 0.26 + 0.1 * i, color: i ? '#fb923c' : '#ffffff' });
    if (img) {
      const c = img.height, fr = img.width === c * 5 ? Core.spriteFrame(1, 1).frame : 0, sw = c / g;
      for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) {
        const ox = (i + 0.5) / g - 0.5, t = 0.45 + Math.random() * (0.2 + 0.2 * k);
        addSpark({ img, sx: fr * c + i * sw, sy: j * sw, sw, size: Math.ceil(S / g), x: e.x + ox * S, y: e.y, z: (e.h || 0) + S * (1 - (j + 1) / g), vx: ox * 90 + kx / n * 45 + (Math.random() - 0.5) * 30, vy: ky / n * 25 + (Math.random() - 0.5) * 30, vz: 40 + Math.random() * 70, t, T: t });
      }
    }
    burst(e.x, e.y, z, Math.round(6 + 14 * k), { colors: ['#ffffff', '#fde68a', shade(e.def.color, 0), shade(e.def.color, 0.35)], speed: 80 + 40 * k, size: 2 + 2 * k, t: 0.5 });
    shake(1 + Math.round(k), 0.1);
  }
  const STAR = [[0, -1], [0.22, -0.22], [1, 0], [0.22, 0.22], [0, 1], [-0.22, 0.22], [-1, 0], [-0.22, -0.22]];
  function drawHitFx(s) { // star: 두 겹 별 · wave: 바닥에 퍼지는 두꺼운 고리(아래쪽에 어두운 테)
    const u = 1 - s.t / s.t0;
    if (s.kind === 'wave') {
      const r = s.r * (0.5 + u * 0.9);
      ctx.globalAlpha = 1 - u;
      for (const [dy, color, w] of [[1.5, '#1c1917', 2], [0, s.color, 3 - 2 * u]]) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(s.x, s.y + dy, r, r * 0.45, 0, 0, Math.PI * 2); ctx.stroke(); }
      return;
    }
    const r = s.r * (u < 0.3 ? 0.6 + u / 0.3 * 0.4 : 1 - (u - 0.3) * 0.8), a = s.turn ? Math.PI / 4 : 0, co = Math.cos(a), si = Math.sin(a);
    ctx.globalAlpha = Math.min(1, (1 - u) * 1.6);
    for (const [m, color, d] of [[1.15, '#1c1917', 1], [1, s.color, 0], [0.62, '#ffffff', 0]]) {
      ctx.fillStyle = color; ctx.beginPath();
      for (const [px, py] of STAR) ctx.lineTo(Math.round(s.x + (px * co - py * si) * r * m) + d, Math.round(s.y + (px * si + py * co) * r * m) + d);
      ctx.closePath(); ctx.fill();
    }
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
  let run, floor, room, roomState, player, enemies, showHitbox = false, time = 0, wtime = 0 /* 적의 시간: 안개 속에서 느리게 흐른다 */, hurtFlashT = 0, flashT = 0, fadeT = 0, warnT = 0;
  let evoMenu = null; // { cands, sel }
  let quitMenu = null; // ESC 나가기 확인 { sel }
  let choiceMenu = null; // 이벤트 선택지 { ev, sel }
  let hitThisRoom = false;
  let finale = null; // 마지막 이야기의 단계(updateFinale)
  // mode: title(타이틀) / hub(작업실) / run(원정) / result(결과)
  let mode = 'title', hub = null, result = null, deathT = 0;

  // ---------- 저장 ----------
  function loadSave() {
    // 예전에는 '디지털 월드'와 같은 이름으로 저장했다. 새 이름이 없으면 그 저장을 읽어 오고, 예전 것은 지우지 않는다
    try { return Core.Meta.normalize(JSON.parse(localStorage.getItem(C.meta.save_key) || localStorage.getItem(C.meta.old_save_key))); }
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
  const DEBUG = new URLSearchParams(location.search).has('debug'); // 시험용 키(B · K)는 주소에 ?debug가 있을 때만
  function randomSeed() { return Math.floor(Math.random() * 1e9) >>> 0; }

  // opts: { partner, world, difficulty }. 없으면 지난번 고른 것.
  // ---------- 중간 저장(Ctrl+S) ----------
  // 층(라운드)마다 한 번만. 쓰러진 뒤 작업실에서 '이어하기'를 고르면 저장한 방 · 깬 방 · 체력 · 장비 · 도구 그대로 이어 간다. 싸우던 방은 그 방의 적만 처음부터, 스페셜은 처음부터
  function saveCheckpoint() {
    if (mode !== 'run' || !run || !player || player.dead || floor.tutorial) return;
    const at = inArena() ? WORLD.floors.length : run.floorIndex;
    if (run.savedFloor === at) { chatEvent('이 층에서는 이미 저장했어요 (층마다 한 번)', 'warn'); SFX.uiError(); return; }
    run.savedFloor = at;
    save.checkpoint = {
      partner: PARTNER.id, world: WORLD.id, difficulty: run.difficulty, level: run.level, seed: run.seed, floorIndex: run.floorIndex, special: inArena(),
      hp: player.hp, form: player.baseForm.id, route: player.route, bond: player.bond, tool: player.tool || 0,
      items: run.items.slice(), gear: run.gear.slice(), codes: Object.assign({}, run.codes), bits: run.bits, keys: run.keys,
      forms: run.forms.slice(), deadline: run.deadline, floorsCleared: run.floorsCleared, bossesKilled: run.bossesKilled - (bossOut && !inArena() ? 1 : 0) /* 흩어지는 중인 보스는 이어할 때 다시 나온다 */,
      fragmentsBonus: run.fragmentsBonus, clippy: run.clippy, paid: run.paid, playT: run.playT, place: inArena() ? null : placeSnapshot()
    };
    writeSave(); SFX.item();
    chatEvent(`저장 완료! 쓰러지면 ${inArena() ? '스페셜 처음' : '이 자리'}부터 다시`, 'save');
    msgEl.innerHTML = '저장했습니다'; msgT = 1.2;
  }
  const mapSign = () => floor.map.rooms.map(r => r.type).join();
  function placeSnapshot() { // 층의 진행: 방마다의 상태와 서 있던 자리. 살아 있는 상태와 섞이지 않게 베껴 둔다
    return JSON.parse(JSON.stringify({ map: mapSign(), room: room.id, x: player.x, y: player.y, state: floor.state, pool: run.pool,
      lectureIdx: floor.lectureIdx, heartN: floor.heartN, heartAt: floor.heartAt, evo: evoWait > 0 || !!evoMenu, finale: !!finale }));
  }
  function restorePlace(saved) { // startFloor 뒤에 부른다. 지도가 달라졌으면(업데이트) 층 처음부터
    if (!saved || saved.map !== mapSign()) return;
    const at = JSON.parse(JSON.stringify(saved)), st = at.state[at.room];
    for (const q of at.state) if (!q.cleared) q.spawned = false; // 싸우던 방의 적은 다시 나온다
    floor.state = at.state; run.pool = at.pool.filter(id => ITEM[id]);
    Object.assign(floor, { lectureIdx: at.lectureIdx, heartN: at.heartN, heartAt: at.heartAt, guide: null });
    talk = null; renderTalk(); stopVoices(); arrived = true; // 층 첫머리의 이야기는 다시 안 나온다
    enterRoom(at.room, st.from);
    if (st.cleared) { player.x = at.x; player.y = at.y; }
    if (at.evo) evoWait = C.boss_out.evo_wait; // 각성을 고르기 전이었다
    if (at.finale) { roomState.pickups = roomState.pickups.filter(q => q.kind !== 'dinner'); startFinale(); } // 밥상은 이야기가 다시 놓는다
  }
  function resumeCheckpoint() {
    const cp = save.checkpoint;
    if (!cp) return;
    newRun(cp.seed, { partner: cp.partner, world: cp.world, difficulty: C.difficulty[cp.difficulty] ? cp.difficulty : 'normal' /* 없어진 모드의 저장은 스테이지 모드로 */, level: cp.level, resume: cp });
  }
  function checkpointLabel() {
    const cp = save.checkpoint, w = cp && D.worlds.find(x => x.id === cp.world);
    return w && w.floors[cp.floorIndex] ? cp.special ? `${w.name} · 스페셜` : `${w.name} · ${cp.floorIndex + 1}층 ${w.floors[cp.floorIndex].name}` : '';
  }

  // 스페셜 스테이지(택청자 전원 · 매니저 7명): 스토리 모드를 끝까지 깬 뒤부터 할 수 있고, 번호는 마지막 스테이지 다음이다
  const specialOpen = () => Core.Meta.storyDone(save);
  const practiceOpen = () => Core.Meta.storyCleared(save, 1); // 작업실의 '연습'
  const canSkip = () => !DIFF.story || (finale ? specialOpen() : Core.Meta.storyCleared(save, floor.index + 1)); // 대화 · 조작 안내를 Esc로 넘길 수 있는지: 스토리는 한 번 깬 스테이지만
  const stageList = w => specialOpen() ? [...w.floors, { name: '스페셜', special: true }] : w.floors;
  function newRun(seed, opts) {
    helpEl.style.visibility = '';
    const o = Object.assign({}, save.last, opts || {});
    PARTNER = D.partners.find(p => p.id === o.partner) || D.partners[0];
    WORLD = D.worlds.find(w => w.id === o.world) || D.worlds[0];
    const diffId = C.difficulty[o.difficulty] && (o.resume || Core.Meta.difficultyUnlocked(save, C.difficulty[o.difficulty])) ? o.difficulty : 'story';
    DIFF = C.difficulty[diffId];
    const level = C.levels[o.level] ? o.level : 'normal'; // 난이도: 하트 수
    if (DIFF.daily_seed && !o.resume) seed = (Core.Meta.dailySeed() + WORLD.id * 7919) >>> 0;
    const L = stageList(WORLD), chosen = L[o.floor] ? o.floor : 0, picked = DIFF.story ? 0 : chosen, from = o.at != null ? o.at : picked; // 작업실에서 고른 시작 스테이지. at: 다시 하기로 시작할 스테이지(고른 것은 그대로 남는다)
    save.last = { partner: PARTNER.id, world: WORLD.id, difficulty: diffId, level, floor: chosen };
    writeSave();
    showHitbox = !!save.options.show_hitbox;
    const start = MON[PARTNER.start_monster];
    const poolRng = Core.mulberry32(seed ^ 0x9e3779b9);
    const bonus = Core.Meta.bonuses(save, HUB.upgrades);
    run = {
      seed, floorIndex: 0, items: [], gear: [] /* 소재장터에서 산 영구 장비 */, codes: {}, tags: {},
      mods: Core.itemMods([], ITEM),
      pool: Core.shuffle(poolRng, D.items.filter(i => i.type !== 'consumable').map(i => i.id)),
      clear: false, bonus,
      bits: bonus.start_bits, keys: 0, clippy: 0, paid: null /* 이어하기: 먼저 끝난 판에서 이미 받은 보상 */,
      kills: {}, bossesKilled: 0, floorsCleared: 0, fragmentsBonus: 0, forms: [start.id],
      rng: Core.mulberry32(seed ^ 0x51ed27),
      difficulty: diffId, level: o.tutorial || DIFF.practice ? 'normal' : level,
      collapseT: 0, buffs: [], playT: 0,
      deadline: WORLD.deadline ? C.deadline.start_hours : null, late: false,
      opened: unlockSnapshot() // 이 판에서 새로 열린 것을 결과 화면에 보여 주려고
    };
    mode = 'run'; result = null; deathT = 0; choiceMenu = null; quitMenu = null; resetDono();
    screenEl.style.display = 'none';
    player = {
      x: FCX, y: FCY,
      baseForm: start, form: start, route: 'normal',
      hp: maxHp(),
      invuln: 0, fireCd: 0, follow: [], bond: 0,
      tempT: 0, exhaustT: 0, aim: { x: 0, y: 1 }, inputDir: { x: 0, y: 1 }, look: { x: 0, y: 1 }, facing: 1, dead: false,
      vx: 0, vy: 0, meleeCd: 0, moveCd: 0, dashT: 0, dashDir: { x: 0, y: 1 }, dashHits: [], h: 0
    };
    evoMenu = null; evoEl.style.display = 'none';
    floaters.length = 0; splashes.length = 0; sparks.length = 0;
    const cp = o.resume;
    if (cp && MON[cp.form] && WORLD.floors[cp.floorIndex]) { // 이어하기
      run.items = cp.items.filter(id => ITEM[id]);
      run.mods = Core.itemMods(run.items, ITEM);
      run.tags = Core.itemTags(run.items, ITEM);
      run.pool = run.pool.filter(id => !run.items.includes(id));
      Object.assign(run, { gear: (cp.gear || []).filter(k => C.shop[k]), codes: cp.codes || {}, bits: cp.bits || 0, keys: cp.keys || 0, forms: cp.forms || run.forms,
        deadline: cp.deadline, late: cp.deadline === 0 /* 휴재에 들어가면 0에서 멈춘다 */, floorsCleared: cp.floorsCleared || 0, bossesKilled: cp.bossesKilled || 0,
        fragmentsBonus: cp.fragmentsBonus || 0, clippy: cp.clippy || 0, playT: cp.playT || 0, paid: cp.paid || null, savedFloor: cp.special ? WORLD.floors.length : cp.floorIndex });
      player.baseForm = player.form = MON[cp.form]; player.route = cp.route || 'normal';
      player.bond = cp.bond || 0; player.tool = cp.tool || 0;
      player.hp = Math.min(maxHp(), Math.max(0.5, cp.hp));
      startFloor(cp.floorIndex); if (cp.special) startSpecial(); else restorePlace(cp.place);
      chatEvent(`이어하기: ${cp.special ? '스페셜' : WORLD.floors[cp.floorIndex].name}${cp.place ? ', 저장한 자리에서' : '부터 다시'}`, 'save');
    } else if (o.tutorial) startFloor(0, o.tutorial);
    else if (from >= WORLD.floors.length) { startFloor(WORLD.floors.length - 1); startSpecial(); }
    else startFloor(from);
    showMsg(inArena() ? '스페셜 스테이지' : stageTitle(), 1.6);
  }

  // 결과 화면의 R: 못 깬 스테이지의 처음부터(끝까지 깼으면 작업실에서 고른 스테이지부터)
  function retryRun() { newRun(randomSeed(), result.how === 'clear' ? null : { at: result.special ? WORLD.floors.length : result.floor - 1 }); }
  const retryTip = () => result.how === 'clear' ? 'R 바로 다시 하기' : `R ${result.special ? '스페셜 ' : result.floor}스테이지부터 다시 하기`;

  function maxHp() { return C.levels[run.level].hearts; } // 난이도가 정한 칸 수: 아이템 · 강화는 닳은 하트만 채운다
  // 지금 열려 있는 것들
  function unlockSnapshot() {
    const out = [];
    for (const [id, d] of Object.entries(C.difficulty)) if (Core.Meta.difficultyUnlocked(save, d)) out.push(`게임모드 ${d.label}`);
    if (practiceOpen()) out.push('연습');
    if (specialOpen()) out.push('스페셜 스테이지');
    return out;
  }

  // 런을 끝내고 결과를 저장한다 (쓰러짐 · 클리어 · 포기 모두)
  function endRun(how) {
    talk = null; chatLog = []; renderTalk(); tut = null; toolTip = null; cutIn = null; resetDono(); stroke = null; strokes = [];
    if (mode !== 'run') return;
    const special = inArena();
    resetFinale();
    const earned = { floorsCleared: run.floorsCleared, bossesKilled: run.bossesKilled, codes: run.codes, fragmentsBonus: run.fragmentsBonus,
      gold: DIFF.fragments ? Math.max(0, Math.floor(run.bits - run.bonus.start_bits)) : 0 }; // 남은 골드는 모아 둔다. 비상금은 빼서 켰다 끄기만 해서는 안 모인다
    const fresh = Core.Meta.unpaid(earned, run.paid); // 이어하기로 같은 보상을 두 번 받지 않게
    const res = {
      floorsCleared: fresh.floorsCleared, bossesKilled: fresh.bossesKilled, clear: how === 'clear', gold: fresh.gold,
      codes: fresh.codes, kills: run.kills, forms: run.forms,
      fragmentsBonus: fresh.fragmentsBonus + (how === 'clear' && run.deadline != null && !run.late ? Math.floor(run.deadline) * C.deadline.fragments_per_hour : 0),
      world: WORLD.id, difficulty: run.difficulty,
      fragmentMult: DIFF.fragments * (run.late ? C.deadline.late_fragments : 1)
    };
    const out = DIFF.practice ? { save, fragments: 0 } : Core.Meta.commitRun(save, res, C.meta.fragments); // 연습은 기록에 남기지 않는다
    save = out.save;
    if (how === 'clear' && save.checkpoint && save.checkpoint.world === WORLD.id && save.checkpoint.difficulty === run.difficulty) delete save.checkpoint; // 끝까지 깼으면 중간 저장은 지운다
    else if (save.checkpoint && run.savedFloor != null) save.checkpoint.paid = Core.Meta.paidMax(run.paid, earned);
    if (special && how !== 'clear' && specialOpen()) save.last.floor = WORLD.floors.length; // 로비에서도 스페셜 스테이지가 골라져 있다
    writeSave();
    const after = unlockSnapshot();
    const unlocked = after.filter(x => !run.opened.includes(x));
    const killTotal = Object.values(run.kills).reduce((a, b) => a + b, 0);
    result = { how, res, fragments: out.fragments, killTotal, deadline: run.deadline, late: run.late, floor: floor.index + 1, special, bosses: run.bossesKilled, level: run.level, form: player.baseForm, seed: run.seed,
      bitsLost: run.bits, items: heldItems().length, unlocked, world: WORLD, diff: DIFF, partner: PARTNER };
    evoMenu = null; choiceMenu = null; quitMenu = null; evoEl.style.display = 'none';
    msgEl.textContent = ''; msgT = 0;
    mode = 'result';
    if (how !== 'quit') { result.overT = 0; screenEl.style.display = 'none'; } else renderResult(); // 쓰러지면 사과 장면, 다 깨면 업로드 완료 장면부터
  }
  function stat(k) {
    return player.form.stats[k] * (run.mods[k] || 1) * buffMult(k);
  }
  const bondGain = v => v * run.mods.bond * buffMult('bond'); // 몰입이 차는 양(아이템 · 헤드셋 배율)
  function buffMult(k) { let m = 1; for (const b of run.buffs || []) if (b.stat === k) m *= b.mult; for (const g of run.gear || []) if (C.shop[g].stat === k) m *= C.shop[g].mult; return m; }

  function startFloor(i, tutorial) { // tutorial: 작업실의 '연습'에서 여는 연습 스테이지(data/tutorial.js). true 조작 배우기 · 'free' 몬스터를 고르는 마지막 방만
    run.floorIndex = i; resetFinale();
    const th = tutorial === 'free' ? { ...D.tutorial, ...D.tutorial.free } : tutorial ? D.tutorial : WORLD.floors[i];
    const fseed = (1000 + (i + 1) * 7919) >>> 0; // 적 배치는 매번 같고, 작은 방 자리는 원정마다 다르다(이어하기는 같은 시드라 그대로)
    const layout = tutorial ? th.layout : Core.DungeonGenerator.spreadSides(th.layout, Core.mulberry32((run.seed + fseed) >>> 0));
    const map = Core.DungeonGenerator.fromLayout(layout, fseed, tutorial);
    floor = {
      index: i, tutorial: !!tutorial, free: tutorial === 'free', seed: fseed, theme: th, map, lectureIdx: 0,
      state: map.rooms.map(r => ({
        visited: false, known: false,
        cleared: !tutorial && !(r.type === 'normal' || r.type === 'boss'),
        spawned: false, pedestal: null, trapdoor: false, bossDone: false,
        pickups: [], shop: null, event: null, found: false
      }))
    };
    for (const d of [BOSS[th.boss], ...th.enemies.map(id => ENEMY[id])]) if (d) sprite(d.sprite); // 처음 나올 때 그림이 늦지 않게
    if (BOSS[th.boss]) { sprite(bossEyes(BOSS[th.boss].sprite)); for (const ph of BOSS[th.boss].phases) if (ph.sprite) sprite(ph.sprite); } // 연습 스테이지에는 보스가 없다
    if (tutorial || i === 0) sprite(D.tutorial.bot.sprite);
    if (tutorial) for (const e of D.enemies.concat(D.bosses, D.bosses.flatMap(b => b.phases.filter(ph => ph.sprite)))) sprite(e.sprite); // 마지막 방의 고르는 칸
    enterRoom(map.start, null);
    lectureT = 3;
    arrived = true; arriveFade = 0;
    if (tutorial) return;
    if (th.story) startTalk(th.story.intro);
    floor.guide = i === 0 && WORLD.deadline && !DIFF.practice && (!guideShown || DIFF.story) ? 'wait' : null; // 나이트봇의 조작 안내(updateGuide). 게임을 켤 때마다 한 번, 게임오버 뒤 다시 할 때는 생략
    if (i === 0) { if (talk) arrived = false; else arriveAtTop(); }
    if (WORLD.deadline) voice('stage_' + (i + 1)); // 공정 시작 한마디(녹음이 있는 스테이지만)
  }

  // ---------- 이야기 (정해진 대사, 오른쪽 위 '다음' 버튼으로 넘김 · Esc 건너뛰기) ----------
  let talk = null, lectureT = 0;
  // 보스방 순서: 들어가면 보스는 맵 아래쪽에서 가만히 있고 땍꾸는 움직일 수 있다 → 방 위쪽 3분의 1을 지나면 WARNING · 이름 → 대사 → 체력 바가 차오름 → 전투
  let bossIntro = null; // WARNING · 이름: { t 남은 시간, boss }. 이 동안 조작 · 전투가 모두 멈춘다
  let bossFill = null; // 체력 바가 0에서 차오르는 중: { t 지난 시간 }. 대사가 끝날 때까지 기다렸다가 흐르고, 다 차면 전투
  function checkBossSight() {
    const b = room.type === 'boss' && !player.dead && enemies.find(e => e.asleep);
    if (!b || (b.y > FCY ? player.y - FLOOR.y0 : FLOOR.y1 - player.y) < (FLOOR.y1 - FLOOR.y0) * C.boss_warning.at) return; // 들어온 쪽(보통 위)에서 이만큼 지나면
    if (dono.video || dono.wheel) closeDono();
    b.asleep = false; b.spawnT = 0;
    voice('boss'); warnT = C.boss_warning.time; SFX.warning();
    chatEvent(`보스 ${b.name} 등장!`, 'boss');
    deadlineFx = { t: C.deadline_lines.fx_time, x: b.x, y: b.y - (b.def.size || 48) / 2 };
    bossIntro = { t: C.boss_warning.time, boss: b };
  }
  function updateBossIntro(dt) {
    if ((bossIntro.t -= dt) > 0) return;
    const b = bossIntro.boss;
    bossIntro = null; bossFill = { t: 0 };
    if (floor.theme.story) startTalk(floor.theme.story.boss, b);
  }
  // 보스를 쓰러뜨린 뒤: 멈칫(hit) → 응원 한마디('다음' 버튼) → 도트가 갈라져 흩어짐(gone) → 보상이 흩뿌려짐 → 잠시 뒤 각성 고르기(evoWait). 보상 전까지 조작 · 전투가 멈춘다
  let bossOut = null, evoWait = 0; // bossOut: { boss, stage, t, cells }
  function startBossOut(e) {
    if (finale) { if (bossOut) dropDuel(bossOut.boss); finale.duel++; } // 한꺼번에 싸우는 중이라 앞 보스가 덜 흩어졌으면 바로 마친다
    e.name = e.def.name; e.act = null; e.h = 0;
    bossOut = { boss: e, stage: 'hit', t: 0, cells: null };
  }
  function updateBossOut(dt) {
    const O = C.boss_out, b = bossOut; b.t += dt; enemies = enemies.filter(e => !e.dead); // 쓰러진 보스가 겹쳐 그려지지 않게
    if (b.stage === 'hit') {
      if (b.t < O.hit) return;
      b.stage = 'gone'; b.t = 0;
      if (!finale && floor.theme.boss === b.boss.def.id && floor.theme.story) startTalk(floor.theme.story.outro, b.boss); // 대사가 끝나야 gone이 흐른다
      return;
    }
    if (!b.cells) { b.cells = makeBossCells(b.boss); SFX.bossBoom(); SFX.bossGone(); }
    if (b.t < O.gone) return;
    bossOut = null;
    if (finale) { dropDuel(b.boss); return; }
    chatEvent(`${enemyName(b.boss)} 픽셀 해제! 방송으로 복귀`, 'boss');
    if (!floor.tutorial) scatterRewards(b.boss); // 연습에는 보상이 없다
    if (!roomState.cleared && !enemies.some(e => !e.dead)) onRoomCleared();
    if (room.type === 'boss') showMsg(`${enemyName(b.boss)} 복귀 완료!`, 1.5);
  }
  // 그림을 작은 칸으로 나눈다. 칸마다 떨어져 나가는 때와 날아가는 쪽이 다르고, 위쪽부터 흩어진다. 큰 조각(6칸)끼리 먼저 벌어진다
  function makeBossCells(e) {
    const img = sprite(bossLook(e)); if (!img) return [];
    const n = Math.floor(img.height / 2), out = [], crack = {};
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = Math.floor((i + (j >> 2)) / 6) + ',' + Math.floor((j + (i >> 2)) / 6), q = crack[k] || (crack[k] = { x: (i / n - 0.5) * 9 + Math.random() * 3 - 1.5, y: (j / n - 0.5) * 7 });
      out.push({ i, j, q, wait: j / n * 0.55 + Math.random() * 0.3, vx: (i / n - 0.5) * 46 + (Math.random() - 0.5) * 30, vy: -14 - Math.random() * 34 });
    }
    return out;
  }
  function drawBossOut() {
    const { boss: e, stage, t, cells } = bossOut, O = C.boss_out, S = drawSizeOf(e), face = player.x < e.x ? -1 : 1, img = sprite(bossLook(e));
    if (stage === 'hit' || !cells || !img) {
      const hit = stage === 'hit', x = e.x + (hit ? Math.round(Math.sin(t * 70) * 2 * (1 - t / O.hit)) : 0);
      drawShadow(e.x, e.y, S * 0.7);
      drawBody(x, e.y, S, e.def.color, 'B', { sprite: bossLook(e), tint: hit && Math.floor(t * 16) % 2 ? '#ffffff' : null, facing: face, anim: 0 });
      return;
    }
    const n = Math.floor(img.height / 2), w = S / n, open = Math.min(1, t / O.crack), soft = open * (2 - open);
    ctx.globalAlpha = Math.max(0, 1 - t / O.gone); drawShadow(e.x, e.y, S * 0.7);
    for (const c of cells) {
      const u = Math.max(0, Math.min(1, (t - O.crack - c.wait * (O.gone - O.crack) * 0.65) / ((O.gone - O.crack) * 0.4)));
      if (u >= 1) continue;
      ctx.globalAlpha = (1 - 0.3 * soft) * (1 - u); // 전체가 옅어지고, 떨어져 나간 칸은 더 투명해진다
      const z = w * (1 - 0.5 * u), dx = (c.i + 0.5) * w - S / 2 + c.q.x * soft + c.vx * u, dy = (c.j + 0.5) * w - S + c.q.y * soft + c.vy * u;
      ctx.save(); ctx.translate(e.x, e.y); ctx.scale(face, 1);
      ctx.drawImage(img, c.i * 2, c.j * 2, 2, 2, dx - z / 2, dy - z / 2, z, z);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  // 상자 · 이벤트 골드: (x, y)에서 한 개씩 둘레로 튀어 나가고, 주울 때마다 짤랑
  function scatterCoins(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = (i + Math.random() * 0.6) / n * Math.PI * 2, d = 40 + Math.random() * 24, to = inFloor(x + Math.cos(a) * d, y + Math.sin(a) * d, 6);
      roomState.pickups.push({ x, y, kind: 'bits', amount: 1, fly: { x0: x, y0: y, x1: to.x, y1: to.y, t: 0, T: C.drops.boss_scatter.fly * (0.8 + Math.random() * 0.4) } });
    }
  }
  // 보스 보상: 방 안 네 군데를 무작위로 골라 골드 · 클리피를 나눠 던진다(서로 · 가운데와 떨어지고, 장애물 위는 피한다)
  function scatterRewards(e) {
    const R = C.drops.boss_scatter, spots = [], free = (p, gap) => spots.every(s => Math.hypot(s.x - p.x, s.y - p.y) >= gap) && Math.hypot(p.x - FCX, p.y - FCY) >= R.center
      && !(roomState.obs || []).some(o => !o.dead && Math.abs(p.x - o.x) < o.w / 2 + R.spread && Math.abs(p.y - o.y) < o.h / 2 + R.spread);
    for (let k = 0; spots.length < R.spots; k++) {
      const p = { x: FLOOR.x0 + R.edge + Math.random() * (FLOOR.x1 - FLOOR.x0 - R.edge * 2), y: FLOOR.y0 + R.edge + Math.random() * (FLOOR.y1 - FLOOR.y0 - R.edge * 2) };
      if (k > 300 || free(p, R.gap)) spots.push(p); // 자리가 정 없으면 그냥 놓는다
    }
    const toss = (kind, i) => {
      const s = spots[i % R.spots], a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * R.spread, to = inFloor(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, 6);
      roomState.pickups.push({ x: e.x, y: e.y, kind, amount: 1, fly: { x0: e.x, y0: e.y, x1: to.x, y1: to.y, t: 0, T: R.fly * (0.8 + Math.random() * 0.4) } });
    };
    for (let i = 0; i < C.drops.boss_bits; i++) toss(e.def.reward || 'bits', i); // 너굴은 골드 대신 클리피(bosses.js reward)
    for (let i = 0; i < C.clippy.boss; i++) toss('clippy', C.drops.boss_bits + i); // 골드가 적게 간 곳부터
    SFX.coin();
  }
  function updateBossFill(dt) { if ((bossFill.t += dt) >= C.boss_warning.fill + 0.2) bossFill = null; } // 다 차면 잠깐 보여 주고 시작
  // 첫 방: 방송 중에는 가운데에 있다가, 원고로 빨려 들어갈 때(또는 대사를 건너뛰면) 캠 화면(drawCamScene) 가운데에서 게임 화면이 커지며 빨려 들고(drawCamWarp) 하얗게 번쩍인 뒤 맵 위쪽에서 시작한다
  let arrived = true, arriveFade = 0;
  const GUIDE_OUT = 1.1, GUIDE_IN = 0.8;
  function startArriveFade() { if (!arrived && !(arriveFade > 0)) { arriveFade = GUIDE_OUT + GUIDE_IN; standAtTop(); SFX.roar(); } }
  function arriveAtTop() { arrived = true; standAtTop(); }
  function standAtTop() { // 말풍선이 얼굴을 가리지 않는 높이에 선다
    player.x = FCX; player.y = FLOOR.y0 + 60; player.vx = player.vy = 0;
  }
  // 캠 화면 소리: 타닥타닥 몇 번 치고 쉬다가, 가끔 마우스를 딸깍딸깍. 화면이 이상해지면(suck) 놀라서 마우스만 마구 누른다
  let camKeyT = 0.4, camKeys = 5, camClick = false;
  function updateCamSound(dt) {
    if (!camScene() || camEnd() || arriveFade > 0 || (camKeyT -= dt) > 0) return;
    if (talkFx() === 'suck') { SFX.mouse(); camKeyT = 0.16 + Math.random() * 0.3; return; }
    if (camKeys-- > 0) { SFX.key(); camKeyT = 0.11 + Math.random() * 0.11; return; }
    if (camClick = !camClick) SFX.dblClick(); // 두 번 쉴 때마다 한 번
    camKeys = 3 + Math.floor(Math.random() * 4); camKeyT = 1.2 + Math.random();
  }
  function updateArriveFade(dt) {
    updateCamSound(dt);
    if (!arrived && !talk) startArriveFade();
    if (arriveFade > 0) arriveFade -= dt;
    if (!arrived && arriveFade > 0 && arriveFade <= GUIDE_IN) { arriveAtTop(); flashT = 0; } // 모니터가 화면을 꽉 채운 순간
  }
  function drawArriveFade() { // 게임 화면이 꽉 찰 때 하얗게 번쩍 → 게임 화면이 드러난다
    if (!(arriveFade > 0)) return;
    const a = arriveFade > GUIDE_IN ? 1 - (arriveFade - GUIDE_IN) / 0.25 : arriveFade / GUIDE_IN;
    if (a > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, a)})`; ctx.fillRect(0, 0, W, H); }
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
    if (kind === 'clear' && Math.random() < 0.35) { const L = C.donations.manager, N = C.donations.manager_names; chatLog.push({ who: '매니저 ' + pick(N), text: pick(L), t0: now + 0.6 }); }
    if (pool && Math.random() < chance) {
      chatLog.push({ who: pick(CHAT_NICKS), viewer: true, text: pick(pool), t0: now + 0.35 });
    }
    if (chatLog.length > 40) chatLog = chatLog.slice(-40);
  }
  // ---------- 택청자 후원: 영상 도네이션(화면 일부를 가림) · 룰렛 후원(돌려서 효과) ----------
  // 싸우는 방에서만 가끔 온다. 대사 중에는 멈춘다
  let dono = { next: 0, video: null, wheel: null };
  function resetDono() { dono = { next: C.donations.first_delay, video: null, wheel: null }; C.donations.pictures.forEach(sprite); } // 그림은 미리 불러 둔다
  function donoNick() { return pick(CHAT_NICKS); }
  function donoAmount() { const A = C.donations.amounts; return pick(A).toLocaleString(); }
  // 룰렛이 돈 각도로 못 16개를 지날 때마다 소리를 낸다: 빠를 때는 타라라락, 멈출수록 느려진다(룰렛 방 · 룰렛 후원)
  function spinTick(s, ang) { const n = Math.floor(ang / (Math.PI / 8)); if (n !== s.pin) { if (s.pin != null) SFX.wheel(); s.pin = n; } }
  const wheelSegs = () => C.donations.roulette; // 룰렛 후원의 칸(하트는 없다)
  function donoAngle(wl) {
    const k = Math.min(1, wl.t / C.donations.spin_time), ease = 1 - Math.pow(1 - k, 3);
    return (-Math.PI / 2 - (wl.pick + 0.5) * (Math.PI * 2 / wheelSegs(wl).length) + Math.PI * 2 * 5) * ease;
  }
  function updateDono(dt) {
    const D2 = C.donations;
    if (dono.video && (dono.video.t -= dt) <= 0) dono.video = null;
    if (dono.wheel) {
      const w = dono.wheel; w.t += dt;
      if (!w.done) spinTick(w, donoAngle(w));
      if (!w.done && w.t >= D2.spin_time) { w.done = true; applyRoulette(wheelSegs(w)[w.pick]); }
      if (w.t >= D2.spin_time + D2.result_time) dono.wheel = null;
    }
    const fight = room.type !== 'start' && roomState.spawned && !roomState.cleared && enemies.length > 0;
    const loop = fight && !(warnT > 0) && enemies.find(e => e.isBoss && !e.dead && !e.asleep && e.def.video_loop);
    if (loop && !dono.video && !dono.wheel) { // 너굴: 영상 후원이 왼쪽 위 → 오른쪽 위 → 오른쪽 아래 → 왼쪽 아래로 쉬지 않고 돈다
      const L = loop.def.video_loop, first = dono.corner == null, i = dono.corner = first ? 0 : (dono.corner + 1) % 4;
      dono.video = { t: L.time, max: L.time, who: donoNick(), amt: donoAmount(), cx: i === 1 || i === 2, cy: i > 1, w: L.w, h: L.h, title: pick(D2.videos) };
      if (first) { chatEvent('너굴이 영상 후원을 마구 틉니다!', 'dono'); voice('dono'); }
    }
    if (!fight || dono.video || dono.wheel) return;
    if ((dono.next -= dt) > 0) return;
    dono.next = D2.every[0] + Math.random() * (D2.every[1] - D2.every[0]);
    const who = donoNick(), amt = donoAmount();
    const video = Math.random() < 0.5; // 절반은 영상 자리, 절반은 룰렛
    if (video && Math.random() < D2.picture_chance) { // 영상 대신 이미지 후원: 짤랑 소리와 함께 아무 그림이 아무 자리에 잠깐
      dono.video = { t: D2.picture_time, max: D2.picture_time, who, amt, img: pick(D2.pictures), rx: Math.random(), ry: Math.random() };
      chatEvent(`${who}님 이미지 후원 ${amt}원!`, 'dono'); SFX.dono(); voice('dono');
    } else if (video) {
      const corners = [[0, 0], [1, 0], [0, 1], [1, 1]], [cx, cy] = corners[Math.floor(Math.random() * 4)];
      dono.video = { t: D2.video_time, max: D2.video_time, who, amt, cx, cy, title: pick(D2.videos) };
      chatEvent(`${who}님 영상 후원 ${amt}원: ${dono.video.title}`, 'dono'); voice('dono');
    } else {
      dono.wheel = { t: 0, pick: Math.floor(Math.random() * wheelSegs().length), who, amt, done: false };
      chatEvent(`${who}님 룰렛 후원 ${amt}원! 돌립니다`, 'dono'); voice('dono'); voice('roulette_spin', true);
    }
  }
  // 대사 · 진화 · 선택 메뉴가 열리면 후원 창은 바로 끝낸다(돌던 룰렛은 결과만 적용). 창이 남아 게임이 멈춘 것처럼 보이지 않게
  function closeDono() {
    if (dono.wheel && !dono.wheel.done) applyRoulette(wheelSegs(dono.wheel)[dono.wheel.pick]);
    dono.video = null; dono.wheel = null;
    dono.next = Math.max(dono.next, C.donations.first_delay);
  }
  function applyRoulette(r) {
    if (r.stat) run.buffs.push({ id: 'roulette', name: `룰렛 ${r.label}`, stat: r.stat, mult: r.mult, t: r.time, max: r.time });
    chatEvent(`룰렛 결과: ${r.label}${r.time ? ` (${r.time}초)` : ''}`, r.good ? 'clear' : 'warn');
    floatText(player.x, player.y - 46, r.label, r.good ? '#fde68a' : '#fca5a5');
    if (r.good) SFX.item(); else { SFX.uiError(); voice(r.stat === 'speed' ? 'slow' : 'roulette_bad', true); } // 룰렛 안내가 끝난 뒤에
  }
  function drawDono() {
    if (!dono.video && !dono.wheel) return;
    ctx.save(); ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    const v = dono.video, D2 = C.donations;
    if (v && v.img) { // 이미지 후원 창: 아무 자리에 그림 한 장. picture_fade초 동안 나타나고 사라진다
      const img = sprite(v.img);
      if (img) {
        const k = Math.min(VP.w * D2.picture_size[0] / img.width, VP.h * D2.picture_size[1] / img.height), w = Math.round(img.width * k), h = Math.round(img.height * k);
        const x = VP.x + 6 + Math.round(v.rx * Math.max(0, VP.w - w - 12)), y = VP.y + 36 + Math.round(v.ry * Math.max(0, VP.h - h - 42));
        const head = `${v.who}님 이미지 후원 ${v.amt}원`, hw = Math.max(w, pxWidth(head, true) + 8);
        ctx.globalAlpha = Math.max(0, Math.min(1, (v.max - v.t) / D2.picture_fade, v.t / D2.picture_fade));
        ctx.fillStyle = PX.line; ctx.fillRect(x - 1, y - 16, w + 2, h + 17); ctx.fillRect(x - 1, y - 16, hw + 2, 16);
        ctx.fillStyle = PX.selLine; ctx.fillRect(x, y - 15, hw, 15);
        pxText(head, x + 4, y - 14, PX.white, true);
        ctx.drawImage(img, x, y, w, h);
      }
    } else if (v) { // 영상 후원 창: 화면 구석을 크게 가린다. 빨간 제목줄 · 움직이는 '영상' · 아래 재생 막대
      const w = Math.round(VP.w * (v.w || 0.46)), h = Math.round(VP.h * (v.h || 0.42)), pop = Math.min(1, (v.max - v.t) * 6, v.t * 6);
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
        const l = Math.max(x, bx), r = Math.min(x + w, bx + 34);
        if (r > l) ctx.fillRect(l, vy + 6 + (i * 13) % Math.max(1, vh - 16), r - l, 8);
      }
      const big = v.title, bw = pxWidth(big, true) * 2, bob = Math.floor(t * 4) % 2;
      pxText(big, x + Math.round((w - bw) / 2), vy + Math.round(vh / 2) - 12 - bob * 2, PX.white, true, 2);
      ctx.fillStyle = '#3f3f46'; ctx.fillRect(x, y + h - 8, w, 8);
      ctx.fillStyle = PX.selLine; ctx.fillRect(x, y + h - 8, Math.round(w * (1 - v.t / v.max)), 8);
    }
    const wl = dono.wheel;
    if (wl) { // 룰렛: 가운데 위. 칸들이 돌다가 멈추고, 결과 글자
      const segs = wheelSegs(wl), n = segs.length, R = 38, cx = VP.x + Math.round(VP.w / 2), cy = VP.y + 52 + R;
      const ang = donoAngle(wl);
      ctx.fillStyle = PX.line; ctx.beginPath(); ctx.arc(cx, cy, R + 3, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = segs[i].good ? (i % 2 ? '#fde68a' : '#fef3c7') : (i % 2 ? '#fecaca' : '#e5e7eb');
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
        const r = segs[wl.pick], s = `${r.label}${r.time ? ` ${r.time}초` : ''}!`, sw = pxWidth(s, true) * 2 + 12;
        const rx = cx + R + 10; // 결과: 룰렛 오른쪽(아래의 땍꾸를 가리지 않게)
        ctx.fillStyle = PX.line; ctx.fillRect(rx - 1, cy - 15, sw + 2, 30);
        ctx.fillStyle = r.good ? '#fde68a' : '#fecaca'; ctx.fillRect(rx, cy - 14, sw, 28);
        pxText(s, rx + 6, cy - 12, PX.ink, true, 2);
      }
    }
    ctx.restore();
  }
  // 머리 위 닉네임: 팬(적)은 닉네임, 보스는 노랑, 땍꾸는 빨강. 화면 픽셀(1:1)로, 검은 외곽선
  function outlineText(s, x, y, c) {
    const sh = fontSheet(c), line = fontSheet(PX.line);
    if (sh && line && s) ctx.drawImage(pxStrip(sh, String(s), true, line), x - 1, y - 1);
  }
  function drawNameTags() {
    ctx.save(); ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    const tag = (wx, topY, s, c) => {
      const sx = Math.round(VIEW.cx + (wx - cam.x) * VIEW.z), sy = Math.round(VIEW.cy + (topY - cam.y) * VIEW.z) - PXF.line - 2;
      const w = pxWidth(s, true), x = sx - Math.round(w / 2);
      outlineText(s, x, sy, c);
    };
    for (const e of enemies) {
      if ((e.spawnT > 0 && !(e.cast && e.asleep)) || e.hidden || e.dead || e.bot || e.bench) continue;
      const size = e.def.size * (e.sizeMult || 1);
      tag(e.x, e.y - size - (e.h || 0) - 7, enemyName(e), e.isBoss ? '#fde047' : PX.white);
    }
    const band = player && run.items.some(x => ITEM[x] && ITEM[x].effects.some(ef => ef.type === 'headband'));
    if (player && !player.dead) tag(player.x, player.y - AVATAR_SIZE - (player.h || 0) + 2 - (band ? 4 : 0), '땍꾸', '#f87171'); // 머리띠 귀 위로
    ctx.restore();
  }
  const isChatLine = l => l[0] === '채팅' || l[0].startsWith('시청자 ') || (l[0] !== '땍꾸' && !isMgr(l[0])); // 보스전 대사 사이에 올라오는 시청자 · 후원 채팅(매니저 · 땍꾸가 아닌 이름)
  function startTalk(lines, boss, cast) { // cast: 땍꾸가 아닌 사람의 말풍선을 띄울 자리(채팅창이 없을 때)
    // boss: 매니저 대사가 이 보스의 말풍선이 되고, 채팅 반응은 멈추지 않고 옆에 올라온다
    if (DIFF.practice || !(lines && lines.length)) return; // 연습 모드는 이야기 없이
    const now = performance.now() / 1000; // 지난 대사의 강조는 끈다(방금 올라온 보스 등장 줄은 둔다)
    for (const m of chatLog) if (m.focus && now - m.t0 > 0.5) m.focus = false;
    talk = { lines: boss ? lines.filter(l => !isChatLine(l)) : lines, all: lines, boss, i: 0, cast, age: 0 }; renderTalk();
  }
  function renderTalk() {
    talkEl.style.display = 'none';
    if (!talk) { if (player && player.exprT > 900) setExpr('normal', 0); return; }
    const [who, text, cue] = talk.lines[talk.i];
    talk.by = who === '땍꾸' ? null : talk.boss || (talk.cast ? talk.cast() : null);
    if (who === '땍꾸' || talk.by) talk.say = text.replace(/^\(픽셀\) /, ''); else { talk.say = null; chatPush(who, text, true); } // 스테이지 · 보스 대사 채팅은 강조
    if (who === BOT) botVoice(text);
    talk.t0 = performance.now() / 1000; talk.age = 0;
    if (talk.boss) for (let j = talk.all.indexOf(talk.lines[talk.i]) + 1; j < talk.all.length && isChatLine(talk.all[j]); j++) chatPush(talk.all[j][0], talk.all[j][1]);
    if (cue && cue.expr) setExpr(cue.expr, 999);
    if (cue && cue.voice) voice(cue.voice);
    const prev = talk.i > 0 && talk.lines[talk.i - 1][2];
    if (cue && cue.fx === 'arrive' && !(prev && prev.fx === 'arrive')) startArriveFade(); // 빨려 들어간 뒤: 어두워졌다 밝아지면 원고 안
  }
  // 대사에 붙은 연출(fx): live 캠 화면 · suck 화면 전체가 지지직거리며 흔들림(drawCamWarp) · arrive 도착해서 두리번 · ready 준비
  function talkFx() { const cue = talk && talk.lines[talk.i][2]; return cue ? cue.fx : null; }
  function talkFxT() { return talk ? performance.now() / 1000 - talk.t0 : 0; }
  function applyTalkFx() {
    const fx = talkFx(), t = talkFxT();
    if (!player || !fx) return;
    if (fx === 'live' || fx === 'ready') player.look = { x: 0, y: 1 }; // 카메라(시청자)를 본다
    if (fx === 'suck') player.look = { x: 0, y: -1 }; // 뒤(화면)를 돌아본다
    if (fx === 'arrive') player.look = { x: [1, 1, -1, -1, 0][Math.floor(t / 0.55) % 5], y: 1 }; // 두리번
  }
  // 인트로(원고로 빨려 들기 전): 인터페이스 없이 하얀 방의 캠 화면. 맨 아래에 모니터 뒷면이 걸쳐 보이고,
  // 화면 전체가 지지직거리며 흔들리다가(fx: suck) 가운데로 빨려 들어 그대로 게임이 된다
  // 마지막 이야기의 끝(camEnd)에도 이 캠 화면으로 돌아온다
  const camEnd = () => !!finale && ['wake', 'cam', 'off'].includes(finale.phase);
  const camScene = () => mode === 'run' && !!floor && (camEnd() || floor.index === 0 && !floor.tutorial && !arrived);
  // 캠 화면의 벽: 무늬 없는 흰 벽. 왼쪽 위에서 드는 빛과 가장자리 그늘만으로 입체를 낸다
  function drawCamWall() {
    const fill = g => { ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
    let g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#f6f8fb'); g.addColorStop(1, '#dde2ea'); fill(g);
    g = ctx.createRadialGradient(W * 0.4, H * 0.36, H * 0.35, W * 0.5, H * 0.45, W * 0.68); g.addColorStop(0, 'rgba(70,80,102,0)'); g.addColorStop(1, 'rgba(70,80,102,0.3)'); fill(g);
    g = ctx.createLinearGradient(0, 0, 0, 40); g.addColorStop(0, 'rgba(70,80,102,0.16)'); g.addColorStop(1, 'rgba(70,80,102,0)'); fill(g);
  }
  let camShade = null;
  function camShadow(img) { // 그림과 같은 모양의 그림자(한 번만 만든다)
    if (camShade && camShade.of === img) return camShade.c;
    const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = img.width; c.height = img.height;
    q.drawImage(img, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#1b2233'; q.fillRect(0, 0, c.width, c.height);
    camShade = { of: img, c }; return c;
  }
  // 우리 쪽에서 보이는 모니터 뒷모습: 화면 맨 아래 10%에 윗부분만 걸쳐 보인다(뒤판 · 통풍구 · 상표 · 위에 얹은 웹캠)
  const CAM_MON = 0.1;
  function drawMonitorBack() {
    const fill = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const y = Math.round(H * (1 - CAM_MON)), w = Math.round(W * 0.5), x = Math.round((W - w) / 2), h = H - y + 20, mid = W / 2;
    fill('#0c0a09', x - 2, y + 2, w + 4, h); fill('#0c0a09', x, y, w, h);
    fill('#3b3734', x, y + 2, w, h); fill('#7a746e', x, y + 2, w, 2); fill('#524d49', x, y + 4, 3, h); fill('#24211f', x + w - 4, y + 4, 4, h);
    fill('#2e2a28', x + 16, y + 14, w - 32, h); fill('#191715', x + 16, y + 14, w - 32, 2); // 안쪽 단
    for (const s of [-1, 1]) for (let i = 0; i < 12; i++) fill('#191715', mid + s * (90 + i * 12) - 2, y + 24, 5, h); // 통풍구
    fill('#191715', mid - 34, y + 28, 68, 14); fill('#8a837c', mid - 30, y + 34, 60, 2); // 상표
    fill('#0c0a09', mid - 19, y - 13, 38, 14); fill('#4a4541', mid - 17, y - 11, 34, 10); fill('#7a746e', mid - 17, y - 11, 34, 1); fill('#ef4444', mid + 11, y - 8, 3, 3); // 웹캠(뒤)
  }
  // 빨려 들기 직전부터 화면 전체(말풍선 · 채팅까지)가 지지직거리며 흔들리고, 가운데에서 게임 화면이 커지며 화면째 빨려 든다
  function drawCamWarp() {
    if (!camScene()) return;
    const going = arriveFade > 0, t = performance.now() / 1000;
    if (!going && talkFx() !== 'suck') return;
    const rush = going ? 1 : Math.min(1, talkFxT() / 1.5), z = camZoom(), left = 1 - z, blink = Math.pow(1 - (t * 2.6) % 1, 2); // blink: 한 번 번쩍하고 스러진다
    ctx.save(); ctx.imageSmoothingEnabled = false;
    if (going) { const w = W * z, h = H * z; ctx.drawImage(camShot, (W - w) / 2, (H - h) / 2, w, h); }
    else if (Math.floor(t * 11) % 4 === 0) { ctx.globalAlpha = 0.4 * rush; ctx.drawImage(camShot, 0, 0); ctx.globalAlpha = 1; } // 게임 화면이 언뜻 비친다
    for (let i = 0; i < 9; i++) { // 가로로 어긋나는 줄
      const h = 5 + i % 3 * 9, y = Math.floor((Math.sin(Math.floor(t * 14) * 7.3 + i * 2.1) * 0.5 + 0.5) * (H - h)), dx = Math.round(Math.sin(t * 60 + i * 9) * 34 * rush * left);
      if (dx) ctx.drawImage(canvas, 0, y, W, h, dx, y, W, h);
    }
    ctx.globalAlpha = 0.16 * rush * left; ctx.fillStyle = '#0c0a09'; for (let y = Math.floor(t * 30) % 4; y < H; y += 4) ctx.fillRect(0, y, W, 1); // 주사선
    ctx.lineWidth = 3;
    for (let i = 0; i < 7; i++) { // 가운데로 빨려 드는 테
      const u = 1 - (i / 7 + t * 0.8) % 1; ctx.globalAlpha = 0.75 * u * rush * left; ctx.strokeStyle = i % 2 ? '#ef4444' : '#22d3ee';
      ctx.strokeRect(W / 2 * (1 - u), H / 2 * (1 - u), W * u, H * u);
    }
    ctx.globalAlpha = 1; ctx.fillStyle = `rgba(255,255,255,${blink * 0.4 * rush * left})`; ctx.fillRect(0, 0, W, H);
    const a = (2 + 7 * rush) * left; ctx.drawImage(canvas, Math.round(Math.sin(t * 47) * a), Math.round(Math.cos(t * 39) * a * 0.7)); // 밀려난 가장자리에는 흔들리기 전 그림이 남아 빈틈이 없다
    ctx.restore();
  }
  const camZoom = () => arriveFade > 0 ? Math.pow(Math.min(1, (GUIDE_OUT + GUIDE_IN - arriveFade) / GUIDE_OUT), 3) : 0; // 0 → 1: 화면 속으로
  let camShot = null;
  function drawCamScene() {
    const going = arriveFade > 0, wild = going || talkFx() === 'suck', t = performance.now() / 1000, rush = going ? 1 : Math.min(1, talkFxT() / 1.5);
    const z = camZoom();
    if (!camShot) camShot = document.createElement('canvas');
    if (camShot.width !== W || camShot.height !== H) { camShot.width = W; camShot.height = H; }
    camShot.getContext('2d').drawImage(canvas, 0, 0); // 방금 그린 게임 화면
    const blink = wild ? Math.pow(1 - (t * 2.6) % 1, 2) : 0, k = 1 + 1.6 * z; // k: 빨려 들며 다가간다
    ctx.save(); ctx.translate(W / 2 * (1 - k), H / 2 * (1 - k)); ctx.scale(k, k);
    ctx.imageSmoothingEnabled = false;
    drawCamWall();
    const img = sprite(wild ? UI_IMG.introCam : UI_IMG.introSmile), my = H * (1 - CAM_MON);
    if (img) {
      const m = Math.max(1, Math.round(H * 0.8 / img.height)), w = img.width * m, h = img.height * m;
      const ix = Math.round((W - w) / 2 + (wild ? Math.sin(t * 31) * rush * 2 : 0)), iy = Math.round(my + 12 - h + Math.sin(t * 2.4) * 3);
      ctx.globalAlpha = 0.16; ctx.drawImage(camShadow(img), ix + 7 * m, iy + 4 * m, w, h); ctx.globalAlpha = 1; // 벽에 지는 그림자
      ctx.drawImage(img, ix, iy, w, h);
    }
    const g = ctx.createRadialGradient(W / 2, my, 0, W / 2, my, H * 0.7), lit = 0.05 + 0.02 * Math.sin(t * 5) + blink * 0.45; // 얼굴에 비치는 모니터 불빛
    g.addColorStop(0, `rgba(239,68,68,${lit})`); g.addColorStop(1, 'rgba(239,68,68,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawMonitorBack();
    ctx.restore();
    if (going) return;
    if (!(wild && Math.floor(t * 6) % 3 === 0)) { // 방송 화면: LIVE 배지 · 시청자 수
      const lw = pxWidth('LIVE', true) + 16, v = `시청 ${viewerCount(t)}명`;
      ctx.fillStyle = PX.selLine; ctx.fillRect(8, 8, lw, 15); ctx.fillStyle = PX.white; ctx.fillRect(12, 14, 4, 3); ctx.fillRect(13, 13, 2, 5);
      pxText('LIVE', 19, 9, PX.white, true);
      ctx.fillStyle = '#0c0a09'; ctx.fillRect(lw + 10, 8, pxWidth(v) + 8, 15); pxText(v, lw + 14, 9, PX.white);
      const title = '땍꾸 · 원고 1화 마감 방송', sub = camEnd() ? '마감 완료!' : '마감까지 48:00:00', tw = Math.max(pxWidth(title, true), pxWidth(sub)) + 16, ty = H - 42;
      ctx.fillStyle = PX.selLine; ctx.fillRect(8, ty, tw, 32); ctx.fillStyle = PX.white; ctx.fillRect(13, ty + 1, tw - 6, 30);
      pxText(title, 18, ty + 2, PX.ink, true); pxText(sub, 18, ty + 16, PX.dim);
    }
    drawChat(W - UI.right + 3, 8, UI.right - 9, Math.round(H * 0.55));
  }
  function drawTalkFx() {
    if (camScene()) { drawCamScene(); return; }
    const fx = talkFx(), t = talkFxT();
    if (!fx) return;
    ctx.save(); ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    if (fx === 'arrive') { // 머리 위 ?! 가 통통
      const p = player, s = '?!', bob = Math.floor(t * 4) % 2;
      const sx = Math.round(VIEW.cx + (p.x - cam.x) * VIEW.z), sy = Math.round(VIEW.cy + (p.y - AVATAR_SIZE * 0.9 - cam.y) * VIEW.z) - 24 - bob * 2;
      pxText(s, sx - pxWidth(s, true), sy, PX.red, true, 2);
    }
    ctx.restore();
  }
  // 땍꾸 말풍선: 머리 위, 흰 상자 · 검은 1px 테 · 아래로 꼬리. 화면 밖으로 나가지 않게 붙인다
  // 공짜 아이템에 닿거나 룰렛에 다가가면: 뭉게구름 말풍선(그림 · 설명). 아이템은 화면 위쪽, 룰렛은 원판 왼쪽(원판과 땍꾸를 안 가리게). 작은 구름이 그 물건까지 이어진다
  function drawItemCloud() {
    if (mode !== 'run' || talk || evoMenu || choiceMenu || quitMenu) return;
    const meal = nearDinner(), ped = touchedPedestal() || meal, R = C.roulette_room, pct = v => Math.round(v * 100) + '%';
    if (!ped && !nearRoulette()) return;
    const html = meal ? `<b>${DINNER.name}</b><br>${DINNER.desc}<br><span class="red"><b>${canEat() ? 'Space 먹기' : '이미 체력이 가득합니다'}</b></span>` : ped ? `<b>${ITEM[ped.item].name}</b><br>${ITEM[ped.item].desc}<br><span class="red"><b>Space 먹기</b></span>`
      : `<b>룰렛 · 한 판에 ${R.price}골드</b><br>아이템 ${pct(R.item_chance)}<br>잭팟(골드 ${R.jackpot_bits}) ${pct(R.jackpot_chance)}<br>하트 반 개 ${pct(R.heal_chance)}<br>꽝 ${pct(1 - R.item_chance - R.jackpot_chance - R.heal_chance)}<br><span class="red"><b>${run.bits < R.price ? `골드 부족 (${run.bits}/${R.price})` : '발자국 위에 서면<br>돌아갑니다'}</b></span>`;
    const tw = ped ? Math.min(210, VP.w - 110) : 124, lay = layoutDoc(parseDoc(html), 0, 0, tw);
    const ix = VIEW.cx + ((meal ? meal.x : itemX()) - cam.x) * VIEW.z, iy = VIEW.cy + ((meal ? meal.y - 30 : ped ? pedestalY() - 24 : FCY - 24) - cam.y) * VIEW.z;
    const w = tw + 62, h = Math.max(44, lay.y + 10), t = performance.now() / 1000;
    const x = ped ? Math.round(VP.x + (VP.w - w) / 2) : Math.round(Math.max(VP.x + 16, ix - 15 * VIEW.z - w - 34)), y = ped ? VP.y + 42 : Math.round(Math.max(VP.y + 42, iy - h / 2));
    const puffs = [], nx = Math.ceil(w / 26), ny = Math.ceil(h / 22);
    for (let i = 0; i <= nx; i++) for (const yy of [y, y + h]) puffs.push([x + w * i / nx, yy]);
    for (let i = 1; i < ny; i++) for (const xx of [x, x + w]) puffs.push([xx, y + h * i / ny]);
    const by = y + h + 18, rx = ix - 15 * VIEW.z;
    const tail = !ped ? [[x + w + 19, iy, 4], [rx - 3, iy, 2]] : iy > by + 8 ? [[0.15, 7], [0.5, 5], [0.85, 3]].map(([k, r]) => [x + w / 2 + (ix - x - w / 2) * k, by + (iy - by) * k, r]) : [];
    for (const [g, c] of [[1.5, PX.line], [0, PX.white]]) { // 검은 테를 먼저 다 그리고 흰 속을 덮는다
      ctx.fillStyle = c; ctx.beginPath(); ctx.rect(x - g, y - g, w + g * 2, h + g * 2);
      puffs.forEach(([a, b], i) => { const r = 13 + (i * 7) % 5 + Math.sin(t * 2.2 + i * 1.7) * 1.5 + g; ctx.moveTo(a + r, b); ctx.arc(a, b, r, 0, Math.PI * 2); });
      tail.forEach(([a, b, r], i) => { const q = r + Math.sin(t * 3 + i) * 0.8 + g; ctx.moveTo(a + q, b); ctx.arc(a, b, q, 0, Math.PI * 2); });
      ctx.fill();
    }
    ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(x + 24, y + Math.round(h / 2)); ctx.scale(3, 3);
    if (ped) drawItemGem(0, 0, meal ? 'dinner' : ped.item);
    else rouletteSegs().map(g => [ROULETTE_COLORS[g.k], g.lo, g.hi]).forEach(([c, a, b]) => { // 원판과 같은 색 · 넓이
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 7, (a * 2 - 0.5) * Math.PI, (b * 2 - 0.5) * Math.PI); ctx.fill();
    });
    ctx.restore();
    const ox = x + 56, oy = y + Math.round((h - lay.y) / 2);
    for (const o of lay.ops) drawOp(o.r ? { r: [o.r[0] + ox, o.r[1] + oy, o.r[2], o.r[3]], c: o.c } : Object.assign({}, o, { x: o.x + ox, y: o.y + oy }));
  }
  function drawSayBubble() {
    if (!talk || !talk.say || !player || (camScene() && arriveFade > 0)) return;
    const at = camScene() ? { x: cam.x + (124 - VIEW.cx) / VIEW.z, y: cam.y + (H * 0.42 - VIEW.cy) / VIEW.z } : talk.by || player; // 캠 화면: 얼굴 왼쪽
    if (camEnd() && D.font.small) { // 마지막 인사: 이름 없이 큰 글자 · 큰 말풍선
      PXF = D.font.small;
      try { sayBubble(Object.assign(at, { cam: true }), AVATAR_SIZE * 0.95, `<span class="x2">${talk.say}</span>`, performance.now() / 1000 - talk.t0); } finally { PXF = D.font; }
      return;
    }
    sayBubble(at, talk.by ? drawSizeOf(at) + (at.h || 0) : AVATAR_SIZE * 0.95, `<span class="${talk.by ? 'sky' : 'red'}"><b>${talk.cast ? talk.lines[talk.i][0] : talk.by ? enemyName(talk.by) : '땍꾸'}</b></span> ${talk.say}`, performance.now() / 1000 - talk.t0);
  }
  // at 머리 위의 말풍선. keys: 글 위에 크게 그릴 글쇠 [[글쇠, 색] …] / under: 자리가 있으면 발밑에 띄운다
  // 나이트봇(at.bot)의 안내는 테두리가 두껍고 둘레에 하늘색 후광이 은은하게 일렁인다
  function sayBubble(at, tall, html, age, keys, under) {
    const B = at.bot ? 3 : 1, L = at.bot ? 7 : at.cam ? 9 : 4, P = at.cam ? 10 : 6, Q = at.cam ? 7 : 4; // 테두리 두께 · 꼬리 길이 · 안쪽 여백(가로 · 세로)
    const gap = keys && keys.length > 4 ? 6 : 12, kw = keys ? keys.reduce((a, k) => a + keyArtW(k[0]) + gap, -gap) : 0; // 글쇠가 많으면 촘촘히, 그래도 넘치면 말풍선을 넓힌다
    const bw = Math.min(Math.max(at.cam ? Math.min(320, W * 0.36) : 230, kw + 12), VP.w - 16), keyH = !keys ? 0 : (keys.some(k => k[0] === 'WASD') ? 46 : 22) + 6;
    const lay = layoutDoc(parseDoc(html), 0, keyH, bw - P * 2);
    let tw = kw; for (const o of lay.ops) if (o.t) tw = Math.max(tw, o.x + pxWidth(o.t, o.b) * (o.z || 1));
    const w = Math.min(bw, Math.max(60, tw + P * 2)), h = lay.y + Q * 2;
    const px = Math.round(VIEW.cx + (at.x - cam.x) * VIEW.z), py = Math.round(VIEW.cy + (at.y - tall - cam.y) * VIEW.z);
    const x = Math.max((camScene() ? 0 : VP.x) + 4, Math.min(VP.x + VP.w - w - 4, px - Math.round(w / 2))), foot = Math.round(VIEW.cy + (at.y - cam.y) * VIEW.z) + 16, low = under && foot + h < VP.y + VP.h - 26, y = low ? foot : Math.max(VP.y + 22, py - h - 5 - L - B);
    const pop = age < 0.08 ? 2 : 0;
    const box = () => { ctx.fillStyle = PX.line; ctx.fillRect(x - B, y - B + pop, w + B * 2, h + B * 2); };
    if (at.bot) {
      ctx.save(); ctx.shadowColor = '#38bdf8';
      for (const blur of [30, 14]) { ctx.shadowBlur = blur + Math.sin(performance.now() / 350) * 4; box(); }
      ctx.restore();
    } else box();
    ctx.fillStyle = PX.white; ctx.fillRect(x, y + pop, w, h);
    const tx = Math.max(x + 6, Math.min(x + w - 4 - L * 2, px - L + 1)); // 꼬리
    for (let i = 0; i < L + B; i++) { // 줄마다 바깥 검정 + 안 흰색, 아래로 좁아지는 꼬리
      const ww = (L - i) * 2;
      const ty = low ? y - 1 + pop - i : y + h + pop + i;
      ctx.fillStyle = PX.line; ctx.fillRect(tx + i - B, ty, ww + B * 2, 1);
      if (ww > 0) { ctx.fillStyle = PX.white; ctx.fillRect(tx + i, ty, ww, 1); }
    }
    let kx = x + 6; for (const [k, col, lit] of keys || []) { drawKeyArt(k, kx, y + 5 + pop + (k === 'WASD' ? 0 : Math.round((keyH - 28) / 2)), col, lit); kx += keyArtW(k) + gap; }
    for (const o of lay.ops) drawOp(o.r ? { r: [o.r[0] + x + P, o.r[1] + y + Q + pop, o.r[2], o.r[3]], c: o.c } : Object.assign({}, o, { x: o.x + x + P, y: o.y + y + Q + pop }));
  }
  // '다음' 버튼: 대사(이야기 · 보스 · 나이트봇 안내)가 나온 지 SAY_WAIT초 뒤에 게임 화면 오른쪽 위에 뜬다. 이 버튼을 클릭해야만 넘어간다
  const SAY_WAIT = 2.5, SAY_HOP = 8; // 기다리는 시간(초) · 튀어 오르는 높이
  let sayPass = false; // 이번 프레임에 버튼을 눌렀다
  function sayAge() { // 지금 대사가 떠 있은 시간. 넘길 대사가 없으면 -1
    if (mode !== 'run' || quitMenu) return -1;
    if (talk) return camScene() && arriveFade > 0 ? -1 : talk.age;
    if (!tut || !tut.guide || tut.fly || tut.i < 0 || player.dead) return -1;
    if (tut.okT > 0) return tutSteps()[tut.i].when ? tut.okFull - tut.okT - GOOD_T * 0.5 : -1; // '이럴 때 써요'
    return tut.read ? -1 : tut.t;
  }
  function sayBox() { // 게임 화면 오른쪽 위, 체력 하트 위에 떠 있다
    const w = pxWidth('다음', true) * 2 + 36, h = PXF.line * 2;
    return [(!camScene() ? VP.x + VP.w : camEnd() || !chatRect ? W : chatRect[0]) - w - 10, VP.y + 4 + SAY_HOP, w, h];
  }
  function sayHit() { const [x, y, w, h] = sayBox(); return sayAge() >= 0 && overHit([x, y - SAY_HOP, w, h + SAY_HOP]); }
  function takePass() { const p = sayPass; sayPass = false; if (p) SFX.uiSelect(); return p; }
  function drawTalkHint() {
    sayPass = false;
    if (talk && !(camScene() && arriveFade > 0)) { // 오른쪽 아래: 몇 번째 대사인지
      const s = `${talk.i + 1}/${talk.lines.length}${canSkip() ? '   Esc 건너뛰기' : ''}`;
      const w = pxWidth(s, true) + 16, x = (camScene() ? W : VP.x + VP.w) - w - 8, y = VP.y + VP.h - 24; // 왼쪽 아래는 방송 제목 띠
      ctx.fillStyle = PX.line; ctx.fillRect(x - 1, y - 1, w + 2, 17);
      ctx.fillStyle = '#991b1b'; ctx.fillRect(x, y, w, 15);
      pxText(s, x + 8, y + 1, PX.white, true);
    }
  }
  function roundPath(x, y, w, h, r) { // 모서리가 도트 계단으로 둥근 네모
    const p = new Path2D(); p.rect(x, y + r, w, h - r * 2);
    for (let i = 0; i < r; i++) { const d = r - Math.round(Math.sqrt(r * r - (r - i - 0.5) ** 2)); p.rect(x + d, y + i, w - d * 2, 1); p.rect(x + d, y + h - 1 - i, w - d * 2, 1); }
    return p;
  }
  function drawNextBtn() { // 모든 그림의 맨 앞
    const t = sayAge() - SAY_WAIT; if (t < 0) return;
    const [x, y0, w, h] = sayBox(), u = t % 1.3 - 1, hop = u > 0 ? Math.round(Math.sin(u / 0.3 * Math.PI) * SAY_HOP) : 0, y = y0 - hop; // 1초 멈췄다가 잠깐 튀어 오른다
    ctx.save(); ctx.shadowColor = 'rgba(12,10,9,0.75)'; ctx.shadowBlur = 8 + hop / 2; ctx.shadowOffsetY = 4 + hop; // 그림자는 제자리에 남는다
    ctx.fillStyle = PX.white; ctx.fill(roundPath(x - 2, y - 2, w + 4, h + 4, 9));
    ctx.restore();
    ctx.fillStyle = sayHit() ? '#991b1b' : PX.selLine; ctx.fill(roundPath(x, y, w, h, 7));
    pxText('다음', x + 8, y + Math.round((h - PXF.line * 2) / 2), PX.white, true, 2);
    const ax = x + w - 7, ay = y + Math.floor(h / 2); // 오른쪽 화살표
    ctx.fillStyle = PX.white; ctx.fillRect(ax - 15, ay - 1, 9, 2);
    for (let i = 0; i < 4; i++) ctx.fillRect(ax - 2 - i * 2, ay - 1 - i * 2, 2, 2 + i * 4);
  }
  // 채팅을 볼 차례: 붉은 화살표가 화면 가운데에서 채팅 쪽으로 날아가 새 글 앞에서 까딱거린다
  function drawChatArrow(tx, ty, t = talkFxT()) {
    const k = 1 - Math.pow(1 - Math.min(1, t / 0.6), 3), s = 3;
    const x = Math.round(VIEW.cx + (tx - 8 - VIEW.cx) * k + (k === 1 ? Math.sin(t * 7) * 5 - 5 : 0)), y = Math.round(VIEW.cy + (ty - VIEW.cy) * k);
    const shape = (g, c) => { // 오른쪽을 가리키는 도트 화살표. (x, y)가 끝. g: 테 두께
      ctx.fillStyle = c;
      for (let i = 0; i < 7; i++) ctx.fillRect(x - (i + 1) * s - g, y - i * s - g, s + g * 2, (i * 2 + 1) * s + g * 2);
      ctx.fillRect(x - 14 * s - g, y - 2 * s - g, 7 * s + g * 2, 5 * s + g * 2);
    };
    shape(3, '#0c0a09'); shape(2, PX.white); shape(0, PX.selLine);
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
  // 회색 채팅창: 밝은 창용 짙은 글자색을 밝게 바꿔 그린다(시청자 이름 · 나이트봇은 원래 옅은 색). lit(강조 줄)은 한 단계 더 밝게
  let CHAT_INK = null; // PX는 파일 아래쪽에서 정해지므로 처음 그릴 때 만든다
  function chatOp(o, dy, lit) {
    if (!CHAT_INK) CHAT_INK = {
      [PX.ink]: [CSP.text, PX.white], [PX.dim]: [CSP.sub, '#e0e0e0'], [PX.red]: [CSP.hot, CSP.hot], '#a16207': ['#fde047', '#fde047'],
      '#1d4ed8': ['#a5cdff', '#bfdbfe'], '#3ea6ff': ['#7cc8ff', '#7cc8ff'] // 매니저 · 나이트봇 이름
    };
    const c = CHAT_INK[o.c] ? CHAT_INK[o.c][lit ? 1 : 0] : o.c;
    return o.r ? { r: [o.r[0], o.r[1] + dy, o.r[2], o.r[3]], c } : Object.assign({}, o, { y: o.y + dy, c });
  }
  // 채팅 프로필: 그림 첫 칸에서 얼굴만 잘라 쓴다 [그림, x, y, 너비, 높이]
  const BOT = '매니저 @nightbot'; // 조작을 안내하는 나이트봇
  const CHAT_FACE = { '매니저 이노랑': ['assets/sprites/boss_inorang.png', 11, 2, 25, 22], '매니저 비디피아': ['assets/sprites/boss_bdpia.png', 11, 8, 25, 22],
    '매니저 차세인': ['assets/sprites/boss_chasein.png', 12, 5, 25, 22], '매니저 가량': ['assets/sprites/boss_garyang.png', 14, 12, 25, 22],
    '매니저 주황문어': ['assets/sprites/boss_jumun.png', 9, 12, 25, 22], '매니저 목버드': ['assets/sprites/boss_mokbird.png', 10, 7, 25, 22],
    '매니저 너굴': ['assets/sprites/boss_neogul.png', 10, 5, 25, 22], [BOT]: ['assets/sprites/nightbot.png', 0, 0, 22, 22] };
  const BOSS_FACE = Object.fromEntries(Object.values(CHAT_FACE).map(f => [f[0], f])); // 보스 그림 → 얼굴 자리(지도의 보스 방)
  const CHAT_BG = '#4a4a4a', CHAT_DIM = 'rgba(64,64,64,0.7)';
  // 채팅창은 내용이 바뀌는 때(새 줄 · 올라오는 동안 · 강조 · 강좌 깜빡임)만 다시 그린다
  const chatArt = { key: '', cv: document.createElement('canvas') };
  function drawChat(x, y, w, h) {
    chatRect = [x, y, w, h];
    const now = performance.now() / 1000, seen = chatLog.filter(m => m.t0 <= now), last = seen[seen.length - 1];
    const ready = sprite(PXF.src) && seen.every(m => m.sys || !CHAT_FACE[m.who] || sprite(CHAT_FACE[m.who][0])), moving = seen.some(m => now - m.t0 < 0.18); // 그림을 아직 읽는 중이면 담아 두지 않는다
    const key = ready && !moving && [w, h, PXF.src, seen.length, chatLog.length, last && last.t0 + last.text, seen.map(m => m.focus ? 1 : 0).join(''), chatFocusOn(), floor && floor.guide, lectureText(), lectureT > 0 && Math.floor(lectureT * 4) % 2, talk && `${talk.i}/${talk.lines.length}`, canSkip()].join('|');
    if (!key || key !== chatArt.key) {
      const cv = chatArt.cv, main = ctx;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = main.imageSmoothingEnabled; paintChat(0, 0, w, h); ctx = main; chatArt.key = key;
    }
    ctx.drawImage(chatArt.cv, x, y);
  }
  function paintChat(x, y, w, h) {
    // 회색 바탕 · 짙은 1px 테. 위: 붉은 머리줄 · 고정 메시지(땍꾸 강좌), 아래: 새 메시지가 밑에서 올라온다
    ctx.fillStyle = CSP.line; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = CHAT_BG; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = PX.selLine; ctx.fillRect(x + 1, y + 1, w - 2, 13);
    pxText('실시간 채팅', x + 5, y + 1, PX.white, true); // LIVE 표시는 게임 화면 왼쪽 위
    const ix = x + 4, iw = w - 8;
    let top = y + 17;
    const lec = lectureText();
    if (lec && !floor.guide) { // 조작 안내 중에는 자리를 비워 준다. 고정 메시지: 땍꾸 강좌(새 강좌가 오면 깜빡)
      const lay = layoutHtml(`<span class="blue"><b>고정</b></span> <span class="dim">매니저 · 오늘의 땍꾸 어록</span><br>${lec}`, ix + 2, top + 2, iw - 4);
      const bh = lay.y - top + 3;
      ctx.fillStyle = lectureT > 0 && Math.floor(lectureT * 4) % 2 ? '#7d4b48' : '#5f5f5f'; ctx.fillRect(ix, top, iw, bh);
      for (const o of lay.ops) drawOp(chatOp(o, 0, false));
      if (chatFocusOn()) { ctx.fillStyle = CHAT_DIM; ctx.fillRect(ix, top, iw, bh); }
      top += bh + 2;
      ctx.fillStyle = PX.selLine; ctx.fillRect(x + 1, top - 1, w - 2, 1);
    }
    let bottom = y + h - 3;
    if (talk) { // 몇 번째 대사인지
      const s = `${talk.i + 1}/${talk.lines.length}`;
      pxText(s, x + w - 4 - pxWidth(s), bottom - PXF.line, CSP.hot, true);
      if (canSkip()) pxText('Esc 닫기', ix, bottom - PXF.line, CSP.sub);
      bottom -= PXF.line + 2;
    }
    const now = performance.now() / 1000;
    ctx.save(); ctx.beginPath(); ctx.rect(x + 1, top, w - 2, bottom - top); ctx.clip();
    let yy = bottom;
    for (let i = chatLog.length - 1; i >= 0 && yy > top; i--) {
      const m = chatLog[i];
      if (m.t0 > now) continue;
      const face = !m.sys && CHAT_FACE[m.who];
      const name = m.sys ? '' : m.who === BOT ? `<span class="bot">${m.who.slice(4)}</span><span class="check"></span><span class="shield bot"></span>` : isMgr(m.who) ? `<span class="blue">${m.who === '매니저' ? '매니저' : m.who.slice(4)}</span><span class="shield"></span>` : m.viewer ? `<span class="pc${nickColor(m.who)}">${m.who}</span>` : m.dono ? `<span class="gold"><b>${m.who}</b></span>` : `<b>${m.who}</b>`;
      const lay = layoutHtml(m.sys ? (m.kind === 'hit' || m.kind === 'boss' || m.kind === 'dead' || m.kind === 'warn' || m.kind === 'dono' ? `<span class="red"><b>${m.text}</b></span>` : `<span class="dim">${m.text}</span>`) : m.who === BOT ? `<span class="botsay">${m.text}</span>` : face ? m.text : `${name} ${m.text}`, ix, face ? 28 : 0, iw);
      const ops = face ? lay.ops.concat(layoutHtml(name, ix + 32, 6, iw - 32).ops) : lay.ops; // 얼굴 옆에 이름, 글은 그 아래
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
      // 매니저: 하늘색 테 상자 · 후원(보스 = 후원한 시청자): 금색 테 상자. 강조되면 바탕이 더 도드라진다
      if (m.dono && !isMgr(m.who)) box(lit ? (cur ? '#75632a' : '#6b5b28') : '#5e532f', lit ? '#fde047' : '#ca8a04');
      else if (lit) box(cur ? '#333333' : '#3e3e3e', face ? '#60a5fa' : '#ef4444');
      if (face) { // 매니저 파란 테
        const [src, sx, sy, sw, sh] = face, img = sprite(src);
        ctx.fillStyle = '#3b82f6'; ctx.fillRect(ix + 1, dy + 2, sw + 2, sh + 2);
        ctx.fillStyle = m.who === BOT ? '#2c4a6e' : '#dbeafe'; ctx.fillRect(ix + 2, dy + 3, sw, sh); // 나이트봇은 프로필 바탕과 같은 남색
        if (img) ctx.drawImage(img, sx, sy, sw, sh, ix + 2, dy + 3, sw, sh);
      }
      for (const o of ops) drawOp(chatOp(o, dy + 2, lit));
      if (focus && !m.focus) { ctx.fillStyle = CHAT_DIM; ctx.fillRect(x + 1, dy - 1, w - 2, mh); } // 나머지는 흐리게
    }
    if (chatFocusOn() && yy > top) { ctx.fillStyle = CHAT_DIM; ctx.fillRect(x + 1, top, w - 2, yy - 1 - top); } // 빈 칸도
    ctx.restore();
  }
  function updateTalk(dt) {
    if (!(camScene() && arriveFade > 0)) talk.age += dt;
    if (menuKeysRaw().back && canSkip()) { SFX.uiBack(); talk = null; if (floor.guide === 'on') endGuide(); } // 인사 대사를 Esc로 넘기면 대사만 넘어가고 안내는 이어진다
    else if (takePass()) { talk.i++; if (talk.i >= talk.lines.length) talk = null; }
    else return;
    renderTalk();
  }
  // ---------- 조작 안내: 첫 스테이지의 적이 없는 시작 방에서 이야기가 끝나면 나이트봇이 채팅으로 알려 준다(한 번 보거나 건너뛰면 다시 안 나온다) ----------
  function updateGuide() {
    if (!floor.guide || talk || !arrived || arriveFade > 0) return;
    if (floor.guide === 'wait') { floor.guide = 'intro'; guideShown = true; startTalk(D.tutorial.guide.intro); }
    else if (floor.guide === 'intro') { floor.guide = 'on'; botFly(false); }
    else if (floor.guide === 'outro') endGuide();
  }
  // 나이트봇이 채팅창과 맵 사이를 날아다닌다(out: 채팅으로 돌아감). 내려앉으면 첫 단계, 돌아가면 마무리 대사
  const FLY_T = 0.9;
  function botFly(out) {
    if (!out) tut = { i: -1, guide: true, clippy: run.clippy };
    const at = out ? tut.bot : { x: FCX, y: botHomeY() };
    tut.fly = { t: 0, out, x: at.x, y: at.y };
    if (out) botAway();
    SFX.swing();
  }
  function botLanded() {
    const f = tut.fly; tut.fly = null;
    if (f.out) { run.clippy = tut.clippy; tut = null; floor.guide = 'outro'; startTalk(D.tutorial.guide.outro); return; }
    tut.bot = Object.assign(makeEnemy(D.tutorial.bot, f.x, f.y), { bot: true, spawnT: 0, state: 'guide' });
    enemies.push(tut.bot); addCrumbs(f.x, f.y, 10, true); SFX.lobLand();
    nextTutStep();
  }
  function botAway() { enemies = enemies.filter(e => !e.bot); clearEnemyBullets(); player.vapeT = 0; player.tool = 0; }
  const botHomeY = () => player.y < FCY + 12 ? Math.min(FCY + 66, player.y + 105) : Math.max(FCY - 36, player.y - 105); // 땍꾸와 마주 보는, 펜이 닿는 자리
  function endGuide() { // 다 해 봤거나 Esc로 건너뛰었을 때
    if (tut) { run.clippy = tut.clippy; tut = null; botAway(); } // 채워 준 클리피는 돌려놓는다
    floor.guide = null; chatFocusT = 0; player.tool = 0;
  }
  // 조작 안내 중: 나이트봇 머리 위 말풍선(누를 글쇠는 해낸 것부터 초록), 해내면 땍꾸 머리 위에 GOOD!!
  const keyArtW = k => k === 'WASD' ? 70 : k === 'left' || k === 'right' ? 18 : Math.max(22, pxWidth(k, true) + 12);
  // 긴 설명은 '다음' 버튼을 누를 때까지 떠 있다(tut.read). 그다음에는 짧은 안내(tip)로 줄고 나이트봇이 움직인다
  function drawGuide() {
    if (!tut || !tut.guide || quitMenu || player.dead) return;
    const p = player, sx = x => VIEW.cx + (x - cam.x) * VIEW.z, sy = y => VIEW.cy + (y - cam.y) * VIEW.z, img = sprite(D.tutorial.bot.sprite);
    if (tut.fly) {
      const f = tut.fly, u = Math.min(1, f.t / FLY_T), bx = sx(f.x), by = sy(f.y - 21), cx = chatRect ? chatRect[0] + 14 : W, cy = chatRect ? chatRect[1] + chatRect[3] - 70 : by;
      for (let i = 7; i >= 0; i--) { // 하늘색 꼬리를 끌며 포물선으로
        const q = Math.max(0, u - i * 0.045), k = f.out ? 1 - q : q, e = k * k * (3 - 2 * k), x = Math.round(cx + (bx - cx) * e), y = Math.round(cy + (by - cy) * e - Math.sin(Math.PI * k) * 80), w = 16 - i * 2;
        if (i) { ctx.fillStyle = i % 2 ? '#3ea6ff' : '#c4e6ff'; ctx.fillRect(x - w / 2, y - w / 2, w, w); } else if (img) ctx.drawImage(img, x - 32, y - 32, 64, 64);
      }
      return;
    }
    const s = tutSteps()[tut.i], ok = tut.okT > 0, keys = s.key ? [].concat(s.key) : [], dos = [].concat(s.do), e = tut.bot, cnt = s.n ? dos.filter(d => d !== 'move') : [], part = cnt.length ? ` ${s.sum ? Math.min(s.n, tutSum(s)) : cnt.reduce((a, d) => a + Math.min(s.n, tut.ev[d] || 0), 0)}/${s.n * (s.sum ? 1 : cnt.length)}` : ''; // 해낸 횟수 / 해야 할 횟수
    const since = (tut.okFull || GOOD_T) - tut.okT, tips = ok && s.when && since > GOOD_T * 0.5; // 해낸 뒤: GOOD!! 다음에 '이럴 때 써요'
    if (tips) sayBubble(e, drawSizeOf(e) + 8, `<span class="sky"><b>이럴 때 써요!</b></span><br>${s.when}`, since - GOOD_T * 0.5, null, p.y < e.y);
    if (ok && since < GOOD_T) {
      const t = since, z = t < 0.07 ? 4 : 3, w = pxWidth('GOOD!!', true) * z, x = Math.round(sx(p.x) - w / 2), y = Math.round(Math.max(VP.y + 26, sy(p.y - AVATAR_SIZE * 0.95) - PXF.line * z - 6) - Math.min(8, t * 24));
      for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [2, 2]]) pxText('GOOD!!', x + dx, y + dy, PX.line, true, z);
      pxText('GOOD!!', x, y, '#fde047', true, z);
    } else if (!ok) sayBubble(e, drawSizeOf(e) + 8, !tut.read ? `<span class="sky"><b>나이트봇</b></span><br>${s.text}` : `<b>${s.tip}${part}</b>`, !tut.read ? tut.t : 1,
      !keys.length ? null : keys.map((k, i) => [k, dos.length > 1 && (keys.length === 1 ? tutDone(s) : dos[i] && tutDid(s, dos[i])) ? '#15803d' : PX.red, k === 'WASD' ? tut.dirs : null]), p.y < e.y); // 땍꾸가 위에 있으면 둘 사이를 가리지 않게 아래에
    const t = `조작 안내 ${tut.i + 1}/${tutSteps().length}   ${canSkip() ? 'Esc 건너뛰기' : ''}`;
    outlineText(t, VP.x + VP.w - pxWidth(t, true) - 10, VP.y + VP.h - 22, PX.white);
  }
  // 돌진할 길: 띠 + 흐르는 화살표. 바닥 위, 몸들보다 먼저 그린다(rgb: 띠 색, tip: 화살표 색)
  function drawLane(x, y, dx, dy, len, W, rgb, tip) {
    const blink = 0.45 + 0.2 * Math.sin(time * 20);
    ctx.save(); ctx.beginPath(); ctx.rect(FLOOR.x0, FLOOR.y0 - 30, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0 + 30); ctx.clip(); // 방 안에서만
    ctx.translate(x, y); ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = `rgba(${rgb},${blink * 0.6})`; ctx.fillRect(0, -W / 2, len, W);
    ctx.fillStyle = `rgba(${rgb},${blink + 0.3})`; ctx.fillRect(0, -W / 2, len, 2); ctx.fillRect(0, W / 2 - 2, len, 2);
    ctx.fillStyle = tip;
    for (let q = (time * 90) % 28; q < len - 6; q += 28) for (let i = 0; i < 5; i++) ctx.fillRect(Math.round(q + i), -5 + i, 2, 10 - i * 2); // ▶
    for (let i = 0; i < 7; i++) ctx.fillRect(Math.round(len - 7 + i), -7 + i, 2, 14 - i * 2); // 끝은 큰 화살촉
    ctx.restore();
  }
  // 나이트봇은 하늘색, 돌진하는 적 · 보스는 붉은색으로 미리 길을 보여 준다
  function drawBotLane() {
    const e = tut && tut.guide && tut.bot, L = e && e.lane;
    if (L) drawLane(e.x, e.y, L.x, L.y, L.len, 22, '62,166,255', 'rgba(196,230,255,0.95)');
    for (const f of enemies) {
      if (f.dead || f.hidden || f.spawnT > 0 || f.bot) continue;
      const A = f.act, P = f.def.params || {}, W = Math.max(16, Math.round(drawSizeOf(f) * 0.6));
      if (A && A.stage === 'tele' && (A.pat.type === 'charge' || A.pat.type === 'pounce')) drawLane(f.x, f.y, A.dx, A.dy, dashSpeed(A.pat.speed) * A.pat.time + drawSizeOf(f) * 0.4, W, '239,68,68', 'rgba(254,226,226,0.95)');
      else if (A && A.stage === 'tele' && A.pat.type === 'rush') drawLane(f.x, f.y, A.dx, A.dy, A.len + drawSizeOf(f) * 0.4, W, '239,68,68', 'rgba(254,226,226,0.95)');
      else if (!A && f.def.behavior === 'charge' && f.state === 'windup' && P.dash_dist) drawLane(f.x, f.y, f.tx, f.ty, P.dash_dist + drawSizeOf(f) * 0.4, W, '239,68,68', 'rgba(254,226,226,0.95)');
    }
  }
  // 끌어서 그리는 시범(바닥 위, 세계 좌표): 누른 마우스가 선을 그으며 지나간다. 직접 그리기 시작하면 사라진다
  function drawDragDemo() {
    const s = tut && tut.guide && !tut.fly && tutSteps()[tut.i];
    if (!s || !s.drag || tut.okT > 0 || talk || strokes.some(st => st.kind === s.drag)) return;
    const p = player, e = tut.bot, erase = s.drag === 'erase', a = Math.atan2(e.y - p.y, e.x - p.x) + Math.PI / 2, dx = erase ? Math.cos(a) : 1, dy = erase ? Math.sin(a) : 0;
    const mx = erase ? (p.x + e.x) / 2 : e.x, my = (erase ? (p.y + e.y) / 2 : e.y) - 14, R = 34, k = Math.min(1, Math.max(0, (tut.t % 1.9 - 0.25) / 1.1));
    ctx.fillStyle = erase ? 'rgba(59,130,246,0.75)' : 'rgba(239,68,68,0.7)';
    for (let q = 0; q <= k * R * 2; q += 2) ctx.fillRect(Math.round(mx + dx * (q - R)) - 3, Math.round(my + dy * (q - R)) - 3, 6, 6);
    ctx.save(); ctx.translate(Math.round(mx + dx * (k * 2 - 1) * R), Math.round(my + dy * (k * 2 - 1) * R)); ctx.scale(0.5, 0.5); // 글쇠 그림은 화면 크기로 그려져 있다
    ctx.fillStyle = PX.line; ctx.fillRect(-4, -4, 26, 30); ctx.fillStyle = PX.white; ctx.fillRect(-3, -3, 24, 28);
    drawKeyArt('left', 0, 0, PX.red);
    ctx.restore();
  }
  // ---------- 연습: 작업실에서 여는 연습 스테이지(data/tutorial.js). 나이트봇이 옆을 떠다니며 한 줄씩 말하고, 해 보면 넘어간다 ----------
  let tut = null, cutIn = null; // tut: 지금 방의 진행 { i 단계, t, moved, guardT, okT, ev }. 방마다 따로 둔다(roomState.tut)
  let toolTip = null; // 콘티에서 처음 한 번 알려 주는 도구 팁 { tool, key, text, t }
  const coach = { box: null }; // 나이트봇이 말하는 칸
  let guideShown = false; // 이번에 게임을 켠 뒤 조작 안내가 나왔는지(브라우저에 남기지 않는다)
  function seen(k) { try { return localStorage.getItem('tj_' + k) === '1'; } catch (e) { return false; } }
  function setSeen(k) { try { localStorage.setItem('tj_' + k, '1'); } catch (e) { /* 저장 못 해도 된다 */ } }
  const GOOD_T = 0.9; // 해낸 뒤 다음 단계까지
  function tutSteps() { return tut && tut.guide ? D.tutorial.guide.steps : floor.free ? D.tutorial.rooms[0].slice(-1) : D.tutorial.rooms[0]; }
  // 방에 들어올 때: 연습 방이면 그 방의 단계를 잇고, 콘티면 아직 안 써 본 도구의 팁을 띄운다
  function setupCoach() {
    tut = null; toolTip = null;
    if (floor.tutorial) {
      tut = roomState.tut || (roomState.tut = { i: -1 });
      if (tut.i < 0) nextTutStep();
    } else if (floor.index === 0 && room.type === 'normal') {
      const tip = D.tutorial.tips.find(q => q.wave === room.wave);
      if (tip && !seen('tip_' + tip.tool)) toolTip = { ...tip };
    }
  }
  function nextTutStep() {
    Object.assign(tut, { i: tut.i + 1, t: 0, read: false, moved: 0, guardT: 0, slowT: 0, okT: 0, ev: {}, once: {}, dirs: {}, saidWhen: false, lx: player.x, ly: player.y });
    const s = tutSteps()[tut.i];
    if (s && s.text && !floor.free) botVoice(s.text); // 나이트봇이 말한다
    if (tut.guide) {
      enemies = enemies.filter(e => !e.mini && !e.clone); clearEnemyBullets();
      if (!s) { botFly(true); return; }
      Object.assign(tut.bot, { home: { x: FCX + (player.x - FCX) * 0.4, y: botHomeY() }, cd: 0.8, n: 0, dash: null, lane: null, way: null, stunT: 0, maskT: 0 });
      if (s.act === 'trio') { // 나이트봇이 셋으로 늘어난다
        player.vapeT = 0; tut.bot.i = 0;
        for (const i of [1, 2]) {
          const b = tut.bot, c = Object.assign(makeEnemy(D.tutorial.bot, b.x + (i === 1 ? -1 : 1) * 4, b.y), { bot: true, clone: true, i, spawnT: 0, state: 'guide', cd: 1 + i * 0.9, n: 0 });
          enemies.push(c); addCrumbs(c.x, c.y, 8, true);
        }
        SFX.item(); floatText(tut.bot.x, tut.bot.y - 44, '분신!', '#3ea6ff');
      }
    }
    if (s.fill) run.clippy = Math.max(run.clippy, clippyNeed());
    if (s.spawn || s.do === 'free') { enemies = enemies.filter(e => !e.bot); clearEnemyBullets(); clearInk(); } // 한 방이라 앞 단계의 상대는 치운다
    for (const [act, dx, dy] of s.spawn || []) enemies.push(Object.assign(makeEnemy(D.tutorial.bot, FCX + dx, FCY + dy), { bot: true, act0: act, state: 'guide', cd: 1.5, n: 0 })); // 지워지지 않는 연습 상대
    if ((s.do === 'go' || s.do === 'free') && !roomState.cleared) { roomState.cleared = true; SFX.door(); }
  }
  function tutOnce(k, tok) { if (!tut || !tut.ev || tut.okT > 0) return; const S = tut.once || (tut.once = {}), set = S[k] || (S[k] = new Set()); if (!set.has(tok)) { set.add(tok); tutMark(k); } } // 같은 동작(tok)은 한 번만 센다
  function tutMark(k, n = 1) { if (tut && tut.ev && !(tut.okT > 0)) tut.ev[k] = (tut.ev[k] || 0) + n; } // 그 단계가 시작된 뒤에 한 조작만 센다
  function tutDid(s, d) {
    if (d === 'go' || d === 'free') return false; // 아래 문으로 나가면 다음 방의 단계가 시작된다 · 몬스터 고르기는 Esc로 나갈 때까지
    if (d === 'move') return tut.moved > 60;
    if (d === 'slow') return tut.slowT >= 2.5;
    if (d === 'guard') return tut.guardT >= 1;
    if (d === 'read') return tut.read; // 설명만: '다음' 버튼을 누르면
    return (tut.ev[d] || 0) >= (s.n || 1);
  }
  const tutSum = s => [].concat(s.do).reduce((a, d) => a + (tut.ev[d] || 0), 0); // sum: 할 일을 가리지 않고 합쳐서 n번
  function tutDone(s) { return s.sum ? tutSum(s) >= s.n : [].concat(s.do).every(d => tutDid(s, d)); }
  function updateTutorial(dt) {
    if (!tut && !toolTip) return;
    const p = player;
    if (toolTip) {
      if (C.tools[p.tool || 0].id === toolTip.tool) { setSeen('tip_' + toolTip.tool); toolTip = null; }
      else if ((toolTip.t -= dt) <= 0) toolTip = null;
      return;
    }
    if (tut.fly) { if ((tut.fly.t += dt) >= FLY_T) botLanded(); return; }
    const s = tutSteps()[tut.i];
    if (tut.okT > 0) { // 해낸 뒤: GOOD!! → '이럴 때 써요'('다음' 버튼으로 넘김)
      if (tut.guide && s.when && !tut.saidWhen && tut.okFull - tut.okT > GOOD_T * 0.5) { tut.saidWhen = true; botVoice(s.when); } // '이럴 때 써요'도 말한다
      if (tut.guide && s.when && takePass()) tut.okT = 0;
      if ((tut.okT -= dt) <= 0) nextTutStep();
      return;
    }
    tut.t += dt; tut.moved += Math.min(4, Math.hypot(p.x - tut.lx, p.y - tut.ly)); tut.lx = p.x; tut.ly = p.y;
    if (p.guarding) tut.guardT += dt;
    for (const [n, q] of [['move_up', 'W'], ['move_left', 'A'], ['move_down', 'S'], ['move_right', 'D']]) if (held(n)) tut.dirs[q] = 1; // 눌러 본 방향 글쇠
    if (tut.guide) { // 나이트봇의 탄 · 돌진을 상대로 해낸 것
      if (p.dashT > 0 && bullets.some(b => b.active && !b.friendly && Math.hypot(b.x - p.x, b.y - p.y) < 30)) tutOnce('dodge', 'd' + p.dashNo); // 대시 한 번에 한 번
      if (p.guarding && tut.bot.dash && (touchesPlayer(tut.bot) || Math.hypot(tut.bot.x - p.x, tut.bot.y - p.y) < 34)) tutOnce('pass', tut.bot.dash); // 돌진 한 번에 한 번
      if (p.vapeT > 0) tut.slowT += dt;
    }
    if (tut.guide && !tut.read) { if (!takePass()) return; tut.read = true; } // 설명을 다 읽기 전에는 다음으로 안 넘어간다
    if (!tutDone(s)) return;
    if (s.do === 'read') tut.okT = tut.okFull = 0.01; // 읽기만 한 단계는 GOOD!! 없이 넘어간다
    else { tut.okT = tut.okFull = tut.guide && s.when ? 1e6 : GOOD_T; if (tut.guide) { SFX.good(); setExpr('smile', GOOD_T); clearEnemyBullets(); const L = D.tutorial.guide.cheer; chatPush('채팅', L[tut.i % L.length]); } else SFX.uiSelect(); }
  }
  // ---------- 연습 마지막 방: 실시간 채팅 자리의 소환 칸에서 몬스터 · 보스를 눌러 부른다. 나뉘어 나오는 작은 것은 뺀다. 보스는 한 번에 하나 ----------
  const WORLD_BOSSES = WORLD.floors.map(f => f.boss).filter(id => BOSS[id]); // 스테이지 순서
  const foeKind = e => /^택사단/.test(e.name) ? '슬라임' : e.strike ? (e.strike.type === 'snipe' ? '원거리형' : '타격형') : e.behavior === 'shooter' || e.behavior === 'burrower' ? '원거리형' : e.behavior === 'splitter' || e.fuse ? '특수형' : '돌진형';
  const FOE_GROUPS = (() => { // 두 줄기씩 나란히 세 단
    const kids = new Set(D.enemies.map(e => e.params && e.params.child)), foes = D.enemies.filter(e => !kids.has(e.id));
    foes.sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true })); // 택사단2 다음에 택사단10
    return ['돌진형', '타격형', '원거리형', '슬라임', '매니저', '특수형'].map(name => ({ name, ids: name === '매니저' ? WORLD_BOSSES : foes.filter(e => foeKind(e) === name).map(e => e.id) }));
  })();
  const FOE_PICKS = FOE_GROUPS.flatMap(g => g.ids);
  let foeLock = false; // 생성잠금: 켜 두면 눌러도 나오지 않는다
  // 노쿨모드(연습에서만): 도구 칸 맨 아래의 노란 모래시계로 켜고 끈다. 켜 두면 쿨타임 · 마스크 닳기 · 클리피가 늘 다 찬 상태다
  let noCool = false;
  const noCoolBox = () => ({ x: TOOL.x, y: H - UI.bottom - 4 - TOOL.s, w: TOOL.s, h: TOOL.s });
  const noCoolShown = () => mode === 'run' && !!floor && !!floor.tutorial && !fullView;
  const noCoolOn = () => noCool && noCoolShown();
  function toggleNoCool() { noCool = !noCool; SFX.uiSelect(); showMsg(noCool ? '노쿨모드 켜짐' : '노쿨모드 꺼짐', 0.9); }
  function refillCool(p) {
    p.moveCd = p.lobCd = p.meleeCd = 0; p.guardHp = C.guard.time; p.guardBreak = false;
    for (const k in p.maskCd) p.maskCd[k] = 0;
    run.clippy = Math.max(run.clippy, clippyNeed());
  }
  // 하트 초기화(연습에서만): 체력 하트 왼쪽의 버튼. 보스 체력 바는 그만큼 짧아진다(bossPanel)
  const REFILL_W = 28, REFILL = ['..XXXX..X.', '.XX..XXXX.', 'XX.....XX.', 'XX...XXXX.', 'XX........', 'XX......XX', 'XX......XX', '.XX....XX.', '..XXXXXX..'];
  const refillBox = () => ({ x: VP.x + VP.w - 6 - Math.ceil(maxHp() - 1e-6) * 25 - REFILL_W, y: VP.y + 4, w: 24, h: 24 });
  function refillHearts() { player.hp = maxHp(); SFX.uiSelect(); floatText(player.x, player.y - 46, '체력 초기화', '#fde047'); }
  function drawRefill() {
    if (!noCoolShown()) return;
    const { x, y, w: s } = refillBox();
    pxRound(x, y, s, '#fecaca'); pxRound(x + 1, y + 1, s - 2, inBox(refillBox()) ? '#ef4444' : '#991b1b');
    ctx.fillStyle = PX.white; REFILL.forEach((row, j) => { for (let i = 0; i < 10; i++) if (row[i] === 'X') ctx.fillRect(x + 2 + i * 2, y + 3 + j * 2, 2, 2); });
  }
  function drawNoCool() {
    if (!noCoolShown()) return;
    const { x, y, w: s } = noCoolBox(), hot = inBox(noCoolBox()), face = noCool ? '#fde047' : hot ? '#6b5a1e' : CSP.row, k = Math.floor((s - 4) / 11);
    pxRound(x, y, s, noCool ? '#fef9c3' : '#ca8a04'); pxRound(x + 1, y + 1, s - 2, face);
    ctx.save(); ctx.translate(x + Math.floor((s - 10 * k) / 2), y + Math.floor((s - 11 * k) / 2)); ctx.scale(k, k); drawToolIcon('hourglass', 0, 0, noCool ? '#422006' : '#fde047', face); ctx.restore();
  }
  const foeDef = id => id === D.tutorial.bot.id ? D.tutorial.bot : ENEMY[id] || BOSS[id];
  const foeOpen = id => id === D.tutorial.bot.id || !!save.dex.enemies[id]; // 소재(도감)에 기록된 것만 부를 수 있다
  const foePanelOn = () => mode === 'run' && !!floor && !!floor.tutorial && !!tut && !tut.guide && tutSteps()[tut.i].do === 'free';
  const foePickOn = () => foePanelOn() && !bossOut && !talk && !quitMenu && !evoMenu && !choiceMenu && !player.dead;
  // 소환 칸 자리: 채팅창에서 레이어 패널의 위 세 줄(땍꾸 · 열쇠 · 골드. 연습에서는 바뀌지 않는다)까지
  const coachH = () => { const c = coachLay(); return c ? c.h + 4 : 0; };
  function foeBox() {
    const { rx: x, rw: w, ly, rowH } = layerPanel(), y = UI.top + 3 + coachH(), h = ly + 11 + 3 * rowH - y, cw = Math.floor((w - 4) / 2), top = y + 16, foot = 17, headH = 13;
    const tall = r => Math.max(...FOE_GROUPS.slice(r * 2, r * 2 + 2).map(g => g.ids.length)); // 한 단에서 가장 긴 줄기
    let s = 34, cols; const rows = r => Math.ceil(tall(r) / cols);
    for (; s > 14; s--) { cols = Math.floor((cw - 2) / s); if (cols && (rows(0) + rows(1) + rows(2)) * s + 3 * headH + 4 <= h - 16 - foot) break; } // 들어가는 가장 큰 칸
    const heads = [], cells = [];
    FOE_GROUPS.forEach((g, i) => {
      const c = i % 2, r = i >> 1, gx = x + 2 + c * cw, gy = top + r * (headH + 2) + [0, rows(0), rows(0) + rows(1)][r] * s, pad = Math.floor((cw - cols * s) / 2);
      heads.push({ name: g.name, x: gx + 1, y: gy, w: cw - 2, h: headH - 1 });
      g.ids.forEach((id, k) => cells.push({ id, x: gx + pad + k % cols * s, y: gy + headH + Math.floor(k / cols) * s, w: s, h: s }));
    });
    const bw = Math.floor((w - 6) / 2), by = y + h - foot;
    if (!floor.free) { heads.length = cells.length = 0; heads.push({ name: '연습 상대', x: x + 3, y: top, w: w - 6, h: headH - 1 }); cells.push({ id: D.tutorial.bot.id, x: x + Math.floor((w - 64) / 2), y: top + headH + 4, w: 64, h: 64 }); } // 조작 배우기는 나이트봇만 부른다
    return { x, y, w, h, heads, cells, lock: { x: x + 2, y: by, w: bw, h: 15 }, clear: { x: x + w - 2 - bw, y: by, w: bw, h: 15 } };
  }
  function clickFoe() {
    const b = foeBox(), c = b.cells.find(inBox);
    if (inBox(b.lock)) { foeLock = !foeLock; SFX.uiSelect(); }
    else if (inBox(b.clear)) { enemies = []; clearEnemyBullets(); clearInk(); SFX.uiSelect(); }
    else if (c) pickFoe(c.id);
  }
  function pickBoss(id) { // 부르면 있던 보스는 바뀐다. 체력은 그 보스가 나오는 스테이지만큼
    enemies = enemies.filter(e => !e.isBoss); clearEnemyBullets(); clearInk();
    const e = spawnBoss(BOSS[id], player.y > FCY);
    e.asleep = false; e.spawnT = 0.8; e.pick = ++foeSeq; e.hp = e.maxHp = bossHp(BOSS[id], WORLD.floors.findIndex(f => f.boss === id)) * hpMult(); foeFlashAt = time; SFX.uiSelect();
  }
  let foeSeq = 0, foeFlashAt = -9; // 소환한 순서 · 마지막으로 소환한 때(되돌리기 안내가 깜빡인다)
  function undoFoe() { // Ctrl+Z: 마지막에 부른 것부터 지운다. 부른 것이 다 지워지면 남은 부하를 지운다
    const e = enemies.filter(q => !q.dead && (!q.bot || q.pick)).reduce((a, q) => !a || (q.pick || 0) >= (a.pick || 0) ? q : a, null);
    if (!e) return;
    enemies = enemies.filter(q => q !== e); SFX.uiBack();
    if (e.isBoss || !enemies.length) { clearEnemyBullets(); clearInk(); }
  }
  function pickFoe(id) {
    const no = t => { floatText(player.x, player.y - 46, t, '#fde68a'); SFX.uiError(); };
    if (foeLock) { no('생성잠금 중'); return; }
    if (!foeOpen(id)) { no('소재에 기록되면 부를 수 있어요'); return; }
    if (BOSS[id]) { pickBoss(id); return; }
    if (enemies.length >= D.tutorial.max_foes) { no(`한 번에 ${D.tutorial.max_foes}마리까지`); return; }
    let x, y, k = 0; // 땍꾸에게서 떨어진 자리
    do { x = FLOOR.x0 + 40 + Math.random() * (FLOOR.x1 - FLOOR.x0 - 80); y = FLOOR.y0 + 40 + Math.random() * (FLOOR.y1 - FLOOR.y0 - 80); } while (Math.hypot(x - player.x, y - player.y) < 100 && ++k < 30);
    if (id === D.tutorial.bot.id) enemies.push(Object.assign(makeEnemy(D.tutorial.bot, x, y), { bot: true, act0: 'fan', state: 'guide', cd: 1.5, n: 0, pick: ++foeSeq }));
    else spawnEnemy(id, { x, y }).pick = ++foeSeq;
    foeFlashAt = time; SFX.uiSelect();
  }
  // 매니저 뒤에 놓는 하늘색 방패(한 변 s)
  const foeShields = {};
  function foeShield(s) {
    if (foeShields[s]) return foeShields[s];
    const c = foeShields[s] = document.createElement('canvas'), g = c.getContext('2d'), m = (s - 1) / 2; c.width = c.height = s;
    const half = y => y < 0 || y >= s ? -1 : y < 1 ? m - 2 : y < s * 0.4 ? m : m * (1 - Math.pow((y - s * 0.4) / (s * 0.6), 1.7)); // 위는 네모, 아래로 뾰족
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const d = Math.abs(x - m); if (d > half(y)) continue;
      g.fillStyle = y === 0 || d + 1 > half(y) || d > half(y + 1) ? '#0284c7' : x < m ? '#7dd3fc' : '#38bdf8'; g.fillRect(x, y, 1, 1);
    }
    return c;
  }
  function drawFoePick() {
    if (!foePanelOn()) return;
    const b = foeBox(), live = foePickOn(), hot = live && b.cells.find(inBox), mid = (t, r, c, bold) => pxText(t, Math.round(r.x + (r.w - pxWidth(t, bold)) / 2), r.y + Math.round((r.h - PXF.line) / 2), c, bold);
    ctx.fillStyle = CSP.line; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = CSP.panel; ctx.fillRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    ctx.fillStyle = PX.selLine; ctx.fillRect(b.x + 1, b.y + 1, b.w - 2, 13);
    pxText(hot ? (foeOpen(hot.id) ? foeDef(hot.id).name : '？？？') : floor.free ? '캐릭터 소환' : '나이트봇 소환', b.x + 5, b.y + 1, PX.white, true); // 가리킨 것의 이름
    for (const h of b.heads) { ctx.fillStyle = CSP.head; ctx.fillRect(h.x, h.y, h.w, h.h); mid(h.name, h, CSP.text); }
    for (const c of b.cells) {
      const open = foeOpen(c.id), on = c === hot && open && !foeLock;
      ctx.fillStyle = on ? PX.selLine : open ? '#e0e7ef' : CSP.well; ctx.fillRect(c.x, c.y, c.w - 1, c.h - 1);
      if (!open) { mid('?', c, CSP.dim, true); continue; }
      const img = sprite(foeDef(c.id).sprite), z = c.w - 1; // 움직임 시트의 첫 칸
      const bz = BOSS[c.id] ? Math.round(z * 0.8) : z; // 매니저는 방패가 보이게 조금 작게
      if (BOSS[c.id]) ctx.drawImage(foeShield(z), c.x, c.y);
      if (img) ctx.drawImage(img, 0, 0, img.height, img.height, c.x + ((z - bz) >> 1), c.y + ((z - bz) >> 1), bz, bz);
      if (foeLock) { ctx.fillStyle = 'rgba(64,64,64,0.6)'; ctx.fillRect(c.x, c.y, z, z); }
    }
    const btn = (r, t, on) => { const h = live && inBox(r); ctx.fillStyle = CSP.line; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.fillStyle = on ? CSP.sel : h ? CSP.dim : CSP.row; ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); mid(t, r, on || h ? PX.white : CSP.text, on); };
    btn(b.lock, '생성잠금', foeLock); btn(b.clear, '지우기', false);
  }
  // 연습을 마치거나 건너뛰면 작업실로(연습에서 한 일은 남지 않는다)
  function leaveTutorial() {
    tut = null; foeLock = noCool = false; bossOut = null; chatLog = []; cutIn = null; stroke = null; strokes = []; resetDono();
    const free = floor.free; goHub(); hub.page = 'practice'; hub.sel = free ? 1 : 0; // 고르던 자리로
  }
  // 글쇠 그림(왼쪽 위 x, y). 너비를 돌려준다
  function drawKeyArt(k, x, y, col, lit) { // lit: WASD 중 눌러 본 글쇠 { W: 1 … }(그 글쇠만 초록)
    const cap = (t, cx, cy, w) => { // 키캡: 2px 테 + 아래 두께 2px 더
      const col0 = col; if (lit) col = lit[t] ? '#15803d' : PX.red;
      ctx.fillStyle = col;
      ctx.fillRect(cx, cy, w, 2); ctx.fillRect(cx, cy, 2, 20); ctx.fillRect(cx + w - 2, cy, 2, 20); ctx.fillRect(cx, cy + 18, w, 4);
      pxText(t, cx + Math.round((w - pxWidth(t, true)) / 2), cy + 3, col, true);
      col = col0;
    };
    if (k === 'WASD') { [['W', 1, 0], ['A', 0, 1], ['S', 1, 1], ['D', 2, 1]].forEach(([q, a, b]) => cap(q, x + a * 24, y + b * 24, 22)); return 70; }
    if (k === 'left' || k === 'right') { // 마우스 그림: 몸통 + 누르는 쪽 칠함
      ctx.fillStyle = col;
      ctx.fillRect(x + 2, y, 14, 2); ctx.fillRect(x, y + 2, 2, 18); ctx.fillRect(x + 16, y + 2, 2, 18); ctx.fillRect(x + 2, y + 20, 14, 2);
      ctx.fillRect(x + 8, y + 2, 2, 8); ctx.fillRect(x + 2, y + 10, 14, 2);
      ctx.fillRect(k === 'left' ? x + 2 : x + 10, y + 2, 6, 8);
      return 18;
    }
    const w = Math.max(22, pxWidth(k, true) + 12); cap(k, x, y, w); return w;
  }
  // 조작 배우기의 바닥: 땍꾸가 서는 가운데를 비우고 위에는 키보드, 아래에는 마우스. 눈에 덜 띄게 화면 픽셀 크기의 흐린 회색
  const FLOOR_KEYS = [ // [글쇠, 하는 일, x, y, 너비]
    ['Q', '마스크', 0, 0], ['W', '이동', 42, 0], ['E', '외침', 84, 0], ['R', '필살기', 126, 0],
    ['A', '이동', 10, 36], ['S', '이동', 52, 36], ['D', '이동', 94, 36], ['F', '페인트', 136, 36],
    ['Shift', '통과', 0, 72, 60], ['Space', '대시', 40, 108, 110]
  ];
  const FLOOR_MOUSE = ['클릭: 펜 쏘기', '끌기: 탄 막기', '길게 눌렀다 떼기: 지우개', 'Q 뒤에 끌기: 적 묶기'];
  function drawFloorGuide() {
    if (!floor.tutorial || floor.free || floor.guide) return;
    const k = Math.max(1, Math.floor(VIEW.z / 2)) / VIEW.z, ink = '#57534e';
    const box = (x, y, w, h) => { ctx.fillRect(x + 1, y, w - 2, 1); ctx.fillRect(x + 1, y + h - 1, w - 2, 1); ctx.fillRect(x, y + 1, 1, h - 2); ctx.fillRect(x + w - 1, y + 1, 1, h - 2); };
    const part = (wy, draw) => { ctx.save(); ctx.globalAlpha = 0.55; ctx.fillStyle = ink; ctx.translate(FCX, wy); ctx.scale(k, k); draw(); ctx.restore(); };
    part(FCY - 36, () => { // 키보드
      for (const [key, what, x, y, w = 38] of FLOOR_KEYS) {
        const l = x - 87, t = y - 142;
        ctx.fillStyle = ink; box(l, t, w, 32); ctx.fillRect(l + 2, t + 32, w - 4, 2);
        pxText(key, l + Math.round((w - pxWidth(key, true)) / 2), t + 3, ink, true); pxText(what, l + Math.round((w - pxWidth(what)) / 2), t + 17, ink);
      }
    });
    part(FCY + 44, () => { // 마우스: 왼쪽 단추를 칠한다
      const x = -96;
      ctx.fillStyle = ink; box(x, 0, 36, 56); ctx.fillRect(x + 1, 22, 34, 1); ctx.fillRect(x + 17, 1, 1, 21); ctx.fillRect(x + 2, 2, 14, 19); ctx.fillRect(x + 16, 7, 3, 9);
      FLOOR_MOUSE.forEach((t, i) => pxText(t, x + 48, 1 + i * 14, ink));
    });
  }
  function coachOn() { return (tut && !tut.guide && !floor.free || toolTip) && !talk && !player.dead; } // 택청자들과 싸우기에는 나이트봇이 없다
  // 나이트봇은 맵에 나오지 않고 실시간 채팅 자리의 맨 위 칸에서 말한다. 그 아래에 채팅(소환 칸)이 온다
  function coachLay() {
    if (!coachOn()) return null;
    const ok = tut && tut.okT > 0, s = tut ? tutSteps()[tut.i] : toolTip, pad = 7, { rx: x, rw: w } = layerPanel(), y = UI.top + 3;
    const keyH = !s.key ? 14 : s.key === 'WASD' ? 46 : 22, lay = layoutDoc(parseDoc(ok ? '<b>좋아요!</b>' : s.text), x + pad, y + pad + keyH + 6, w - pad * 2);
    return { ok, s, pad, x, y, w, keyH, ops: lay.ops, h: Math.round(lay.y - y + pad - 2) };
  }
  function drawCoachBubble() {
    coach.box = null;
    const c = coachLay(); if (!c) return;
    const { ok, s, pad, x, y, w, h, keyH } = c, art = ok ? '#15803d' : PX.red, head = tut ? `연습 ${tut.i + 1}/${tutSteps().length}` : '도구 팁';
    coach.box = [x, y, w, h];
    ctx.fillStyle = PX.line; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = ok ? '#dcfce7' : PX.white; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    const tx = x + pad + (s.key ? drawKeyArt(s.key, x + pad, y + pad, art) + 8 : 0), ty = y + pad + Math.round((keyH - PXF.line) / 2);
    pxText(D.tutorial.bot.name, tx, ty - (s.key === 'WASD' ? 8 : 0), '#1d4ed8', true);
    if (s.key === 'WASD') pxText(head, tx, ty + 8, PX.dim); else pxText(head, tx + pxWidth(D.tutorial.bot.name, true) + 6, ty, PX.dim);
    for (const o of c.ops) drawOp(o);
  }
  function drawPracticeKeys() { // 맵 아래 양쪽: 되돌리기(왼쪽, 시계 위) · 일시정지
    if (!tut || tut.guide || talk || player.dead) return;
    if (foePanelOn()) outlineText('Ctrl+Z 되돌리기', VP.x + 10, VP.y + VP.h - 56, time - foeFlashAt < 2 && Math.floor((time - foeFlashAt) * 6) % 2 === 0 ? '#fde047' : PX.white);
    const t = 'Esc 일시정지', tw = pxWidth(t, true); outlineText(t, VP.x + VP.w - tw - 10, VP.y + VP.h - 22, PX.white);
  }
  function lectureText() {
    const L = floor && floor.theme.lecture;
    return L ? L[floor.lectureIdx % L.length] : '';
  }

  // ---------- 방 ----------
  function doorVisible(dir) { return room.doors[dir] != null && roomShown(room.doors[dir]); }
  function roomShown(to) { return floor.map.rooms[to].type !== 'secret' || floor.state[to].found; } // 비밀 방은 금 간 벽을 쳐서 연다
  function doorsOpen() { return roomState.cleared && (enemies.length === 0 || floor.tutorial) && !floor.guide; } // 조작 안내를 마치면 열린다

  function enterRoom(id, fromDir) {
    stroke = null; strokes = []; bossIntro = bossFill = bossOut = null; evoWait = 0; camAt = null;
    dono.video = null; dono.next = Math.max(dono.next, C.donations.first_delay); // 새 방: 영상 창은 닫고 숨 돌릴 틈
    room = floor.map.rooms[id];
    roomState = floor.state[id];
    const size = room.size || C.small_rooms[room.type] || C.room_tiles; // 아이템을 얻는 방(보물 · 상점 · 이벤트 · 저주 · 비밀)은 작게
    setRoomTiles(size.w, size.h);
    roomState.visited = roomState.known = true; roomState.from = fromDir;
    if (room.type === 'secret') roomState.found = true;
    for (const to of Object.values(room.doors)) if (roomShown(to)) floor.state[to].known = true;
    enemies = [];
    clearBullets(); heartDoors.length = 0;
    holes.length = 0; run.collapseT = 0;
    if (gimmick() === 'eraser' && (room.type === 'normal' || room.type === 'boss')) {
      roomState.dust = [];
      for (let i = 0; i < C.eraser.patches; i++) {
        roomState.dust.push({ x: FLOOR.x0 + 24 + Math.random() * (FLOOR.x1 - FLOOR.x0 - 48), y: FLOOR.y0 + 18 + Math.random() * (FLOOR.y1 - FLOOR.y0 - 36), r: C.eraser.radius * (0.8 + Math.random() * 0.4) });
      }
    }
    lobs.length = 0;
    clearInk();
    splashes.length = 0; sparks.length = 0;
    player.dashT = 0; player.shoutT = 0;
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
        const wave = floor.theme.waves[room.wave];
        // 방이 세로로 길어져서(웹툰처럼) 적도 enemy_mult배: 웨이브는 정해진 적 뒤에 그 층 적을 더 섞는다
        const n = Math.round(wave.length * (C.dungeon.enemy_mult || 1)) + DIFF.extra_enemies;
        const pool = floor.theme.enemies, spots = Core.spreadPoints(rng, FLOOR, n, 14, player, C.enemy.spawn_min_distance); // 방 전체에 고르게
        const ids = Array.from({ length: n }, (_, i) => i < wave.length ? wave[i] : pool[Math.floor(rng() * pool.length)]);
        // 종류마다 enemy_extra.mult배로 늘린다. 늘어난 적은 맵 위쪽 top_free(3분의 1)에는 안 나오고 그 아래에만
        const X = C.dungeon.enemy_extra, more = Core.extraByType(rng, ids, X.mult);
        spots.push(...Core.spreadPoints(rng, { ...FLOOR, y0: FLOOR.y0 + (FLOOR.y1 - FLOOR.y0) * X.top_free }, more.length, 14, player, C.enemy.spawn_min_distance));
        ids.push(...more);
        for (let i = 0; i < ids.length; i++) {
          const e = spawnEnemy(ids[i], spots[i]);
          e.alert = false; // 가까이 가거나 맞기 전에는 제자리에서 어슬렁거린다
          e.spawnT = C.enemy.room_delay; // 방을 둘러볼 틈: 그동안은 나올 자리만 깜빡인다
        }
      } else if (room.type === 'boss') {
        spawnBoss(BOSS[floor.theme.boss], fromDir === 'up');
      } else if (room.type === 'treasure') {
        roomState.pedestal = { item: drawItem() };
      } else if (room.type === 'shop' && !DIFF.no_shop) {
        const S = C.shop, disc = run.bonus.shop_discount;
        roomState.shop = [
          { y: FCY - 32, kind: 'item', item: drawItem(), price: Core.priceOf(S.item_price, disc), cur: 'bits' },
          { y: FCY + 2, kind: 'heal', price: Core.priceOf(S.heal_price, disc), cur: 'bits' },
          { y: FCY - 32, inner: true, kind: 'boost', price: Core.priceOf(S.boost.price, disc), cur: 'bits' },
          { y: FCY + 2, inner: true, kind: 'focus', price: Core.priceOf(S.focus.price, disc), cur: 'bits', sold: run.gear.includes('focus') },
          { y: FCY + 36, inner: true, kind: 'clock', price: Core.priceOf(S.clock.price, disc), cur: 'bits', sold: run.gear.includes('clock') },
          { y: FCY + 36, kind: 'clippy', price: S.clippy_price, cur: 'bits' }
        ];
      } else if (room.type === 'curse') {
        roomState.shop = [{ y: FCY, kind: 'item', item: drawItem('damaged'), price: C.shop.curse_hp_cost, cur: 'hp' }];
      } else if (room.type === 'event') {
        roomState.event = { def: EVENTS[Math.floor(Core.mulberry32((floor.seed * 31 + run.seed + id) >>> 0)() * EVENTS.length)], done: false }; // 무엇이 나올지는 원정마다 다르다
      } else if (room.type === 'secret') {
        roomState.pedestal = { item: drawItem() };
        for (let i = 0; i < C.shop.secret_bits; i++) {
          const a = i / C.shop.secret_bits * Math.PI * 2;
          roomState.pickups.push({ ...inFloor(itemX() + Math.cos(a) * 27, FCY + 8 + Math.sin(a) * 18, 8), kind: 'bits', amount: 1 });
        }
      }
    }
    player.touch = null; roomState.shopSeen = false;
    const label = C.room_labels[room.type];
    if (room.type === 'event' && roomState.event && !roomState.event.done) showMsg(roomState.event.def.name, 1.2);
    else if (room.type === 'shop' && DIFF.no_shop) showMsg('문 닫은 소재장터', 1.2);
    else if (label && room.type !== 'start' && room.type !== 'boss') showMsg(label, 1.2);
    setupObstacles();
    setupCoach();
  }

  // 아이템 풀에서 하나 꺼낸다. tag를 주면 그 태그 아이템을 먼저 찾는다.
  function drawItem(tag) {
    if (tag) {
      const i = run.pool.findIndex(id => (ITEM[id].tags || []).includes(tag));
      if (i >= 0) return run.pool.splice(i, 1)[0];
      const any = D.items.filter(it => (it.tags || []).includes(tag));
      if (any.length) return any[Math.floor(run.rng() * any.length)].id;
    }
    const any = D.items.filter(i => i.type !== 'consumable');
    return run.pool.length ? run.pool.pop() : any[Math.floor(run.rng() * any.length)].id;
  }

  function tryLeaveRoom() {
    if (!doorsOpen() || evoWait > 0) return; // 각성을 고르기 전에는 보스 방을 나가지 않는다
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
      player.bond = Math.min(C.bond.max, player.bond + bondGain(C.bond.room_clear_no_hit));
      floatText(player.x, player.y - 30, '무피격 클리어 +' + Math.round(C.bond.room_clear_no_hit), '#93c5fd');
      if (run.deadline != null) addDeadline(C.deadline.clean_clear_hours, '깔끔하게');
    }
    if (room.type === 'normal' && floor.theme.lecture) { floor.lectureIdx++; lectureT = 3; } // 방을 깰 때마다 강좌 한 줄
    if (room.type === 'boss' && !roomState.bossDone) {
      roomState.bossDone = true; SFX.stageDone();
      if (run.deadline != null) addDeadline(C.deadline.boss_hours, '스테이지 완료');
      if (DIFF.story && !Core.Meta.storyCleared(save, floor.index + 1)) {
        save.story = floor.index + 1; writeSave();
        if (save.story === 1) chatEvent('연습과 다른 게임모드가 열렸습니다', 'save');
      }
      evoWait = C.boss_out.evo_wait; // 보상을 주우며 한숨 돌린 뒤에 각성 고르기
    } else if (room.type === 'normal' && run.rng() < C.drops.room_clear_chance) {
      const d = Core.pickWeighted(run.rng, C.drops.room_clear_table);
      roomState.pickups.push({ x: FCX, y: FLOOR.y1 - C.drops.room_clear_spot.from_door, kind: d.kind, amount: d.amount, item: d.item, big: true }); // 아래 입구 앞에
    }
    if (room.type === 'normal' && !floor.tutorial) { // 하트: 일반 방 rooms개마다 한 번, 그중 아무 방에서나
      const H = C.drops.room_heart, n = floor.heartN = floor.heartN == null ? 0 : floor.heartN + 1;
      if (n % H.rooms === 0) floor.heartAt = Math.floor(run.rng() * H.rooms);
      if (n % H.rooms === floor.heartAt) roomState.pickups.push({ x: FCX - 28, y: FLOOR.y1 - C.drops.room_clear_spot.from_door, kind: 'heart', amount: H.amount, big: true });
    }
  }

  // ---------- 골드 · 열쇠 · 체력 · 클리피 줍기 ----------
  const PICKUP_LABEL = { bits: '골드', heart: '체력', key: '열쇠', clippy: '클리피' };
  function collectPickups(dt) {
    const list = roomState.pickups, R = C.drops.pickup_radius, M = C.drops.magnet;
    for (let i = list.length - 1; i >= 0; i--) {
      const it = list[i], F = it.fly;
      if (it.kind === 'dinner') continue; // 닿으면 설명이 뜨고 Space로 먹는다(eatDinner)
      if (F) { // 보스 보상이 날아가는 중: 떨어진 뒤에 주울 수 있다
        const k = Math.min(1, (F.t += dt) / F.T);
        it.x = F.x0 + (F.x1 - F.x0) * k; it.y = F.y0 + (F.y1 - F.y0) * k; it.lift = Math.sin(Math.PI * k) * C.drops.boss_scatter.arc;
        if (k < 1) continue;
        it.fly = null; it.lift = 0;
      }
      const dx = player.x - it.x, dy = player.y - it.y, d = Math.hypot(dx, dy);
      if (d > R && d < M.radius && (it.kind === 'bits' || it.kind === 'clippy')) { // 골드 · 클리피는 자석처럼 끌려온다
        const k = Math.min(1, M.speed * dt / d); it.x += dx * k; it.y += dy * k;
      }
      if (Math.hypot(player.x - it.x, player.y - it.y) > (it.big ? C.drops.room_clear_spot.radius : R)) continue;
      if (it.kind === 'heart' && player.hp >= maxHp()) continue; // 체력이 가득하면 두고 간다
      if (it.kind === 'gear') { list.splice(i, 1); pickUpItem(it.item); continue; } // 마지막 싸움의 장비
      if (GOODS.includes(it.kind)) { list.splice(i, 1); useGoods(it.kind); SFX.item(); floatText(it.x, it.y - 8, slotInfo(it)[0], '#fde68a'); continue; } // 택청자가 떨어뜨린 소재장터 물건
      if (it.kind === 'item') { // 소모품: 주우면 바로 쓴다(1 · 2 · 3은 도구 바꾸기)
        list.splice(i, 1); useItemNow(it.item);
        continue;
      }
      list.splice(i, 1);
      if (it.kind === 'bits') run.bits += it.amount;
      else if (it.kind === 'key') run.keys += it.amount;
      else if (it.kind === 'clippy') { run.clippy += it.amount; if (run.clippy === clippyNeed()) showMsg('R 전자담배의 호흡 준비 완료!', 1); }
      else if (it.kind === 'heart') player.hp = Math.min(maxHp(), player.hp + it.amount);
      if (it.kind === 'bits') SFX.coin(); else if (it.kind === 'clippy') SFX.clippy(); else beep(700, 0.06, 'square', 0.9, 1000);
      floatText(it.x, it.y - 8, `+${it.amount} ${PICKUP_LABEL[it.kind]}`, it.kind === 'heart' ? '#f87171' : it.kind === 'clippy' ? '#5eead4' : '#fde68a');
    }
  }
  function dropAt(x, y, kind, amount) { if (kind === 'bits' && inArena()) return; /* 스페셜 스테이지: 골드는 쓸 데가 없다(나뉜 작은 택청자 · 장애물도) */ roomState.pickups.push(Object.assign(inFloor(x, y, 6), { kind, amount })); }
  // 바닥 가장자리에서 m만큼 안쪽으로 자른 점
  // 아이템 방의 물건 자리: 지도에서 왼쪽 방이면 왼쪽 벽, 오른쪽 방이면 오른쪽 벽에 여백만 두고 붙인다(문 반대쪽)
  function itemX() {
    const side = C.small_rooms[room.type] ? Math.sign(room.x - floor.map.rooms[floor.map.start].x) : 0;
    return side < 0 ? FLOOR.x0 + C.item_margin : side > 0 ? FLOOR.x1 - C.item_margin : FCX;
  }
  const slotX = sl => itemX() + (sl.inner ? Math.sign(FCX - itemX()) * 26 : 0); // 소재장터는 두 줄로 놓는다: inner는 벽에서 먼 줄
  function inFloor(x, y, m) { return { x: Math.min(FLOOR.x1 - m, Math.max(FLOOR.x0 + m, x)), y: Math.min(FLOOR.y1 - m, Math.max(FLOOR.y0 + m, y)) }; }

  // ---------- 소재장터(shop) · 저주 방 ----------
  // 소재장터는 들어가면 선택창이 열린다(나간 뒤 물건에 다가서면 다시). 저주 방은 물건 위에 올라서면 체력을 내고 가져간다
  function updateShop() {
    const slots = roomState.shop && roomState.shop.filter(sl => !sl.sold);
    if (!slots || !slots.length) return;
    if (room.type === 'shop' && !roomState.shopSeen) { if (fadeT <= 0) openShop(slots[0]); return; }
    const on = slots.find(sl => Math.hypot(player.x - slotX(sl), player.y - sl.y) < 10);
    if (!on) { player.touch = null; return; }
    if (player.touch === on) return;
    player.touch = on;
    if (room.type === 'shop') { openShop(on); return; }
    const out = buySlot(on);
    if (!out.ok) showMsg(out.text, 1);
  }
  const GOODS = ['boost', 'focus', 'clock'];
  function useGoods(kind) { // time이 있으면(펜촉) 그동안만, 없으면(헤드셋 · 타이머) 이번 판 내내
    const B = C.shop[kind];
    if (!B.time) run.gear.push(kind);
    else run.buffs.push({ id: kind, name: slotInfo({ kind })[0], stat: B.stat, mult: B.mult, t: B.time, max: B.time });
  }
  function buySlot(sl) {
    const no = text => { SFX.uiError(); return { ok: false, text }; };
    if (sl.sold) return no('이미 샀습니다');
    if (!Core.canPay(wallet(), { [sl.cur]: sl.price })) return no(sl.cur === 'hp' ? '체력이 모자랍니다' : `골드가 모자랍니다 (${run.bits}/${sl.price})`);
    if (sl.kind === 'heal' && player.hp >= maxHp()) return no('체력이 가득합니다');
    if (sl.cur === 'bits') run.bits -= sl.price; else player.hp -= sl.price;
    sl.sold = sl.kind !== 'clippy'; // 클리피는 골드가 있는 만큼 몇 번이고 바꾼다
    if (sl.kind === 'item') pickUpItem(sl.item);
    else if (sl.kind === 'clippy') { SFX.clippy(); run.clippy += C.shop.clippy_amount; return { ok: true, text: `클리피 +${C.shop.clippy_amount} (지금 ${run.clippy}개)` }; }
    else {
      SFX.item();
      if (sl.kind === 'heal') player.hp = Math.min(maxHp(), player.hp + C.shop.heal_amount);
      else useGoods(sl.kind);
    }
    return { ok: true, text: `${slotInfo(sl)[0]} 구매!` };
  }
  const slotInfo = sl => sl.kind === 'item' ? [ITEM[sl.item].name, ITEM[sl.item].desc] : sl.kind === 'heal' ? ['체력 회복', `하트 ${C.shop.heal_amount}칸을 채움`]
    : sl.kind === 'boost' ? ['한정판 펜촉', `${C.shop.boost.time}초 동안 공격력 +${+((C.shop.boost.mult - 1) * 100).toFixed(1)}%. 사는 순간부터 닳으니 바로 보스에게`]
    : sl.kind === 'focus' ? ['노이즈캔슬 헤드셋', `몰입 게이지가 차는 시간 -${Math.round((1 - 1 / C.shop.focus.mult) * 100)}% (영구)`]
    : sl.kind === 'clock' ? ['타이머', `모든 스킬 쿨타임 -${Math.round((1 - C.shop.clock.mult) * 100)}% (영구)`]
    : ['클리피로 바꾸기', `골드 ${C.shop.clippy_price}개를 클리피 ${C.shop.clippy_amount}개로. ${clippyNeed()}개를 모으면 필살기 R`];
  // 소재장터 선택창: 위에 카드 여섯 칸, 아래에 나가기
  function openShop(sl) {
    roomState.shopSeen = true; player.vx = player.vy = 0;
    choiceMenu = { shop: roomState.shop, sel: roomState.shop.indexOf(sl), wait: 0.25, note: '' }; // wait: 걸어 들어오며 누르던 키로 사지 않게
    evoEl.style.display = 'block'; renderChoiceMenu(); SFX.uiSelect();
  }
  function closeShop() { choiceMenu = null; evoEl.style.display = 'none'; SFX.uiBack(); }
  // 소재장터 카드: [분류, 그림 바탕색, 올린 매니저(보스 id), 얼굴이 시작하는 줄, 다운로드 수(장식)]
  const SHOP_CARD = { item: ['소재집', '#c7d2fe', 'shaky_hand', 0, 24131], heal: ['회복', '#fecdd3', 'layer_knot', 10, 100227], boost: ['브러시', '#fed7aa', 'tangle_lump', 4, 12900],
    focus: ['장비', '#fbcfe8', 'deadline_demon', 0, 8024], clock: ['도구', '#fef08a', 'blank_terror', 4, 48048], clippy: ['재화', '#99f6e4', 'garyang', 2, 77210] };
  function renderShopMenu() { // 클립스튜디오 소재 카드처럼: 네모 그림 · 파란 분류 · 굵은 이름 · 올린 사람 · 다운로드 수 · 초록 값 · 별(사면 노랗게)
    const { shop, sel, note } = choiceMenu, pick = 'pointer-events:auto', out = shop.length;
    const cards = shop.map((sl, i) => {
      const [name, desc] = slotInfo(sl), can = Core.canPay(wallet(), { [sl.cur]: sl.price }), [kind, bg, by, top, got] = SHOP_CARD[sl.kind], boss = BOSS[by];
      const icon = sl.kind === 'item' || sl.kind === 'clippy' ? iconHtml(sl.item || 'clippy') : `<img src="${pickupIcon(sl.kind === 'heal' ? 'heart' : sl.kind)}" alt="">`;
      return `<div class="slot"><div class="rank">${i + 1}</div><div class="card ${i === sel ? 'sel' : ''} ${sl.sold ? 'sold' : ''}" style="${pick}"><div class="pic ${sl.kind === 'item' ? 'pack' : ''}" style="background-color:${bg}">${icon}</div>
        <div class="body"><div class="kind">${kind}</div><div class="name">${name}</div><div class="sub">${desc}</div>
        <div class="by"><i style="background-image:url('${boss.sprite}');background-position:-0.4em ${-top * 0.05}em"></i>${boss.name}</div>
        <div class="got"><svg viewBox="0 0 12 12"><path d="M4.5 0h3v4H10L6 8 2 4h2.5zM0 8h2.5L4 9.5h4L9.5 8H12v4H0z"/></svg>${got.toLocaleString('en-US')}</div>
        <div class="price ${sl.sold ? 'off' : can ? '' : 'lack'}">${sl.sold ? '샀음' : `골드 ${sl.price}`}</div><svg class="star" viewBox="0 0 24 24"><path d="M12 2l3 7 7.5 .6-5.7 5 1.8 7.4L12 18l-6.6 4 1.8-7.4-5.7-5L9 9z"/></svg></div></div></div>`;
    }).join('');
    evoEl.innerHTML = `<div class="shopbox"><div class="top"><b>땍꾸 소재장터</b><span class="gold">${iconHtml('coin')}${run.bits}</span></div><div class="cards">${cards}</div>
      <div class="card out ${sel === out ? 'sel' : ''}" style="${pick}"><span class="name">${out + 1}. 나가기</span></div>
      <div class="note">${note}</div>
      <div class="foot">방향키 고르기 · Enter 결정 · 숫자 1~${out} 바로 사기 · ${out + 1} 또는 ESC 나가기</div></div>`;
    evoEl.querySelectorAll('.card').forEach((el, i) => { el.onclick = () => chooseShop(i); });
  }
  function chooseShop(i) {
    if (i === choiceMenu.shop.length) { closeShop(); return; }
    choiceMenu.sel = i; choiceMenu.note = buySlot(choiceMenu.shop[i]).text;
    renderShopMenu();
  }
  function updateShopMenu(dt) {
    const m = choiceMenu, k = menuKeysRaw(), n = m.shop.length; // n번은 나가기
    if ((m.wait -= dt) > 0) return;
    for (let i = 0; i <= n; i++) if (frameTaps.has('Digit' + (i + 1)) || frameTaps.has('Numpad' + (i + 1))) { chooseShop(i); return; }
    let sel = m.sel;
    if (sel === n) { if (k.up) sel = m.from || 0; }
    else if (k.down) { m.from = sel; sel = n; }
    else if (k.left || k.right) sel = (sel + (k.right ? 1 : n - 1)) % n;
    if (sel !== m.sel) { m.sel = sel; SFX.uiMove(); renderShopMenu(); }
    if (k.ok) chooseShop(sel);
  }

  // ---------- 룰렛 방: 올라설 때마다 골드를 내고 한 판. 소재(아이템) · 잭팟(골드) · 하트 반 개 · 꽝 ----------
  const ROULETTE_WINS = ['item', 'jackpot', 'heart', null], ROULETTE_COLORS = ['#facc15', '#16a34a', '#fecdd3', '#a8a29e'];
  function rouletteCuts() { const R = C.roulette_room, a = R.item_chance, b = a + R.jackpot_chance; return [0, a, b, b + R.heal_chance, 1]; } // 종류별 확률 경계
  // 원판의 칸: 당첨 칸 사이사이에 꽝을 똑같이 나눠 끼운다(소재 · 꽝 · 잭팟 · 꽝 · 하트 · 꽝). 넓이 = 확률. k: ROULETTE_WINS 번호
  function rouletteSegs() {
    const c = rouletteCuts(), miss = (1 - c[3]) / 3, segs = []; let at = 0;
    for (let k = 0; k < 3; k++) { for (const [kk, w] of [[k, c[k + 1] - c[k]], [3, miss]]) { segs.push({ k: kk, lo: at, hi: at + w }); at += w; } }
    return segs;
  }
  function updateRoulette(dt) {
    if (room.type !== 'roulette') return;
    const R = C.roulette_room, s = roomState.slot || (roomState.slot = { a: 0, t: 0, win: null });
    if (s.t > 0) {
      s.t -= dt;
      s.a = s.to - s.turn * Math.pow(Math.max(0, s.t) / R.spin_time, 3); // 빠르게 돌다 서서히 멈춘다
      spinTick(s, s.a);
      if (s.t > 0) return;
      s.a = s.to % (Math.PI * 2);
      if (s.win === 'item') { const id = drawItem(); chatEvent(`룰렛 당첨! 소재 획득: ${ITEM[id].name}`, 'dono'); pickUpItem(id); }
      else if (s.win === 'jackpot') { run.bits += R.jackpot_bits; SFX.item(); showMsg(`잭팟! 골드 +${R.jackpot_bits}`, 1.4); chatEvent(`룰렛 잭팟! 골드 ${R.jackpot_bits}`, 'dono'); }
      else if (s.win === 'heart') { // 하트 반 개(체력이 가득하면 그대로)
        const full = player.hp >= maxHp();
        player.hp = Math.min(maxHp(), player.hp + R.heal); SFX.item();
        showMsg(full ? '하트 반 개! 체력이 이미 가득합니다' : '하트 반 개!', 1.2); chatEvent(`룰렛 결과: 하트 반 개${full ? ' (체력 가득)' : ''}`, 'clear');
      } else { SFX.uiError(); showMsg('꽝!', 1); voice('roulette_bad'); }
      return;
    }
    if (Math.hypot(player.x - itemX(), player.y - FCY - 24) >= 10) { if (player.touch === s) player.touch = null; return; }
    if (player.touch === s) return;
    player.touch = s;
    if (run.bits < R.price) { beep(120, 0.15, 'square', 0.4); showMsg(`골드가 모자랍니다 (${run.bits}/${R.price})`, 1); return; }
    run.bits -= R.price; s.t = R.spin_time;
    // 종류를 확률대로 고른 뒤(꽝이면 꽝 칸 셋 중 하나), 바늘(맨 위)이 그 칸 안쪽에 오게 멈출 각도를 정한다
    const cuts = rouletteCuts(), roll = run.rng(), k = roll < cuts[1] ? 0 : roll < cuts[2] ? 1 : roll < cuts[3] ? 2 : 3;
    s.win = ROULETTE_WINS[k];
    const mine = rouletteSegs().filter(g => g.k === k), { lo, hi } = pick(mine);
    const at = lo + (hi - lo) * (0.15 + Math.random() * 0.7);
    s.to = Math.PI * 2 * (6 - at); s.turn = s.to - s.a;
    SFX.item(); voice('roulette_spin');
  }
  // 원판이나 발자국 가까이 왔는가(도는 동안은 원판을 보게 설명을 치운다)
  function nearRoulette() { const s = roomState.slot; return room.type === 'roulette' && !player.dead && !(s && s.t > 0) && Math.hypot(player.x - itemX(), player.y - FCY) < 44; }
  function drawRoulette() {
    const R = C.roulette_room, s = roomState.slot || { a: 0, t: 0 }, x = itemX(), y = FCY - 24, r = 13;
    // 발자국: 여기에 서면 돌아간다(원판 앞, 땍꾸가 원판을 가리지 않는 자리). 골드가 있으면 깜빡인다
    ctx.fillStyle = run.bits < R.price ? '#a8a29e' : s.t > 0 || Math.floor(time * 2) % 2 ? '#f59e0b' : '#92400e';
    for (const k of [-1, 1]) {
      const fx = x + k * 5, fy = FCY + 24 + (k < 0 ? 2 : -1); // 왼발이 반 발 뒤
      ctx.fillRect(fx - 2, fy - 7, 4, 1); ctx.fillRect(fx - 3, fy - 6, 6, 5); ctx.fillRect(fx - 2, fy - 1, 4, 1); // 앞꿈치
      ctx.fillRect(fx - 2, fy + 1, 4, 3); // 뒤꿈치
    }
    ctx.fillStyle = '#44403c'; ctx.fillRect(x - 2, y + r, 4, 10); ctx.fillRect(x - 8, y + r + 9, 16, 3);
    ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(x, y, r + 2, 0, Math.PI * 2); ctx.fill();
    // 칸 넓이 = 확률: 노랑 소재 · 초록 잭팟 · 분홍 하트, 그 사이사이 회색 꽝
    for (const { k: i, lo, hi } of rouletteSegs()) {
      const a0 = s.a - Math.PI / 2 + lo * Math.PI * 2, a1 = s.a - Math.PI / 2 + hi * Math.PI * 2, am = (a0 + a1) / 2;
      ctx.fillStyle = ROULETTE_COLORS[i];
      ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a0, a1); ctx.closePath(); ctx.fill();
      if (i < 2) { ctx.fillStyle = i ? '#fde047' : '#7c3aed'; ctx.fillRect(Math.round(x + Math.cos(am) * 8) - 2, Math.round(y + Math.sin(am) * 8) - 2, 5, 5); } // 보라 = 소재, 노랑 = 골드
      else if (i === 2) { ctx.fillStyle = '#dc2626'; const hx = Math.round(x + Math.cos(am) * 8) - 2, hy = Math.round(y + Math.sin(am) * 8) - 2; ctx.fillRect(hx, hy, 2, 1); ctx.fillRect(hx + 3, hy, 2, 1); ctx.fillRect(hx, hy + 1, 5, 2); ctx.fillRect(hx + 1, hy + 3, 3, 1); ctx.fillRect(hx + 2, hy + 4, 1, 1); } // 작은 하트
    }
    ctx.fillStyle = '#1c1917'; ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillStyle = '#dc2626'; for (let i = 0; i < 4; i++) ctx.fillRect(x - 3 + i, y - r - 5 + i, 7 - i * 2, 1); // 바늘
    pixelText(`${R.price}G`, x - 26, y - 2, run.bits >= R.price ? '#b45309' : '#6b7280', 1, 'center');
  }

  // ---------- 이벤트 방 ----------
  function updateEventTouch() {
    const ev = roomState.event;
    if (!ev || ev.done || choiceMenu) return;
    const near = Math.hypot(player.x - itemX(), player.y - FCY) < 12;
    if (!near) { if (player.touch === ev) player.touch = null; return; }
    if (player.touch === ev) return;
    player.touch = ev;
    choiceMenu = { ev, sel: 0 };
    player.vx = player.vy = 0;
    renderChoiceMenu();
    evoEl.style.display = 'block';
  }

  // 이벤트 선택지에서 받는 것(결과가 여럿이면 '또는'으로)
  function gainText(o) {
    const one = g => {
      const parts = [];
      if (g.bits) parts.push(`골드 ${g.bits}`);
      if (g.keys) parts.push(`열쇠 ${g.keys}`);
      if (g.fragments) parts.push(`기록 조각 ${g.fragments}`);
      if (g.heal) parts.push(g.heal === 'half' ? '하트 절반 회복' : `체력 ${g.heal}`);
      if (g.item) parts.push('아이템 1개');
      return parts.join(' · ');
    };
    const list = [...new Set((o.outcomes || []).map(x => one(x.give || {})).filter(Boolean))];
    return list.join(' 또는 ') || '없음';
  }

  function costText(cost) {
    const parts = [];
    if (cost.bits) parts.push(`골드 ${cost.bits}`);
    if (cost.keys) parts.push(`열쇠 ${cost.keys}`);
    if (cost.hp) parts.push(`체력 ${cost.hp}`);
    return parts.join(' · ');
  }
  function wallet() { return { bits: run.bits, keys: run.keys, hp: player.hp }; }

  function renderChoiceMenu() {
    if (choiceMenu.shop) { renderShopMenu(); return; }
    if (choiceMenu.next) { renderNextMenu(); return; }
    const { ev, sel } = choiceMenu;
    const def = ev.def;
    const cards = def.options.map((o, i) => {
      const ok = Core.canPay(wallet(), o.cost);
      const ct = costText(o.cost || {});
      return `<div class="card ${i === sel ? 'sel' : ''} ${ok ? '' : 'locked'}">
        <div class="name" style="font-size:1em">${o.label}</div>
        <div class="sub">내는 것: ${ct || '없음'}</div>
        <div class="ok">받는 것: ${gainText(o)}</div>
        ${ok ? '' : '<div class="no">모자람</div>'}
      </div>`;
    }).join('');
    evoEl.innerHTML = `<div class="title">${def.name}</div>
      <div style="margin-bottom:0.6em">${def.text}</div>
      <div class="cards">${cards}</div>
      <div class="foot">가진 것: 골드 ${run.bits} · 열쇠 ${run.keys} · 체력 ${player.hp}<br>← → 고르기 · Enter 또는 Space 결정</div>`;
  }

  // 카드 고르기: ← → · 숫자 키로 옮기고, 결정 키를 누르면 true
  function pickCard(menu, n, render) {
    const k = menuKeysRaw();
    if (menu.side && (k.left || k.right) && menu.side(k.right ? 1 : -1)) { render(); return k.ok; } // 소리 크기 줄
    let sel = menu.sel;
    if (k.left || (menu.list && k.up)) sel = (sel + n - 1) % n;
    if (k.right || (menu.list && k.down)) sel = (sel + 1) % n;
    for (let i = 0; i < n && i < 9; i++) if (frameTaps.has('Digit' + (i + 1))) sel = i;
    if (sel !== menu.sel) { menu.sel = sel; render(); SFX.uiMove(); }
    return k.ok;
  }
  // ESC: 게임을 멈추고 나갈지 묻는다. 설정도 여기서 바로 바꾼다. ESC를 한 번 더 누르면 계속한다
  // 고르는 순서(sel): 0 계속하기 · 1 로비 가기 · 그 뒤 설정(SETTING_IDS)
  function openQuit() { quitMenu = { sel: 0, list: true, side: d => quitMenu.sel > 1 && nudgeVolume(SETTING_IDS[quitMenu.sel - 2], d) }; evoEl.style.display = 'block'; renderQuitMenu(); SFX.uiSelect(); voice('pause'); } // "아, 좀 쉬고 싶다"
  function renderQuitMenu() {
    const pick = 'pointer-events:auto';
    const card = (i, name, sub) => `<div class="card ${i === quitMenu.sel ? 'sel' : ''}" style="${pick}"><div class="name">${name}</div><div class="sub">${sub}</div></div>`;
    const row = (id, i) => {
      const on = settingOn(id), s = save.sound[id];
      const vol = !s ? '' : `<span class="slide ${on ? '' : 'off'}"><u style="width:${s.vol * 10}%"></u><b style="left:${s.vol * 10}%"></b>${Array.from({ length: 10 }, (_, k) => `<i data-vol="${k + 1}"></i>`).join('')}</span><span class="pc">${s.vol * 10}%</span>`;
      return `<div class="card row ${i + 2 === quitMenu.sel ? 'sel' : ''}" data-id="${id}" style="${pick}"><span class="lb">${settingLabel(id)}</span>${vol}<span class="sw ${on ? 'on' : ''}"><i></i></span></div>`;
    };
    const icon = (id, color) => `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" style="background:${color}">${SET_ICON[id].map((r, j) => [...r].map((c, k) => c === 'X' ? `<rect x="${k + 3}" y="${j + 3}" width="1" height="1"/>` : '').join('')).join('')}</svg>`;
    const cur = settingGroup(quitMenu.sel - 2), side = (go, on, id, color, label) => `<div class="nav ${on ? 'on' : ''}" data-go="${go}" style="${pick}">${icon(id, color)}${label}</div>`;
    evoEl.innerHTML = `<div class="macwin"><div class="side">${side(0, cur < 0, 'pause', '#78716c', '일시정지')}${SETTING_GROUPS.map((g, k) => side(g.first + 2, k === cur, g.id, g.color, g.label)).join('')}</div>
      <div class="main"><div class="title">게임을 나갈까요?</div>
      <div class="cards">${card(0, '계속하기', '하던 곳으로 돌아갑니다')}${card(1, '로비 가기', `${floor.tutorial ? '연습을' : '이번 판을'} 마치고 작업실로 갑니다`)}</div>
      ${SETTING_GROUPS.map(g => `<div class="gt">${g.label}</div><div class="group">${g.ids.map((id, k) => row(id, g.first + k)).join('')}</div>`).join('')}
      <div class="foot">↑↓ 고르기 · Enter 또는 클릭 결정 · ←→ 소리 크기 · ESC 계속하기</div></div></div>`;
    evoEl.querySelectorAll('.nav').forEach(el => { el.onclick = () => { quitMenu.sel = +el.dataset.go; SFX.uiMove(); renderQuitMenu(); }; });
    evoEl.querySelectorAll('.card').forEach((el, i) => { el.onclick = e => {
      const v = e.target.dataset.vol; // 소리 막대의 칸을 누르면 그 크기로
      if (v) { quitMenu.sel = i; setVolume(el.dataset.id, +v); renderQuitMenu(); } else chooseQuit(i);
    }; });
  }
  function chooseQuit(i) {
    if (i < 2) { closeQuit(i === 1); return; }
    quitMenu.sel = i;
    toggleSetting(SETTING_IDS[i - 2]);
    SFX.uiSelect(); renderQuitMenu();
  }
  // 설정 한 줄: C.options의 켬 · 끔 + 소리 세 가지(켬 · 끔과 크기 0~10)
  const SOUND_LABEL = { sfx: '효과음', voice: '목소리', bgm: '배경 음악' };
  const SETTING_IDS = [...Object.keys(C.options), ...Object.keys(SOUND_LABEL), ...(canFull ? ['fullscreen'] : [])];
  // 맥 시스템 설정 같은 묶음. 이어 붙이면 SETTING_IDS 순서 그대로다
  const SETTING_GROUPS = [{ id: 'game', label: '게임', color: '#6366f1', ids: Object.keys(C.options) }, { id: 'sound', label: '소리', color: '#ec4899', ids: Object.keys(SOUND_LABEL) }, ...(canFull ? [{ id: 'screen', label: '화면', color: '#0ea5e9', ids: ['fullscreen'] }] : [])];
  SETTING_GROUPS.reduce((n, g) => { g.first = n; return n + g.ids.length; }, 0);
  const settingGroup = i => SETTING_GROUPS.findIndex(g => i >= g.first && i < g.first + g.ids.length);
  const SET_ICON = { pause: ['......', '.X..X.', '.X..X.', '.X..X.', '.X..X.', '......'], game: ['..XX..', '..XX..', 'XXXXXX', 'XXXXXX', '..XX..', '..XX..'], sound: ['...X..', '..XX.X', 'XXXX.X', 'XXXX.X', '..XX.X', '...X..'], screen: ['XXXXXX', 'X....X', 'X....X', 'XXXXXX', '..XX..', '.XXXX.'] };
  const settingLabel = id => id === 'fullscreen' ? '전체화면' : SOUND_LABEL[id] || C.options[id].label;
  const settingOn = id => id === 'fullscreen' ? isFull() : save.sound[id] ? save.sound[id].on : !!save.options[id];
  function toggleSetting(id) {
    if (id === 'fullscreen') { toggleFull(); return; } // 바뀌면 fullscreenchange가 다시 그린다
    if (save.sound[id]) save.sound[id].on = !save.sound[id].on; else save.options[id] = !save.options[id];
    writeSave();
    if (id === 'show_hitbox') showHitbox = save.options[id]; // 하던 판에도 바로
    if (id === 'voice' && !save.sound.voice.on) stopVoices();
  }
  function setVolume(id, v) {
    const s = save.sound[id]; s.vol = Math.max(0, Math.min(10, v)); s.on = s.vol > 0;
    for (const el of Object.values(voiceEl)) el.volume = VOICE.volume * soundVol('voice');
    writeSave(); SFX.uiMove();
  }
  function nudgeVolume(id, d) { if (!save.sound[id]) return false; setVolume(id, save.sound[id].vol + d); return true; }
  function toggleMute() { // M: 하나라도 켜져 있으면 모두 끄고, 모두 꺼져 있으면 모두 켠다
    const L = Object.keys(SOUND_LABEL).map(k => save.sound[k]), on = !L.some(s => s.on);
    for (const s of L) s.on = on; writeSave(); if (!on) stopVoices();
    return on;
  }
  function closeQuit(leave) {
    quitMenu = null; evoEl.style.display = 'none'; frameTaps.clear(); justPressed.move_skill = false; // 창을 닫은 키가 뒤에 있던 대사 · 카드까지 고르거나 대시하지 않게
    if (leave) { SFX.uiSelect(); if (floor.tutorial) leaveTutorial(); else { endRun('quit'); goHub(); } return; } // 연습은 기록 없이 고르던 자리로
    SFX.uiBack();
    if (evoMenu || choiceMenu) { evoEl.style.display = 'block'; if (evoMenu) renderEvoMenu(); else renderChoiceMenu(); } // 고르던 창이 있었으면 다시
  }
  function updateChoiceMenu(dt) {
    if (choiceMenu.shop) { updateShopMenu(dt); return; }
    if (choiceMenu.next) { if ((choiceMenu.wait -= dt) <= 0 && pickCard(choiceMenu, 2, renderNextMenu)) chooseNext(choiceMenu.sel); return; }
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
    if (g.bits) scatterCoins(itemX(), FCY, g.bits);
    if (g.keys) run.keys += g.keys;
    if (g.heal) player.hp = Math.min(maxHp(), player.hp + (g.heal === 'half' ? maxHp() / 2 : g.heal));
    if (g.fragments) run.fragmentsBonus += g.fragments;
    if (g.item) roomState.pedestal = { item: drawItem() };
    SFX.item();
    if (oc.text) showMsg(`<span style="font-size:0.7em">${oc.text}</span>`, 2);
  }

  // ---------- 아이템 ----------
  // 목록에 보일 아이템: 주울 때 한 번 듣고 끝나는 것(하트 · 골드)은 뺀다. 태그와 다시 안 나오는 것은 그대로라 run.items에는 남는다
  const heldItems = () => run.items.filter(id => ITEM[id].effects.some(ef => ef.type !== 'heal' && ef.type !== 'bits'));
  function pickUpItem(id) {
    const def = ITEM[id];
    if (def.type === 'consumable') { useItemNow(id); return; } // 1회용: 주우면 바로 쓴다
    const isBand = d => d.effects.some(ef => ef.type === 'headband');
    if (isBand(def)) run.items = run.items.filter(x => !isBand(ITEM[x])); // 머리띠는 하나만 쓴다
    run.items.push(id);
    run.mods = Core.itemMods(run.items, ITEM);
    run.tags = Core.itemTags(run.items, ITEM);
    for (const ef of def.effects) {
      if (ef.type === 'heal') player.hp = ef.amount === 'full' ? maxHp() : player.hp + ef.amount;
      else if (ef.type === 'bits') run.bits += ef.amount;
    }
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
    for (const ef of def.effects) {
      if (ef.type === 'buff') run.buffs.push({ id, stat: ef.stat, mult: ef.mult, t: ef.duration, max: ef.duration });
      else if (ef.type === 'heal') p.hp = Math.min(maxHp(), p.hp + ef.amount);
    }
    SFX.item(); floatText(p.x, p.y - 34, `${def.name}!`, '#fde68a'); setExpr('smile', 1.2);
    sipT = 0.5;
  }
  let sipT = 0;

  // ---------- 플레이어 ----------
  function attackMult() { const vp = PARTNER.virtue_passive; return player.hp <= vp.hp_at_most ? vp.attack_mult : 1; } // 덕목 '끈기'
  function baseDamage() { return C.player.base_damage * stat('attack') / 100 * attackMult(); }

  // ---------- 땍꾸 기술 이펙트 ----------
  // C 외침 말풍선: "악!" 말풍선이 커서 쪽으로 벽까지 날아간다. 적 · 장애물을 모두 뚫으며 한 번씩 다치게 하고, 닿은 적 탄을 터뜨린다
  const bubbles = [], crumbs = [];
  let deadlineFx = null;
  function shoutBubble(dir) {
    const S = C.shout, M = C.melee;
    if (mouse.on && !padButton('melee')) { // 키보드 C: 커서 쪽. 패드는 마지막 입력 방향
      const m = mouseWorld(), dx = m.x - player.x, dy = m.y - (player.y - 16), d = Math.hypot(dx, dy);
      if (d > 1) dir = { x: dx / d, y: dy / d };
    }
    SFX.shout(); setExpr('angry', 0.5);
    const dmg = baseDamage() * M.damage_mult * S.damage_mult * run.mods.melee;
    bubbles.push({ x: player.x + dir.x * 10, y: player.y - 16 + dir.y * 10, vx: dir.x * S.speed, vy: dir.y * S.speed,
      t: S.life, dir: { x: dir.x, y: dir.y }, dmg, hits: [], word: pick(['악!', '으악!', '야!']) });
  }
  function updateSkillFx(dt) {
    const S = C.shout;
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const u = bubbles[i];
      u.t -= dt; u.x += u.vx * dt; u.y += u.vy * dt;
      const fy = u.y + 16; // 바닥 높이
      for (const e of enemies) {
        if (e.dead || e.spawnT > 0 || unhittable(e) || u.hits.includes(e)) continue;
        if (!hitsEnemy(e, u.x, u.y, S.radius)) continue;
        damageEnemy(e, u.dmg, u.dir.x * S.knockback, u.dir.y * S.knockback);
        u.hits.push(e);
        if (e.bot && u.hits.filter(h => h.bot).length > 1) tutOnce('pierce', u); // 외침 한 번에 한 번만 센다
      }
      for (const b of bullets) if (b.active && !b.friendly && bulletGap(b, u.x, u.y + bulletLift(b)) < S.radius + b.r) { b.active = false; splash(b); }
      for (const o of roomState.obs || []) if (!o.dead && !u.hits.includes(o) && obsPush(o, u.x, o.icon ? u.y : fy, S.radius)) { // 장애물: 부술 수 있으면 피해를 주고 그대로 뚫고 간다
        u.hits.push(o); hitObstacle(o, u.dmg);
      }
      if (u.x < FLOOR.x0 || u.x > FLOOR.x1 || fy < FLOOR.y0 || fy > FLOOR.y1 + 4) {
        if (u.t > 0.06) tryBreakSecretWall(u.dir, 14, { x: u.x, y: fy });
        u.t = Math.min(u.t, 0.06);
      }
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
  function tryBreakSecretWall(dir, reach, at) { // at: 벽에 부딪힌 자리(없으면 땍꾸가 dir 쪽으로 친다)
    const from = at || player;
    for (const d of hiddenSecretDirs()) {
      const pt = doorPoint(d), dx = pt.x - from.x, dy = pt.y - from.y, dist = Math.hypot(dx, dy) || 1;
      if (dist > reach + 10 || !at && (dx * dir.x + dy * dir.y) / dist < 0.5) continue;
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
    if ((p.moveCd > 0 && !catAgain) || p.dashT > 0) return;
    const d = (mv.x || mv.y) ? Core.normalizeMove(mv.x * 10, mv.y * 10) : p.inputDir; // 멈춰 있으면 마지막 입력 방향
    p.dashDir = { x: d.x, y: d.y };
    p.dashT = S.duration * (hb === 'rabbit' ? HB.rabbit_time : 1);
    p.dashHits.length = 0; p.dashNo = (p.dashNo || 0) + 1; tutMark('dash');
    SFX[hb === 'rabbit' ? 'boing' : hb === 'bolt' ? 'zap' : 'slide']();
    if (hb === 'fox') SFX.flame(); else if (hb === 'cat') SFX.meow(catAgain ? 1.25 : 1); // 이어서 한 번 더 대시하면 더 높게
    addCrumbs(p.x, p.y, 4, true);
    if (catAgain) p.catT = 0;
    else { p.moveCd = S.cooldown * run.mods.move_cd; p.catT = hb === 'cat' ? S.duration + HB.cat_window : 0; }
    if (hb === 'fox') { // 여우: 뒤로 여우불 3발
      const a0 = Math.atan2(-d.y, -d.x), sp = C.player.base_bullet_speed * 0.8;
      for (let i = -1; i <= 1; i++) {
        const a = a0 + i * 0.35;
        spawnBullet({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45, r: 3, dmg: baseDamage() * HB.fox_dmg,
          friendly: true, pierce: 0, homing: 0, kb: 1 });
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

  // ---------- 지우개(왼쪽 버튼을 길게 눌렀다 떼기): 몽둥이처럼 커서 쪽 arc(120)도를 time초 동안 한 번 왕복한다. 한 번 휘두르는 동안 같은 적은 한 번만 맞는다 ----------
  const ERASER = C.tools.find(t => t.id === 'eraser');
  // 누른 지 t초일 때 지우개가 닿는 거리: press.reach_min에서 시작해 press.full초에 끝까지. 예고 부채꼴과 휘두르기가 같은 값을 쓴다
  const eraserReach = t => ERASER.reach * stat('range') / 100 * (C.press.reach_min + (1 - C.press.reach_min) * Math.min(1, t / C.press.full));
  function swingEraser(dir, charge, reach) { // charge 0~1: 길게 모은 만큼 멀리 밀친다(press.full초에 가장 세게)
    const p = player, S = ERASER;
    if (p.guarding || p.swing) return;
    p.swing = { t: 0, time: S.time, S, dir, side: dir.x < 0 ? -1 : 1 /* 위에서 아래로 갔다가 되돌아온다 */, reach, hits: [], kb: S.kb * (1 + (C.press.kb_full - 1) * (charge || 0)),
      dmg: baseDamage() * S.dmg * (p.tempT > 0 ? C.bond.shots : 1) }; // 몰입 중에는 펜이 두 발씩 나가는 만큼 세게
    tutMark('fire'); tutMark('eraser'); SFX.swing(); voice('tool_eraser'); // "지우개!"
  }
  const swingAngle = (w, t) => Math.atan2(w.dir.y, w.dir.x) + w.side * (0.5 - Math.abs(1 - 2 * t / w.time)) * w.S.arc * Math.PI / 180;
  function updateSwing(dt) {
    const p = player, w = p.swing;
    if (!w) return;
    const t0 = w.t, S = w.S, dots = [], cy = p.y - C.player.shot_lift;
    w.t = Math.min(w.time, w.t + dt);
    const n = Math.max(1, Math.ceil((w.t - t0) / w.time * S.arc / 3)); // 6도마다 한 번씩 잰다
    for (let i = 0; i <= n; i++) for (let r = 0; r <= w.reach; r += S.width) { const a = swingAngle(w, t0 + (w.t - t0) * i / n); dots.push([p.x + Math.cos(a) * r, cy + Math.sin(a) * r]); } // 이번 프레임에 몽둥이가 쓸고 간 점들
    eraseShots((x, y, r) => dots.some(q => Math.hypot(x - q[0], y - q[1]) < S.width + r));
    const kb = C.enemy.knockback * w.kb;
    for (const e of enemies.slice()) {
      if (e.dead || e.spawnT > 0 || unhittable(e) || w.hits.includes(e) || !dots.some(q => hitsEnemy(e, q[0], q[1], S.width))) continue;
      w.hits.push(e);
      damageEnemy(e, w.dmg, w.dir.x * kb, w.dir.y * kb, 'eraser');
      if (e.bot) tutMark('push');
      addCrumbs(e.x, e.y - 8, 6);
    }
    for (const o of roomState.obs || []) if (!o.dead && !w.hits.includes(o) && dots.some(q => obsPush(o, q[0], o.icon ? q[1] : q[1] + C.player.shot_lift, S.width))) { w.hits.push(o); hitObstacle(o, w.dmg); }
    if (w.t >= w.time) p.swing = null;
  }
  // 왼쪽 버튼을 누르고 있는 동안: 지우개가 닿을 거리와 각도를 커서 쪽 부채꼴로 예고하고, press.full초에 걸쳐 테두리가 차오른다. 떼면 휘두르고 사라진다
  let fanChecker = null;
  function drawCharge(p) {
    const pr = p.press;
    if (!pr || pr.mode === 'drag' || !mouse.left || curTool().id === 'brush' || p.guarding) return;
    const d = aimAt(mouseWorld());
    if (!d) return;
    const x = p.x, y = p.y - C.player.shot_lift, a = Math.atan2(d.y, d.x), half = ERASER.arc * Math.PI / 360;
    const R = eraserReach(C.press.full), k = Math.min(1, pr.t / C.press.full);
    const fan = r => { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a - half, a + half); ctx.closePath(); };
    if (!fanChecker) { const cv = document.createElement('canvas'); cv.width = cv.height = 6; const g = cv.getContext('2d'); g.fillStyle = '#d1d5db'; g.fillRect(0, 0, 6, 6); g.fillStyle = '#6b7280'; g.fillRect(0, 0, 3, 3); g.fillRect(3, 3, 3, 3); fanChecker = ctx.createPattern(cv, 'repeat'); }
    const see = Math.max(0, Math.min(1, (pr.t - C.press.drag_time) / (C.press.hold - C.press.drag_time))); // 끌기인지 가려지기 전에는 안 보이고 휘두를 수 있게 되는 때(press.hold)에는 다 보인다(짧은 클릭에 번쩍이지 않게)
    ctx.save(); ctx.globalAlpha = 0.5 * see; ctx.fillStyle = fanChecker; fan(eraserReach(pr.t)); ctx.fill(); ctx.globalAlpha = see;
    // 지금 닿는 만큼은 회색 체크무늬, 테두리는 붉게: 끝까지 모았을 때의 범위는 옅게, 지금 떼면 닿는 범위는 진하게(안에서부터 차오른다)
    ctx.strokeStyle = 'rgba(220,38,38,0.45)'; ctx.lineWidth = 1; fan(R); ctx.stroke();
    ctx.strokeStyle = '#dc2626'; ctx.lineWidth = k >= 1 ? 2.5 : 1.5; fan(eraserReach(pr.t)); ctx.stroke(); ctx.restore();
  }
  function drawSwing(p) { // 쓸고 간 자리의 옅은 회색 부채꼴 + 끝만 살짝 둥근 흰 직사각형 지우개(도트)
    const w = p.swing, x0 = p.x, y0 = p.y - C.player.shot_lift, a = swingAngle(w, w.t), b = swingAngle(w, Math.max(w.t > w.time / 2 ? w.time / 2 : 0, w.t - w.time * 0.3)), R = w.reach, put = (r, v, c) => {
      ctx.fillStyle = c; ctx.fillRect(Math.round(x0 + Math.cos(a) * r - Math.sin(a) * v), Math.round(y0 + Math.sin(a) * r + Math.cos(a) * v), 1, 1); };
    ctx.fillStyle = 'rgba(156,163,175,0.4)'; ctx.beginPath(); ctx.arc(x0, y0, R, b, a, a < b); ctx.arc(x0, y0, R * 0.55, a, b, a > b); ctx.closePath(); ctx.fill();
    const h = 6, round = 3; // 반폭 · 끝 모서리를 깎는 반지름
    for (let r = 8; r <= R; r += 0.5) {
      const cut = Math.max(0, r - (R - round)), hw = h - (round - Math.sqrt(round * round - cut * cut)); // 끝 round칸에서만 폭이 둥글게 줄어든다
      for (let v = -hw; v <= hw; v += 0.5) put(r, v, r > R - 1 || r < 9 || Math.abs(v) > hw - 1 ? '#1c1917' : '#ffffff');
    }
  }

  // 1 · 3: 쓰는 도구(펜 · 퀵마스크). 퀵마스크는 쿨타임이 찼을 때만 들고, 한 번 긋고 떼면 펜으로. 탄 모양 위에 도구 배율을 곱한다
  function curTool() { return C.tools[(player && player.tool) || 0]; }
  function fireInterval() { return 1 / (C.player.base_fire_rate * player.form.stats.fire_rate / 100 * curTool().rate); } // 패드 스틱 연사
  const bonusRate = () => (run.mods.fire_rate || 1) * buffMult('fire_rate') - 1; // 보너스 탄: 한 번 쏠 때마다 쌓이는 양(1이 차면 덤으로 한 번 더)
  function firePlayer(dir, again, bonus) { // again: 몰입의 둘째 발 · bonus: 덤으로 나가는 금색 탄(덤에는 또 덤이 붙지 않는다)
    const P = C.player, tl = curTool();
    tutMark('fire');
    const pat = C.shot_patterns[player.form.shot];
    const speed = P.base_bullet_speed * tl.speed;
    const life = (P.base_range * stat('range') / 100) * tl.range / speed;
    const dmg = baseDamage() * tl.dmg;
    const base = Math.atan2(dir.y, dir.x);
    const zone = player.tempT > 0; // 몰입 중: 갈라지지 않고 같은 쪽으로 연달아 shots발(나머지는 updatePlayer의 p.follow)
    if (zone && !again) for (let i = 1; i < C.bond.shots; i++) player.follow.push({ t: C.bond.shot_gap * i, dir, tool: tl.id, again: true, bonus });
    if (!again && !bonus) {
      player.bonusN = (player.bonusN || 0) + Math.max(0, bonusRate());
      for (let i = 1; player.bonusN >= 1 - 1e-6; i++) { player.bonusN = Math.max(0, player.bonusN - 1); player.follow.push({ t: C.bond.shot_gap * (i - 0.5), dir, tool: tl.id, bonus: true }); }
    }
    const count = zone || again ? 1 : tl.count || pat.count, spread = tl.count ? tl.spread : pat.spread_deg;
    for (let i = 0; i < count; i++) {
      const a = base + (i - (count - 1) / 2) * spread * Math.PI / 180;
      // 걸으면서 쏘면 이동 속도 일부가 탄에 더해진다. 쏘는 쪽 성분만 더해서 에임 가운데로 가게
      const ca = Math.cos(a), sa = Math.sin(a), v = speed + (player.vx * ca + player.vy * sa) * P.shot_inherit;
      spawnBullet({ x: player.x + dir.x * 5, y: player.y + dir.y * 5,
        vx: ca * v, vy: sa * v,
        life, r: P.bullet_radius * tl.radius * (pat.radius || 1), dmg,
        friendly: true, pierce: pat.pierce + run.mods.pierce + tl.pierce, homing: pat.homing || 0, steady: run.bonus.steady, kb: tl.kb, tool: tl.id, bonus });
    }
    if (bonus) SFX.bonusShot(); else SFX.shoot();
  }

  // ---------- 마스크 두 가지(누른 채 끌어서 칠한다). 그리는 동안 + 뗀 뒤 잠깐 남고, 잉크(max_len)를 다 쓰면 더 안 그어진다 ----------
  // hold  = 퀵마스크(Q 도구 + 왼쪽 버튼 끌기): 닿은 적이 못 움직인다. 피해 없음
  // erase = 레이어 마스크(펜을 든 채 왼쪽 버튼 끌기): 닿은 적 탄이 사라진다. 적에게는 아무 일도 없다
  let stroke = null, strokes = [];
  const DRAG_MIN = 20; // 조작 안내: 이만큼은 끌어서 그어야 해낸 것으로 친다(찍기만 하면 안 된다)
  function updateStroke(dt) {
    const p = player, B = C.brush;
    const cds = p.maskCd || (p.maskCd = { hold: 0, erase: 0 });
    for (const k in cds) cds[k] = Math.max(0, cds[k] - dt / buffMult('cooldown'));
    // 펜을 든 채 누른 손: 누르자마자(press.drag_time초 안에) press.drag_px보다 끌면 레이어 마스크. 그 뒤로는 지우개로 굳어서 커서를 아무리 움직여도 조준만 바뀐다(press.hold초부터 뗄 때 휘두른다)
    // 움직이던 손으로 눌러 끌기로 잘못 본 것은, press.hold초까지 press.drag_keep만큼도 못 갔으면 선을 거두고 지우개로 되돌린다
    const brush = curTool().id === 'brush';
    // 펜은 짧게 눌렀다 뗄 때 누른 자리로 한 발(연사 간격을 기다리지 않는다). 끌거나 오래 누르면 탄은 안 나간다
    const penShot = m => { const d = !stroke && !p.guarding && aimAt(m); if (d) { face(d); firePlayer(d); p.fireCd = fireInterval(); } };
    const face = d => { p.inputDir = { x: d.x, y: d.y }; p.aim = d; p.look = d; if (d.x) p.facing = Math.sign(d.x); };
    for (const m of frameClicks.splice(0)) if (!brush) { // 한 프레임 안에 눌렀다 뗀 클릭도 놓치지 않는다
      if (p.press) penShot(p.press.from);
      p.press = { sx: mouse.sx, sy: mouse.sy, from: m, t: 0, mode: null };
    }
    let pr = p.press;
    if (mouse.left && !brush) {
      if (!pr) pr = p.press = { sx: mouse.sx, sy: mouse.sy, from: mouseWorld(), t: 0, mode: null };
      else {
        const P = C.press, late = pr.t >= P.drag_time; // late: 지난 프레임에 이미 지우개로 굳었다
        pr.t += realDt; pr.far = Math.max(pr.far || 0, Math.hypot(mouse.sx - pr.sx, mouse.sy - pr.sy));
        if (!pr.mode && !late && pr.far > P.drag_px) pr.mode = 'drag';
        if (pr.mode === 'drag' && !pr.kept && pr.t >= P.hold) {
          if (pr.far >= P.drag_keep) pr.kept = true;
          else { pr.mode = null; if (stroke) { strokes.splice(strokes.indexOf(stroke), 1); stroke = null; } }
        }
        if (!pr.mode && pr.t >= P.hold) { pr.mode = 'hold'; SFX.uiMove(); }
      }
    } else if (pr) {
      const d = pr.mode === 'hold' && !brush && aimAt(mouseWorld());
      if (!pr.mode && !brush) penShot(pr.from);
      else if (d) { face(d); swingEraser(d, Math.min(1, (pr.t - C.press.hold) / (C.press.full - C.press.hold)), eraserReach(pr.t)); }
      pr = p.press = null;
    }
    const kind = pr && pr.mode === 'drag' ? 'erase' : mouse.left && brush ? 'hold' : null;
    if (kind && !stroke && cds[kind] <= 0 && !p.guarding) { stroke = { kind, pts: pr ? [pr.from] : [], len: 0, life: B[kind].life }; strokes.push(stroke); }
    if (stroke && kind === stroke.kind) {
      const m = mouseWorld(), last = stroke.pts[stroke.pts.length - 1];
      const d = last ? Math.hypot(m.x - last.x, m.y - last.y) : 0;
      if (!last || (d >= 2 && stroke.len + d <= B.max_len)) { stroke.pts.push(m); stroke.len += d; if (last && Math.random() < 0.3) SFX.brush(); }
    } else if (stroke) { cds[stroke.kind] = B[stroke.kind].cooldown; p.brushUsed = true; if (stroke.len > 6) tutMark(stroke.kind === 'erase' ? 'brush' : 'mask'); if (stroke.len <= DRAG_MIN && tut && tut.guide) floatText(p.x, p.y - 46, '누른 채 끌어요!', '#fde68a'); if (stroke.kind === 'hold') p.tool = 0; /* 퀵마스크는 한 번 긋고 떼면 바로 내려놓는다 */ stroke = null; }
    for (let i = strokes.length - 1; i >= 0; i--) {
      const st = strokes[i];
      if (st !== stroke && (st.life -= dt) <= 0) { strokes.splice(i, 1); continue; }
      if (st.kind === 'erase') { const n = eraseShots((x, y, r) => st.pts.some((q, k) => { // 점 사이 선분까지의 거리로 본다(빨리 그어도 새지 않게)
        const o = st.pts[k - 1] || q, dx = q.x - o.x, dy = q.y - o.y, u = Math.max(0, Math.min(1, ((x - o.x) * dx + (y - o.y) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(x - o.x - dx * u, y - o.y - dy * u) < B.width / 2 + r;
      }), true); if (st.len > DRAG_MIN && n) tutOnce('block', st); continue; } // 탄을 막은 선 하나에 한 번
      for (const e of enemies) { // 그은 선이 도트에 닿으면
        if (e.dead || e.spawnT > 0 || unhittable(e)) continue;
        const touch = st.pts.some((q, k) => { // 점 사이가 벌어진 곳은 가운데도 본다
          const o = st.pts[k - 1];
          return hitsEnemy(e, q.x, q.y, B.width / 2) || (o && Math.hypot(q.x - o.x, q.y - o.y) > B.width && hitsEnemy(e, (q.x + o.x) / 2, (q.y + o.y) / 2, B.width / 2));
        });
        if (touch && e.bot && st.len > DRAG_MIN) tutOnce('hold', st); // 그은 선 하나에 한 번
        if (rushing(e)) continue; // 구르는 톱니바퀴는 마스크로 못 붙잡는다
        if (touch && !(e.maskT > 0)) SFX.slap();
        if (touch) e.maskT = 0.1; // 닿아 있는 동안 제자리(updateEnemies). 피해는 없다
      }
    }
  }
  // 마스크 자국을 세계 좌표로 칠한다(동그란 붓끝). 선마다 제 남은 시간만큼 따로 흐려진다. grow: 붓보다 이만큼 굵게
  const strokeFade = st => st === stroke ? 1 : Math.max(0, Math.min(1, st.life / 0.4));
  const strokesOf = kind => strokes.filter(st => st.kind === kind && st.pts.length).sort((a, b) => strokeFade(a) - strokeFade(b)); // 흐린 선부터
  function paintStroke(st, color, grow, alpha) {
    ctx.strokeStyle = color; ctx.lineWidth = C.brush.width + (grow || 0); ctx.lineCap = ctx.lineJoin = 'round'; ctx.globalAlpha = alpha;
    ctx.beginPath(); ctx.moveTo(st.pts[0].x, st.pts[0].y);
    for (const q of st.pts) ctx.lineTo(q.x, q.y);
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  const paintStrokes = (kind, color) => { for (const st of strokesOf(kind)) paintStroke(st, color, 0, strokeFade(st)); };
  function paintEdges(kind, grow) { // 테두리만. 겹친 선은 하나로 이어 보이고, 한 선이 흐려지는 만큼 그 밑에 가려졌던 다른 선의 테두리가 드러난다
    const list = strokesOf(kind);
    list.forEach((st, i) => {
      ctx.globalCompositeOperation = 'source-over'; paintStroke(st, '#ef4444', grow, strokeFade(st));
      ctx.globalCompositeOperation = 'destination-out'; paintStroke(st, '#000', 0, 1);
      for (let j = 0; j < i; j++) paintStroke(list[j], '#000', 0, strokeFade(list[j]));
    });
  }
  const maskCv = document.createElement('canvas'), maskCtx = maskCv.getContext('2d');
  // 지금 화면과 같은 자리 · 배율의 빈 캔버스에 draw를 그린 뒤 화면에 겹친다
  function throughMask(draw, alpha) {
    const main = ctx;
    if (maskCv.width !== W || maskCv.height !== H) { maskCv.width = W; maskCv.height = H; }
    maskCtx.save();
    maskCtx.setTransform(1, 0, 0, 1, 0, 0); maskCtx.clearRect(0, 0, W, H);
    maskCtx.imageSmoothingEnabled = false; maskCtx.setTransform(main.getTransform());
    ctx = maskCtx;
    try { draw(); } finally { ctx = main; maskCtx.restore(); }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = alpha; ctx.drawImage(maskCv, 0, 0); ctx.restore();
  }
  // 레이어 마스크 자국: 투명 바둑판이 옅게 비친다(적보다 먼저 그린다)
  let checker = null;
  function drawStrokes() {
    if (!strokes.some(st => st.kind === 'erase')) return;
    if (!checker) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 8;
      const c = cv.getContext('2d'); c.fillStyle = '#ffffff'; c.fillRect(0, 0, 8, 8); c.fillStyle = '#a8b0bd'; c.fillRect(0, 0, 4, 4); c.fillRect(4, 4, 4, 4);
      checker = ctx.createPattern(cv, 'repeat');
    }
    throughMask(() => {
      paintStrokes('erase', '#000');
      ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = checker; ctx.fillRect(FLOOR.x0 - 200, FLOOR.y0 - 200, FLOOR.x1 - FLOOR.x0 + 400, FLOOR.y1 - FLOOR.y0 + 400);
    }, 0.7);
    // 바닥에 묻히지 않게 붉은 테두리를 두른다
    throughMask(() => paintEdges('erase', 4), 0.9);
  }
  // 퀵마스크 자국: 옅은 붉은 바탕 + 진한 붉은 테두리, 모두 반투명(적보다 위에 그리고, 적은 비쳐 보인다)
  function drawQuickMask() {
    if (!strokes.some(st => st.kind === 'hold')) return;
    throughMask(() => paintStrokes('hold', '#ef4444'), 0.25);
    throughMask(() => paintEdges('hold', 5), 0.6);
  }
  function drawInkBar() {
    if (stroke) { // 남은 마스크 막대
      const k2 = 1 - stroke.len / C.brush.max_len, mx = Math.round(mouse.sx), my = Math.round(mouse.sy);
      ctx.fillStyle = PX.line; ctx.fillRect(mx + 8, my + 8, 22, 4);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(mx + 9, my + 9, Math.round(20 * k2), 2);
    }
  }
  // 펜촉 커서: 판 안에서만(시스템 커서는 숨긴다). 마스크를 칠할 때는 붓끝 모양(흰 끝)
  function drawCursor() {
    const next = sayAge() >= SAY_WAIT && sayHit(); // '다음' 버튼 위
    const show = mode === 'run' && mouse.on && !camEnd() && !talk && !bossIntro && !evoMenu && !choiceMenu && !quitMenu && !next;
    canvas.style.cursor = show ? 'none' : next ? 'pointer' : '';
    if (!show) return;
    const x = Math.round(mouse.sx), y = Math.round(mouse.sy), pr = player.press, las = curTool().id === 'brush' || !!(pr && pr.mode === 'drag');
    const px = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
    if (las) { // 붓: 비스듬한 붓대 + 칠할 크기의 테
      for (let i = 0; i < 7; i++) px(2 + i, -3 - i, 3, 3, PX.line);
      for (let i = 0; i < 7; i++) px(3 + i, -2 - i, 1, 1, '#a16207');
      px(-2, -2, 5, 5, PX.line); px(-1, -1, 3, 3, '#ffffff');
      ctx.strokeStyle = curTool().id !== 'brush' ? 'rgba(12,10,9,0.7)' : 'rgba(239,68,68,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, C.brush.width * VIEW.z / 2, 0, Math.PI * 2); ctx.stroke();
    } else { // 둥근 테 + 십자 + 가운데 점
      ctx.lineWidth = 3; ctx.strokeStyle = PX.line; ctx.beginPath(); ctx.arc(x + 0.5, y + 0.5, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1; ctx.strokeStyle = PX.white; ctx.beginPath(); ctx.arc(x + 0.5, y + 0.5, 9, 0, Math.PI * 2); ctx.stroke();
      px(-6, -1, 5, 3, PX.line); px(2, -1, 5, 3, PX.line); px(-1, -6, 3, 5, PX.line); px(-1, 2, 3, 5, PX.line);
      px(-5, 0, 4, 1, PX.white); px(2, 0, 4, 1, PX.white); px(0, -5, 1, 4, PX.white); px(0, 2, 1, 4, PX.white);
      px(0, 0, 1, 1, PX.red);
    }
  }
  // 필살기 전자담배의 호흡 (E): 뿌연 안개가 깔리고 C.vape.time초 동안 땍꾸와 땍꾸의 공격만 빼고 모두 C.vape.slow배로 느려진다
  // (적 · 적 탄 · 장애물 · 바닥 기믹). 클리피 C.clippy.need개를 모으면 쓸 수 있고, 쓰면 그만큼 준다
  const clippyNeed = () => Math.max(1, Math.ceil(C.clippy.need * run.mods.clippy_need - 1e-6));
  function useSpecial() {
    if (run.clippy < clippyNeed()) { SFX.uiError(); floatText(player.x, player.y - 46, `클리피 ${run.clippy}/${clippyNeed()}`, '#5eead4'); return; }
    run.clippy -= clippyNeed();
    const V = C.vape;
    player.vapeT = V.time; tutMark('special');
    breath(0.35, 1400, 2600, 0.7, true); setTimeout(() => breath(1.6, 1500, 500, 1, false), 380);
    voice('vape');
    cutIn = { t: 0.9, title: '필살기 · R', text: (PARTNER.skill_names && PARTNER.skill_names.special) || '전자담배의 호흡!' };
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

  function tryTempEvolve() {
    if (player.tempT > 0 || player.bond < C.bond.max) return;
    const nextId = Core.Evolution.nextForm(PARTNER, player.route, player.baseForm.id);
    if (!nextId) return; // 마지막 형태. 매 프레임 불리니 말없이
    player.form = MON[nextId];
    player.tempT = C.bond.temp_duration;
    player.bond = 0;
    flashT = 0.25;
    SFX.evolve();
    cutIn = { t: 0.9, title: '몰입 게이지 가득!', text: (PARTNER.skill_names && PARTNER.skill_names.temp) || MON[nextId].name };
  }

  // Shift로 공격을 흘렸다: '그래요~'. Shift를 한 번 누르는 동안 한 번
  function guardSlip() {
    if (player.slipNo === player.guardNo) return;
    player.slipNo = player.guardNo; voice('guard_slip');
  }

  function hurtPlayer(dmg, by, force) {
    if (finaleHolds() || force && player.dead) return;
    if (player.guarding && !(player.invuln > 0 || player.dead || player.dashT > 0 || evoMenu || choiceMenu)) guardSlip();
    if (!force && (player.invuln > 0 || player.dead || player.dashT > 0 || player.guarding || evoMenu || choiceMenu)) return;
    const safe = !force && !floor.tutorial && (DIFF.practice || floor.guide); // 작업실의 '연습'은 체력이 닳고, 다 닳으면 다시 채운다
    if (!safe) player.hp = Math.max(0, player.hp - dmg);
    setExpr('angry', 0.7);
    chatEvent(`${by ? by + '의 공격!' : '공격받음!'} ${safe ? `${DIFF.practice ? DIFF.label + '모드라' : '연습이라'} 체력은 그대로` : `체력 -${+dmg.toFixed(1)}`}`, 'hit');
    player.invuln = C.player.invuln_time + run.mods.invuln_add;
    hitThisRoom = true; hurtFlashT = C.hurt_flash.time; // 맞으면 화면이 잠깐 붉게
    SFX.hurt(); SFX.ouch();
    const k = stageDepth();
    splashes.push({ kind: 'star', x: player.x, y: player.y - 18, r: 14 + 6 * k, t: 0.2, t0: 0.2, color: '#ef4444', turn: true }, { kind: 'wave', x: player.x, y: player.y, r: 20 + 8 * k, t: 0.3, t0: 0.3, color: '#ef4444' });
    burst(player.x, player.y, 18, Math.round(8 + 14 * k), { colors: ['#ffffff', '#fca5a5', '#ef4444', '#991b1b'], speed: 90, size: 3 + k, t: 0.5 });
    shake(2 + Math.round(k), 0.18);
    // 처음 맞으면 '아!', hurt_combo_time초 안에 또 맞으면(2번째 · 3번째 …) '아오 빡쳐'
    const now = time;
    player.hurtCombo = now - (player.lastHurtT ?? -99) <= (VOICE.hurt_combo_time || 8) ? (player.hurtCombo || 0) + 1 : 1;
    player.lastHurtT = now;
    // 맞는 소리는 스테이지 · 보스 대사(7)보다 먼저: hurt 8, hurt_again 8.5('아!'를 끊고 '아오 빡쳐'). 같은 소리가 나오는 중이면 겹치지 않고 건너뛴다
    if (player.hp > 0) voice(player.hurtCombo >= 2 ? 'hurt_again' : 'hurt');
    if (player.hp > 0 && player.hp <= 1) voice('low_hp', true); // 체력 1칸: '아오 힘들다'(맞는 소리 뒤에)
    if (player.hp <= 0 && finale && finale.phase === 'ambush') { finaleFall(); return; } // 첫 판은 정해진 패배: 게임오버가 아니라 백업으로 이어진다
    if (player.hp <= 0 && floor.tutorial) { player.hp = maxHp(); chatEvent('체력이 다 닳아 다시 채웠어요', 'hit'); floatText(player.x, player.y - 46, '체력 초기화', '#fde047'); return; }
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
    if (noCoolOn()) refillCool(p);

    if (p.tempT > 0) {
      p.tempT -= dt;
      if (p.tempT <= 0) {
        p.tempT = 0;
        p.form = p.baseForm;
        p.exhaustT = C.bond.exhaust_duration;
        showMsg('지침 — 잠시 느려집니다', 1.2); voice('slow');
      }
    }
    if (p.exhaustT > 0) p.exhaustT = Math.max(0, p.exhaustT - dt);

    const cdt = dt / buffMult('cooldown'); // 스킬 쿨타임이 줄어드는 시간(타이머가 있으면 더 빨리)
    const mv = moveInput();
    let speed = P.base_move_speed * stat('speed') / 100 * inkSlow() * zoneSlow(p.x, p.y);
    // 클리핑 마스크 (Shift 꾹): 누르는 동안 게이지가 닳고, 적도 탄도 몸을 그대로 지나간다(공격은 못 한다). 다 닳으면 가득 찰 때까지 고친다
    const G = C.guard, wasGuard = p.guarding;
    if (p.guardHp == null) { p.guardHp = G.time; p.guardBreak = false; }
    p.guarding = held('guard') && !p.guardBreak && !(p.dashT > 0);
    if (p.guarding && !wasGuard) p.guardNo = (p.guardNo || 0) + 1;
    if (p.guarding) {
      if (!wasGuard) voice('guard');
      speed *= G.speed_mult;
      if ((p.guardHp -= dt) <= 0) { p.guardHp = 0; p.guardBreak = true; p.guarding = false; SFX.uiError(); showMsg('마스크가 닳았어요! 고치는 중', 0.9); }
    } else if ((p.guardHp = Math.min(G.time, p.guardHp + G.time / G.repair_time * cdt)) >= G.time) p.guardBreak = false;
    if (p.exhaustT > 0) speed *= C.bond.exhaust_speed_mult;
    if (roomState.cleared && !enemies.length && !bossOut && !floor.tutorial) speed *= P.clear_speed_mult; // 다 잡아 문이 열린 방: 돌아다니기 편하게 빨리 걷는다
    if ((roomState.dust || []).some(d => Math.hypot(p.x - d.x, (p.y - d.y) * 1.6) < d.r)) speed *= C.eraser.slow;

    // 이동 기술: 돌진 / 날기
    p.moveCd = Math.max(0, p.moveCd - cdt);
    // 마지막으로 직접 입력한 방향(이동 키 · 쏘기 입력). 대시 · 먹물이 쓴다
    if (mv.x || mv.y) p.inputDir = Core.normalizeMove(mv.x * 10, mv.y * 10);
    if (pressed('move_skill') && !touchedPedestal() && !nearDinner()) useMoveSkill(mv);
    p.h -= p.h * Math.min(1, dt * 12);

    if (p.catT > 0) p.catT = Math.max(0, p.catT - dt);
    if (boltFx && (boltFx.t -= dt) <= 0) boltFx = null;
    if (p.dashT > 0) {
      const S = C.move_skills.dash, hop = run.mods.headband === 'rabbit', bolt = run.mods.headband === 'bolt';
      const T = S.duration * (hop ? HB.rabbit_time : 1);
      const step = Math.min(dt, p.dashT); // 마지막 프레임에 남은 시간만큼만 가야 거리가 정확하다
      p.dashT = Math.max(0, p.dashT - dt);
      if (p.dashT === 0) { p.safeT = C.player.tackle_invuln; p.invuln = Math.max(p.invuln, p.safeT); } // 태클이 끝난 뒤 잠깐 무적
      if (hop) { // 토끼: 포물선으로 뛰고(속도는 낮게) 착지할 때 주변을 친다
        p.h = Math.sin(Math.PI * (1 - p.dashT / T)) * 14;
        if (p.dashT === 0) {
          p.h = 0; addCrumbs(p.x, p.y, 8, true); SFX.lobLand();
          for (const e of enemies) if (!e.dead && !(e.spawnT > 0) && !e.hidden && Math.hypot(e.x - p.x, e.y - p.y) < HB.rabbit_radius + enemyRadius(e)) {
            const dx = e.x - p.x, dy = e.y - p.y, nn = Math.hypot(dx, dy) || 1;
            damageEnemy(e, baseDamage() * HB.rabbit_dmg, dx / nn * 140, dy / nn * 140, 'dash');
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
      for (const b of bullets) if (b.active && !b.friendly && bulletGap(b, p.x, p.y) < S.erase_radius + b.r) { b.active = false; addCrumbs(b.x, b.y, 3, true); }
      if (Math.random() < 0.8) addCrumbs(p.x - p.dashDir.x * 6, p.y, 1, true);
      for (const e of enemies) {
        if (e.dead || e.spawnT > 0 || unhittable(e) || p.dashHits.includes(e)) continue;
        if (touchesPlayer(e)) {
          damageEnemy(e, dmg, p.dashDir.x * S.knockback, p.dashDir.y * S.knockback, 'dash');
          if (e.bot) { tutMark('bump'); floatText(e.x, e.y - 40, '쾅!', '#fde047'); }
          p.dashHits.push(e);
        }
      }
      p.vx = p.dashDir.x * speed; p.vy = p.dashDir.y * speed;
    } else {
      // 아이작식 관성: 붙을 때 살짝 늦고, 뗄 때 미끄러지듯 멈춘다
      speed *= auraMult(mv.x, mv.y);
      const v = Core.approachVelocity(p.vx, p.vy, mv.x * speed, mv.y * speed, P.accel, P.decel, dt);
      p.vx = v.x; p.vy = v.y;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const w = windPush(); p.x += w.x * dt; p.y += w.y * dt; // 목버드의 바람
      if (p.gustX || p.gustY) { // 날갯짓에 떠밀림: 확 밀렸다가 스르르 멎는다
        p.x += p.gustX * dt; p.y += p.gustY * dt; const k = Math.exp(-6 * dt); p.gustX *= k; p.gustY *= k;
        if (Math.hypot(p.gustX, p.gustY) < 5) p.gustX = p.gustY = 0;
      }
    }
    clampPlayerToRoom();
    p.stride = (p.stride || 0) + Math.hypot(p.vx, p.vy) * dt * (p.dashT > 0 ? 0.6 : 1);
    if (p.exprT > 0) p.exprT -= dt;
    if (mv.x) p.facing = Math.sign(mv.x);
    if (mv.x || mv.y) p.look = { x: mv.x, y: mv.y };

    updateStroke(dt);
    const dir = stroke || curTool().id === 'brush' ? null : shootInput(); // 마스크를 들었거나 칠하는 동안은 탄이 안 나간다
    const face = d => { p.inputDir = { x: d.x, y: d.y }; p.aim = d; p.look = d; if (d.x) p.facing = Math.sign(d.x); };
    p.fireCd -= dt;
    for (const f of p.follow) if ((f.t -= dt) <= 0 && f.tool === curTool().id && !p.guarding) firePlayer(f.dir, f.again, f.bonus); // 몰입의 둘째 발 · 보너스 탄
    p.follow = p.follow.filter(f => f.t > 0);
    updateSwing(dt);
    if (dir) {
      face(dir);
      if (p.fireCd <= 0 && !p.guarding) {
        firePlayer(dir);
        p.fireCd = fireInterval();
      }
    }
    if (p.fireCd < 0 && !dir) p.fireCd = 0;

    // 간접 공격 (F): 마지막으로 입력한 방향(이동 키 · 쏘기)
    p.lobCd = Math.max(0, (p.lobCd || 0) - cdt);
    if ((noCoolOn() ? pressed('lob') : held('lob')) && p.lobCd <= 0 && !p.guarding) fireLob(p.inputDir);
    p.meleeCd = Math.max(0, p.meleeCd - cdt);
    // 외침 말풍선 (E): 숨 한 번 모았다가(아주 짧게) 마지막으로 입력한 방향으로
    if ((noCoolOn() ? pressed('melee') : held('melee')) && p.meleeCd <= 0 && !(p.shoutT > 0) && !p.guarding) {
      p.shoutT = C.shout.windup; p.shoutDir = { x: p.inputDir.x, y: p.inputDir.y }; p.meleeCd = C.shout.cooldown; tutMark('shout');
    }
    if (p.shoutT > 0) { p.shoutT -= dt; if (p.shoutT <= 0) { shoutBubble(p.shoutDir); voice('shout'); } }

    for (let k = 0; k < C.tools.length; k++) { // 숫자 = 그 도구, Q 마스크 = 들었다 놓기(다시 누르면 펜). 지우개는 길게 누르기라 들지 않는다
      if (C.tools[k].id === 'eraser') continue;
      const quick = pressed('tool_' + C.tools[k].id);
      if (!quick && !pressed('item_' + (k + 1))) continue;
      const to = quick && p.tool === k ? 0 : k;
      if (C.tools[to].id === 'brush' && p.tool !== to && p.maskCd && p.maskCd.hold > 0) { SFX.uiError(); continue; } // 쿨타임이 다 차야 든다
      voice('tool_' + C.tools[to].id);
      if (p.tool === to) continue;
      p.tool = to; p.toolSwapped = true; SFX.item();
      floatText(p.x, p.y - 46, C.tools[to].label, '#fde68a');
      break;
    }
    for (let i = run.buffs.length - 1; i >= 0; i--) if ((run.buffs[i].t -= dt) <= 0) run.buffs.splice(i, 1);
    if (sipT > 0) sipT -= dt;
    if (p.vapeT > 0) p.vapeT -= dt;
    else if (pressed('special')) useSpecial();
    if (p.tempT <= 0) p.bond = Math.min(C.bond.max, p.bond + bondGain(C.bond.per_second) * dt); // 시간이 지나면 저절로, 적을 지우면 더(killEnemy)
    if (p.bond >= C.bond.max && p.tempT <= 0 && !floor.guide && enemies.some(e => !e.dead)) tryTempEvolve(); // 몰입은 저절로
    if (p.invuln > 0) p.invuln -= dt;
    if (p.safeT > 0) p.safeT -= dt;

    collectPickups(dt);
    updateShop();
    updateRoulette(dt);
    updateEventTouch();
    // 받침대 아이템: 몸이 닿으면 설명(drawItemCloud), 그때 Space로 줍는다
    const ped = touchedPedestal();
    if (ped && pressed('move_skill')) { roomState.pedestal = null; pickUpItem(ped.item); }
    else if (pressed('move_skill') && nearDinner()) { if (canEat()) eatDinner(nearDinner()); else SFX.uiError(); }
    // 다음 단계 섬네일
    updateNextTouch();
    if (finale && finale.phase === 'walk' && atBigDoor()) return; // 다음 updateFinale가 맡는다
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
  const hpMult = () => DIFF.enemy_hp * (run && run.late ? C.deadline.late_enemy_hp : 1); // 휴재 뒤에 나온 적과 보스는 처음부터 강하다
  // 탄을 쏘지 않는 적은 rush_mult배로 걷는다. 보스와 보스 방에 나오는 적은 그대로
  const shoots = def => ['shooter', 'burrower'].includes(def.behavior) || !!def.strike && def.strike.type === 'snipe';
  const walkSpeed = def => (def.speed || 0) * (room.type === 'boss' || shoots(def) ? 1 : C.enemy.rush_mult);
  function makeEnemy(def, x, y) {
    const hp = foeHp(def) * hpMult();
    return {
      def, x, y, walk: walkSpeed(def), hp, maxHp: hp, spawnT: C.enemy.spawn_telegraph,
      state: { flyer: 'drift', charge: 'chase', burrower: 'under' }[def.behavior] || 'move',
      hidden: def.behavior === 'burrower',
      t: 0, vx: 0, vy: 0, kx: 0, ky: 0, flash: 0, h: def.behavior === 'flyer' ? def.params.hover_height : 0,
      fireT: def.params && def.params.fire_interval ? def.params.fire_interval * (0.5 + Math.random() * 0.5) : 0,
      diveT: def.params && def.params.dive_interval ? def.params.dive_interval * (0.5 + Math.random() * 0.5) : 0,
      tx: 0, ty: 0, sizeMult: def.size_mult || 1, alert: true, alertT: 0, home: { x, y }, idleT: Math.random() * 2, idle: null
    };
  }

  const reloadTime = P => P.fire_interval + (P.count - 1) * C.enemy_bullet.reload_per_extra;
  const foeHp = def => Math.round(def.hp * C.enemy.hp_mult * 10) / 10; // 데이터의 체력 × 전체 배율(도감에도 이 값)
  const bossHp = (def, stage) => foeHp(def) * (1 + stage * C.dungeon.boss_hp_per_floor) * (C.boss.hp_mult || 1);
  function spawnEnemy(id, at) {
    const def = ENEMY[id], e = makeEnemy(def, at.x, at.y);
    if (def.behavior === 'burrower') e.t = def.params.hide_time * (0.4 + Math.random() * 0.6);
    if (def.behavior === 'summoner') e.t = def.params.interval * 0.5;
    if (def.behavior === 'flyer') driftDiagonal(e);
    enemies.push(e);
    return e;
  }

  function driftDiagonal(e) {
    const a = Math.PI / 4 + Math.floor(Math.random() * 4) * Math.PI / 2;
    e.vx = Math.cos(a) * e.walk; e.vy = Math.sin(a) * e.walk;
  }

  function spawnBoss(def, top) {
    const e = makeEnemy({ ...def, behavior: 'boss', params: {} }, FCX, top ? FLOOR.y0 + 60 : FLOOR.y1 - 40); // 맵 아래쪽(아래 문으로 들어왔다면 위쪽): 조금 걸어가야 만난다
    e.isBoss = true;
    e.hp = e.maxHp = bossHp(def, floor.index) * hpMult();
    e.phase = 0; e.invulnT = 0;
    e.name = def.phases[0].name || def.name;
    e.patternIdx = 0; e.waitT = 1.2; e.act = null;
    e.asleep = true; e.spawnT = Infinity; // 등장하기 전(checkBossSight)까지 서 있기만 하고, 때리거나 맞지 않는다
    enemies.push(e);
    return e;
  }

  // 적 탄 속도 = 패턴 값 × 난이도
  function bulletMult() { return DIFF.bullet_speed; }
  // 단풍잎 탄(차세인): 그냥 쏘는 탄은 작은 잎, 유도 단풍잎(mix)은 중간 · 큰 것 · 작은 것을 섞고, 큰 단풍잎 패턴은 큰 잎. 흔들리는 쪽도 번갈아 바꾼다
  const MAPLE_MIX = [1, 2, 0]; let mapleNo = 0, mixNo = 0;
  function mapleOf(o) { const i = mapleNo++; return { size: o && o.leaf ? 2 : o && o.mix && !o.fast ? MAPLE_MIX[mixNo++ % 3] : 0, dir: Math.floor(i / 2) % 2 ? -1 : 1 }; }
  // 보스가 쏘는 소리: 탄 모양(def.shot)마다 다르다. 가량은 한쪽으로 던지면 스패너, 둥글게 쏘면 톱니
  const SUMMON_SFX = { notif_popup: 'summonRobot', typo_bug: 'summonCroc' }; // 불려 나오는 적마다의 소리
  const SHOT_SFX = { letter: 'bossLetter', maple: 'bossMaple', twig: 'bossTwig', gold: 'bossGold' };
  function bossShotSound(e, ring, ink) { SFX[ink ? 'splurt' : e.def.shot === 'gear' ? (ring ? 'bossGear' : 'bossSpanner') : SHOT_SFX[e.def.shot] || (ring ? 'bossRing' : 'bossFan')](); }
  // 적 탄 한 발. 화면에 적 탄이 가득하면 쏘지 않고 null
  function enemyBullet(x, y, a, speed, o) {
    if (enemyBulletCount() >= C.boss.max_bullets_on_screen) return null;
    const def = (curEnemy && curEnemy.def) || {}, B = C.enemy_bullet, T = (def.shot === 'tri' || def.shot === 'gear') && B[def.shot]; // 세모 · 톱니바퀴 탄: 느리게 나와 빨라진다(톱니바퀴는 hold초 동안 기어가다 확)
    const G = def.shot === 'big' && B.big, v = speed * (T ? T.start : G ? G.speed : 1) * (def.shot_speed || 1); // 큰 탄: 2배 크고 느리다
    const M = def.shot === 'maple' ? mapleOf(o) : null;
    return spawnBullet(Object.assign({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: 5, r: T ? T.radius : B.radius * (G ? G.size : 1) * (def.shot_size || 1), dmg: B.damage, friendly: false, range: def.shot_range,
      tri: def.shot === 'tri', gear: def.shot === 'gear', letter: def.shot === 'letter', gold: def.shot === 'gold', twig: def.shot === 'twig', accWait: T && T.hold || 0, acc: T ? speed * (T.top - T.start) / T.time : 0, vmax: T ? speed * T.top : 0 }, o, M && { maple: M, r: B.maple[M.size].radius }));
  }
  function fireFan(x, y, angle, n, spreadDeg, speed) {
    for (let i = 0; i < n; i++) if (!enemyBullet(x, y, angle + (i - (n - 1) / 2) * spreadDeg * Math.PI / 180, speed * bulletMult(), { spanner: !!curEnemy && curEnemy.def.shot === 'gear' })) return; // 가량: 한 방향으로 던지는 것은 스패너
  }
  function fireRing(x, y, n, speed, offset, o) {
    for (let i = 0; i < n; i++) if (!enemyBullet(x, y, offset + i / n * Math.PI * 2, speed * bulletMult(), o)) return;
  }

  // ---------- 주황문어의 먹물: 던진 덩이(inkLobs) · 바닥 웅덩이(inkPools) · 화면 연막(inkCloud) ----------
  const inkLobs = [], inkPools = [];
  let wadeT = 0; // 웅덩이를 걷는 발소리 간격
  let inkCloud = null; // { t, T, clear }
  function clearInk() { inkLobs.length = 0; inkPools.length = 0; inkCloud = null; }
  function updateInk(dt) {
    for (let i = inkLobs.length - 1; i >= 0; i--) {
      const L = inkLobs[i];
      L.t += dt;
      if (L.t < L.T) continue;
      inkLobs.splice(i, 1);
      if (Math.hypot(player.x - L.tx, player.y - L.ty) < L.r + C.player.hit_radius) hurtPlayer(L.dmg, L.who);
      inkPools.push({ x: L.tx, y: L.ty, r: L.r, t: L.pool, T: L.pool, slow: L.slow, seed: Math.random() * 6 });
      splashes.push({ x: L.tx, y: L.ty, r: L.r * 0.8, t: 0.4, kind: 'ink', seed: Math.random() * 6 });
      SFX.lobLand(); SFX.splurt();
    }
    for (let i = inkPools.length - 1; i >= 0; i--) if ((inkPools[i].t -= dt) <= 0) inkPools.splice(i, 1);
    if (inkSlow() < 1 && !(player.dashT > 0)) { if (Math.hypot(player.vx, player.vy) > 12 && (wadeT -= dt) <= 0) { wadeT = 0.3; SFX.wade(); } } else wadeT = 0;
    if (inkCloud && (inkCloud.t += dt) >= inkCloud.T) inkCloud = null;
  }
  // 웅덩이를 밟고 있으면 이동 속도 배율(겹쳐도 가장 느린 것 하나)
  function inkSlow() {
    let m = 1;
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
  const phaseSpeed = e => e.phase > 0 ? C.boss.phase_speed : 1; // 2페이즈부터 보스가 빨리 걷는다(돌진 · 덮치기 속도는 패턴 값 그대로)
  function scamper(e, dt, mv, d) {
    const mult = phaseSpeed(e);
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
        e.running = true; e.runT = mv.dash * (0.7 + Math.random() * 0.6); SFX.bossStep();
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
    const mult = phaseSpeed(e);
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
    const A = e.act, flying = !A || A.pat.type === 'gust' || (A.pat.type === 'pounce' && A.stage === 'hop');
    const want = flying ? mv.height + Math.sin(wtime * 22) * (mv.bob || 0) : 0;
    e.h = (e.h || 0) + (want - (e.h || 0)) * Math.min(1, dt * 8);
  }
  // 보스가 지금 달리는 중인가(달리기 칸을 그린다): 뛰어다니는 이동, 덮치기 전에 옆자리로 뛰어가는 때
  function bossRuns(e) {
    const A = e.act;
    return A ? (A.pat.type === 'pounce' && A.stage === 'hop') || (A.pat.type === 'gust' && A.stage === 'go') : !!e.running;
  }
  // 오라(비디피아): 켜져 있는 동안 땍꾸의 걸음이 보스 쪽으로는 빨라지고 반대쪽으로는 느려진다(대시는 그대로)
  function auraStep(e, dt) { // auraT: 다음 오라까지 남은 시간. 마지막 warn초는 예고, 0이 되면 auraOn초 동안 켜진다
    const U = e.def.aura;
    if (e.auraOn > 0) { e.auraOn -= dt; return; }
    const t0 = e.auraT ?? U.every * 0.5;
    e.auraT = t0 - dt;
    if (t0 > U.warn && e.auraT <= U.warn) SFX.bossGather();
    if (e.auraT <= 0) { e.auraOn = U.time; e.auraT = U.every - U.time; }
  }
  // 바람(목버드): every초마다 상하좌우 가운데 한쪽으로 time초 동안 불어 땍꾸를 민다(warn초 예고). 피는 안 닳고, 대시 중에는 안 밀린다
  const WIND_DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  function windStep(e, dt) {
    const U = e.def.wind;
    if (e.windOn > 0) { e.windOn -= dt; return; }
    const t0 = e.windT ?? U.every * 0.5;
    e.windT = t0 - dt;
    if (!e.windDir || t0 > U.warn && e.windT <= U.warn) { e.windDir = WIND_DIRS[Math.floor(Math.random() * 4)]; if (e.windT <= U.warn) SFX.bossWind(); }
    if (e.windT <= 0) { e.windOn = U.time; e.windT = U.every - U.time; }
  }
  const windLive = e => !!e.def.wind && !e.dead && !e.asleep && !(e.spawnT > 0) && !!e.windDir;
  function windPush() {
    let x = 0, y = 0;
    for (const e of enemies) if (windLive(e) && e.windOn > 0) { const k = Math.min(1, e.windOn / 0.4, (e.def.wind.time - e.windOn) / 0.4 + 0.1) * e.def.wind.push; x += e.windDir[0] * k; y += e.windDir[1] * k; }
    return { x, y };
  }
  function drawWinds() { // 비쳐 보이는 흰 바람결이 부는 쪽으로 흐른다. 예고 때는 옅게
    for (const e of enemies) {
      if (!windLive(e)) continue;
      const U = e.def.wind, on = e.windOn > 0, a = on ? Math.min(1, e.windOn / 0.4) : e.windT < U.warn ? 0.45 * (1 - e.windT / U.warn) : 0;
      if (a <= 0) continue;
      const [dx, dy] = e.windDir, w = FLOOR.x1 - FLOOR.x0, h = FLOOR.y1 - FLOOR.y0, len = dx ? w : h, wide = dx ? h : w;
      ctx.save(); ctx.beginPath(); ctx.rect(FLOOR.x0, FLOOR.y0, w, h); ctx.clip();
      ctx.translate(dx < 0 ? FLOOR.x1 : FLOOR.x0, dy < 0 ? FLOOR.y1 : FLOOR.y0); ctx.transform(dx, dy, dx ? 0 : 1, dx ? 1 : 0, 0, 0); // 이제 +x가 바람이 가는 쪽
      for (let i = 0; i < 13; i++) { // 곧게 뻗은 바람 줄기: 앞은 밝고 뒤로 갈수록 흐려진다
        const L = 50 + (i * 37) % 60, y = Math.round((i * 0.618) % 1 * wide), x = (i * 97 + wtime * (330 + (i % 5) * 45)) % (len + L), H = i % 3 ? 2 : 3;
        for (const [oy, hh, c, k] of [[-1, H + 2, '100,116,139', 0.3], [0, H, '255,255,255', 0.85]]) {
          const g = ctx.createLinearGradient(x - L, 0, x, 0); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},${k * a})`);
          ctx.fillStyle = g; ctx.fillRect(x - L, y + oy, L, hh);
        }
      }
      for (let i = 0; i < 17; i++) { // 함께 날리는 조각
        const s = 2 + i % 3, x = (i * 53 + wtime * (240 + (i % 7) * 40)) % (len + 10), y = Math.round((i * 0.382 + 0.05) % 1 * wide);
        ctx.fillStyle = `rgba(100,116,139,${0.45 * a})`; ctx.fillRect(x - 1, y - 1, s + 2, s + 2); ctx.fillStyle = `rgba(255,255,255,${0.95 * a})`; ctx.fillRect(x, y, s, s);
      }
      ctx.restore();
    }
  }
  function drawLogLanes() { // 통나무가 지나갈 넓은 길을 바닥에 미리 보여 준다
    for (const e of enemies) {
      const A = e.act; if (!A || A.pat.type !== 'log' || e.dead || e.stunT > 0) continue;
      const P = A.pat, R = P.half + P.radius, lock = A.t <= P.lock;
      ctx.save(); ctx.beginPath(); ctx.rect(FLOOR.x0, FLOOR.y0, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0); ctx.clip();
      ctx.translate(e.x, e.y - 4); ctx.rotate(A.aim);
      ctx.fillStyle = `rgba(146,84,30,${lock ? 0.38 : 0.22})`; ctx.fillRect(0, -R, 900, R * 2);
      ctx.strokeStyle = '#7c4a21'; ctx.lineWidth = lock ? 2 : 1; ctx.strokeRect(0, -R, 900, R * 2);
      for (let i = 0; i < 14; i++) { const x = (i + wtime * 2 % 1) * 40; ctx.beginPath(); ctx.moveTo(x, -9); ctx.lineTo(x + 8, 0); ctx.lineTo(x, 9); ctx.stroke(); }
      ctx.restore();
    }
  }
  const auraLive = e => !!e.def.aura && !e.dead && !e.hidden && !e.asleep && !(e.spawnT > 0);
  function auraMult(mx, my) { // 걷는 방향이 보스 쪽에 얼마나 가까운가(-1~1)로 섞는다. 옆으로 걸으면 그대로
    let m = 1; const n = Math.hypot(mx, my);
    if (n) for (const e of enemies) if (auraLive(e) && e.auraOn > 0) {
      const dx = e.x - player.x, dy = e.y - player.y, c = (mx * dx + my * dy) / (n * (Math.hypot(dx, dy) || 1));
      m *= 1 + c * (c > 0 ? e.def.aura.toward - 1 : 1 - e.def.aura.away);
    }
    return m;
  }
  function drawAuras() { // 바닥 위: 보스 둘레의 연두색 빛 + 보스 쪽으로 모여드는 고리
    for (const e of enemies) {
      if (!auraLive(e)) continue;
      const U = e.def.aura, on = e.auraOn > 0, k = on ? Math.min(1, e.auraOn / 0.4) : e.auraT < U.warn ? 0.5 * (1 - e.auraT / U.warn) : 0;
      if (k <= 0) continue;
      const cy = e.y - drawSizeOf(e) * 0.45, R = drawSizeOf(e) * (1 + 0.06 * Math.sin(wtime * 8));
      ctx.save(); ctx.beginPath(); ctx.rect(FLOOR.x0, FLOOR.y0 - 30, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0 + 30); ctx.clip();
      const g = ctx.createRadialGradient(e.x, cy, 4, e.x, cy, R);
      g.addColorStop(0, `rgba(190,242,100,${0.85 * k})`); g.addColorStop(0.6, `rgba(132,204,22,${0.45 * k})`); g.addColorStop(1, 'rgba(132,204,22,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, cy, R, 0, Math.PI * 2); ctx.fill();
      if (on) for (let i = 0; i < 5; i++) {
        const u = (wtime * 0.55 + i / 5) % 1, r = R * 0.8 + (1 - u) * 230;
        ctx.strokeStyle = `rgba(101,163,13,${0.75 * k * Math.min(1, u * 2.5)})`; ctx.lineWidth = 1 + 2 * u; ctx.beginPath(); ctx.arc(e.x, cy, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }
  // 'rush'(가량): 톱니바퀴로 바뀌어 있는 동안. 피해 · 페인트 · 퀵마스크 · 밀치기가 다 안 통한다
  // 비옹: 떠다니는 동안은 비쳐 보이고, 서로 때리지도 닿지도 못한다. 멈칫(telegraph) → 달려들기(dive) → 숨 고르기(rest) 동안은 또렷하다
  // solidity 0(비침)~1(또렷): 떠다니기의 처음과 끝 PHASE초에 걸쳐 서서히 바뀌고, 절반보다 또렷하면 맞고 때린다
  const PHASE = 0.35;
  const solidity = e => !e.def.phantom || e.state !== 'drift' ? 1 : Math.max(0, Math.min(1, Math.max(1 - (e.driftT == null ? PHASE : e.driftT) / PHASE, 1 - e.diveT / PHASE)));
  const ghosted = e => solidity(e) < 0.5;
  const unhittable = e => e.hidden || ghosted(e);
  const rushing = e => !!(e.isBoss && e.act && e.act.pat.type === 'rush');
  const TOOTH = 1.6; // 톱니 소리가 한 번 나는 각도(라디안)
  const RUSH_END = 0.4, SHIELD_IN = 0.25; // 초
  const shielded = e => rushing(e) || (e.isBoss && e.def.shot === 'gear' && e.invulnT > 0); // 가량이 무적인 동안 파란 방패가 뜬다
  const easeBack = u => 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2); // 살짝 커졌다가 제 크기로
  function rushAim(e, A) { // 땍꾸 쪽 방향과, 그 방향으로 벽까지 남은 거리. 벽에 붙은 땍꾸는 보스가 닿을 수 있는 자리로 당겨 겨눈다
    const r = enemyRadius(e), far = (x, y) => Math.hypot(x - e.x, y - e.y) > 6;
    let t = inFloor(player.x, player.y, r);
    if (!far(t.x, t.y)) t = far(FCX, FCY) ? { x: FCX, y: FCY } : { x: e.x, y: e.y + 10 };
    const a = Math.atan2(t.y - e.y, t.x - e.x); A.dx = Math.cos(a); A.dy = Math.sin(a);
    const wall = (p, d, lo, hi) => Math.abs(d) < 1e-6 ? Infinity : Math.max(0, ((d > 0 ? hi : lo) - p) / d);
    A.len = Math.min(wall(e.x, A.dx, FLOOR.x0 + r, FLOOR.x1 - r), wall(e.y, A.dy, FLOOR.y0 + r, FLOOR.y1 - r));
  }
  function gearPuff(e) { const y = e.y - drawSizeOf(e) / 2; splashes.push({ x: e.x, y, r: 26, t: 0.2, color: '#fde68a' }, { x: e.x, y, r: 15, t: 0.14, color: '#ffffff' }); } // 바뀌는 순간
  // 하트 문(너굴의 내려찍기): 치기 DOOR_IN초 전에 선 자리와 붉은 원 자리에 문이 솟고, 치는 순간 저쪽 문에서 나온다
  const DOOR_IN = 0.5, DOOR_SLIM = 0.24; // DOOR_SLIM: 드나들며 홀쭉해지는 초
  const heartDoors = []; // { x, y, t0, T }: t0에 생겨 T초 뒤 사라진다
  let doorArt = null;
  function heartDoorImgs() { // [문틀, 문짝]: 갈색 나무 문에 붉은 하트
    if (doorArt) return doorArt;
    const HEART = ['.RR...RR.', 'RPRR.RRRR', 'RPRRRRRRR', 'RRRRRRRRR', '.RRRRRRR.', '..RRRRR..', '...RRR...', '....R....'];
    const make = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return c; }, box = (g, c, ...r) => { g.fillStyle = c; g.fillRect(...r); };
    const heart = (g, x, y) => HEART.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') box(g, c === 'P' ? '#fecdd3' : '#ef4444', x + i, y + j, 1, 1); }));
    return doorArt = [make(44, 68, g => {
      box(g, '#2a1606', 0, 4, 44, 64); box(g, '#6b3f1a', 1, 5, 42, 63); box(g, '#a8713a', 2, 6, 40, 1); box(g, '#2a1606', 4, 9, 36, 59);
      box(g, '#fff1c9', 5, 10, 34, 58); box(g, '#fbcfe8', 5, 10, 34, 8); // 문 너머의 밝은 빛
      box(g, '#2a1606', 16, 0, 13, 10); box(g, '#6b3f1a', 17, 1, 11, 9); heart(g, 18, 1);
    }), make(34, 58, g => {
      box(g, '#8b5a2b', 0, 0, 34, 58); for (const x of [8, 17, 26]) box(g, '#6b3f1a', x, 0, 1, 58); box(g, '#a8713a', 0, 0, 34, 1); box(g, '#a8713a', 0, 0, 1, 58);
      box(g, '#5b3716', 3, 44, 28, 10); box(g, '#9c6733', 4, 45, 26, 8);
      g.save(); g.translate(3, 9); g.scale(3, 3); for (const [dx, dy] of [[-0.34, 0], [0.34, 0], [0, -0.34], [0, 0.34]]) HEART.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') box(g, '#7f1d1d', i + dx, j + dy, 1, 1); })); heart(g, 0, 0); g.restore();
      box(g, '#2a1606', 28, 35, 4, 4); box(g, '#fde047', 29, 36, 2, 2);
    })];
  }
  function drawHeartDoor(d) {
    const t = wtime - d.t0, left = d.T - t, [frame, leaf] = heartDoorImgs(), up = easeBack(Math.min(1, t / 0.14)) * Math.min(1, left / 0.12); // 쑥 솟았다가 납작하게 사라진다
    if (up <= 0) return;
    const open = Math.max(0, Math.min(1, (t - 0.1) / 0.14, (left - 0.12) / 0.16)), w = Math.max(5, Math.round(34 * (1 - 0.84 * open)));
    ctx.save(); ctx.translate(Math.round(d.x), Math.round(d.y)); ctx.scale(1, up);
    ctx.drawImage(frame, -22, -68); ctx.drawImage(leaf, -17, -58, w, 58); // 왼쪽 경첩으로 열린다
    if (open > 0) { ctx.fillStyle = `rgba(42,22,6,${0.35 * open})`; ctx.fillRect(-17, -58, w, 58); }
    ctx.restore();
  }
  // 'pounce' 한 번: 플레이어의 왼쪽 · 오른쪽(A.side) 옆자리로 뛰어간다
  function pounceHop(e, A) {
    const pat = A.pat;
    A.stage = 'hop'; A.t = pat.hop; A.x0 = e.x; A.y0 = e.y;
    A.x1 = Math.max(FLOOR.x0 + 12, Math.min(FLOOR.x1 - 12, player.x + A.side * pat.side));
    A.y1 = Math.max(FLOOR.y0 + 12, Math.min(FLOOR.y1 - 12, player.y + (Math.random() - 0.5) * 2 * (pat.jitter || 0)));
    e.faceX = A.x1 < e.x ? -1 : 1; SFX.bossStep();
  }

  const dashSpeed = v => v * C.enemy.dash_speed_mult; // 적 · 보스의 모든 돌진. 거리는 적마다 params의 dash_dist · dive_dist(px)
  // 예고 공격(def.strike): 범위를 aim초 보여 준 뒤 친다. 움직임은 behavior 그대로이고, 치는 동안만 여기서 맡는다(true).
  // snipe = 레이저 조준 뒤 아주 빠른 탄 · spin = 원 안을 한 바퀴 돌며 타격 · swing = 부채꼴로 팔을 휘두름
  // paint = 걸어다니며 펜으로 제 둘레에 큰 원을 그리고(aim초), 다 그리면 이미지 후원이 터져 time초 동안 원 안이 다친다
  const PAINT_UP = 12; // 원의 가운데는 발밑이 아니라 몸통
  const strikeArc = S => (S.type === 'spin' ? 360 : S.arc_deg) * Math.PI / 180;
  function strikeStep(e, dt) {
    const S = e.def.strike, dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy);
    if (!['windup', 'hit', 'rest'].includes(e.state)) {
      e.strikeT = (e.strikeT || 0) - dt;
      if (e.strikeT > 0 || d > (S.near || S.range * 0.9) || player.dead || wallWay(e)) return false;
      e.base = e.state; e.state = 'windup'; e.t = S.aim; e.aimN = 0; e.aim = Math.atan2(dy, dx);
      return true;
    }
    e.t -= dt;
    if (S.type === 'paint') return paintStep(e, S, dt, dx, dy, d);
    if (S.type === 'snipe') e.h += (4 - e.h) * Math.min(1, dt * 8); // 날던 적은 내려와서 겨눈다
    if (e.state === 'windup') {
      if (S.type === 'snipe' && 1 - e.t / S.aim >= AIM_BEEPS[e.aimN]) SFX.aim(e.aimN++ / AIM_BEEPS.length);
      if (S.type === 'snipe' && e.t > S.lock) e.aim = Math.atan2(dy, dx); // 쏘기 lock초 전부터는 방향을 굳힌다
      if (e.t <= 0) {
        e.state = 'hit'; e.t = S.time || 0;
        if (S.type === 'snipe') { enemyBullet(e.x + Math.cos(e.aim) * 8, e.y + Math.sin(e.aim) * 8, e.aim, S.speed * bulletMult(), { range: S.range + 60, tri: true, r: 3, through: S.through }); SFX.snipe(); }
        else SFX.swing();
      }
    } else if (e.state === 'hit') {
      const u = 1 - Math.max(0, e.t) / (S.time || 1), arc = strikeArc(S);
      if (S.type !== 'snipe' && d < S.range + C.player.hit_radius) { // 팔이 막 지나간 자리(전체의 30%)에 있으면 맞는다
        const rel = ((Math.atan2(dy, dx) - e.aim + arc / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        if (rel <= arc * u && rel >= arc * (u - 0.3)) hurtPlayer(e.def.contact_damage, enemyName(e));
      }
      if (e.t <= 0) { e.state = 'rest'; e.t = S.rest; }
    } else if (e.t <= 0) { e.state = e.base; e.strikeT = S.every; }
    return true;
  }
  const AIM_BEEPS = [0, 0.32, 0.56, 0.72, 0.82, 0.9]; // 조준 경고음이 나는 때(조준 시간의 비율): 점점 빨라진다
  function snipeAim(e, A) { A.tx = player.x; A.ty = player.y - 14; A.aim = Math.atan2(A.ty + 4 - e.y, A.tx - e.x); } // 땍꾸의 몸통. 탄은 바닥에서 4칸 떠서 난다(bulletLift)
  // 비디피아의 저격 예고: 연두색 조준선과 땍꾸에게 조여 드는 조준경. 방향이 굳으면 굵어지고 깜빡인다
  function drawSnipes() {
    for (const e of enemies) {
      const A = e.act;
      if (!A || A.pat.type !== 'snipe' || e.dead || e.stunT > 0) continue;
      const lock = A.t <= A.pat.lock, u = Math.min(1, (A.pat.telegraph - A.t) / (A.pat.telegraph - A.pat.lock)), R = Math.round(34 - 18 * u);
      const x = Math.round(A.tx), y = Math.round(A.ty), hot = lock && Math.floor(time * 24) % 2, main = hot ? '#f7fee7' : '#a3e635';
      ctx.save(); ctx.beginPath(); ctx.rect(FLOOR.x0, FLOOR.y0, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0); ctx.clip();
      for (const [w, c] of [[lock ? 6 : 4, 'rgba(26,46,5,0.45)'], [lock ? 3 : 1.5, main]]) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(e.x, e.y - 4); ctx.lineTo(e.x + Math.cos(A.aim) * 900, e.y - 4 + Math.sin(A.aim) * 900); ctx.stroke();
      }
      ctx.fillStyle = `rgba(163,230,53,${lock ? 0.25 : 0.12})`; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
      for (const [w, c] of [[4, '#1a2e05'], [2, main]]) { // 둥근 테 + 네 방향 눈금 + 가운데 점
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(x + dx * (R - 7), y + dy * (R - 7)); ctx.lineTo(x + dx * (R + 6), y + dy * (R + 6)); } ctx.stroke();
        ctx.fillStyle = c; ctx.fillRect(x - w / 2, y - w / 2, w, w);
      }
      ctx.restore();
    }
  }
  function paintStep(e, S, dt, dx, dy, d) {
    const drawing = e.state === 'windup', go = drawing ? S.walk : e.state === 'hit' ? 1 : 0;
    if (go && d > 6) { e.x += dx / d * e.walk * go * dt; e.y += dy / d * e.walk * go * dt; }
    e.h = go ? Math.abs(Math.sin(wtime * 9)) * 3 : 0; // 신나서 통통
    if (drawing) {
      e.aim = penAngle(e, S); // 펜 끝을 따라 몸을 돌린다
      if (e.t <= 0) { e.state = 'hit'; e.t = S.time; SFX.swing(); }
    } else if (e.state === 'hit') {
      e.aim = Math.atan2(dy, dx);
      if (d < S.range + C.player.hit_radius) hurtPlayer(e.def.contact_damage, enemyName(e));
      if (e.t <= 0) { e.state = 'rest'; e.t = S.rest; }
    } else if (e.t <= 0) { e.state = e.base; e.strikeT = S.every; }
    return true;
  }
  const penAngle = (e, S) => -Math.PI / 2 + Math.PI * 2 * Math.min(1, 1 - Math.max(0, e.t) / S.aim);
  function drawPaint(e, S, top) {
    const x = e.x, y = e.y - PAINT_UP, R = S.range, line = (w, c) => { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (!top) { // 점선으로 자리를 보여 주고, 펜이 지나간 만큼 선이 남는다
      const a = penAngle(e, S), px = x + Math.cos(a) * R, py = y + Math.sin(a) * R;
      ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fillStyle = 'rgba(239,68,68,0.14)'; ctx.fill();
      ctx.setLineDash([3, 5]); line(1, '#ef4444'); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(x, y, R, -Math.PI / 2, a); line(5, '#1c1917'); line(3, '#ec4899');
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); ctx.lineTo(px, py); line(5, '#1c1917'); line(3, e.def.arm); // 뻗은 팔과 펜
      ctx.beginPath(); ctx.moveTo(px - 1, py); ctx.lineTo(px + 5, py - 9); line(5, '#1c1917'); line(3, '#fbbf24');
      return;
    }
    const age = S.time - e.t, r = R * (1 + 0.12 * Math.max(0, 1 - age * 6)); // 완성되는 순간 톡 튄다
    ctx.globalAlpha = Math.min(1, e.t * 5);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(244,114,182,0.3)'; ctx.fill(); line(6, '#1c1917'); line(4, '#ec4899');
    for (let i = 0; i < 6; i++) { // 원 안을 도는 낙서: 하트 · 별
      const a = i * Math.PI / 3 + age * 1.6, cx = x + Math.cos(a) * R * 0.72, cy = y + Math.sin(a) * R * 0.72;
      ctx.beginPath();
      if (i % 2) { ctx.moveTo(cx, cy + 4); ctx.lineTo(cx - 4, cy - 1); ctx.lineTo(cx - 2, cy - 4); ctx.lineTo(cx, cy - 2); ctx.lineTo(cx + 2, cy - 4); ctx.lineTo(cx + 4, cy - 1); }
      else for (let k = 0; k < 10; k++) { const q = k * Math.PI / 5 - Math.PI / 2, m = k % 2 ? 2 : 5; ctx.lineTo(cx + Math.cos(q) * m, cy + Math.sin(q) * m); }
      ctx.closePath(); line(3, '#1c1917'); ctx.fillStyle = i % 2 ? '#fb7185' : '#fde047'; ctx.fill();
    }
    const text = '이미지 후원!', w = pxWidth(text, true) + 8, tx = Math.round(x - w / 2), ty = Math.round(y - R - 20);
    ctx.fillStyle = PX.line; ctx.fillRect(tx - 1, ty - 1, w + 2, 17); ctx.fillStyle = PX.selLine; ctx.fillRect(tx, ty, w, 15);
    pxText(text, tx + 4, ty + 1, PX.white, true);
  }
  // 바닥의 예고 표시(top = false)와 휘두르는 팔 자국(top = true)
  function drawStrikes(top) {
    for (const e of enemies) {
      const S = e.def.strike;
      if (!S || e.dead || e.state !== (top ? 'hit' : 'windup')) continue;
      const arc = strikeArc(S), x = e.x, y = e.y;
      ctx.save();
      if (S.type === 'paint') { drawPaint(e, S, top); ctx.restore(); continue; }
      if (top) {
        if (S.type !== 'snipe') {
          const u = 1 - Math.max(0, e.t) / S.time, a0 = e.aim - arc / 2, a1 = a0 + arc * u;
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath(); ctx.arc(x, y, S.range, Math.max(a0, a1 - arc * 0.3), a1); ctx.arc(x, y, S.range * 0.45, a1, Math.max(a0, a1 - arc * 0.3), true); ctx.closePath(); ctx.fill();
          ctx.lineCap = 'round';
          for (const [w, c] of [[7, '#1c1917'], [5, e.def.arm || e.def.color]]) { // 뻗은 팔
            ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x + Math.cos(a1) * 8, y - 6 + Math.sin(a1) * 6); ctx.lineTo(x + Math.cos(a1) * (S.range - 4), y + Math.sin(a1) * (S.range - 4)); ctx.stroke();
          }
        }
      } else if (S.type === 'snipe') {
        const lock = e.t <= S.lock, L = S.range + 60;
        ctx.beginPath(); ctx.rect(FLOOR.x0, FLOOR.y0, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0); ctx.clip();
        for (const [w, c] of [[lock ? 5 : 3, 'rgba(239,68,68,0.3)'], [lock ? 2 : 1, lock && Math.floor(time * 24) % 2 ? '#fecaca' : '#ef4444']]) {
          ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + Math.cos(e.aim) * L, y - 4 + Math.sin(e.aim) * L); ctx.stroke();
        }
      } else { // 옅은 전체 범위 위에 진한 범위가 차오르고, 다 차면 친다
        const shape = r => { ctx.beginPath(); if (arc < 6) ctx.moveTo(x, y); ctx.arc(x, y, r, e.aim - arc / 2, e.aim + arc / 2); ctx.closePath(); };
        shape(S.range); ctx.fillStyle = 'rgba(239,68,68,0.18)'; ctx.fill(); ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1; ctx.stroke();
        shape(S.range * Math.min(1, 1 - Math.max(0, e.t) / S.aim)); ctx.fillStyle = 'rgba(239,68,68,0.28)'; ctx.fill();
      }
      ctx.restore();
    }
  }
  const AI = {
    // 조작 안내의 나이트봇(tut.bot)과 꼬마 봇(e.mini). 설명하는 동안은 제자리에 있다가 단계의 act대로 연습 상대가 된다
    nightbot(e, dt) {
      const p = player, s = tut && tut.guide && !tut.fly && tutSteps()[tut.i];
      e.h = 5 + Math.sin(wtime * 4 + (e.i || 0)) * 2;
      if (!s && !e.act0) return;
      const go = (x, y, v) => { const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy), m = Math.min(d, v * dt); if (d > 0.5) { e.x += dx / d * m; e.y += dy / d * m; } return d; };
      const every = (T, f) => { if ((e.cd -= dt) <= 0) { e.cd = T; f(); e.n++; } else if (e.cd < 0.6) e.alertT = 0.1; }; // 하기 직전에는 느낌표
      const home = v => go(e.home.x, e.home.y, v), aim = Math.atan2(p.y - e.y, p.x - e.x);
      const near = (r, v) => { const a = Math.atan2(e.y - p.y, e.x - p.x); go(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, v); };
      if (e.act0) { // 연습 스테이지의 상대
        if (e.act0 === 'follow') near(34, 40); else if (Math.hypot(p.x - e.x, p.y - e.y) > 150) near(130, 60); else go(e.home.x + Math.sin(wtime * 0.8) * 45, e.home.y, 40);
        if (e.act0 === 'fan') every(2.2, () => { fireFan(e.x, e.y, aim, 5, 14, 75); SFX.enemyShot(); });
        return;
      }
      if (e.mini) { const b = tut.bot, a = Math.atan2(b.y - p.y, b.x - p.x), r = 42 + e.i * 20; go(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 80); return; } // 땍꾸와 나이트봇 사이에 한 줄로
      if (s.act === 'trio') { // 셋이 땍꾸 둘레를 천천히 돌며 번갈아 쏜다
        const a = (e.i || 0) * Math.PI * 2 / 3 + tut.t * 0.45, k = !tut.read ? 0.6 : 1;
        go(Math.max(FLOOR.x0 + 24, Math.min(FLOOR.x1 - 24, p.x + Math.cos(a) * 125 * k)), Math.max(FLOOR.y0 + 40, Math.min(FLOOR.y1 - 12, p.y + Math.sin(a) * 110 * k)), !tut.read ? 50 : 70); // 벽 밖으로는 안 나간다
        if (tut.okT > 0 || !tut.read) return;
        every(2.8, () => { fireFan(e.x, e.y, aim, 3, 16, 70); SFX.enemyShot(); });
        return;
      }
      if (tut.okT > 0) return;
      if (!tut.read) { home(110); return; }
      if (s.act === 'drift') { if (Math.hypot(p.x - e.x, p.y - e.y) > 125) near(110, 80); else go(e.home.x + Math.sin(tut.t * 0.8) * 45, e.home.y, 40); } // 펜이 안 닿게 멀어지면 다가온다
      else if (s.act === 'fan') { home(60); every(2.4, () => { fireFan(e.x, e.y, aim, 7, 14, 75); SFX.enemyShot(); }); }
      else if (s.act === 'stream') { home(60); every(e.n % 10 === 9 ? 1.6 : 0.22, () => { fireFan(e.x, e.y, aim, 1, 0, 85); SFX.enemyShot(); }); }
      else if (s.act === 'ring') { home(60); every(0.6, () => { fireRing(e.x, e.y, 12, 55, e.n * 0.2); SFX.enemyShot(); }); }
      else if (s.act === 'follow') near(34, 34);
      else if (s.act === 'cling') near(24, 90);
      else if (s.act === 'line') { home(60); if (!enemies.some(o => o.mini && !o.dead)) every(1, () => { for (let i = 0; i < 3; i++) enemies.push(Object.assign(makeEnemy({ ...e.def, name: '꼬마 봇', size: 14, draw_size: 16 }, e.x, e.y), { bot: true, mini: true, i, spawnT: 0, state: 'guide' })); SFX.item(); }); }
      else if (s.act === 'run') { // 쪼르르 달리다 잠깐 선다
        if (!e.way || go(e.way.x, e.way.y, 110) < 2) every(e.way ? 0.9 : 0.1, () => { e.way = { x: FLOOR.x0 + 40 + Math.random() * (FLOOR.x1 - FLOOR.x0 - 80), y: FLOOR.y0 + 60 + Math.random() * (FLOOR.y1 - FLOOR.y0 - 100) }; });
      } else if (s.act === 'rush' || s.act === 'rushfire') { // 예고한 뒤 땍꾸를 지나쳐 돌진(rushfire: 탄 한 번, 돌진 한 번 번갈아)
        if (e.dash) { e.x += e.dash.x * 230 * dt; e.y += e.dash.y * 230 * dt; if ((e.dash.t -= dt) <= 0) e.dash = null; }
        else if (e.lane) { if ((e.lane.t -= dt) <= 0) { e.dash = { x: e.lane.x, y: e.lane.y, t: e.lane.len / 230 }; e.lane = null; SFX.swing(); } } // 하늘색 길을 보여 준 뒤 돌진
        else { home(110); every(2, () => { if (s.act === 'rushfire' && e.n % 2 === 0) { fireFan(e.x, e.y, aim, 5, 12, 80); SFX.enemyShot(); } else e.lane = { x: Math.cos(aim), y: Math.sin(aim), len: Math.hypot(p.x - e.x, p.y - e.y) + 70, t: 0.8 }; }); }
      }
    },
    charge(e, dt) {
      const P = e.def.params, dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
      if (e.state === 'chase') {
        const w = wallWay(e); // 컷 벽은 돌아서 간다
        if (w) { e.x += w.x * e.walk * dt; e.y += w.y * e.walk * dt; return; }
        e.x += dx / d * e.walk * dt; e.y += dy / d * e.walk * dt;
        if (d < P.trigger_range) { e.state = 'windup'; e.t = P.windup; e.tx = dx / d; e.ty = dy / d; }
      } else if (e.state === 'windup') {
        e.t -= dt;
        if (e.t <= 0) { e.state = 'dash'; e.t = e.dashTime = P.dash_dist / dashSpeed(P.dash_start ? (P.dash_start + P.dash_speed) / 2 : P.dash_speed); if (P.dash_dist) SFX.swing(); }
      } else if (e.state === 'dash') {
        const sp = dashSpeed(P.dash_start ? P.dash_start + (P.dash_speed - P.dash_start) * (1 - e.t / e.dashTime) : P.dash_speed); // dash_start가 있으면 점점 빨라진다
        e.x += e.tx * sp * dt; e.y += e.ty * sp * dt;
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
      e.x += mx * e.walk * dt; e.y += my * e.walk * dt;
      e.fireT -= dt;
      if (e.fireT <= 0) {
        fireFan(e.x, e.y, Math.atan2(dy, dx), P.count, P.spread_deg, C.enemy_bullet.speed);
        SFX.enemyShot();
        e.fireT = reloadTime(P); // 한꺼번에 많이 쏠수록 늦게 다시 쏜다
      }
    },
    flyer(e, dt) {
      const P = e.def.params;
      if (e.state === 'drift') {
        const go = e.def.phantom ? 1 - 0.9 * solidity(e) : 1; // 비옹: 또렷해질수록 느려지고 비칠수록 빨라진다
        if (e.driftT != null) e.driftT += dt;
        e.x += e.vx * go * dt; e.y += e.vy * go * dt;
        const r = enemyRadius(e); // updateEnemies가 이만큼 안쪽에 가둔다: 거기 닿으면 방 안쪽으로 튕긴다
        if (e.x < FLOOR.x0 + r) e.vx = Math.abs(e.vx); else if (e.x > FLOOR.x1 - r) e.vx = -Math.abs(e.vx);
        if (e.y < FLOOR.y0 + r) e.vy = Math.abs(e.vy); else if (e.y > FLOOR.y1 - r) e.vy = -Math.abs(e.vy);
        e.h += (P.hover_height - e.h) * Math.min(1, dt * 4);
        e.diveT -= dt;
        if (P.dive_speed && e.diveT <= 0) { e.state = 'telegraph'; e.t = P.telegraph; e.tx = player.x; e.ty = player.y; }
      } else if (e.state === 'telegraph') {
        e.t -= dt;
        if (e.t <= 0) {
          const dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy) || 1;
          const sp = dashSpeed(P.dive_speed);
          SFX.swing(); e.state = 'dive'; e.t = P.dive_dist / sp; e.vx = dx / d * sp; e.vy = dy / d * sp;
        }
      } else if (e.state === 'dive') {
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.h += (2 - e.h) * Math.min(1, dt * 10);
        e.t -= dt;
        if (e.t <= 0) {
          if (P.dive_rest) { e.state = 'rest'; e.t = P.dive_rest; }
          else { e.state = 'drift'; e.diveT = P.dive_interval; driftDiagonal(e); }
        }
      } else if (e.state === 'rest') { // 달려든 뒤: 미끄러지듯 멈추고 또렷한 채로 잠깐 머문다
        const k = Math.exp(-8 * dt); e.vx *= k; e.vy *= k;
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.h += (P.hover_height - e.h) * Math.min(1, dt * 4);
        e.t -= dt;
        if (e.t <= 0) { e.state = 'drift'; e.driftT = 0; e.diveT = P.dive_interval; driftDiagonal(e); }
      }
    },
    // 분열형: 느리게 다가온다. 쓰러지면 killEnemy에서 child로 나뉜다.
    splitter(e, dt) {
      const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
      const wob = 0.6 + 0.4 * Math.sin(time * 6 + e.x);
      e.x += dx / d * e.walk * wob * dt; e.y += dy / d * e.walk * wob * dt;
    },
    // 매복형: 모래 속(무적 · 안 보임)에서 다가와 튀어나오며 원형탄, 잠깐 뒤 다시 숨는다
    burrower(e, dt) {
      const P = e.def.params;
      e.t -= dt;
      if (e.burst) { // 튀어나온 자리에서 땍꾸 쪽으로 연달아 쏜다(땅 땅 땅)
        e.burst.t -= dt;
        if (e.burst.t <= 0) { enemyBullet(e.x, e.y, e.burst.ang, P.burst_speed * bulletMult()); SFX.enemyShot(); e.burst.t = P.burst_gap; if (--e.burst.n <= 0) e.burst = null; }
      }
      if (e.state === 'under') {
        e.hidden = true; e.burst = null;
        const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (d > 24) { e.x += dx / d * e.walk * dt; e.y += dy / d * e.walk * dt; }
        if (e.t <= 0) { e.state = 'emerge'; e.t = P.telegraph; }
      } else if (e.state === 'emerge') {
        if (e.t <= 0) {
          e.state = 'up'; e.hidden = false; e.t = P.up_time;
          if (P.burst_count) e.burst = { n: P.burst_count, t: 0, ang: Math.atan2(player.y - e.y, player.x - e.x) };
          else { fireRing(e.x, e.y, P.ring_count, P.ring_speed, Math.random() * Math.PI); SFX.enemyShot(); }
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
      if (e.def.aura) auraStep(e, dt);
      if (e.def.wind) windStep(e, dt);
      const SE = e.def.spawn_every; // 너굴: every초마다 반드시 한 마리를 제자리에 만든다(페이즈 · 패턴과 상관없이)
      if (SE && (e.spawnEvT = (e.spawnEvT ?? SE.every) - dt) <= 0) { e.spawnEvT += SE.every; spawnEnemy(SE.enemy, { x: e.x, y: e.y }); SFX[SUMMON_SFX[SE.enemy] || 'enemyShot'](); }
      e.shieldK = Math.max(0, Math.min(1, (e.shieldK || 0) + (shielded(e) ? dt : -dt) / SHIELD_IN)); if (e.shieldHit > 0) e.shieldHit -= dt;
      if (e.invulnT > 0) { e.invulnT -= dt; return; }
      const RE = e.def.rest;
      if (RE) { // 숨 고르기: 쓰던 기술이 끝나면 멈춰 선다
        if (e.restOn > 0) { e.restOn -= dt; e.touchSafe = 0.1; return; }
        e.restT = (e.restT ?? RE.every) - dt;
        if (e.restT <= 0 && !e.act) { e.restT = RE.every; e.restOn = RE.time; e.running = false; e.runT = 0; return; }
      }
      const ph = e.def.phases[e.phase], RU = ph.patterns.find(q => q.type === 'rush');
      if (RU) e.rushT = (e.rushT ?? RU.every * 0.5) - dt; // 돌진은 차례가 아니라 시간으로 쓴다
      if (!e.act) {
        const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
        if (e.def.move && e.def.move.type === 'scamper') scamper(e, dt, e.def.move, d);
        else if (e.def.move && e.def.move.type === 'flap') flapFly(e, dt, e.def.move);
        else if (e.def.move && e.def.move.type === 'keep_away') { // 거리를 두고 먹물을 뿜는다: 가까우면 물러나고, 멀면 다가가고, 그 사이는 옆으로
          const M = e.def.move, sp = e.def.speed * phaseSpeed(e);
          let vx, vy;
          if (d < M.near) { vx = -dx / d * sp * 1.6; vy = -dy / d * sp * 1.6; }
          else if (d > M.far) { vx = dx / d * sp; vy = dy / d * sp; }
          else { const s = Math.sin(wtime * 0.7 + e.x * 0.01) < 0 ? -1 : 1; vx = -dy / d * sp * 0.6 * s; vy = dx / d * sp * 0.6 * s; }
          e.x = Math.max(FLOOR.x0 + 16, Math.min(FLOOR.x1 - 16, e.x + vx * dt));
          e.y = Math.max(FLOOR.y0 + 34, Math.min(FLOOR.y1 - 16, e.y + vy * dt));
        }
        else if (d > 40) { const sp = e.def.speed * phaseSpeed(e) * dt; e.x += dx / d * sp; e.y += dy / d * sp; }
        e.waitT -= dt;
        if (e.waitT > 0) return;
        e.running = false;
        const due = RU && e.rushT <= 0;
        if (due) e.rushT = Math.max(e.rushT + RU.every, RU.every * 0.5); // 늦어진 만큼 다음을 당겨 평균을 맞춘다
        else while (ph.patterns[e.patternIdx % ph.patterns.length].type === 'rush') e.patternIdx++;
        const pat = due ? RU : ph.patterns[e.patternIdx++ % ph.patterns.length];
        const toP = Math.atan2(player.y - e.y, player.x - e.x);
        if (pat.beat) { // 엇박(이노랑): 한 번에 쏠 탄을 여러 박자로 나눠 쏜다
          e.act = { pat, t: pat.beat[0], n: 0 };
        } else if (pat.type === 'aimed_spread') {
          fireFan(e.x, e.y, toP, pat.count, pat.spread_deg, pat.speed); bossShotSound(e, false);
          e.waitT = pat.wait;
        } else if (pat.type === 'ring') {
          e.act = { pat, left: pat.repeat || 1, t: 0, n: 0 };
        } else if (pat.type === 'charge') {
          e.act = { pat, stage: 'tele', t: pat.telegraph, dx: Math.cos(toP), dy: Math.sin(toP) }; SFX.bossCharge();
        } else if (pat.type === 'rush') { // 큰 톱니바퀴로 바뀐다(여기서부터 멈출 때까지 무적)
          e.act = { pat, stage: 'tele', t: pat.telegraph, spin: 0 }; rushAim(e, e.act); gearPuff(e); SFX.bossCharge();
        } else if (pat.type === 'summon') {
          const adds = enemies.filter(x => !x.isBoss && !x.dead).length;
          if (adds < pat.max_adds) { SFX.bossSummon(); if (SUMMON_SFX[pat.enemy]) SFX[SUMMON_SFX[pat.enemy]](); }
          for (let i = 0; i < pat.count && adds + i < pat.max_adds; i++) {
            spawnEnemy(pat.enemy, { x: e.x + (i ? 24 : -24), y: e.y + 8 });
          }
          e.waitT = pat.wait;
        } else if (pat.type === 'slam') {
          e.act = pat.self ? { pat, t: pat.telegraph, x: e.x, y: e.y } : { pat, t: pat.telegraph, x: player.x, y: player.y }; SFX.bossRaise();
        } else if (pat.type === 'ink_stream') {
          e.act = { pat, stage: 'tele', t: pat.telegraph, left: pat.repeat || 1, n: 0 };
        } else if (pat.type === 'ink_lob') { // 먹물 덩이를 플레이어 주변에 던진다(첫 덩이는 플레이어 자리)
          for (let i = 0; i < pat.count; i++) {
            const a = Math.random() * Math.PI * 2, rr = i ? pat.spread * (0.5 + Math.random() * 0.5) : 0;
            const t = inFloor(player.x + Math.cos(a) * rr, player.y + Math.sin(a) * rr * 0.7, 10);
            inkLobs.push({ sx: e.x, sy: e.y - 24, tx: t.x, ty: t.y, t: -i * 0.12, T: pat.flight, r: pat.radius, pool: pat.pool_time, slow: pat.slow, dmg: pat.damage, who: enemyName(e) });
          }
          SFX.splurt();
          e.act = { pat, t: 0.45 };
        } else if (pat.type === 'ink_cloud') {
          e.act = { pat, stage: 'tele', t: pat.telegraph, n: 0 };
        } else if (pat.type === 'pounce') { // 좌우로 번갈아 뛰어 옆구리에 붙은 뒤 짧게 덮친다(근접)
          e.act = { pat, n: 0, side: player.x < e.x ? 1 : -1 };
          pounceHop(e, e.act);
        } else if (pat.type === 'bounce_ring') {
          fireRing(e.x, e.y, pat.count, pat.speed, Math.random() * Math.PI, { life: 6, bounces: pat.bounces });
          SFX.bossBounce(); e.waitT = pat.wait;
        } else if (pat.type === 'stack' || pat.type === 'seek') {
          e.act = { pat, t: 0, n: 0, list: [], stage: 'stack' };
        } else if (pat.type === 'shock') { // 포효: 힘을 모았다가 소리 물결이 방 전체로 퍼진다. 큰 원 하나만 안전
          const a = Math.random() * Math.PI * 2, d = C.player.base_move_speed * pat.telegraph * (0.4 + Math.random() * 0.3); // 걸어서 갈 수 있는 거리에
          e.act = { pat, stage: 'tele', t: pat.telegraph, safe: inFloor(player.x + Math.cos(a) * d, player.y + Math.sin(a) * d, pat.safe_radius), wave: 0 }; SFX.bossGather();
        } else if (pat.type === 'rewind') {
          e.act = { pat, t: pat.telegraph };
        } else if (pat.type === 'leaf_shot') {
          e.act = { pat, stage: 'tele', t: pat.telegraph, n: 0 };
        } else if (pat.type === 'log') {
          e.act = { pat, stage: 'tele', t: pat.telegraph, n: 0, aim: toP }; SFX.bossCharge();
        } else if (pat.type === 'gust') {
          e.act = { pat, stage: 'tele', t: pat.telegraph }; e.faceX = player.x < e.x ? -1 : 1; SFX.bossGather();
        } else if (pat.type === 'snipe') {
          e.act = { pat, stage: 'tele', t: pat.telegraph, n: 0 }; snipeAim(e, e.act);
        }
        return;
      }
      const A = e.act, pat = A.pat;
      if (pat.type === 'shock') {
        A.t -= dt;
        if (A.stage === 'tele') { if (A.t <= 0) { A.stage = 'roar'; A.t = pat.roar; SFX.roar(); } return; }
        const w0 = A.wave, d = Math.hypot(player.x - e.x, player.y - roarY(e));
        A.wave += pat.wave_speed * dt;
        if (d >= w0 && d < A.wave && Math.hypot(player.x - A.safe.x, player.y - A.safe.y) >= pat.safe_radius) hurtPlayer(pat.damage, enemyName(e)); // 물결이 지나가는 순간
        if (A.t <= 0) { e.act = null; e.waitT = pat.wait; }
        return;
      }
      if (pat.type === 'leaf_shot') { // 큰 잎을 gap초마다 하나씩, 던지는 순간 땍꾸가 있는 쪽으로 똑바로
        A.t -= dt;
        if (A.t > 0) return;
        if (A.n < pat.count) {
          enemyBullet(e.x, e.y, Math.atan2(player.y - e.y, player.x - e.x), pat.speed * bulletMult(), { leaf: true, r: pat.radius, range: pat.range }); SFX.bossLeaf();
          A.stage = 'go'; A.n++; A.t = pat.gap;
        } else { e.act = null; e.waitT = pat.wait; }
        return;
      }
      if (pat.beat) { // beat = 앞 박자에서 쉬는 초. 박자마다 탄을 하나씩 건너뛰어 쏘고, 다음 박자가 그 빈틈을 메운다
        A.t -= dt;
        if (A.t > 0) return;
        const N = pat.beat.length, k = A.n % N, ring = pat.type === 'ring', turn = Math.floor(A.n / N);
        const a0 = ring ? turn * Math.PI / pat.count : Math.atan2(player.y - e.y, player.x - e.x) - (pat.count - 1) / 2 * pat.spread_deg * Math.PI / 180;
        for (let i = k; i < pat.count; i += N) enemyBullet(e.x, e.y, a0 + i * (ring ? Math.PI * 2 / pat.count : pat.spread_deg * Math.PI / 180), pat.speed * bulletMult());
        bossShotSound(e, ring);
        if (++A.n >= N * (pat.repeat || 1)) { e.act = null; e.waitT = pat.wait; } else A.t = pat.beat[A.n % N] + (A.n % N ? 0 : pat.gap || 0);
        return;
      }
      if (pat.type === 'log') { // 길을 보여 주다가 마지막 lock초는 방향을 굳히고, 가로로 누운 통나무를 넓은 면으로 던진다. count번
        A.t -= dt;
        if (A.t > pat.lock) A.aim = Math.atan2(player.y - e.y, player.x - e.x);
        if (A.t <= 0) {
          enemyBullet(e.x, e.y, A.aim, pat.speed * bulletMult(), { twig: false, log: pat.half, r: pat.radius, dmg: pat.damage, range: 900 }); SFX.bossLog();
          if (++A.n >= pat.count) { e.act = null; e.waitT = pat.wait; } else A.t = pat.telegraph;
        }
        return;
      }
      if (pat.type === 'gust') { // 날갯짓: 땍꾸의 탄을 모두 지우고 멀리 떠민다. 피는 안 닳는다. 마스크(Shift) · 대시로는 버틴다
        A.t -= dt;
        if (A.stage === 'tele' && A.t <= 0) {
          A.stage = 'go'; A.t = pat.time; SFX.bossGust(); shake(3, 0.2);
          for (const r of [50, 90, 140]) splashes.push({ kind: 'wave', x: e.x, y: e.y - 14, r, t: 0.25 + r / 500, t0: 0.25 + r / 500, color: '#ffffff' });
          if (!player.dead && !player.guarding && !(player.dashT > 0)) {
            const dx = player.x - e.x, dy = player.y - e.y, n = Math.hypot(dx, dy);
            player.gustX = (n ? dx / n : 0) * pat.push; player.gustY = (n ? dy / n : 1) * pat.push;
          }
        }
        if (A.stage === 'go') {
          for (const b of bullets) if (b.active && b.friendly) { b.active = false; splash(b); }
          for (const l of lobs.splice(0)) splashes.push({ x: l.sx + (l.tx - l.sx) * l.t / l.T, y: l.sy + (l.ty - l.sy) * l.t / l.T, r: 5, t: 0.15, color: l.color });
          if (A.t <= 0) { e.act = null; e.waitT = pat.wait; }
        }
        return;
      }
      if (pat.type === 'snipe') { // 조준선으로 겨누다가 마지막 lock초는 방향을 굳히고, 아주 빠른 탄 한 발
        A.t -= dt;
        if (A.t > pat.lock) snipeAim(e, A);
        if (1 - A.t / pat.telegraph >= AIM_BEEPS[A.n]) SFX.aim(A.n++ / AIM_BEEPS.length);
        if (A.t <= 0) {
          enemyBullet(e.x + Math.cos(A.aim) * 8, e.y + Math.sin(A.aim) * 8, A.aim, pat.speed * bulletMult(), { range: 900, r: 4 }); SFX.snipe();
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
          floatText(e.x, e.y - 40, '되감기', '#67e8f9'); SFX.bossRewind();
          e.act = null; e.waitT = pat.wait;
        }
        return;
      }
      if (pat.type === 'stack' || pat.type === 'seek') { // 둘레에 멈춘 탄을 쌓았다가 한꺼번에 바깥으로(stack) · 하나씩 땍꾸 쪽으로(seek)
        A.t -= dt;
        if (A.stage === 'stack' && A.t <= 0) {
          if (A.n < pat.count && enemyBulletCount() < C.boss.max_bullets_on_screen) {
            const a = A.n / pat.count * Math.PI * 2 + A.n * 0.7, r = pat.radius * (0.6 + 0.4 * ((A.n * 37) % 10) / 10);
            const b = enemyBullet(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.7, 0, 0, { life: 9, r: C.enemy_bullet.radius + 1, stay: true, fast: !!pat.fast && A.n % 2 === 1, mix: pat.type === 'seek' });
            if (b) A.list.push(b);
            A.n++; A.t = pat.gap; SFX.pop(1 + A.n * 0.06); // 하나씩 쌓일수록 높은 소리
          } else { A.stage = 'hold'; A.t = pat.hold; }
        } else if (A.stage === 'hold' && A.t <= 0 && pat.type === 'seek') { // 쏘는 순간의 땍꾸 자리로, 느리게 따라온다
          let b; while (A.list.length && !b) { b = A.list.shift(); if (!b.active || b.friendly) b = null; }
          if (b) {
            const a = Math.atan2(player.y - b.y, player.x - b.x), q = b.fast ? pat.fast : pat, sp = q.speed * bulletMult();
            b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.stay = false; b.life = 6; b.homing = q.turn; b.seekT = q.seek_time; SFX.homing();
          }
          A.t = pat.shot_gap;
          if (!A.list.length) { e.act = null; e.waitT = pat.wait; }
        } else if (A.stage === 'hold' && A.t <= 0) {
          const sp = pat.speed * bulletMult();
          for (const b of A.list) {
            if (!b.active || b.friendly) continue;
            const a = Math.atan2(b.y - e.y, b.x - e.x);
            b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.stay = false; b.life = 5;
          }
          SFX.bossBurst();
          e.act = null; e.waitT = pat.wait;
        }
      } else if (pat.type === 'ink_stream') { // 부풀었다가(예고) 한 줄로 뿜는다; repeat면 다시 겨눠 한 번 더
        A.t -= dt;
        if (A.stage === 'tele') {
          if (A.t <= 0) { A.stage = 'go'; A.t = 0; A.n = 0; A.a = Math.atan2(player.y - e.y, player.x - e.x); e.faceX = Math.cos(A.a) < 0 ? -1 : 1; }
        } else if (A.t <= 0) {
          const a = A.a + Math.sin(A.n * 1.3) * (pat.wobble_deg || 0) * Math.PI / 180;
          const mx = e.x + e.faceX * 6, my = e.y - 14;
          enemyBullet(mx, my, a, pat.speed * bulletMult(), { ink: true, r: C.enemy_bullet.radius + 1 });
          if (A.n === 0) SFX.splurt();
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
          if (A.t <= 0) { A.stage = 'go'; inkCloud = { t: 0, T: pat.time, clear: pat.clear }; A.t = 0.5; SFX.bossCloud(); SFX.splurt(); floatText(e.x, e.y - 50, '먹물 연막', '#cbd5e1'); }
        } else if (A.t <= 0) {
          if (A.n < pat.rings) {
            fireRing(e.x, e.y - 10, pat.ring_count, pat.ring_speed, A.n * Math.PI / pat.ring_count, { ink: true }); bossShotSound(e, true, true);
            A.n++; A.t = (pat.time - 0.7) / pat.rings;
          } else { e.act = null; e.waitT = pat.wait; }
        }
      } else if (pat.type === 'ring') {
        A.t -= dt;
        if (A.t <= 0) {
          fireRing(e.x, e.y, pat.count, pat.speed, A.n * Math.PI / pat.count, pat.ink ? { ink: true } : undefined); bossShotSound(e, true, pat.ink);
          A.n++; A.left--; A.t = pat.gap || 0.3;
          if (A.left <= 0) { e.act = null; e.waitT = pat.wait; }
        }
      } else if (pat.type === 'pounce') {
        A.t -= dt;
        if (A.stage === 'hop') { // 플레이어 옆자리로 빠르게 뛰어간다
          let k = Math.min(1, 1 - A.t / pat.hop);
          if (pat.ease) k += (k * k * (3 - 2 * k) - k) * pat.ease; // 관성: 서서히 출발하고 서서히 멎는다
          e.x = A.x0 + (A.x1 - A.x0) * k; e.y = A.y0 + (A.y1 - A.y0) * k;
          if (A.t <= 0) {
            A.stage = 'tele'; A.t = pat.telegraph;
            const a = Math.atan2(player.y - e.y, player.x - e.x); A.dx = Math.cos(a); A.dy = Math.sin(a);
            e.faceX = A.dx < 0 ? -1 : 1;
          }
        } else if (A.stage === 'tele') {
          if (A.t <= 0) { A.stage = 'go'; A.t = pat.time; SFX.swing(); }
        } else { // 덮치기: 짧게 돌진하고 끝에서 할퀸다
          e.x = Math.max(FLOOR.x0 + 8, Math.min(FLOOR.x1 - 8, e.x + A.dx * dashSpeed(pat.speed) * dt));
          e.y = Math.max(FLOOR.y0 + 8, Math.min(FLOOR.y1 - 8, e.y + A.dy * dashSpeed(pat.speed) * dt));
          if (A.t <= 0) {
            const sx = e.x + A.dx * 10, sy = e.y + A.dy * 6;
            if (Math.hypot(player.x - sx, player.y - sy) < pat.radius + C.player.hit_radius) hurtPlayer(pat.damage, enemyName(e));
            splashes.push({ x: sx, y: sy, r: pat.radius * 0.6, t: 0.15, color: '#f97316' });
            SFX.bossClaw();
            A.n++; A.side = -A.side;
            if (A.n < pat.count) pounceHop(e, A); else { e.act = null; e.waitT = pat.wait; e.touchSafe = 0.6; }
          }
        }
      } else if (pat.type === 'charge') {
        A.t -= dt;
        if (A.stage === 'tele') { if (A.t <= 0) { A.stage = 'go'; A.t = pat.time; SFX.bossRush(); } }
        else {
          e.x += A.dx * dashSpeed(pat.speed) * dt; e.y += A.dy * dashSpeed(pat.speed) * dt;
          if (A.t <= 0) { e.act = null; e.waitT = pat.wait; }
        }
      } else if (pat.type === 'rush') {
        A.t -= dt;
        const spin0 = A.spin;
        if (A.stage === 'tele') { // 제자리에서 점점 빨리 돌며 겨눈다
          const u = 1 - Math.max(0, A.t) / pat.telegraph, w = Math.max(0, 1 - Math.max(0, A.t) / (pat.lock || 0.3));
          A.spin += (3 + 32 * u * u * u) * dt; A.back = 14 * w * w * (3 - 2 * w); // 출발 직전에 뒤로 살짝 당겨진다
          if (A.t > (pat.lock || 0)) rushAim(e, A);
          if (A.t <= 0) { A.stage = 'go'; A.v = pat.speed; A.age = 0; SFX.bossGearRush(); }
        } else if (A.stage === 'end') { // 벽에 부딪혀 살짝 튕겨 나오며 천천히 멎는다
          const u = 1 - Math.max(0, A.t) / RUSH_END, k = 1 - Math.pow(1 - u, 3);
          e.x = A.x0 - A.dx * 10 * k; e.y = A.y0 - A.dy * 10 * k; A.spin -= 14 * (1 - k) * dt; A.v = 0;
          if (A.t <= 0) { gearPuff(e); e.act = null; e.waitT = pat.wait; e.touchSafe = 0.6; }
        } else {
          A.age += dt; A.back *= Math.pow(0.0001, dt);
          A.v = pat.speed + (pat.top - pat.speed) * Math.pow(Math.min(1, A.age / pat.ramp), 3); // 이즈 인: 천천히 구르기 시작해 확 치고 나간다
          const step = Math.min(A.len, A.v * dt);
          e.x += A.dx * step; e.y += A.dy * step; A.len -= step; A.spin += A.v * 0.12 * dt;
          if (Math.random() < 0.6) splashes.push({ x: e.x - A.dx * 14, y: e.y - A.dy * 8, r: 3 + Math.random() * 3, t: 0.16, color: '#fbbf24' });
          if (A.len <= 0) { SFX.bossSlam(); thud(1.2, true); A.stage = 'end'; A.t = RUSH_END; A.x0 = e.x; A.y0 = e.y; e.touchSafe = RUSH_END; }
        }
        if (Math.floor(A.spin / TOOTH) !== Math.floor(spin0 / TOOTH)) SFX.bossTooth(0.8 + 0.5 * Math.min(1, Math.abs(A.spin - spin0) / dt / 50)); // 도는 만큼 이가 걸린다
      } else if (pat.type === 'slam') {
        A.t -= dt;
        if (e.def.door && !A.door && A.t <= DOOR_IN) {
          A.door = { ...inFloor(A.x, A.y, enemyRadius(e)), t0: wtime, T: DOOR_IN + 0.45 };
          heartDoors.push({ x: e.x, y: e.y, t0: wtime, T: DOOR_IN + 0.2 }, A.door); SFX.door(); SFX.doorBell();
        }
        if (A.t <= 0) {
          if (Math.hypot(player.x - A.x, player.y - A.y) < pat.radius + C.player.hit_radius) hurtPlayer(pat.damage, enemyName(e));
          splashes.push({ x: A.x, y: A.y, r: pat.radius * 0.6, t: 0.18, color: '#ef4444' });
          SFX.bossSlam();
          e.x = A.x; e.y = A.y;
          if (A.door) { // 도중에 굳었다 풀려 문이 먼저 사라졌으면 다시 세운다
            A.door.T = wtime - A.door.t0 + 0.45; if (!heartDoors.includes(A.door)) heartDoors.push(A.door);
            e.x = A.door.x; e.y = A.door.y; e.sayAt = wtime;
          }
          e.act = null; e.waitT = pat.wait;
        }
      }
    }
  };

  // ---------- 맞는 범위 = 눈에 보이는 도트의 불투명한 점(data/masks.js) ----------
  // 상자 = 그려지는 자리(왼쪽 위 x0, y0 · 한 변 size · 좌우 반전 flip)와 그 칸의 마스크(M, 시작 비트 at)
  function maskOf(path) { // 점 자료는 처음 쓸 때 한 번만 읽는다
    const M = path && D.masks[path.split('?')[0]];
    if (M && !M.px) M.px = Uint8Array.from(atob(M.bits), c => c.charCodeAt(0));
    return M;
  }
  function maskBox(M, frame, x, footY, size, flip) {
    const left = Math.round(x - size / 2);
    return { M, at: frame * M.cell * M.cell, x0: flip ? 2 * x - left - size : left, y0: Math.round(footY - size), size, flip };
  }
  const bossLook = e => (e.def.phases && (e.def.phases[e.phase || 0] || {}).sprite) || e.def.sprite; // 페이즈에 sprite가 있으면 그 모습(차세인 2페이즈)
  const roarY = e => e.y - drawSizeOf(e) * 0.45; // 포효가 나오는 입 높이
  function drawSizeOf(e) { return (e.def.draw_size || e.def.size) * (e.sizeMult || 1); }
  function enemyBox(e) { // 칸 고르기는 drawBody와 같다(5칸 시트의 옆모습은 1번 칸)
    const M = !rushing(e) && maskOf(bossLook(e)); // 톱니바퀴일 때는 동그라미로 맞는다(hitsEnemy · touchesPlayer)
    if (!M) return null;
    const { facing, anim } = enemyPose(e), frame = M.n === 5 ? 1 : M.n === 1 || anim == null ? 0 : anim < M.n ? anim : anim % 2;
    return maskBox(M, frame, e.x, e.y - (e.h || 0), drawSizeOf(e), facing < 0);
  }
  function playerBox() {
    const p = player, M = maskOf(PARTNER.avatar), look = playerLook(p), sf = Core.spriteFrame(look.x, look.y);
    return M ? maskBox(M, playerRow(p) * 5 + sf.frame, p.x, p.y - (p.h || 0), AVATAR_SIZE, sf.flip) : null;
  }
  function boxSolid(b, wx, wy) {
    const { cell, px } = b.M, k = cell / b.size, cx = Math.floor((b.flip ? b.x0 + b.size - wx : wx - b.x0) * k), cy = Math.floor((wy - b.y0) * k);
    if (cx < 0 || cy < 0 || cx >= cell || cy >= cell) return false;
    const i = b.at + cy * cell + cx;
    return (px[i >> 3] >> (7 - (i & 7)) & 1) === 1;
  }
  // 원이 불투명한 점에 닿는가
  function boxHitsCircle(b, x, y, r) {
    if (x + r < b.x0 || x - r > b.x0 + b.size || y + r < b.y0 || y - r > b.y0 + b.size) return false;
    if (boxSolid(b, x, y)) return true;
    for (let wy = Math.floor(y - r) + 0.5; wy < y + r; wy++) for (let wx = Math.floor(x - r) + 0.5; wx < x + r; wx++)
      if ((wx - x) * (wx - x) + (wy - y) * (wy - y) <= r * r && boxSolid(b, wx, wy)) return true;
    return false;
  }
  // 두 그림의 불투명한 점이 겹치는가
  function boxesTouch(a, b) {
    const x0 = Math.floor(Math.max(a.x0, b.x0)), x1 = Math.min(a.x0 + a.size, b.x0 + b.size), y0 = Math.floor(Math.max(a.y0, b.y0)), y1 = Math.min(a.y0 + a.size, b.y0 + b.size);
    for (let y = y0 + 0.5; y < y1; y++) for (let x = x0 + 0.5; x < x1; x++) if (boxSolid(a, x, y) && boxSolid(b, x, y)) return true;
    return false;
  }
  // 보이는 자리의 원(내 탄 · 말풍선 · 붓)이 적에게 닿는가. 그림이 없는 적은 대신 그리는 동그라미로
  function hitsEnemy(e, x, y, r) {
    const b = enemyBox(e);
    if (b) return boxHitsCircle(b, x, y, r);
    const s = drawSizeOf(e);
    return Math.hypot(e.x - x, e.y - (e.h || 0) - s / 2 - y) < s * 0.42 + r;
  }
  // 땍꾸와 적이 몸으로 닿는가
  function touchesPlayer(e) {
    const b = enemyBox(e), pb = playerBox();
    if (!b && pb) { const z = drawSizeOf(e); return boxHitsCircle(pb, e.x, e.y - (e.h || 0) - z / 2, z * 0.42); } // 도트 판정이 없는 적(나이트봇): 몸 크기의 동그라미
    return b && pb ? boxesTouch(b, pb) : Math.hypot(e.x - player.x, e.y - player.y) < enemyRadius(e) + C.player.hit_radius;
  }
  // 탄이 바닥 위로 떠서 그려지는 높이
  // 점과 탄 가운데의 거리. 통나무는 나는 방향과 직각으로 누운 막대라 가장 가까운 자리까지 잰다
  function bulletGap(b, x, y) {
    if (!b.log) return Math.hypot(x - b.x, y - b.y);
    const n = Math.hypot(b.vx, b.vy) || 1, ux = -b.vy / n, uy = b.vx / n, k = Math.max(-b.log, Math.min(b.log, (x - b.x) * ux + (y - b.y) * uy));
    return Math.hypot(x - b.x - ux * k, y - b.y - uy * k);
  }
  function bulletTouches(pb, b, pad) { // 적 탄이 땍꾸에게 닿는가
    if (!pb) return bulletGap(b, player.x, player.y) < C.player.hit_radius + b.r + pad;
    const n = Math.hypot(b.vx, b.vy) || 1, y = b.y - bulletLift(b);
    for (let k = -b.log; k <= b.log; k += b.r) if (boxHitsCircle(pb, b.x - b.vy / n * k, y + b.vx / n * k, b.r + pad)) return true;
    return false;
  }
  const LOG_HOP = 46; // 통나무가 한 번 튀어 가는 거리
  const bulletLift = b => b.log ? 5 + 12 * Math.abs(Math.sin(b.spin * Math.PI / LOG_HOP)) : b.friendly ? C.player.shot_lift * Math.min(1, b.life / C.player.shot_drop_time) : 4;
  function drawBoxDots(b) { // 판정 표시: 맞는 점을 칠한다
    for (let y = b.y0; y < b.y0 + b.size; y++) for (let x = Math.floor(b.x0); x < b.x0 + b.size; x++) if (boxSolid(b, x + 0.5, y + 0.5)) ctx.fillRect(x, y, 1, 1);
  }
  // 발밑 크기: 벽 · 장애물 · 서로 밀기와 바닥 범위 공격(폭발 · 웅덩이 · 빛)에만 쓴다
  function enemyRadius(e) { return e.def.size * (e.sizeMult || 1) * C.enemy.hit_radius_ratio; }

  function noticePlayer(e) { e.farT = 0; if (!e.alert) { e.alert = true; e.alertT = 0.7; } }
  // lose_range보다 멀어진 채 lose_time초가 지나면 추격을 그만둔다(맞으면 다시 센다). 공격하던 동작은 마치고, 그 자리에서 어슬렁거린다. 보스방 졸개는 그대로 따라온다
  function losePlayer(e, dt) {
    const E = C.enemy, P = e.def.params || {}, far = Math.max(E.lose_range, (P.keep_distance || 0) + 30, (P.notice_range || 0) + 30); // 거리를 두고 쏘는 적은 제 거리보다 조금 더 멀어져야
    if (e.isBoss || room.type === 'boss' || Math.hypot(player.x - e.x, player.y - e.y) <= far) { e.farT = 0; return; }
    e.farT = (e.farT || 0) + dt;
    if (e.farT < E.lose_time || !['move', 'chase', 'drift', 'under'].includes(e.state)) return;
    e.alert = false; e.alertT = 0; e.home = { x: e.x, y: e.y }; e.idle = null; e.idleT = 0.6;
  }
  // 아직 땍꾸를 못 알아챈(또는 놓친) 적: 태어난 자리 둘레를 천천히 걷다 멈추기를 되풀이한다
  function wander(e, dt) {
    if ((e.idleT -= dt) <= 0) {
      const a = Math.random() * Math.PI * 2, r = C.enemy.wander_radius * Math.random();
      e.idle = e.idle ? null : { x: e.home.x + Math.cos(a) * r, y: e.home.y + Math.sin(a) * r };
      e.idleT = 0.8 + Math.random() * 1.4;
    }
    if (!e.idle) return;
    const dx = e.idle.x - e.x, dy = e.idle.y - e.y, d = Math.hypot(dx, dy), step = e.walk * C.enemy.wander_speed * dt;
    if (d <= step) { e.idle = null; return; }
    e.x += dx / d * step; e.y += dy / d * step; e.faceX = dx < 0 ? -1 : 1;
  }
  // 통통 튀는 걸음(def.hop): 이번 프레임에 간 거리를 '뛰는 동안 몰아서, 바닥에서는 0'으로 다시 나눈다(천천히-빠르게-천천히). 평균 속도는 그대로
  function hopStep(e, dt, x0, y0) {
    const H = C.enemy.hop, dx = e.x - x0, dy = e.y - y0;
    if (e.alert && ['windup', 'dash', 'hit', 'rest'].includes(e.state)) { e.hop = 0; e.squash = 1; e.h *= Math.max(0, 1 - dt * 12); return; }
    const next = (e.hop || 0) + dt / H.time, up = e.hop > 0 && e.hop < H.air;
    e.hop = next < 1 ? (dx || dy || e.hop ? next : 0) : dx || dy ? next - 1 : 0; // 멈출 때는 하던 걸음을 마치고 선다
    const u = e.hop / H.air, air = u < 1, k = air ? 2 * Math.pow(Math.sin(Math.PI * u), 2) / H.air : 0;
    if (up && !air) SFX.squish(); else if (!up && air && e.hop > 0) SFX.peel(); // 닿는 순간 · 뛰어오르는 순간
    e.x = x0 + dx * k; e.y = y0 + dy * k;
    e.h = air ? 4 * H.height * u * (1 - u) : 0;
    e.squash = air ? 1 + 0.12 * Math.sin(Math.PI * u) : 1 - 0.22 * Math.sin(Math.PI * (e.hop - H.air) / (1 - H.air)); // 뜨면 길쭉, 닿으면 납작
  }
  let curEnemy = null; // 지금 움직이는 적(쏜 탄 · 몸통 박치기에 이름을 붙인다)
  function enemyName(e) { return e ? (e.name || e.def.name) : null; }
  function updateEnemies(dt) {
    for (const e of enemies) {
      if (e.spawnT > 0) { e.spawnT -= dt; continue; }
      if (e.stunSafe > 0) e.stunSafe -= dt;
      if (e.stunT > 0) { e.stunT -= dt; e.kx = e.ky = 0; if (e.flash > 0) e.flash -= dt; continue; } // 페인트에 굳음
      curEnemy = e;
      const F = e.def.fuse; // 나체: 시간이 지나면 반경을 그리고 터진다
      if (F && !player.dead) { // 터지기 warn초 전부터 점점 빨라지는 초침 소리
        const left = F.time - (e.fuseT || 0);
        if (left > 0 && left <= (e.tickAt ?? F.warn)) { e.tickAt = left - Math.max(0.09, left * 0.2); SFX.fuse(e.tickOdd = !e.tickOdd); }
      }
      if (F && !player.dead && (e.fuseT = (e.fuseT || 0) + dt) >= F.time) { fuseBlast(e); continue; }
      const ex0 = e.x, ey0 = e.y;
      if (e.alertT > 0) e.alertT -= dt;
      if (!e.alert && !player.dead && Math.hypot(player.x - e.x, player.y - e.y) < ((e.def.params && e.def.params.notice_range) || C.enemy.notice_range)) noticePlayer(e); // 다시마처럼 멀리서 알아채는 적도 있다
      if (e.alert) losePlayer(e, dt);
      if (!e.alert) wander(e, dt); else if (!e.def.strike || !strikeStep(e, dt)) AI[e.def.behavior](e, dt);
      if (e.def.hop) hopStep(e, dt, ex0, ey0);
      if (zones.length) { const m = zoneSlow(e.x, e.y); if (m < 1 && e.def.behavior !== 'flyer') { e.x = ex0 + (e.x - ex0) * m; e.y = ey0 + (e.y - ey0) * m; } }
      e.x += e.kx * dt; e.y += e.ky * dt;
      e.kx *= Math.pow(0.001, dt); e.ky *= Math.pow(0.001, dt);
      if (e.isBoss && (!e.shoved || rushing(e) || Math.hypot(e.kx, e.ky) < 8)) { e.kx = e.ky = 0; e.shoved = false; } // 보스는 지우개로만 밀린다
      if (e.maskT > 0) { e.maskT -= dt; e.x = ex0; e.y = ey0; e.kx = e.ky = 0; }
      if (e.flash > 0) e.flash -= dt;
      if (!isFinite(e.x + e.y)) { // 자리가 깨지면 안 보이고 안 맞는 적이 남아 문이 영영 안 열린다: 직전 자리로 되돌린다
        e.x = ex0; e.y = ey0; e.kx = e.ky = 0;
        if (e.def.behavior === 'flyer') { e.state = 'drift'; driftDiagonal(e); }
      }
      const r = enemyRadius(e);
      Object.assign(e, inFloor(e.x, e.y, r));
      if (e.def.behavior !== 'flyer' && !e.isBoss && roomState.obs && roomState.obs.length) { pushOutObstacles(e, Math.max(4, r * 0.8)); Object.assign(e, inFloor(e.x, e.y, r)); }
      // 몸 닿기: 보이는 도트끼리 겹칠 때. 보스가 예고 없이 뛰어다닐 때와 덮칠 때는 몸에 스쳐도 안 다친다(덮치기는 끝에 할퀴는 범위로만 맞고, 끝난 직후 touchSafe 동안은 물러날 틈을 준다)
      const passing = e.isBoss && (bossRuns(e) || (e.act && e.act.pat.type === 'pounce') || e.touchSafe > 0) || (e.bot && !e.dash);
      if (e.touchSafe > 0) e.touchSafe -= dt;
      if (!player.dead && !unhittable(e) && !passing && touchesPlayer(e)) {
        hurtPlayer(e.def.contact_damage, enemyName(e));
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

  const isSlime = e => !!e.def && /^slime_/.test(e.def.id);
  let hitStopT = 0; // 지우개가 맞힌 순간 잠깐 정지한다(한 번 휘두를 때 한 번)
  function eraserImpact(e, force) { // 멀리 밀릴수록 크게: 살짝 친 것 0.3 ~ 끝까지 모아 친 것 1.6
    const pushed = e.isBoss ? force * C.boss.eraser_kb : e.def.speed > 0 || e.bot ? force : 0, u = pushed / (C.enemy.knockback * ERASER.kb * C.press.kb_full);
    SFX.rubber(0.3 + Math.max(0, Math.min(1, u) - 0.5) * 2.6);
    const w = player.swing;
    if (w && !w.stopped) { w.stopped = true; hitStopT = C.press.hit_stop; }
  }
  function hitSound(e, how, kx, ky) { // 지우개 · 슬라임 · 그 밖의 적. 보스는 목소리가 더해진다(data/bosses.js의 hurt)
    const voice = e.isBoss && e.def.hurt, wet = voice ? voice.wet : isSlime(e);
    if (how === 'eraser') { eraserImpact(e, Math.hypot(kx, ky)); } else if (wet) SFX.slimeHit(); else SFX.hit();
    if (voice && voice.who) SFX.bossVoice(voice.who, voice.pitch);
  }
  function damageEnemy(e, base, kx, ky, how) { // how = 'dash': 스페이스바 대시로 친 것, 'eraser': 지우개로 친 것
    if (!e.dead && !e.asleep && shielded(e)) { if (!(e.shieldHit > 0)) { e.shieldHit = 0.2; SFX.shield(); } return; } // 방패가 번쩍이며 막아 낸다
    if (e.dead || unhittable(e) || e.asleep || (e.isBoss && e.invulnT > 0)) return;
    if (e.bot) { // 나이트봇은 지워지지 않는다. 꼬마 봇은 한 번에 사라진다
      e.flash = C.enemy.hit_flash; e.kx += kx; e.ky += ky; hitSound(e, how, kx, ky); tutMark('hit');
      if (e.mini) { e.dead = true; splashes.push({ x: e.x, y: e.y - 8, r: 8, t: 0.18, color: '#3ea6ff' }); }
      return;
    }
    e.hp -= base; noticePlayer(e);
    if (finale && finale.phase === 'ambush') e.hp = Math.max(e.hp, e.maxHp * FIN.ambush.floor); // 첫 판에서는 못 이긴다
    e.flash = C.enemy.hit_flash;
    if (e.isBoss && how === 'eraser') { e.kx = kx * C.boss.eraser_kb; e.ky = ky * C.boss.eraser_kb; e.shoved = true; } // 보스는 다른 적보다 30% 덜 밀린다
    else if (e.isBoss && e.shoved) { /* 밀리는 중에 맞은 탄은 더 밀지 않는다 */ }
    else if (e.def.speed > 0) { e.kx += kx; e.ky += ky; } // 속도 0(나체)은 밀려나지 않는 장애물
    hitSound(e, how, kx, ky); hitFx(e, kx, ky);
    if (e.hp <= 0) { if (!e.isBoss) breakFx(e, kx, ky); killEnemy(e); return; }
    if (e.isBoss) {
      const next = e.def.phases[e.phase + 1];
      if (next && e.hp / e.maxHp <= next.hp_from) {
        e.phase++;
        e.name = next.name || e.def.name;
        e.sizeMult = next.size_mult || 1;
        e.invulnT = C.boss.phase_invuln;
        e.act = null; e.waitT = 0.6;
        clearEnemyBullets();
        SFX.phaseShift();
        showMsg(`${e.name} ${e.phase + 1}페이즈!`, 1.5);
      }
    }
  }
  function clearEnemyBullets(owner) { for (const b of bullets) if (b.active && !b.friendly && (!owner || b.owner === owner)) { b.active = false; splash(b); } }

  // 나체가 터짐: 반경 안이면 다친다. 체력을 절반 넘게 깎아 뒀으면 클리피를 남긴다(골드는 없음)
  function fuseBlast(e) {
    const F = e.def.fuse;
    if (Math.hypot(player.x - e.x, player.y - e.y) < F.radius + C.player.hit_radius) hurtPlayer(F.damage, enemyName(e));
    splashes.push({ x: e.x, y: e.y, r: F.radius * 0.8, t: 0.25, color: '#facc15' }, { x: e.x, y: e.y, r: F.radius * 0.45, t: 0.18, color: '#ef4444' });
    SFX.blast();
    e.dead = true; clearEnemyBullets(e);
    if (e.def.half_clippy && e.hp <= e.maxHp / 2 && run.rng() < C.clippy.sure_chance) dropAt(e.x, e.y, 'clippy', 1);
  }
  function drawFuses() { // 터지기 warn초 전부터: 붉은 반경 위에 진한 원이 차오른다
    for (const e of enemies) {
      const F = e.def.fuse;
      if (!F || e.dead || e.spawnT > 0 || (e.fuseT || 0) < F.time - F.warn) continue;
      const u = Math.min(1, (e.fuseT - (F.time - F.warn)) / F.warn), blink = Math.floor(time * (6 + u * 18)) % 2;
      ctx.save(); ctx.beginPath(); ctx.arc(e.x, e.y, F.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239,68,68,0.16)'; ctx.fill(); ctx.strokeStyle = blink ? '#fecaca' : '#ef4444'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(e.x, e.y, F.radius * u, 0, Math.PI * 2); ctx.fillStyle = 'rgba(239,68,68,0.3)'; ctx.fill();
      ctx.restore();
    }
  }
  function killEnemy(e) {
    e.dead = true;
    if (!e.isBoss) chatEvent(`${enemyName(e)} 지움 → 채팅으로 복귀`, 'kill'); // 보스는 흩어진 뒤에(updateBossOut)
    if (isSlime(e)) SFX.slimeDie(); else SFX.kill();
    const P = e.def.params;
    if (e.def.behavior === 'splitter' && P && P.child) { // 분열: 작은 젤리로 나뉜다
      for (let i = 0; i < P.split_count; i++) {
        const c = spawnEnemy(P.child, { x: e.x + (i - (P.split_count - 1) / 2) * 14, y: e.y });
        c.spawnT = 0.15;
      }
    }
    if (e.def.code_family) run.codes[e.def.code_family] = (run.codes[e.def.code_family] || 0) + 1;
    run.kills[e.def.id] = (run.kills[e.def.id] || 0) + 1;
    if (e.isBoss) {
      run.bossesKilled++;
      startBossOut(e); // 보상은 흩어진 뒤에(scatterRewards)
    } else {
      if (e.cast) dropFinale(e);
      else if (room.type === 'boss') { // 보스 방의 부하: 클리피는 절반쯤, 하트 한 개는 가끔
        if (run.rng() < C.clippy.sure_chance) dropAt(e.x + 10, e.y + 3, 'clippy', 1);
        if (run.rng() < C.drops.boss_add_heart_chance) dropAt(e.x - 8, e.y, 'heart', 1);
      }
      else if (e.def.half_clippy) { if (run.rng() < C.clippy.sure_chance) dropAt(e.x, e.y, 'clippy', 1); } // 나체는 클리피만, 골드는 없음
      else {
        if (run.rng() < C.drops.enemy_bit_chance) dropAt(e.x, e.y, 'bits', C.drops.enemy_bits);
        if (run.rng() < C.clippy.enemy_chance) dropAt(e.x + 10, e.y + 3, 'clippy', 1);
      }
    }
    if (player.tempT <= 0) player.bond = Math.min(C.bond.max, player.bond + bondGain(C.bond.per_kill));
    if (e.isBoss) { // 보스가 쓰러지면 졸개도 함께 사라진다
      for (const o of enemies) if (!o.isBoss) o.dead = true;
      clearEnemyBullets(); clearInk();
    } else clearEnemyBullets(e);
  }

  // ---------- 탄 ----------
  // 날아오는 적 탄 · 먹물 덩이 중 hit(보이는 x, y, 반지름)인 것을 지운다(지우개 · 끌기 마스크)
  function eraseShots(hit, byMask) { // 지운 수를 돌려준다. 통나무는 무거워서 마스크로는 못 지운다
    let n = 0, ink = 0;
    for (const o of bullets) {
      if (!o.active || o.friendly || (byMask && o.log) || !hit(o.x, o.y - bulletLift(o), o.r + 2)) continue;
      o.active = false; n++; splashes.push({ x: o.x, y: o.y, r: 4, t: 0.15, color: '#f5f5f4' });
    }
    for (let j = inkLobs.length - 1; j >= 0; j--) {
      const L = inkLobs[j], k = L.t / L.T, x = L.sx + (L.tx - L.sx) * k, y = L.sy + (L.ty - L.sy) * k;
      if (k > 0 && hit(x, y, 10)) { inkLobs.splice(j, 1); ink++; splashes.push({ x, y, r: 6, t: 0.2, color: '#f5f5f4' }); }
    }
    if (n || ink) SFX.rub();
    return n;
  }
  const GRAZE = 9; // 이만큼 가까이 지나가면 스친 것
  let heartT = 0;
  function updateHeart(dt) { // 체력 1칸이면 두근두근
    if (player.dead || player.hp <= 0 || player.hp > 1) heartT = 0;
    else if ((heartT -= dt) <= 0) { heartT = 0.95; SFX.heart(); }
  }
  function updateBullets(rdt) {
    const slow = worldSlow(), pb = playerBox();
    for (let i = 0; i < POOL_SIZE; i++) {
      const b = bullets[i];
      if (!b.active) continue;
      const dt = b.friendly ? rdt : rdt * slow; // 적 탄만 느려진다
      if (b.doom) { // 마스크 · 대시 · 무적을 모두 뚫는다
        const dx = player.x - b.x, dy = player.y - 12 - b.y, d = Math.hypot(dx, dy) || 1, v = 280;
        if (d < v * rdt + 6) { b.active = false; splash(b); hurtPlayer(b.dmg, b.src, true); continue; }
        b.vx = dx / d * v; b.vy = dy / d * v; b.x += b.vx * rdt; b.y += b.vy * rdt; continue;
      }
      const turn = b.homing + (b.friendly ? b.steady : 0);
      if (turn && !b.stay && (b.friendly || (b.seekT -= dt) > 0)) { // 약한 유도: 가까운 적 쪽(적 탄은 땍꾸 쪽)으로 조금씩 꺾는다
        let best = b.friendly || player.dead ? null : player, bd = 90;
        if (b.friendly) for (const e of enemies) {
          if (e.dead || unhittable(e) || e.spawnT > 0 || b.hits.includes(e)) continue; // 이미 뚫고 지나간 적은 다시 쫓지 않는다
          const dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy);
          if (d < bd && (b.homing || dx * b.vx + dy * b.vy > 0)) { bd = d; best = e; } // 손떨림 보정만으로는 지나친 적 쪽으로 되돌아가지 않는다
        }
        if (best) {
          const sp = Math.hypot(b.vx, b.vy), a0 = Math.atan2(b.vy, b.vx), a1 = Math.atan2(best.y - b.y, best.x - b.x);
          let da = a1 - a0; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
          const a = a0 + Math.max(-turn * dt, Math.min(turn * dt, da));
          b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
        }
      }
      if (b.maple) b.spin += dt;
      if (b.log) { // 구른 거리. 땅에 닿을 때마다 흙먼지가 인다
        const n = Math.floor(b.spin / LOG_HOP); b.spin += Math.hypot(b.vx, b.vy) * dt;
        if (Math.floor(b.spin / LOG_HOP) > n) { const v = Math.hypot(b.vx, b.vy) || 1; for (const k of [-0.8, 0, 0.8]) addCrumbs(b.x - b.vy / v * b.log * k, b.y + b.vx / v * b.log * k, 3, true); SFX.bossLogHop(); }
      }
      if (b.gear) b.spin += (2 + Math.hypot(b.vx, b.vy) * 0.12) * dt; // 빨라질수록 빨리 돈다
      if (b.accWait > 0) b.accWait -= dt;
      else if (b.acc) { const sp = Math.hypot(b.vx, b.vy) || 1, k = Math.min(b.vmax, sp + b.acc * dt) / sp; b.vx *= k; b.vy *= k; }
      b.x += b.vx * dt; b.y += b.vy * dt; if (!b.stay) b.life -= dt;
      if (b.maple && !b.stay && !b.fast) { // 떨어지는 잎: 그네처럼 활 모양으로 좌우로 흔들린다. 가운데서 가장 빠르고 양 끝에서 천천히 멎었다 돌아온다
        const S = C.enemy_bullet.maple[b.maple.size], n = Math.hypot(b.vx, b.vy) || 1, u = Math.min(1, (b.swayT += dt) / (S.time * 0.5)), k = u * u * (3 - 2 * u); // k: 흔들림이 서서히 커진다
        const f = b.swayT / S.time * Math.PI * 2, side = b.maple.dir * S.sway * k * Math.sin(f), ahead = S.sway * 0.25 * k * (Math.cos(2 * f) - 1);
        const ds = (side - b.side) / n, da = (ahead - b.ahead) / n; b.side = side; b.ahead = ahead;
        b.x += b.vx * da - b.vy * ds; b.y += b.vy * da + b.vx * ds;
      }
      if (!b.friendly && (b.range -= Math.hypot(b.vx, b.vy) * dt) <= 0) b.life = Math.min(b.life, C.enemy_bullet.fade_time); // 사거리 끝: 투명해지며 사라진다(drawBullet)
      if (b.bounces > 0 && b.life > 0) { // 벽에 튕긴다
        let hit = false;
        if (b.x < FLOOR.x0 + 2) { b.x = FLOOR.x0 + 2; b.vx = Math.abs(b.vx); hit = true; }
        else if (b.x > FLOOR.x1 - 2) { b.x = FLOOR.x1 - 2; b.vx = -Math.abs(b.vx); hit = true; }
        if (b.y < FLOOR.y0 + 2) { b.y = FLOOR.y0 + 2; b.vy = Math.abs(b.vy); hit = true; }
        else if (b.y > FLOOR.y1 - 2) { b.y = FLOOR.y1 - 2; b.vy = -Math.abs(b.vy); hit = true; }
        if (hit) { b.bounces--; if (!b.friendly) SFX.bossWall(); if (!(b.range <= 0)) b.life = Math.max(b.life, 0.8); splashes.push({ x: b.x, y: b.y, r: 3, t: 0.12, color: '#e0e7ff' }); }
      }
      if (!b.friendly && b.life <= 0) { b.active = false; continue; } // 이미 투명해졌으니 조용히
      if (b.life <= 0 || b.x < FLOOR.x0 - 4 || b.x > FLOOR.x1 + 4 || b.y < FLOOR.y0 - 4 || b.y > FLOOR.y1 + 4) {
        b.active = false; splash(b); continue;
      }
      if (roomState.obs && roomState.obs.length && !b.log && bulletVsObstacles(b)) continue;
      if (b.friendly) {
        for (const e of enemies) {
          if (e.dead || e.spawnT > 0 || unhittable(e) || b.hits.includes(e)) continue;
          if (hitsEnemy(e, b.x, b.y - bulletLift(b), b.r)) {
            const sp = Math.hypot(b.vx, b.vy) || 1;
            damageEnemy(e, b.dmg, b.vx / sp * C.enemy.knockback * b.kb, b.vy / sp * C.enemy.knockback * b.kb, b.tool);
            b.hits.push(e);
            if (b.hits.length > b.pierce) { b.active = false; splash(b); break; }
          }
        }
      } else if (player.guarding && bulletGap(b, player.x, player.y) < C.player.hit_radius + b.r) { guardSlip(); if (tut && tut.guide) tutOnce('phase', 'g' + player.guardNo); // Shift를 한 번 누르는 동안 한 번 // 조작 안내: Shift로 탄을 통과시켰다
      } else if (!player.dead && player.invuln <= 0 && !player.guarding && b.life >= C.enemy_bullet.fade_time) { // 클리핑 마스크 중이거나 탄이 흐려지는 중이면 안 맞는다
        if (bulletTouches(pb, b, 0)) {
          b.active = false;
          hurtPlayer(b.dmg, b.src);
        } else if (b.near < 2 && !b.stay && bulletTouches(pb, b, GRAZE)) {
          // 다가오던 탄이 바로 옆을 스치고 멀어지는 순간 한 번(near: 1 다가옴 · 2 지나감)
          if ((player.x - b.x) * b.vx + (player.y - (pb ? 12 : 0) - b.y + bulletLift(b)) * b.vy > 0) b.near = 1; else if (b.near) { b.near = 2; SFX.graze(); }
        }
      }
    }
    enemies = enemies.filter(e => !e.dead);
  }

  // ---------- 런 진화 선택 창 ----------
  function openEvolutionMenu() {
    const cands = Core.EvolutionResolver.resolve(PARTNER, player.baseForm.id, run.tags);
    if (!cands.length) { afterEvolution(); return; }
    const sel = Math.max(0, cands.findIndex(c => c.available));
    evoMenu = { cands, sel };
    renderEvoMenu();
    evoEl.style.display = 'block';
  }

  function reasonText(r) { return r.missingTags.map(m => `${C.tags[m.tag].label} ${m.have}/${m.need}`).join(', '); }

  function renderEvoMenu() {
    const { cands, sel } = evoMenu;
    const cards = cands.map((c, i) => {
      const m = MON[c.formId];
      const routes = c.free ? '<div class="ok">이번에는 조건 없이 열림</div>' : c.reasons.filter(r => r.ok || !c.available).map(r => {
        const lbl = (PARTNER.route_labels || C.route_labels)[r.route];
        if (r.route === 'normal') return `<div class="ok">${lbl} 루트 — 늘 열림</div>`;
        return r.ok ? `<div class="ok">${lbl} 루트 조건 충족</div>` : `<div class="no">${lbl}: ${reasonText(r)}</div>`;
      }).join('');
      return `<div class="card ${i === sel ? 'sel' : ''} ${c.available ? '' : 'locked'}">
        <div class="name">${m.name}</div>
        <div class="sub">${(PARTNER.stage_labels || C.stage_labels)[m.stage]} · ${m.attacks.shot}</div>
        ${m.style ? `<div class="sub"><b>${m.style}</b></div>` : ''}
        ${routes}
        ${c.available ? '' : '<div class="no">잠김</div>'}
      </div>`;
    }).join('');
    const tags = Object.entries(run.tags).map(([t, n]) => `${C.tags[t].label} ${n}`).join(' · ') || '없음';
    evoEl.innerHTML = `<div class="awaken"><div class="title">각성 기회 — ${player.baseForm.name}</div>
      <div class="cards">${cards}</div>
      <div class="foot">소지 태그: ${tags}<br>← → 고르기 · Enter 또는 Space 각성</div></div>`;
    if (PARTNER.route_labels) evoEl.querySelector('.title').textContent = `각성 · 작업 스타일 고르기 — ${player.baseForm.name}`;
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
      showMsg(`${m.name}(으)로 각성했습니다`, 1.6);
      evoMenu = null;
      evoEl.style.display = 'none';
      afterEvolution();
    }
  }

  function afterEvolution() {
    roomState.pedestal = { item: drawItem() }; // 보스 방 보상
    if (!floor.tutorial && run.floorIndex + 1 >= WORLD.floors.length) { // 마지막 스테이지: 섬네일 대신 마지막 이야기. 스토리 모드를 다 깨기 전에는 다른 모드에서 스페셜로 못 가고 여기서 끝난다
      if (DIFF.story || specialOpen()) startFinale(); else goNextFloor();
    }
    else { roomState.trapdoor = true; roomState.nextOff = true; if (nextStage()) sprite(nextArt()); } // nextOff: 그 자리에 서 있었으면 내려왔다가 다시 올라설 때
  }

  // 택모님의 저녁밥상: 가까이 가면 설명(drawItemCloud), Space로 먹으면 체력이 가득 찬다. 이미 가득하면 두고 간다
  const DINNER = { name: '택모님의 저녁밥상', desc: '따끈한 한 상. 하트를 모두 채움' };
  const nearDinner = () => !player.dead && roomState.pickups.find(it => it.kind === 'dinner' && Math.hypot(player.x - it.x, player.y - it.y) < 30) || null;
  const canEat = () => player.hp < maxHp() && nearDinner();
  function eatDinner(it) { roomState.pickups.splice(roomState.pickups.indexOf(it), 1); player.hp = maxHp(); SFX.good(); flashT = 0.15; setExpr('smile', 1.2); floatText(it.x, it.y - 8, '체력 가득!', '#f87171'); }
  function touchedPedestal() { const ped = roomState.pedestal; const dy = player.y - pedestalY(); return ped && !player.dead && Math.abs(player.x - itemX()) < 18 && dy > -12 && dy < AVATAR_SIZE * 0.8 ? ped : null; } // 그림의 몸 크기만큼
  function pedestalY() { return room.type === 'boss' ? FCY - 14 : FCY; }
  // 다음 단계 섬네일: 보스 방 아래쪽에 다음 스테이지 카드 그림이 놓인다(전에는 구멍). 커서를 올리면 단추 둘, 땍꾸가 올라서면 같은 두 가지를 묻는 창
  const NEXT_SIZE = 56;
  function trapdoorY() { return FCY + 62; }
  const nextStage = () => WORLD.floors[run.floorIndex + 1];
  const nextArt = () => `assets/stage/${run.floorIndex + 2}_card.webp`;
  const nextReady = () => mode === 'run' && !!roomState && roomState.trapdoor && !floor.tutorial && !!nextStage() && !player.dead && !talk && !evoMenu && !choiceMenu && !quitMenu;
  let nextOpen = false; // 커서가 섬네일 위에 있어 단추가 보인다
  function nextBox() { // 화면 자리: 섬네일과 바로 아래 단추 둘
    const S = NEXT_SIZE * VIEW.z, x = Math.round(VIEW.cx + (FCX - cam.x) * VIEW.z - S / 2), y = Math.round(VIEW.cy + (trapdoorY() - cam.y) * VIEW.z - S / 2);
    const btns = [`${nextStage().name} 하러 가기`, '로비로 나가기'], w = Math.max(...btns.map(b => pxWidth(b, true))) + 24, h = 22, bx = Math.round(x + S / 2 - w / 2), by = Math.max(VP.y + 4, Math.min(y + S, VP.y + VP.h - h * 2 - 4));
    return { x, y, S, btns: btns.map((t, i) => ({ t, x: bx, y: by + i * h, w, h })) };
  }
  const inBox = b => mouse.sx >= b.x && mouse.sx < b.x + b.w && mouse.sy >= b.y && mouse.sy < b.y + b.h;
  function nextHit() { // 누른 단추 번호(없으면 -1)
    if (!nextReady() || !nextOpen) return -1;
    return nextBox().btns.findIndex(inBox);
  }
  function updateNextHover() {
    if (!nextReady() || !mouse.on) { nextOpen = false; return; }
    const b = nextBox(), was = nextOpen;
    nextOpen = inBox({ x: b.x, y: b.y, w: b.S, h: b.S }) || (was && b.btns.some(inBox));
    if (nextOpen && !was) SFX.uiMove();
  }
  function chooseNext(i) { // 0 다음 단계 · 1 로비
    choiceMenu = null; nextOpen = false; evoEl.style.display = 'none'; mouse.left = false; frameTaps.clear(); justPressed.move_skill = false;
    SFX.uiSelect();
    if (i === 0) { goNextFloor(); return; }
    run.floorsCleared++; // 이 단계는 깼다. 로비에서는 다음 단계가 골라져 있다
    const next = run.floorIndex + 1;
    endRun('quit'); save.last.floor = next; writeSave(); goHub();
  }
  function updateNextTouch() { // 땍꾸가 섬네일 위로 올라서면 묻는다. 닫은 뒤에는 한 번 내려왔다가 다시
    if (!nextReady()) return;
    const on = Math.abs(player.x - FCX) < NEXT_SIZE * 0.36 && Math.abs(player.y - trapdoorY()) < NEXT_SIZE * 0.36;
    if (!on) { roomState.nextOff = false; return; }
    if (roomState.nextOff) return;
    roomState.nextOff = true; player.vx = player.vy = 0; mouse.left = false;
    choiceMenu = { next: true, sel: 0, wait: 0.25 }; // wait: 걸어오며 누르던 키로 고르지 않게
    evoEl.style.display = 'block'; renderNextMenu(); SFX.uiSelect();
  }
  function renderNextMenu() {
    const pick = 'pointer-events:auto', st = nextStage(), sel = choiceMenu.sel;
    const card = (i, name, sub) => `<div class="card ${i === sel ? 'sel' : ''}" style="${pick}"><div class="name">${name}</div><div class="sub">${sub}</div></div>`;
    evoEl.innerHTML = `<div style="font-size:2em"><div class="title">다음 단계 · ${run.floorIndex + 2}/${WORLD.floors.length} ${st.name}</div>
      <img src="${nextArt()}" alt="" style="width:7em;height:7em;border:0.15em solid #0c0a09;margin-bottom:0.6em">
      <div class="cards">${card(0, `${st.name} 하러 가기`, '장비를 그대로 들고 이어서 그립니다')}${card(1, '로비로 나가기', '이번 판을 마칩니다. 장비는 사라져요')}</div>
      <div class="foot">방향키 고르기 · Enter 또는 클릭 결정 · ESC 닫기</div></div>`;
    evoEl.querySelectorAll('.card').forEach((el, i) => { el.onclick = () => chooseNext(i); });
  }
  function drawNextCard() { // 바닥에 놓인 원고 한 장
    const S = NEXT_SIZE, x = FCX - S / 2, y = trapdoorY() - S / 2, img = sprite(nextArt()), glow = 0.45 + 0.3 * Math.sin(performance.now() / 260);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + 2, y + 3, S, S);
    ctx.fillStyle = `rgba(250,204,21,${nextOpen ? 1 : glow})`; ctx.fillRect(x - 3, y - 3, S + 6, S + 6);
    ctx.fillStyle = '#0c0a09'; ctx.fillRect(x - 1, y - 1, S + 2, S + 2); ctx.fillStyle = '#f5f5f4'; ctx.fillRect(x, y, S, S);
    if (img) { const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true; ctx.drawImage(img, x, y, S, S); ctx.imageSmoothingEnabled = sm; }
  }
  function drawNextMenu() { // 이름표는 늘, 단추는 커서를 올렸을 때
    if (!nextReady()) return;
    const b = nextBox(), name = `다음 ${run.floorIndex + 2} · ${nextStage().name}`, w = pxWidth(name, true) + 12, x = Math.round(b.x + (b.S - w) / 2), y = b.y - 24;
    ctx.fillStyle = PX.line; ctx.fillRect(x, y, w, 16); pxText(name, x + 6, y + 1, PX.white, true);
    if (!nextOpen) return;
    for (const q of b.btns) {
      const on = inBox(q);
      ctx.fillStyle = PX.line; ctx.fillRect(q.x, q.y, q.w, q.h); ctx.fillStyle = on ? PX.selLine : PX.white; ctx.fillRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2);
      pxText(q.t, Math.round(q.x + (q.w - pxWidth(q.t, true)) / 2), q.y + 4, on ? PX.white : PX.ink, true);
    }
  }

  function goNextFloor() {
    run.floorsCleared++;
    if (run.floorIndex + 1 >= WORLD.floors.length) {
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
  const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  // 방 바닥 · 벽은 그라데이션이 여러 겹이라 매 프레임 칠하면 느리다. 화면 배율 크기로 한 번 그려 두고, 방 · 그림 · 배율이 달라지면 다시 그린다
  const roomPic = { cv: document.createElement('canvas'), key: '', th: null };
  function drawRoomPic() {
    const th = floor.theme.tiles, z = VIEW.z, x0 = RX - 2, y0 = RY - WALL_UP - 2, w = RW + 8, h = RH + WALL_UP + 8;
    const rbg = ROOM_ICON[room.type] && sprite(`assets/ui/room_bg_${room.type}.png`); // 작은 방: 지도 아이콘과 같은 그림을 바닥에 꽉 차게
    const art = !rbg && !floor.tutorial && sprite(stageArt(floor.index + 1, room.y));
    const key = [floor.index, room.type, room.y, !!rbg, !!art, x0, y0, w, h, z].join();
    if (roomPic.key !== key || roomPic.th !== th) {
      const main = ctx, cv = roomPic.cv;
      cv.width = w * z; cv.height = h * z; // 크기를 정하면 지워진다
      ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.scale(z, z); ctx.translate(-x0, -y0);
      try { paintRoom(th, rbg, art); } finally { ctx = main; }
      roomPic.key = key; roomPic.th = th;
    }
    ctx.drawImage(roomPic.cv, x0, y0, w, h);
  }
  function paintRoom(th, rbg, art) {
    if (floor.tutorial) { // 연습: 그림도 명암도 없는 회색 바탕에 점선 격자만. 벽은 한 단계 어두운 회색
      ctx.fillStyle = th.wall; ctx.fillRect(RX, RY - WALL_UP, RW, RH + WALL_UP);
      ctx.fillStyle = th.floor[0]; ctx.fillRect(FLOOR.x0, FLOOR.y0, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0);
      const G = 80, D = 4, cx = Math.round(FCX), cy = Math.round(FCY); // 어디쯤인지 보이게 점선 격자(방 가운데를 지난다): G 칸 크기 · D 점선 한 토막
      ctx.fillStyle = th.grid;
      for (let x = cx - Math.floor((cx - FLOOR.x0) / G) * G; x < FLOOR.x1; x += G) if (x > FLOOR.x0) for (let y = cy - D / 2 - Math.ceil((cy - FLOOR.y0) / (D * 2)) * D * 2; y < FLOOR.y1; y += D * 2) { const t = Math.max(y, FLOOR.y0); ctx.fillRect(x, t, 1, Math.min(y + D, FLOOR.y1) - t); }
      for (let y = cy - Math.floor((cy - FLOOR.y0) / G) * G; y < FLOOR.y1; y += G) if (y > FLOOR.y0) for (let x = cx - D / 2 - Math.ceil((cx - FLOOR.x0) / (D * 2)) * D * 2; x < FLOOR.x1; x += D * 2) { const l = Math.max(x, FLOOR.x0); ctx.fillRect(l, y, Math.min(x + D, FLOOR.x1) - l, 1); }
      return;
    }
    // 방 둘레 그림자
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(RX + 3, RY - WALL_UP + 4, RW, RH + WALL_UP);
    // 벽 윗면(위에서 내려다본 두께): 위는 밝고 아래로 갈수록 어둡게
    let gr = ctx.createLinearGradient(0, RY - WALL_UP, 0, RY + RH);
    gr.addColorStop(0, shade(th.wall, 0.18)); gr.addColorStop(1, shade(th.wall, -0.12));
    ctx.fillStyle = gr; ctx.fillRect(RX, RY - WALL_UP, RW, RH + WALL_UP);
    // 바닥
    const fw = FLOOR.x1 - FLOOR.x0, fh = FLOOR.y1 - FLOOR.y0;
    ctx.fillStyle = '#fafaf9'; ctx.fillRect(FLOOR.x0, FLOOR.y0, fw, fh); // 바닥은 흰 종이 한 장(바둑판 무늬 없음)
    // 원고 그림(tools/make_stage_art.py): 방마다 세 장 중 하나, 스테이지가 오를수록 뚜렷하다. 원본은 2배 크기, 작은 방은 가운데만 보인다
    if (rbg && rbg.complete && rbg.naturalWidth) {
      const k = Math.max(fw / rbg.naturalWidth, fh / rbg.naturalHeight), sw = fw / k, sh = fh / k;
      ctx.save(); ctx.globalAlpha = C.stage_art_alpha; ctx.imageSmoothingEnabled = true;
      ctx.drawImage(rbg, (rbg.naturalWidth - sw) / 2, (rbg.naturalHeight - sh) / 2, sw, sh, FLOOR.x0, FLOOR.y0, fw, fh); ctx.restore();
    }
    if (art) {
      ctx.globalAlpha = floor.index < 2 ? 1 : C.stage_art_alpha; // 콘티 · 스케치의 하늘색 밑그림만 그대로, 나머지는 옅게
      ctx.drawImage(art, (art.width - fw * 2) / 2, (art.height - fh * 2) / 2, fw * 2, fh * 2, FLOOR.x0, FLOOR.y0, fw, fh);
      ctx.globalAlpha = 1;
    }
    // 은근한 빛: 왼쪽 위가 밝고 오른쪽 아래가 어둡게, 가장자리는 살짝 어둡게
    gr = ctx.createLinearGradient(FLOOR.x0, FLOOR.y0, FLOOR.x1, FLOOR.y1);
    gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.55, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.10)');
    ctx.fillStyle = gr; ctx.fillRect(FLOOR.x0, FLOOR.y0, fw, fh);
    gr = ctx.createRadialGradient(FCX, FCY, Math.min(fw, fh) * 0.3, FCX, FCY, Math.max(fw, fh) * 0.62);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = gr; ctx.fillRect(FLOOR.x0, FLOOR.y0, fw, fh);
    drawStageTone();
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
  }
  function drawRoom() {
    if (inArena()) { drawArena(); drawPickups(); return; }
    ctx.fillStyle = CSP.desk; // 방 바깥: 클립스튜디오의 캔버스 바깥처럼 패널보다 한 단계 밝은 회색
    ctx.fillRect(0, 0, W, H);
    drawRoomPic();
    if (stageObstacle() === 'conti_wall') for (const o of roomState.obs || []) { ctx.fillStyle = '#0c0a09'; ctx.fillRect(Math.round(o.x - o.w / 2), Math.round(o.y - o.h / 2), Math.round(o.w), Math.round(o.h)); } // 콘티 컷 벽: 바닥에 그은 두꺼운 검은 선(발밑에 깔린다)
    drawDoors(); drawBigDoor();
    // 보물 받침대 / 다음 단계 섬네일
    if (roomState.trapdoor && nextStage()) drawNextCard();
    if (roomState.pedestal || room.type === 'treasure' || room.type === 'secret') drawPedestalBase(itemX(), pedestalY());
    drawCracks();
    if (roomState.shop) for (const sl of roomState.shop) if (!sl.sold) drawShopSlot(sl);
    const ev = roomState.event;
    if (ev && !ev.done) {
      const bob = Math.sin(time * 3) * 1.5, ex = itemX();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(ex - 9, FCY + 4, 18, 4);
      ctx.fillStyle = ev.def.color; ctx.fillRect(ex - 8, FCY - 12 + bob, 16, 16);
      ctx.strokeStyle = '#1d3b33'; ctx.lineWidth = 1; ctx.strokeRect(ex - 7.5, FCY - 11.5 + bob, 15, 15);
      if (Math.floor(time * 3) % 2) { ctx.fillStyle = '#fff'; ctx.fillRect(ex - 1, FCY - 7 + bob, 2, 5); ctx.fillRect(ex - 1, FCY + bob, 2, 2); }
    }
    if (room.type === 'roulette') drawRoulette();
    drawPickups();
  }
  function drawPickups() {
    for (const it of roomState.pickups) {
      if (it.kind === 'dinner') { // 택모님의 저녁밥상
        const y = Math.round(it.y - 12 + Math.sin(time * 4) * 2), g = ctx.createRadialGradient(it.x, y, 2, it.x, y, 26);
        g.addColorStop(0, 'rgba(253,224,71,0.8)'); g.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = g; ctx.fillRect(it.x - 26, y - 26, 52, 52);
        ctx.save(); ctx.translate(Math.round(it.x), y); ctx.scale(2, 2); drawItemIcon('dinner', 0, 0); ctx.restore(); continue;
      }
      if (it.kind === 'heart' && it.amount < 1) { drawHeart(Math.round(it.x) - 7, Math.round(it.y - 6 + Math.sin(time * 4 + it.x)), 2, it.amount); continue; }
      if (it.kind === 'gear') { drawItemGem(it.x, it.y - 4 + Math.sin(time * 4 + it.x), it.item); continue; }
      if (it.kind !== 'heart' && it.kind !== 'key') { drawPickup(it.kind, it.x, it.y - (it.lift || 0), it.item); continue; }
      const z = C.drops.small_scale; // 그림이 작은 하트 · 열쇠만 키운다
      ctx.save(); ctx.translate(Math.round(it.x), Math.round(it.y - (it.lift || 0))); ctx.scale(z, z); drawPickup(it.kind, 0, 0); ctx.restore();
    }
  }

  // 스테이지 명암: 오른쪽 아래로 갈수록 짙어지는 그늘. 방 크기 · 스테이지마다 한 번만 그린다
  const tones = {};
  const TONE = 0.5; // 맵 명암 세기(모든 단계 절반)
  function drawStageTone() {
    const w = Math.round(FLOOR.x1 - FLOOR.x0), h = Math.round(FLOOR.y1 - FLOOR.y0), lv = floor.index, key = [w, h, lv].join();
    if (!tones[key]) {
      const cv = tones[key] = document.createElement('canvas'), c = cv.getContext('2d'), k = stageDepth(), color = C.stage_light.shadow[lv];
      cv.width = w; cv.height = h;
      const g = c.createLinearGradient(0, 0, w, h);
      const a = (0.1 + 0.2 * k) * TONE, lit = C.stage_light.light[lv]; // 빛 색에서 그늘 색으로 서서히
      g.addColorStop(0, rgba(lit, (0.35 + 0.3 * k) * TONE)); g.addColorStop(0.4, rgba(lit, 0)); g.addColorStop(0.42, rgba(color, 0)); g.addColorStop(0.7, rgba(color, a * 0.35)); g.addColorStop(1, rgba(color, a));
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
    ctx.drawImage(tones[key], FLOOR.x0, FLOOR.y0);
  }
  // 스테이지 필터: 캐릭터까지 덮는 빛(왼쪽 위)과 가장자리 그늘. 탄은 가운데에서 또렷해야 해서 가장자리만 어둡다
  function drawStageFilter() {
    if (floor.tutorial) return;
    const lv = floor.index, k = stageDepth(), L = C.stage_light, x = FLOOR.x0, y = FLOOR.y0, w = FLOOR.x1 - x, h = FLOOR.y1 - y, vx = cam.x, vy = cam.y, R = Math.max(VP.w, VP.h) / VIEW.z;
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = (0.18 + 0.42 * k) * TONE;
    let g = ctx.createRadialGradient(vx - R * 0.35, vy - R * 0.4, 0, vx - R * 0.35, vy - R * 0.4, R);
    g.addColorStop(0, L.light[lv]); g.addColorStop(0.3, rgba(L.light[lv], 0.45)); g.addColorStop(0.55, rgba(L.light[lv], 0)); g.addColorStop(0.56, rgba(L.shadow[lv], 0)); g.addColorStop(0.8, rgba(L.shadow[lv], 0.35)); g.addColorStop(1, L.shadow[lv]);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = (0.08 + 0.27 * k) * TONE;
    g = ctx.createRadialGradient(vx, vy, R * 0.28, vx, vy, R * 0.72);
    g.addColorStop(0, rgba(L.shadow[lv], 0)); g.addColorStop(0.5, rgba(L.shadow[lv], 0.22)); g.addColorStop(1, L.shadow[lv]);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    if (lv === 5) drawDream(x, y, w, h); // 후보정: 몽환 연출
    ctx.restore();
  }
  // 후보정 몽환 연출(그림만, 판정 없음): 빛 · 분홍 보케 · 분홍 테두리의 하얀 보케가 저마다 다른 때에 천천히 생겼다 사라진다. 자리는 한 번 사라질 때마다 바뀐다
  const DREAM = [ // n개 · 한 번 주기(초) · 반지름 · 가장 짙을 때 · 색 · 섞는 방식 · 가장자리가 또렷해지는 곳(보케)
    { n: 3, period: 7, r: [50, 90], a: 0.45, color: '#fde68a', mode: 'source-over', core: 0 },
    { n: 11, period: 5.5, r: [5, 17], a: 0.45, color: '#f9a8d4', mode: 'source-over', core: 0.75 },
    { n: 7, period: 6.5, r: [6, 15], a: 0.9, color: '#ffffff', rim: '#f472b6', mode: 'source-over', core: 0.62 } // 하얀 빛 + 분홍 테두리
  ];
  function drawDream(x, y, w, h) {
    const rnd = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    DREAM.forEach((d, k) => {
      ctx.globalCompositeOperation = d.mode;
      for (let i = 0; i < d.n; i++) {
        const t = time / (d.period * (0.8 + 0.4 * rnd(i, k, 1))) + rnd(i, k, 2), turn = Math.floor(t), fade = Math.sin((t - turn) * Math.PI);
        const r = d.r[0] + (d.r[1] - d.r[0]) * rnd(i, turn, k + 3);
        const cx = x + w * rnd(i, turn, k + 4), cy = y + h * rnd(i, turn, k + 5) - (t - turn) * 12; // 살짝 떠오른다
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, rgba(d.color, d.a * fade)); if (d.core) g.addColorStop(d.core, rgba(d.color, d.a * fade));
        if (d.rim) g.addColorStop(0.82, rgba(d.rim, 0.75 * fade));
        g.addColorStop(1, rgba(d.rim || d.color, 0));
        ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    });
    ctx.restore();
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
  // 소재장터 소모품 도트(12칸): 한정판 펜촉 · 노이즈캔슬 헤드셋(마이크) · 타이머(숫자판)
  const GOODS_COLOR = { k: '#1c1917', w: '#fafaf9', g: '#a8a29e', o: '#f97316', y: '#fde047', p: '#f472b6', r: '#dc2626' };
  const GOODS_ART = {
    boost: ['.....kk.....', '....kook....', '....kook....', '...kooyok...', '...kooyok...', '...kkkkkk...', '...kwggwk...', '...kwkkgk...', '....kwgk....', '....kwgk....', '.....kk.....', '.....kk.....'],
    focus: ['...kkkkkk...', '..kppppppk..', '.kpkkkkkkpk.', '.kpk....kpk.', 'kpk......kpk', 'kpk......kpk', 'kkkk....kkkk', 'kwpk....kpwk', 'kwpk....kpwk', 'kppk....kppk', 'kppk....kkk.', '.kk.kkkkkk..'],
    clock: ['....kkkk....', '....krrk....', '.kkkkkkkkkk.', 'kwwwwwwwwwwk', 'kwkkkkkkkkwk', 'kwkyykkyykwk', 'kwkkykkykkwk', 'kwkyykkyykwk', 'kwkkkkkkkkwk', 'kwwwwwwwwwwk', 'kwrrwggwggwk', '.kkkkkkkkkk.']
  };
  function drawPickup(kind, x, y, item) {
    const b = Math.sin(time * 4 + x) * 1;
    if (GOODS_ART[kind]) {
      ctx.drawImage(cachedArt(kind, 12, 12, () => GOODS_ART[kind].forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') { ctx.fillStyle = GOODS_COLOR[c]; ctx.fillRect(i, j, 1, 1); } }))), Math.round(x) - 6, Math.round(y) - 6);
      return;
    }
    if ((kind === 'bits' || kind === 'clippy') && drawItemIcon(kind === 'bits' ? 'coin' : 'clippy', x, y + b)) return;
    if (kind === 'item' && item && drawItemIcon(item, x, y + b - 2)) return;
    if (kind === 'bits' || kind === 'clippy') { // 아이콘 그림이 없을 때
      ctx.fillStyle = kind === 'bits' ? '#facc15' : '#2dd4bf'; ctx.fillRect(Math.round(x) - 2, Math.round(y + b) - 2, 4, 4);
      ctx.fillStyle = '#fef9c3'; ctx.fillRect(Math.round(x) - 1, Math.round(y + b) - 2, 1, 1);
    } else if (kind === 'heart') {
      drawHeart(Math.round(x) - 3, Math.round(y + b) - 3, 1, 1);
    } else if (kind === 'item') {
      drawCup(Math.round(x) - 5, Math.round(y + b) - 8, 1);
    } else if (kind === 'key') {
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(Math.round(x) - 5, Math.round(y + b) - 2, 4, 4);
      ctx.fillRect(Math.round(x) - 1, Math.round(y + b) - 1, 6, 2); ctx.fillRect(Math.round(x) + 3, Math.round(y + b) + 1, 2, 2);
    }
  }
  function drawShopSlot(sl) {
    const x = slotX(sl);
    drawPedestalBase(x, sl.y);
    const py = sl.y - 10 + Math.sin(time * 3 + sl.y) * 1.5;
    if (sl.kind === 'item') drawItemGem(x, py, sl.item);
    else drawPickup(sl.kind === 'heal' ? 'heart' : sl.kind, x, py);
    const can = Core.canPay(wallet(), { [sl.cur]: sl.price });
    const label = sl.cur === 'hp' ? `-${sl.price}HP` : `${sl.price}G`;
    pixelText(label, x, sl.y + 8, can ? (sl.cur === 'hp' ? '#fca5a5' : '#fde68a') : '#6b7280', 1, 'center');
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

  // 점을 많이 찍는 작은 그림은 한 번만 그려 두고 다시 쓴다(draw는 0, 0부터 그린다)
  const artCache = {};
  function cachedArt(key, w, h, draw) {
    if (artCache[key]) return artCache[key];
    const cv = document.createElement('canvas'), main = ctx; cv.width = w; cv.height = h;
    ctx = cv.getContext('2d'); draw(); ctx = main;
    return artCache[key] = cv;
  }
  // 그림자: 납작한 도트 타원(가장자리 계단, 번짐 없음) 두 겹 — 바깥은 옅게, 발 밑 가운데는 진하게
  function drawShadow(x, y, w) {
    const rx = Math.max(3, Math.round(w / 2)), ry = Math.max(1, Math.round(w / 9));
    ctx.drawImage(cachedArt(`shadow${rx}_${ry}`, rx * 2, ry * 2 + 1, () => {
      const ring = (ax, ay) => {
        for (let dy = -ay; dy <= ay; dy++) {
          const hw = Math.round(ax * Math.sqrt(Math.max(0, 1 - (dy / (ay + 0.5)) ** 2)));
          if (hw > 0) ctx.fillRect(rx - hw, ry + dy, hw * 2, 1);
        }
      };
      ctx.fillStyle = 'rgba(28,25,23,0.16)'; ring(rx, ry);
      ctx.fillStyle = 'rgba(28,25,23,0.2)'; ring(Math.max(2, Math.round(rx * 0.62)), Math.max(1, ry - 1));
    }), Math.round(x) - rx, Math.round(y) + 1 - ry);
  }

  // 그림 모양대로 색을 입힌 사본(색마다 한 번만 만든다)
  const HIT_RED = '#ff1f1f'; // 맞은 적이 하얗게 번쩍인 뒤 물드는 색(C.enemy.hit_flash초)
  const tints = new WeakMap();
  function tintSprite(img, color, a = 0.6) { // a = 1이면 그 색 그림자
    let m = tints.get(img); if (!m) tints.set(img, m = {});
    const k = color + a;
    if (!m[k]) {
      const cv = m[k] = document.createElement('canvas'), c = cv.getContext('2d');
      cv.width = img.width; cv.height = img.height;
      c.drawImage(img, 0, 0); c.globalCompositeOperation = 'source-atop'; c.globalAlpha = a; c.fillStyle = color; c.fillRect(0, 0, cv.width, cv.height);
    }
    return m[k];
  }
  // 입체 명암을 입힌 사본: 왼쪽 위에서 빛이 온다 — 오른쪽 아래 가장자리와 아래쪽은 그늘, 왼쪽 위 가장자리는 밝게. 스테이지가 오를수록 겹이 늘고 짙다
  // (파일로 열어도 되게 픽셀을 읽지 않고 겹치기만 쓴다. 뒤집어 그릴 그림은 빛도 뒤집어 둔다)
  const lits = new WeakMap();
  function litSprite(img, sx, sy, cell, h, size, flip) { // 그림판에서 그 칸만 잘라 입힌다(처음 나올 때 한 번)
    const lv = floor.index, k = stageDepth(), u = Math.max(1, Math.round(cell / size)), key = [u, flip ? 1 : 0, sx, sy].join();
    let m = lits.get(img); if (!m || m.lv !== lv) lits.set(img, m = { lv }); // 지난 스테이지 것은 버린다
    if (m[key]) return m[key];
    const make = () => { const cv = document.createElement('canvas'); cv.width = cell; cv.height = h; return [cv, cv.getContext('2d')]; };
    const [out, c] = make(), [cv, r] = make(), [src, sc] = make(), L = C.stage_light, s = flip ? -1 : 1;
    sc.drawImage(img, -sx, -sy); c.drawImage(src, 0, 0);
    const rim = (n, color, a, op) => { // 가장자리에서 안쪽 n점까지 한 점씩 겹쳐 서서히 옅어진다(n < 0이면 오른쪽 아래)
      for (let d = 1; d <= Math.abs(n); d++) { // 그림을 d만큼 밀어 도려내고 남은 띠
        const q = d * u * Math.sign(n);
        r.globalCompositeOperation = 'copy'; r.drawImage(src, 0, 0); r.globalCompositeOperation = 'source-in'; r.fillStyle = color; r.fillRect(0, 0, cv.width, cv.height);
        r.globalCompositeOperation = 'destination-out'; r.drawImage(src, q * s, q);
        c.globalCompositeOperation = op; c.globalAlpha = a / Math.abs(n); c.drawImage(cv, 0, 0);
      }
    };
    rim(-(4 + Math.round(4 * k)), L.shadow[lv], 0.225 + 0.175 * k, 'multiply');
    rim(3 + Math.round(2 * k), '#ffffff', 0.275 + 0.175 * k, 'overlay');
    c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 1;
    // 왼쪽 위 빛 색 → 오른쪽 아래 그늘 색
    const g = c.createLinearGradient(flip ? cell * 0.8 : cell * 0.2, cell * 0.1, flip ? cell * 0.2 : cell * 0.8, cell);
    g.addColorStop(0, rgba(L.light[lv], 0.08 + 0.05 * k)); g.addColorStop(0.45, rgba(L.light[lv], 0)); g.addColorStop(0.5, rgba(L.shadow[lv], 0)); g.addColorStop(1, rgba(L.shadow[lv], 0.1 + 0.09 * k));
    c.fillStyle = g; c.fillRect(0, 0, cell, h);
    return m[key] = out;
  }
  const bossEyes = path => path.replace('.png', '_eyes.png'); // 화난 눈만 있는 시트(tools/make_boss_eyes.py)
  function drawBody(x, footY, size, color, label, opts) {
    let img = sprite(opts.sprite);
    const dress = (sx, sy, cell, h, flip) => { // 명암 · 색을 입힌 칸을 그린다
      let m = opts.lit ? litSprite(img, sx, sy, cell, h, size, flip) : img;
      if (opts.tint) m = tintSprite(m, opts.tint, opts.tintA);
      ctx.drawImage(m, opts.lit ? 0 : sx, opts.lit ? 0 : sy, cell, h, Math.round(x - size / 2), Math.round(cy - size / 2), size, size);
    };
    const cast = (sx, sy, cell, flip) => { // 바닥에 비스듬히 드리우는 그림자(빛은 왼쪽 위)
      if (!opts.lit) return;
      ctx.save(); ctx.globalAlpha *= 0.1 + 0.14 * stageDepth();
      ctx.translate(Math.round(x), Math.round(footY)); ctx.transform(1, 0, -0.55, -0.32, 0, 0); if (flip) ctx.scale(-1, 1);
      ctx.drawImage(tintSprite(img, '#1a1026', 1), sx, sy, cell, cell, -size / 2, -size - (opts.h || 0), size, size);
      ctx.restore();
    };
    const cy = footY - size / 2 - (opts.h || 0);
    // 가로 4칸 움직임 시트(매니저 보스): 0 서기 · 1 걸음 · 2 힘 모으기 · 3 공격. 8칸이면 4~7은 오른쪽으로 달리기
    if (img && opts.anim != null && (img.width === img.height * 4 || img.width === img.height * 8)) {
      const fw = img.height, n = img.width / fw, f = opts.anim < n ? opts.anim : opts.anim % 2;
      cast(f * fw, 0, fw, opts.facing < 0);
      ctx.save();
      if (opts.facing < 0) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      const put = m => ctx.drawImage(m, f * fw, 0, fw, fw, Math.round(x - size / 2), Math.round(cy - size / 2), size, size);
      dress(f * fw, 0, fw, fw, opts.facing < 0);
      let eyes = opts.eyes && sprite(bossEyes(opts.sprite));
      if (eyes) {
        if (opts.tint) eyes = tintSprite(eyes, opts.tint, opts.tintA);
        put(eyes);
        if (!opts.tint) { ctx.globalAlpha *= 0.35 + 0.35 * Math.sin(performance.now() / 140); ctx.globalCompositeOperation = 'lighter'; put(eyes); } // 눈빛이 일렁인다
      }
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
      cast(sf.frame * fw, fy, fw, sf.flip);
      ctx.save();
      if (sf.flip) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.translate(-x, 0); }
      dress(sf.frame * fw, fy, fw, meta ? fw : img.height, sf.flip);
      ctx.restore();
      return;
    }
    const r = size * 0.42;
    ctx.fillStyle = opts.flash ? HIT_RED : color;
    ctx.beginPath(); ctx.arc(Math.round(x), Math.round(cy), r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = size >= 64 ? 3 : 2;
    ctx.strokeStyle = '#1c1917';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(Math.round(x + opts.facing * r * 0.45) - 1, Math.round(cy - r * 0.3) - 1, 3, 3);
    if (label) {
      ctx.font = `bold ${size >= 48 ? 14 : 10}px monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, Math.round(x), Math.round(cy + 2));
    }
  }

  // Shift = 클리핑 마스크: 땍꾸 둘레에 분홍 마스크 칸이 덮이고, 점선 테가 흐른다
  function drawPanelGuard(p, sz) {
    const w = 30, h = 44, x = Math.round(p.x - w / 2), y = Math.round(p.y - sz * 0.45 - h / 2) - 1;
    ctx.fillStyle = 'rgba(236,72,153,0.34)';
    ctx.fillRect(x, y, w, h);
    const step = Math.floor(performance.now() / 120) % 4; // 흐르는 점선(2칸 분홍 · 2칸 흰)
    for (let i = 0; i < w + h; i += 2) {
      ctx.fillStyle = ((i >> 1) + step) % 2 ? '#fafaf9' : '#db2777';
      if (i < w) { ctx.fillRect(x + i, y - 1, 2, 1); ctx.fillRect(x + w - 2 - i, y + h, 2, 1); }
      if (i < h) { ctx.fillRect(x - 1, y + h - 2 - i, 1, 2); ctx.fillRect(x + w, y + i, 1, 2); }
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


  const AVATAR_SIZE = 42; // 땍꾸 그림(84×84 칸)은 단계와 상관없이 이 크기로 그린다(화면 2배라 1:1)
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
  // 머리띠: 먹은 머리띠를 움직이는 땍꾸 머리 위에 그린다. 칸(84×84)마다 미리 재 둔 머리 꼭대기 · 폭(data/avatar_head.js)에 맞춰서 숨쉬기 · 걷기로 오르내려도 붙어 있다
  // 칸 1px = 화면 1px(땍꾸는 42로 그리고 화면 2배). 귀 모양은 머리띠마다, 색은 아이템 색 + 어두운 테두리 + 안쪽 밝은 색
  const EARS = { // 귀 한 쪽: 줄마다 [왼쪽 끝, 폭](밑동 가운데 기준, 위로)
    fox: [[-4, 9], [-4, 8], [-3, 7], [-3, 6], [-2, 5], [-2, 4], [-1, 3], [-1, 2], [0, 1]],
    cat: [[-4, 8], [-3, 7], [-3, 6], [-2, 5], [-2, 4], [-1, 2]],
    rabbit: [[-2, 5], [-3, 6], [-3, 6], [-3, 6], [-3, 6], [-3, 6], [-3, 6], [-3, 6], [-3, 6], [-2, 5], [-2, 4], [-1, 2]],
    bolt: [[-2, 6], [-2, 6], [-2, 6], [-2, 6], [-2, 6], [-1, 5], [-1, 5], [0, 4], [0, 4], [1, 3], [1, 2]]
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
        px(ex + l, y, ww, 1, far ? '#57534e' : kind === 'bolt' && i >= shape.length - 4 ? dark : col); // 번개 귀는 귀 끝이 검다
        if (ww >= 4 && i < shape.length - 2 && kind !== 'bolt') px(ex + l + 1 + (ww >= 6 ? 1 : 0), y, Math.max(1, ww - (ww >= 6 ? 4 : 2)), 1, far ? '#78716c' : inner);
      }
    });
  }
  function setExpr(e, t) { if (player) { player.expr = e; player.exprT = t; } }
  // 몰입 모드: 땍꾸 테두리를 따라 붉은 기운이 일렁이고 불티가 위로 오른다. 끝나기 1.5초 전부터 옅어진다
  function drawAura(p, sz, ghost) {
    const k = ghost * Math.min(1, p.tempT / 1.5), path = PARTNER.avatar || p.form.sprite, beat = Math.sin(time * 9);
    for (const [r, color, a] of [[4 + beat, '#b91c1c', 0.2], [2, '#ff2d2d', 0.5]]) {
      ctx.globalAlpha = a * k;
      for (let i = 0; i < 8; i++) {
        const t = i * Math.PI / 4, up = Math.sin(t) < -0.1 ? 1.6 + 0.5 * Math.sin(time * 13 + i * 2) : 1; // 위쪽은 불길처럼 길게
        drawBody(p.x + Math.cos(t) * r, p.y + Math.sin(t) * r * up, sz, color, '', { sprite: path, tint: color, tintA: 1, facing: p.facing, dir: playerLook(p), h: p.h, row: playerRow(p) });
      }
    }
    for (let i = 0; i < 12; i++) {
      const u = (time * (0.9 + i % 3 * 0.25) + i * 0.37) % 1, s = u < 0.5 ? 2 : 1;
      ctx.globalAlpha = k * (1 - u); ctx.fillStyle = i % 3 ? '#ef4444' : '#fca5a5';
      ctx.fillRect(Math.round(p.x + (i * 7 % 12 - 5.5) * 2.6 + Math.sin(time * 6 + i) * 2), Math.round(p.y - (p.h || 0) - 4 - u * sz * 1.15), s, s + 1);
    }
  }
  function drawPlayer() {
    const p = player, f = p.form, sz = PARTNER.avatar ? AVATAR_SIZE : f.size;
    if (p.dead) return;
    // 무적 시간: 캐릭터를 지웠다 그렸다 하면 깜빡거려 보여서, 반투명으로만 표시한다
    const ghost = p.invuln > (p.safeT > 0 ? p.safeT : 0) ? 0.55 + 0.15 * Math.sin(time * 18) : 1;
    ctx.globalAlpha = ghost;
    drawShadow(p.x, p.y, sz * 0.56 * (1 - Math.min(0.45, (p.h || 0) / 30))); // 뜨면 그림자가 작아진다
    if (p.tempT > 0) { drawAura(p, sz, ghost); ctx.globalAlpha = ghost; }
    if (p.dashT > 0) {
      ctx.globalAlpha = 0.35 * ghost;
      if (run.mods.headband !== 'bolt') for (let i = 1; i <= 2; i++) drawBody(p.x - p.dashDir.x * i * 8, p.y - p.dashDir.y * i * 8, sz, f.color, '', { sprite: PARTNER.avatar || f.sprite, facing: p.facing, dir: playerLook(p), row: playerRow(p) });
      ctx.globalAlpha = ghost;
    }
    if (p.safeT > 0) { // 태클 뒤 무적: 약한 붉은 테두리(빨간 실루엣을 네 방향으로 1칸 밀어 뒤에 깐다)
      ctx.globalAlpha = 0.5 * ghost;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) drawBody(p.x + ox, p.y + oy, sz, f.color, '', { sprite: PARTNER.avatar || f.sprite, facing: p.facing, dir: playerLook(p), h: p.h, row: playerRow(p), tint: '#ef4444', tintA: 1 });
      ctx.globalAlpha = ghost;
    }
    drawCharge(p);
    if (p.swing && p.swing.dir.y < -0.3) drawSwing(p); // 위로 휘두르면 몸 뒤에
    // 주인공 그림(avatar)이 있으면 형태가 바뀌어도 그 그림으로 그린다(크기만 단계를 따름)
    drawBody(p.x, p.y, sz, f.color, String(f.stage), { sprite: PARTNER.avatar || f.sprite, facing: p.facing, dir: playerLook(p), h: p.h, row: playerRow(p), lit: true });
    drawHeadband(p, sz);
    if (p.swing && p.swing.dir.y >= -0.3) drawSwing(p);
    if (p.guarding) drawPanelGuard(p, sz);
    if (p.shoutT > 0) { // 외치기 직전: 입 앞에 삐침 세 줄
      const d = p.shoutDir, hx = Math.round(p.x + d.x * 9), hy = Math.round(p.y - 22 + d.y * 4);
      ctx.fillStyle = '#111'; ctx.fillRect(hx - 4, hy - 4, 1, 3); ctx.fillRect(hx, hy - 6, 1, 3); ctx.fillRect(hx + 4, hy - 4, 1, 3);
    }
    if (p.vapeT > C.vape.time - 0.9) drawVapePen(p);
    if (sipT > 0) drawCup(Math.round(p.x + 8), Math.round(p.y - 26 - (0.5 - sipT) * 6), 1);
    if (p.guardHp != null && p.guardHp < C.guard.time) { // 클리핑 마스크 게이지(고치는 중이면 빨강)
      const gx = Math.round(p.x) - 11, gy = Math.round(p.y) + 3;
      ctx.fillStyle = '#0f172a'; ctx.fillRect(gx, gy, 22, 4);
      ctx.fillStyle = p.guardBreak ? '#ef4444' : '#f472b6'; ctx.fillRect(gx + 1, gy + 1, Math.round(20 * p.guardHp / C.guard.time), 2);
    }
    ctx.globalAlpha = 1;
  }

  // 지금 그려지는 방향 · 칸(그리기와 맞는 범위가 같이 쓴다)
  function enemyPose(e) {
    const A = e.act, stun = e.stunT > 0;
    const warn = e.state === 'windup' || e.state === 'telegraph' || (e.state === 'tele' && !e.isBoss) || (A && (A.stage === 'tele' || A.pat.type === 'slam'));
    const S = e.def.strike, turn = S && S.type === 'spin' && e.state === 'hit'; // 한 바퀴 도는 동안 좌우로 뒤집힌다
    if (e.isBoss && e.phase > 0 && e.def.phases[e.phase].side_view) { // 금발 차세인: 0~3 정면, 4~7 옆모습. 옆으로 갈 때만 옆모습(돌진하면 돌진하는 쪽, 아니면 다가가는 땍꾸 쪽)
      const c = A && A.pat.type === 'charge', dx = c ? A.dx : player.x - e.x, dy = c ? A.dy : player.y - e.y;
      e.side = Math.abs(dx) > Math.abs(dy) * (e.side ? 0.8 : 1.2); // 대각선에서 깜빡이지 않게 여유를 둔다
      return { warn, facing: stun ? e.stunFace : dx < 0 ? -1 : 1, anim: (stun ? 0 : warn ? 2 : A ? 3 : Math.floor(wtime * 3) % 2) + (e.side ? 4 : 0) };
    }
    return { warn, facing: stun ? e.stunFace : turn ? (Math.floor(e.t / S.time * 4) % 2 ? 1 : -1) : S && (e.state === 'windup' || e.state === 'hit') ? (Math.cos(e.aim) < 0 ? -1 : 1) : !e.alert || bossRuns(e) || (A && (A.pat.type === 'pounce' || (A.pat.type === 'ink_stream' && A.stage === 'go'))) ? e.faceX || 1 : player.x < e.x ? -1 : 1,
      anim: e.isBoss ? (stun ? 0 : warn ? 2 : bossRuns(e) ? 4 + Math.floor(wtime * 14) % 4 : A ? 3 : Math.floor(wtime * 3) % 2) : null };
  }
  function drawEnemy(e) {
    const def = e.def, size = def.size * (e.sizeMult || 1);
    const drawSize = drawSizeOf(e);
    if (e.spawnT > 0 && !e.asleep) { // 나올 자리: 붉은 X 위에 검은 실루엣이 깜빡이다(나오기 직전엔 빠르게) 나타난다
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(e.x - 5, e.y - 5); ctx.lineTo(e.x + 5, e.y + 5);
      ctx.moveTo(e.x + 5, e.y - 5); ctx.lineTo(e.x - 5, e.y + 5); ctx.stroke();
      if (Math.floor(e.spawnT * (e.spawnT < 0.6 ? 16 : 7)) % 2) {
        ctx.globalAlpha = e.spawnT < 0.6 ? 0.85 : 0.55;
        drawBody(e.x, e.y, drawSize, '#111111', '', { sprite: def.sprite, tint: '#111111', tintA: 1, facing: 1, h: 0, anim: e.isBoss ? 0 : null });
        ctx.globalAlpha = 1;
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
    drawShadow(e.x, e.y, drawSize * (def.behavior === 'flyer' ? 0.5 : 0.7) * (def.hop ? 1 - e.h / 40 : 1));
    if (rushing(e)) { // 톱니바퀴로 바뀐 가량: 빠를수록 뒤로 긴 잔상
      const R = Math.round(drawSize * 0.46), im = bigGearImg(R, Math.floor(A.spin) % 4), n = A.v ? Math.min(4, Math.floor(A.v / 90)) : 0, s = A.stage === 'tele' ? Math.round(Math.sin(time * 60) * (1 - A.t / A.pat.telegraph)) : 0;
      const z = A.stage === 'tele' ? easeBack(Math.min(1, (A.pat.telegraph - A.t) / 0.25)) : 1, W = Math.max(2, Math.round((R * 2 + 5) * z)), gx = e.x - A.dx * (A.back || 0), gy = e.y - drawSize / 2 - A.dy * (A.back || 0), gap = 8 + (A.v || 0) * 0.025;
      for (let i = n; i >= 0; i--) { ctx.globalAlpha = i ? 0.4 - i * 0.08 : 1; ctx.drawImage(im, Math.round(gx - A.dx * i * gap - W / 2) + s, Math.round(gy - A.dy * i * gap - W / 2), W, W); }
      ctx.globalAlpha = 1;
      drawShield(e, gx, gy, drawSize);
      return;
    }
    const { warn, facing, anim } = enemyPose(e);
    const invul = e.isBoss && e.invulnT > 0;
    const look = bossLook(e), morph = invul && look !== def.sprite ? 1 - e.invulnT / C.boss.phase_invuln : -1; // 변신: 단풍잎이 감싸며 하얗게 빛나다가 새 모습으로
    if (morph >= 0) ctx.globalAlpha = 1; else if (invul) ctx.globalAlpha = 0.5 + 0.3 * Math.sin(time * 30); else if (e.bench) ctx.globalAlpha = 0.45; // 줄 서서 기다리는 보스
    else if (def.phantom) ctx.globalAlpha = def.phantom + (1 - def.phantom) * solidity(e);
    const jolt = Math.max(0, e.flash) / C.enemy.hit_flash, sq = (def.hop && e.squash || 1) * (1 - (0.08 + 0.1 * stageDepth()) * jolt); // 맞는 순간 납작하게 눌렸다 돌아온다
    if (sq !== 1) { ctx.save(); ctx.translate(e.x, e.y); ctx.scale(2 - sq, sq); ctx.translate(-e.x, -e.y); }
    drawBody(e.x, e.y, drawSize, stun ? e.stunColor : warn && Math.floor(time * 20) % 2 ? '#fca5a5' : def.color,
      e.isBoss ? 'B' : def.behavior[0].toUpperCase(),
      { sprite: morph >= 0 && morph < 0.5 ? def.sprite : look, lit: true, tint: morph > 0.15 && morph < 0.7 ? (morph > 0.4 && morph < 0.6 || Math.floor(time * 16) % 2 ? '#ffffff' : null) : e.flash > 0 ? (jolt > 0.6 ? '#ffffff' : HIT_RED) : stun && e.stunT > 0.4 || stun && Math.floor(time * 16) % 2 ? e.stunColor : null, facing, flash: e.flash > 0, h: e.h, anim, eyes: e.isBoss && e.phase > 0 && look === def.sprite }); // 페이즈가 넘어가면 눈이 붉게 화난다
    if (sq !== 1) ctx.restore();
    if (morph >= 0) for (let i = 0; i < 12; i++) { // 잎이 모여들었다가 변신하는 순간 흩어진다
      const r = morph < 0.5 ? 70 - 96 * morph : 22 + (morph - 0.5) * 150, a = i * Math.PI / 6 + morph * 9;
      ctx.globalAlpha = morph < 0.5 ? Math.min(1, morph * 6) : Math.max(0, 1 - (morph - 0.5) * 2);
      ctx.drawImage(leafImg(i % 3 === 0), Math.round(e.x + Math.cos(a) * r) - 6, Math.round(e.y - drawSize * 0.45 + Math.sin(a) * r * 0.75) - 6);
    }
    ctx.globalAlpha = 1;
    if (e.shieldK > 0) drawShield(e, e.x, e.y - e.h - drawSize / 2, drawSize);
    const top = e.y - drawSize - e.h - 4;
    if (stun) { // 남은 정지 시간
      const full = e.isBoss ? C.lob.boss_stun : C.lob.stun;
      ctx.fillStyle = '#1c1917'; ctx.fillRect(Math.round(e.x) - 10, Math.round(top) + 6, 20, 4);
      ctx.fillStyle = e.stunColor; ctx.fillRect(Math.round(e.x) - 9, Math.round(top) + 7, Math.round(18 * e.stunT / full), 2);
    }
    if (e.alertT > 0) { // 땍꾸를 알아챘다: 느낌표
      const x = Math.round(e.x + drawSize * 0.35), y = Math.round(top + 4);
      ctx.fillStyle = '#1c1917'; ctx.fillRect(x - 1, y - 1, 5, 12); ctx.fillStyle = '#ef4444'; ctx.fillRect(x, y, 3, 6); ctx.fillRect(x, y + 8, 3, 2);
    }
    if (!e.isBoss && !e.bot) { // 체력: 발밑의 회색 바(보스는 화면 위쪽 바)
      const bw = Math.max(14, Math.min(26, Math.round(drawSize * 0.75))), bx = Math.round(e.x - bw / 2), by = Math.round(e.y) + 4;
      ctx.fillStyle = '#1c1917'; ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = '#b6bac1'; ctx.fillRect(bx, by, Math.ceil(bw * Math.max(0, e.hp) / e.maxHp), 2);
    }
    if (e.state === 'telegraph') {
      ctx.strokeStyle = 'rgba(239,68,68,0.8)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(e.tx, e.ty, 6, 0, Math.PI * 2); ctx.stroke();
    }
    if (A && A.pat.type === 'shock') {
      const s = A.safe, R = A.pat.safe_radius, roar = A.stage === 'roar', k = roar ? 1 : 1 - Math.max(0, A.t) / A.pat.telegraph, my = roarY(e);
      ctx.save(); ctx.beginPath(); ctx.rect(FLOOR.x0, FLOOR.y0, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0); ctx.moveTo(s.x + R, s.y); ctx.arc(s.x, s.y, R, 0, Math.PI * 2, true);
      ctx.clip('evenodd'); // 노란 바닥과 물결은 안전한 원 안으로 들어오지 않는다
      ctx.fillStyle = `rgba(250,204,21,${(0.22 + 0.3 * k + 0.05 * Math.sin(time * 20)) * (roar ? Math.max(0, A.t / A.pat.roar) : 1)})`; ctx.fillRect(FLOOR.x0, FLOOR.y0, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0);
      if (roar) for (let i = 0; i < 5; i++) { // 입에서 퍼지는 소리 물결. 맨 앞 줄이 지나갈 때 맞는다
        const r = A.wave - i * 26; if (r <= 0) continue;
        ctx.strokeStyle = i % 2 ? '#fde047' : '#ca8a04'; ctx.lineWidth = 6 - i; ctx.beginPath(); ctx.arc(e.x, my, r, 0, Math.PI * 2); ctx.stroke();
      } else for (let i = 0; i < 3; i++) { // 힘 모으기: 원이 입으로 빨려 든다
        const u = (A.t * 1.2 + i / 3) % 1;
        ctx.strokeStyle = `rgba(161,98,7,${0.7 * (1 - u)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, my, 12 + u * 60, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(34,197,94,0.3)'; ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#16a34a'; ctx.lineWidth = 3; ctx.stroke();
      outlineText('안전', Math.round(s.x - pxWidth('안전', true) / 2), Math.round(s.y - PXF.line / 2), '#86efac');
      if (roar) { // 외침 글자: 머리 위(자리가 없으면 발밑)
        const w = '크아아아!', tw = pxWidth(w, true) * 2, tx = Math.round(Math.max(FLOOR.x0 + 4, Math.min(FLOOR.x1 - tw - 4, e.x - tw / 2)) + Math.sin(time * 70) * 2);
        const up = e.y - drawSize - PXF.line * 2 - 10, ty = Math.round(up > FLOOR.y0 ? up : e.y + 10);
        for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) pxText(w, tx + dx, ty + dy, PX.line, true, 2);
        pxText(w, tx, ty, '#fde047', true, 2);
      }
    }
    if (A && A.pat.type === 'rewind') {
      ctx.strokeStyle = `rgba(103,232,249,${0.5 + 0.5 * Math.sin(time * 20)})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(e.x, e.y - size / 2, size * (0.7 + A.t), 0, Math.PI * 2); ctx.stroke();
    }
  }
  function drawSlamRing(e) { // 내려찍을 자리. 보스가 문으로 들어가며 홀쭉해져도 원은 그대로여야 해서 따로 그린다
    const A = e.act; if (!A || A.pat.type !== 'slam') return;
    ctx.strokeStyle = `rgba(239,68,68,${0.5 + 0.5 * Math.sin(time * 25)})`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(A.x, A.y, A.pat.radius, A.pat.radius * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(239,68,68,0.15)'; ctx.fill();
  }

  // 단풍잎 탄(도트 11칸 + 어두운 테). 네 방향으로만 돌려 도트가 뭉개지지 않는다
  const LEAF = ['.....R.....', '....RRR....', '.R..RyR..R.', '.RR.RyR.RR.', 'RRRRRyRRRRR', '.RRyRyRyRR.', '..RRyyyRR..', '.RRRRyRRRR.', '...R.y.R...', '.....y.....', '.....y.....'];
  // 큰 단풍잎(17칸): 왼쪽 절반과 가운데 줄만 적고 뒤집어 붙인다
  const LEAF_BIG = ['........R', '.......RR', '.......RR', '..R...RRy', '..RR..RRy', '..RRR.RRy', 'RRRRRRRRy', '.RRRyRRRy', '.RRRRyRRy', '..RRRRyRy', 'RRRRRRRyy', '.RRyyyyyy', '..RRRRRRy', '....RR..y', '........y', '........y', '........y']
    .map(r => r + [...r].slice(0, 8).reverse().join(''));
  const leafArt = {};
  function leafImg(big) {
    const key = big ? 'big' : 'small', L = big ? LEAF_BIG : LEAF;
    if (leafArt[key]) return leafArt[key];
    const cv = leafArt[key] = document.createElement('canvas'); cv.width = cv.height = L.length + 2;
    const g = cv.getContext('2d'), each = f => L.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') f(x + 1, y + 1, c); }));
    g.fillStyle = '#5f1414'; each((x, y) => { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); });
    each((x, y, c) => { g.fillStyle = c === 'y' ? '#fbbf24' : '#e5481d'; g.fillRect(x, y, 1, 1); });
    return cv;
  }
  // 톱니바퀴 탄(가량): 톱니 여섯 개 도트. 반 칸 돌린 그림까지 두 장을 번갈아 그려 구르는 것처럼 보인다
  let gearArt = null;
  function gearImg(i) {
    if (!gearArt) gearArt = [0, 1].map(f => {
      const c = document.createElement('canvas'); c.width = c.height = 15;
      const g = c.getContext('2d'), px = [];
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
        const r = Math.hypot(x, y); if (r >= 1.5 && (r < 4.3 || (r < 6.2 && Math.cos(6 * Math.atan2(y, x) + f * Math.PI) > 0.15))) px.push([x + 7, y + 7]);
      }
      g.fillStyle = '#1e293b'; g.fillRect(5, 5, 5, 5); for (const [x, y] of px) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
      for (const [x, y] of px) { g.fillStyle = x + y < 12 ? '#f1f5f9' : x + y > 17 ? '#64748b' : '#a3aebd'; g.fillRect(x, y, 1, 1); }
      return c;
    });
    return gearArt[i];
  }
  // 도트 그림: 점마다 색을 정하는 함수(없으면 null)로 찍고 어두운 테를 두른다
  function dotArt(half, edge, colorAt) {
    const c = document.createElement('canvas'), S = half * 2 + 1, g = c.getContext('2d'), px = [];
    c.width = c.height = S;
    for (let y = 1 - half; y < half; y++) for (let x = 1 - half; x < half; x++) { const v = colorAt(x, y); if (v) px.push([x + half, y + half, v]); }
    g.fillStyle = edge; for (const [x, y] of px) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); }
    for (const [x, y, v] of px) { g.fillStyle = v; g.fillRect(x, y, 1, 1); }
    return c;
  }
  // 단풍잎 탄(차세인): 붉은색과 주황색이 섞인 다홍색. 크기 셋 · 32방향을 따로 찍어 기울여도 도트가 뭉개지지 않는다
  const maples = {};
  function mapleImg(size, angle) {
    const f = (Math.round(angle * 16 / Math.PI) % 32 + 32) % 32, key = size + '_' + f;
    if (maples[key]) return maples[key];
    const L = size ? LEAF_BIG : LEAF, k = [0.85, 0.8, 1.2][size], m = (L.length - 1) / 2, a = f * Math.PI / 16;
    return maples[key] = dotArt(Math.ceil(m * k * 1.42) + 2, '#6b1408', (x, y) => {
      const u = Math.round((x * Math.cos(a) + y * Math.sin(a)) / k + m), v = Math.round((-x * Math.sin(a) + y * Math.cos(a)) / k + m), c = (L[v] || '')[u];
      return !c || c === '.' ? null : c === 'y' ? '#ffa24a' : u + v < m * 1.8 ? '#ff6a2b' : '#ee3a18';
    });
  }
  // 스패너 탄(가량): 한쪽은 벌어진 입, 한쪽은 둥근 고리. 벌어진 입이 날아가는 쪽을 본다. 32방향을 따로 찍어 도트가 뭉개지지 않는다
  const spanners = [];
  function spannerImg(f) {
    return spanners[f] || (spanners[f] = dotArt(10, '#172554', (x, y) => {
      const a = f * Math.PI / 16, u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a), jaw = Math.hypot(u - 5, v), ring = Math.hypot(u + 5.5, v);
      const on = (jaw < 4.2 && !(u > 4.4 && Math.abs(v) < 1.5)) || (ring < 3.3 && ring > 1.2) || (Math.abs(v) < 1.6 && u > -3.5 && u < 3);
      return on ? (v < -0.5 ? '#93c5fd' : v > 1 ? '#1d4ed8' : '#3b82f6') : null;
    }));
  }
  // 글자 탄(비디피아): 연두색 대문자 N. 읽히도록 늘 똑바로 선다
  let letterArt = null;
  const letterImg = () => letterArt || (letterArt = dotArt(7, '#1a2e05', (x, y) => Math.abs(x) <= 4 && Math.abs(y) <= 5 && (Math.abs(x) >= 3 || Math.abs(x - y * 0.6) < 1.3) ? (y < -2 ? '#d9f99d' : y > 2 ? '#84cc16' : '#a3e635') : null));
  // 나무 가지 탄(목버드): 갈색 가지에 잔가지 둘. 날아가는 쪽을 본다(32방향)
  const twigs = [], logs = {}, dir32 = b => (Math.round(Math.atan2(b.vy, b.vx) * 16 / Math.PI) + 32) % 32;
  function twigImg(f) {
    return twigs[f] || (twigs[f] = dotArt(10, '#3b2208', (x, y) => {
      const a = f * Math.PI / 16, u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a);
      const on = (Math.abs(u) < 8 && Math.abs(v) < 1.1) || (u > 0 && u < 5 && Math.abs(v + u * 0.9) < 0.9) || (u > -4 && u < 0 && Math.abs(v - (u + 4)) < 0.9);
      return on ? (u > 5 ? '#c68a4a' : v < 0 ? '#a8713a' : '#8b5a2b') : null;
    }));
  }
  // 통나무(목버드): 나는 방향과 직각으로 누워 넓은 면으로 밀고 온다. half: 가운데에서 끝까지, r: 굵기의 반
  function logImg(half, r, f, roll) { // roll 0~9: 구르며 나무껍질 줄이 앞으로 넘어간다
    const key = [half, r, f, roll].join('_');
    return logs[key] || (logs[key] = dotArt(half + r + 3, '#2a1606', (x, y) => {
      const a = f * Math.PI / 16, u = x * Math.cos(a) + y * Math.sin(a), v = -x * Math.sin(a) + y * Math.cos(a), L = half + 2;
      if (Math.abs(v) > L || Math.abs(u) > r + 0.5) return null;
      if (Math.abs(v) > L - 4) return Math.abs(u) < 1.5 || Math.abs(u) > r - 1.5 ? '#b07a3e' : '#e2b678'; // 양 끝의 나이테
      const turn = (Math.asin(Math.max(-1, Math.min(1, u / (r + 0.5)))) / (Math.PI * 2 / 3) - roll / 10 + 4) % 1, row = turn < 0.5 ? 0 : 1; // 껍질 두 줄이 120도마다 되풀이된다
      const groove = Math.abs(turn - row * 0.5 - 0.25) < 0.13 && ((v + row * 9 + 900) % 17) < 11;
      return groove ? '#4a2a10' : u > r * 0.4 ? '#a8713a' : u < -r * 0.5 ? '#6b3f1a' : '#8b5a2b';
    }));
  }
  // 무적 방패(가량): 몸 앞에 뜨는 반투명한 파란 방패. 맞으면 하얗게 번쩍인다
  const shields = {};
  function shieldImg(R, hit) {
    const key = R + (hit ? 'h' : '');
    if (shields[key]) return shields[key];
    const c = shields[key] = document.createElement('canvas'), g = c.getContext('2d'), half = y => y < -0.8 ? 0.62 + (y + 1) * 1.1 : y < 0.1 ? 0.84 : 0.84 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 0.1) / 0.9, 2)));
    c.width = c.height = R * 2 + 1;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const d = Math.min(half(y / R) * R - Math.abs(x), y + R, half(Math.min(1, (y + 2) / R)) * R - Math.abs(x)); // 테까지 남은 거리
      if (d < 0) continue;
      const shine = Math.abs(x + y * 0.6 + R * 0.35) < R * 0.13;
      g.fillStyle = d < 2 ? (hit ? '#ffffff' : '#1d4ed8') : d < 4 ? (hit ? '#ffffff' : '#bfdbfe') : hit ? 'rgba(219,234,254,0.75)' : shine ? 'rgba(219,234,254,0.6)' : x < 0 ? 'rgba(96,165,250,0.45)' : 'rgba(37,99,235,0.45)';
      g.fillRect(x + R, y + R, 1, 1);
    }
    return c;
  }
  function drawShield(e, x, y, size) {
    const k = e.shieldK || 0; if (k <= 0) return;
    const im = shieldImg(Math.round(size * 0.6), e.shieldHit > 0.1), W = Math.max(2, Math.round(im.width * easeBack(k) * (1 + 0.03 * Math.sin(wtime * 7))));
    ctx.globalAlpha = k * 0.9; ctx.drawImage(im, Math.round(x - W / 2), Math.round(y - W / 2), W, W); ctx.globalAlpha = 1;
  }
  // 가량이 바뀌는 큰 톱니바퀴(톱니 여덟, 반지름 R): 톱니 한 칸을 네 장으로 나눠 돌린다. 무적이라는 표시로 회색
  const bigGears = {};
  function bigGearImg(R, f) {
    const key = R + '_' + f;
    if (bigGears[key]) return bigGears[key];
    const c = bigGears[key] = document.createElement('canvas'), S = R * 2 + 5, g = c.getContext('2d'), px = [], O = R + 2, turn = f * Math.PI / 16;
    c.width = c.height = S;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
      const r = Math.hypot(x, y), a = Math.atan2(y, x) - turn;
      const spoke = Math.abs(Math.sin(2 * a)) * r < R * 0.24; // 살 네 개
      if (r < R * 0.17 || (r > R * 0.36 && r < R * 0.56 && !spoke)) continue; // 가운데 구멍 · 살 사이 창
      if (r < R * 0.8 || (r <= R && Math.cos(8 * a) > 0.05)) px.push([x, y, r]);
    }
    g.fillStyle = '#1f2329'; for (const [x, y] of px) { g.fillRect(O + x - 1, O + y, 3, 1); g.fillRect(O + x, O + y - 1, 1, 3); }
    for (const [x, y, r] of px) { const l = (x + y) / R, rim = r > R * 0.7 && r < R * 0.76; g.fillStyle = rim ? '#5b6169' : l < -0.5 ? '#e5e7eb' : l > 0.55 ? '#7c828b' : '#a6abb3'; g.fillRect(O + x, O + y, 1, 1); }
    return c;
  }
  function drawBullet(b) {
    const P = C.player;
    const lift = bulletLift(b);
    if (b.friendly) { // 땍꾸의 펜: 먹선 꼬리가 달린 펜촉
      const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, L = 6 + b.r;
      const x = b.x, y = b.y - lift;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineCap = 'round';
      ctx.strokeStyle = b.bonus ? 'rgba(245,158,11,0.45)' : 'rgba(17,24,39,0.28)'; ctx.lineWidth = b.r * (b.bonus ? 2.4 : 1.7); // 보너스 탄은 금색
      ctx.beginPath(); ctx.moveTo(x - ux * L * 1.9, y - uy * L * 1.9); ctx.lineTo(x, y); ctx.stroke();
      ctx.strokeStyle = b.bonus ? '#d97706' : '#111827'; ctx.lineWidth = Math.max(1.5, b.r * 1.1);
      ctx.beginPath(); ctx.moveTo(x - ux * L, y - uy * L); ctx.lineTo(x, y); ctx.stroke();
      ctx.lineCap = 'butt';
      ctx.fillStyle = b.bonus ? '#fde047' : '#f5f5f4';
      ctx.beginPath(); ctx.arc(x + ux, y + uy, Math.max(1, b.r * 0.55), 0, Math.PI * 2); ctx.fill();
      return;
    }
    ctx.globalAlpha = Math.max(0, Math.min(1, b.life / C.enemy_bullet.fade_time));
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(b.x, b.y, b.r, b.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    if (b.maple) { // 차세인의 단풍잎: 흔들리는 쪽으로 기울되 관성으로 조금 늦게 따라간다. 멈춰 있을 때는 제자리에서 살랑살랑
      const S = C.enemy_bullet.maple[b.maple.size], n = Math.hypot(b.vx, b.vy), u = Math.min(1, b.swayT / (S.time * 0.5));
      const tilt = b.fast ? 0 : b.stay ? 0.3 * Math.sin(b.spin * 4 + b.maple.size) : b.maple.dir * u * Math.sin(b.swayT / S.time * Math.PI * 2 - 0.5);
      if (b.fast && !b.stay) { // 빠른 잎: 뒤로 끌리는 꼬리
        ctx.strokeStyle = 'rgba(255,106,43,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(b.x - b.vx / n * 18, b.y - lift - b.vy / n * 18); ctx.lineTo(b.x, b.y - lift); ctx.stroke();
      }
      const im = mapleImg(b.maple.size, (n ? Math.atan2(b.vy, b.vx) + Math.PI / 2 : 0) + tilt), h = (im.width - 1) / 2;
      ctx.drawImage(im, Math.round(b.x) - h, Math.round(b.y - lift) - h);
      ctx.globalAlpha = 1;
      return;
    }
    if (b.log) {
      const im = logImg(b.log, b.r, dir32(b), Math.floor(b.spin / 5) % 10), h = (im.width - 1) / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(FLOOR.x0, FLOOR.y0 - 8, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0 + 8); ctx.clip(); // 벽 너머로 삐져나오지 않게
      const n = Math.hypot(b.vx, b.vy) || 1, ux = -b.vy / n * b.log, uy = b.vx / n * b.log;
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = b.r * 1.6; ctx.beginPath(); ctx.moveTo(b.x - ux, b.y + 5 - uy); ctx.lineTo(b.x + ux, b.y + 5 + uy); ctx.stroke();
      ctx.drawImage(im, Math.round(b.x) - h, Math.round(b.y - lift) - h); ctx.restore();
      ctx.globalAlpha = 1;
      return;
    }
    if (b.twig) {
      ctx.drawImage(twigImg(dir32(b)), Math.round(b.x) - 10, Math.round(b.y - lift) - 10);
      ctx.globalAlpha = 1;
      return;
    }
    if (b.letter) {
      if (b.r > 3) { // 저격탄: 뒤로 긴 연두색 꼬리
        const n = Math.hypot(b.vx, b.vy) || 1;
        ctx.strokeStyle = 'rgba(163,230,53,0.6)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(b.x - b.vx / n * 34, b.y - lift - b.vy / n * 34); ctx.lineTo(b.x, b.y - lift); ctx.stroke();
      }
      ctx.drawImage(letterImg(), Math.round(b.x) - 7, Math.round(b.y - lift) - 7);
      ctx.globalAlpha = 1;
      return;
    }
    if (b.spanner) {
      ctx.drawImage(spannerImg((Math.round(Math.atan2(b.vy, b.vx) * 16 / Math.PI) + 32) % 32), Math.round(b.x) - 10, Math.round(b.y - lift) - 10);
      ctx.globalAlpha = 1;
      return;
    }
    if (b.gear) {
      ctx.drawImage(gearImg(Math.floor(b.spin) % 2), Math.round(b.x) - 7, Math.round(b.y - lift) - 7);
      ctx.globalAlpha = 1;
      return;
    }
    if (b.fast) { // 빠른 유도탄: 뒤로 끌리는 꼬리
      const n = Math.hypot(b.vx, b.vy) || 1;
      ctx.strokeStyle = 'rgba(244,114,182,0.45)'; ctx.lineWidth = b.r * 1.4; ctx.lineCap = 'round';
      if (!b.stay) { ctx.beginPath(); ctx.moveTo(b.x - b.vx / n * 14, b.y - lift - b.vy / n * 14); ctx.lineTo(b.x, b.y - lift); ctx.stroke(); }
      ctx.lineCap = 'butt';
    }
    if (b.ink) { // 주황문어 먹물 탄: 검은 방울 + 흰 테(어두운 바닥에서도 보이게) + 반짝임
      const x = Math.round(b.x), y = Math.round(b.y - lift);
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.arc(x, y, b.r + 1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0b0a12'; ctx.beginPath(); ctx.arc(x, y, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(x - 1, y - 2, 1, 1);
      ctx.globalAlpha = 1;
      return;
    }
    const sky = b.owner && b.owner.bot; // 조작 안내의 나이트봇이 쏜 탄은 하늘색
    ctx.fillStyle = sky ? '#3ea6ff' : b.gold ? '#ffe600' : b.tri ? '#fb923c' : '#f472b6';
    ctx.beginPath();
    if (b.tri) { // 세모: 날아가는 쪽이 뾰족하다
      const a = Math.atan2(b.vy, b.vx), r = b.r * 1.5;
      for (const d of [0, 2.4, -2.4]) ctx.lineTo(b.x + Math.cos(a + d) * r, b.y - lift + Math.sin(a + d) * r);
      ctx.closePath();
    } else ctx.arc(b.x, b.y - lift, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = sky ? '#1e3a8a' : b.gold ? '#854d0e' : b.tri ? '#7c2d12' : '#9d174d'; ctx.lineWidth = 1; ctx.stroke();
    if (!b.tri && b.r >= 2) { // 구슬처럼: 오른쪽 아래 그늘 · 왼쪽 위 반짝임
      ctx.strokeStyle = b.gold ? 'rgba(234,179,8,0.7)' : 'rgba(60,10,50,0.45)'; ctx.beginPath(); ctx.arc(b.x, b.y - lift, b.r - 1, -0.3, Math.PI * 0.8); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(b.x - b.r * 0.5), Math.round(b.y - lift - b.r * 0.5), 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function drawPedestalItem() {
    const ped = roomState.pedestal;
    if (!ped) return;
    drawItemGem(itemX(), pedestalY() - 10 + Math.sin(time * 3) * 1.5, ped.item);
  }
  const drawList = [];
  function drawResting(e) { // 숨 고르기: 발을 붙인 채 몸이 오르내리고 입김이 난다
    const age = e.def.rest.time - e.restOn, s = Math.sin(age * Math.PI * 4), y = e.y - (e.h || 0), size = drawSizeOf(e), dir = player.x < e.x ? -1 : 1;
    ctx.save(); ctx.translate(e.x, y); ctx.scale(1 + 0.05 * s, 1 - 0.07 * s); ctx.translate(-e.x, -y); drawEnemy(e); ctx.restore();
    for (let i = 0; i < 3; i++) { // 내쉴 때마다 앞으로 퍼지는 입김
      const u = (age * 2 + i * 0.16) % 1, r = Math.round(2 + 3 * u);
      ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - u)})`; ctx.fillRect(Math.round(e.x + dir * (size * 0.22 + u * 16)) - (r >> 1), Math.round(y - size * 0.45 - u * 6 + i * 2), r, r);
    }
  }
  function drawThroughDoor(e) { // 문을 드나드는 동안은 홀쭉해졌다 돌아온다
    const A = e.act, k = !e.def.door ? 1 : A && A.door ? A.t / DOOR_SLIM : (wtime - (e.sayAt ?? -9)) / DOOR_SLIM;
    if (e.restOn > 0) { drawResting(e); return; }
    if (k >= 1) drawEnemy(e);
    else { ctx.save(); ctx.translate(e.x, 0); ctx.scale(Math.max(0.04, k), 1); ctx.translate(-e.x, 0); drawEnemy(e); ctx.restore(); }
    drawSlamRing(e);
  }
  function drawDoorSay() { // 문에서 나오며 하는 말
    if (talk || bossIntro) return;
    for (const e of enemies) if (e.def.rest && !e.dead && e.restOn > 0) sayBubble(e, drawSizeOf(e) + (e.h || 0) + 12, `<b>${e.def.rest.say}</b>`, e.def.rest.time - e.restOn);
    for (const e of enemies) if (e.def.door && !(e.restOn > 0) && !e.dead && e.sayAt > wtime - e.def.door.time) sayBubble(e, drawSizeOf(e) + (e.h || 0) + 12, `<b>${e.def.door.say}</b>`, wtime - e.sayAt);
  }
  function drawWorld() {
    drawList.length = 0;
    if (!player.dead) drawList.push({ y: player.y, k: 0, o: player });
    for (const e of enemies) drawList.push({ y: e.y, k: 1, o: e });
    for (let i = heartDoors.length - 1; i >= 0; i--) { const d = heartDoors[i]; if (wtime - d.t0 >= d.T) heartDoors.splice(i, 1); else drawList.push({ y: d.y - 1, k: 6, o: d }); }
    if (bossOut) drawList.push({ y: bossOut.boss.y, k: 5, o: null });
    for (let i = 0; i < POOL_SIZE; i++) if (bullets[i].active) drawList.push({ y: bullets[i].through || bullets[i].log ? 1e6 : bullets[i].y /* 뚫는 탄은 장애물에 가려지지 않게 맨 위 */, k: 2, o: bullets[i] });
    if (roomState.pedestal) drawList.push({ y: pedestalY(), k: 3, o: null });
    for (const o of roomState.obs || []) if (!o.dead) drawList.push({ y: o.y + o.h / 2, k: 4, o });
    drawList.sort((a, b) => a.y - b.y); // Y좌표 정렬: 아래쪽이 앞
    for (const d of drawList) {
      if (d.k === 0) { if (finale && finale.down) { if (finale.phase === 'revive') drawRevive(); drawFallen(); } else drawPlayer(); } else if (d.k === 1) drawThroughDoor(d.o); else if (d.k === 6) drawHeartDoor(d.o); else if (d.k === 2) drawBullet(d.o); else if (d.k === 4) drawObstacle(d.o); else if (d.k === 5) drawBossOut(); else drawPedestalItem();
    }
    if (showHitbox) {
      const pb = playerBox();
      ctx.fillStyle = 'rgba(34,211,238,0.55)'; if (pb) drawBoxDots(pb);
      ctx.fillStyle = 'rgba(239,68,68,0.5)';
      for (const e of enemies) { const b = !(e.spawnT > 0) && !e.hidden && enemyBox(e); if (b) drawBoxDots(b); }
      for (const o of roomState.obs || []) if (o.icon && !o.dead) drawBoxDots(obsBox(o));
    }
    for (const s of splashes) {
      if (s.kind === 'paint') continue; // 바닥에 이미 그렸다(drawPaintSplats)
      if (s.t0 && (s.kind === 'star' || s.kind === 'wave')) { drawHitFx(s); continue; }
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
    drawSparks();
    for (const f of floaters) {
      ctx.globalAlpha = Math.min(1, f.t * 3);
      ctx.fillStyle = f.color; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
      ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 모래 폭풍 (월드 1 고유 장치) ----------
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
    if (run.late) return '<span style="color:#ffb0aa">휴재 중</span>';
    const h = Math.floor(run.deadline), m = Math.floor((run.deadline - h) * 60);
    const warn = run.deadline < C.deadline.warn_hours;
    return `<span style="color:${warn ? '#ffb0aa' : '#fde68a'}">마감까지 ${h}시간 ${String(m).padStart(2, '0')}분</span>`;
  }
  // ---------- 장애물 (원고 1화: 공정마다 다른 물건, config obstacles · 층의 obstacle) ----------
  // roomState.obs: [{ kind, x, y(가운데), w, h(전체 크기), hp, flash, vx, vy, seed, color }]. 일반 방에서 처음 들어갈 때 한 번 놓는다.
  // solid 'all' = 몸과 탄을 막음, 'bullet' = 탄만 막음. hp가 있으면 내 탄 · 외침으로 부수고, 부서지면 웅덩이(zones)를 남긴다.
  const zones = []; // 웅덩이 · 밑색: { x, y, rx, ry, rect, t, T, warn, slow, dmg, edmg, tick, color }
  let obsClock = 0;
  function obsCfg(k) { return C.obstacles[k] || {}; }
  function stageObstacle() { return WORLD && WORLD.deadline && floor && floor.theme.obstacle; }
  function setupObstacles() {
    zones.length = 0; obsClock = 0;
    if (roomState.obs) return;
    roomState.obs = [];
    const kind = stageObstacle(), O = obsCfg(kind);
    if (kind === 'conti_wall') { // 바닥에 깔린 콘티 그림의 컷 테두리의 일부를 두꺼운 검은 선으로 덧그어 벽으로 삼는다. 나머지는 그림의 선이라 지나간다
      if (room.type !== 'normal') return;
      const walls = Core.shuffle(Math.random, Core.cutWalls(O.cuts[pageRow(room.y) - 1], O, 480, 800));
      for (const w of walls.slice(0, Math.max(3, Math.round(walls.length * O.solid_share)))) roomState.obs.push({ kind, ...w, x: FCX + w.x, y: FCY + w.y });
      return;
    }
    if (!kind || room.type !== 'normal' || !O.solid) return;
    const fw = FLOOR.x1 - FLOOR.x0, fh = FLOOR.y1 - FLOOR.y0, obs = roomState.obs;
    const n = O.count[0] + Math.floor(Math.random() * (O.count[1] - O.count[0] + 1));
    const paints = C.basecoat.colors;
    for (let tries = 0; obs.length < n && tries < 120; tries++) {
      const turn = kind === 'clip_plate' && Math.random() < 0.5, it = O.icons && iconObstacle(O), w = it ? it.w : turn ? O.h : O.w, h = it ? it.h : turn ? O.w : O.h;
      const x = Math.round(FLOOR.x0 + 24 + w / 2 + Math.random() * (fw - 48 - w)), y = Math.round(FLOOR.y0 + 30 + h / 2 + Math.random() * (fh - 60 - h));
      if (Math.abs(x - FCX) < 24 + w / 2 || Math.abs(y - FCY) < 24 + h / 2) continue; // 문에서 가운데로 가는 십자 길은 비운다
      if (obs.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 18 && Math.abs(o.y - y) < (o.h + h) / 2 + 18)) continue;
      const a = Math.random() * Math.PI * 2, sp = O.speed || 0;
      obs.push({ kind, x, y, w, h, hp: O.hp || 0, flash: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.7, seed: Math.random() * 100,
        color: pick(paints), ...it });
    }
  }
  // 소재 아이콘 장애물: 보이는 도트가 그대로 막는 범위다(data/masks.js). w · h는 불투명한 부분만의 크기, ox · oy는 칸 왼쪽 위에서 거기까지
  function iconObstacle(O) {
    const icon = pick(O.icons), size = pick(O.sizes), flip = Math.random() < 0.5;
    const M = iconMask(), b = { M, at: ICON_AT[icon] * M.cell * M.cell, x0: 0, y0: 0, size: M.cell, flip };
    let x0 = M.cell, y0 = M.cell, x1 = 0, y1 = 0;
    for (let y = 0; y < M.cell; y++) for (let x = 0; x < M.cell; x++) if (boxSolid(b, x + 0.5, y + 0.5)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    const k = size / M.cell;
    return { icon, size, flip, w: (x1 - x0) * k, h: (y1 - y0) * k, ox: x0 * k, oy: y0 * k, hp: O.hp * size / 32 }; // 클수록 튼튼하다
  }
  function iconMask() { return maskOf(ICONS.sheet); }
  function obsBox(o) { const M = iconMask(); return { M, at: ICON_AT[o.icon] * M.cell * M.cell, x0: Math.round(o.x - o.w / 2 - o.ox), y0: Math.round(o.y - o.h / 2 - o.oy), size: o.size, flip: o.flip }; }
  // 원이 장애물에 겹치면 밀어낼 만큼의 벡터, 아니면 null. 소재는 도트로, 나머지는 상자로 본다
  function obsPush(o, x, y, r) {
    if (!o.icon) return boxPush(o, x, y, r);
    const b = obsBox(o);
    if (!boxHitsCircle(b, x, y, r)) return null;
    let nx = 0, ny = 0; // 겹친 점들의 반대쪽으로 민다
    for (let wy = Math.floor(y - r) + 0.5; wy < y + r; wy++) for (let wx = Math.floor(x - r) + 0.5; wx < x + r; wx++)
      if ((wx - x) * (wx - x) + (wy - y) * (wy - y) <= r * r && boxSolid(b, wx, wy)) { nx += x - wx; ny += y - wy; }
    if (Math.hypot(nx, ny) < 1) { nx = x - o.x; ny = y - o.y; }
    const n = Math.hypot(nx, ny);
    if (n < 0.01) { nx = 0; ny = 1; } else { nx /= n; ny /= n; }
    for (let d = 0.25; d < o.size * 1.5; d += 0.25) if (!boxHitsCircle(b, x + nx * d, y + ny * d, r)) return { x: nx * d, y: ny * d };
    return boxPush(o, x, y, r);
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
      const v = obsPush(o, ent.x, ent.y, r);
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
    if (p.dead) return;
    for (const o of roomState.obs || []) {
      const k = obsCfg(o.kind).push, v = !o.dead && k && obsPush(o, p.x, p.y, r);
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
    const L = obsCfg(o.kind).loot;
    if (L && run.rng() < L.chance) { const d = Core.pickWeighted(run.rng, L.table); dropAt(o.x, o.y, d.kind, d.amount); }
    const P = obsCfg(o.kind).pool;
    if (P) zones.push({ x: o.x, y: o.y + o.h / 2 - 2, rx: P.r, ry: P.r * 0.55, t: P.time, T: P.time, slow: P.slow || 1,
      dmg: P.damage || 0, edmg: P.enemy_dmg || 0, tick: 0, color: P.color || o.color, seed: o.seed });
  }
  // 탄이 장애물에 닿으면: 튕기는 탄은 튕기고, 아니면 사라진다(내 탄은 부술 수 있는 것에 피해). 사라졌으면 true
  function bulletVsObstacles(b) {
    for (const o of roomState.obs || []) {
      if (o.dead || b.through === o.kind) continue;
      if (o.icon ? !boxHitsCircle(obsBox(o), b.x, b.y - bulletLift(b), b.r) : Math.abs(b.x - o.x) > o.w / 2 + b.r || Math.abs(b.y - o.y) > o.h / 2 + b.r) continue; // 소재는 보이는 탄과 도트끼리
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
      if (z.dmg && player.dashT <= 0 && inZone(z, player.x, player.y)) hurtPlayer(z.dmg, '잉크');
      if (z.edmg && (z.tick -= dt) <= 0) {
        z.tick = 0.5;
        for (const e of enemies) if (!e.dead && !(e.spawnT > 0) && !e.hidden && e.def.behavior !== 'flyer' && inZone(z, e.x, e.y)) damageEnemy(e, z.edmg, 0, 0);
      }
    }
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
            rx: w / 2, ry: h / 2, rect: true, warn: true, t: B.warn, T: B.time, slow: B.slow, dmg: 0, edmg: 0, tick: 0, color: pick(B.colors) });
        }
        showMsg(B.msg, 0.8);
      }
    }
  }
  // 콘티: 땍꾸와의 사이에 벽이 있으면 그 벽의 가까운 끝으로 돌아가는 방향(단위 벡터), 없으면 null
  function wallWay(e) {
    if (stageObstacle() !== 'conti_wall') return null;
    const n = Math.ceil(Math.hypot(player.x - e.x, player.y - e.y) / 6), hit = (x, y, r) => roomState.obs.find(o => boxPush(o, x, y, r));
    let o = null;
    for (let i = 1; i < n && !o; i++) o = hit(e.x + (player.x - e.x) * i / n, e.y + (player.y - e.y) * i / n, 6);
    if (!o) return null;
    const v = o.h > o.w, far = (v ? o.h : o.w) / 2 + 14, way = q => Math.hypot(q.x - e.x, q.y - e.y) + Math.hypot(q.x - player.x, q.y - player.y);
    const to = [-far, far].map(k => ({ x: o.x + (v ? 0 : k), y: o.y + (v ? k : 0) })).filter(q => q.x > FLOOR.x0 + 8 && q.x < FLOOR.x1 - 8 && q.y > FLOOR.y0 + 8 && q.y < FLOOR.y1 - 8 && !hit(q.x, q.y, 6)).sort((a, b) => way(a) - way(b))[0];
    const d = to && Math.hypot(to.x - e.x, to.y - e.y);
    return d > 4 ? { x: (to.x - e.x) / d, y: (to.y - e.y) / d } : null;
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
  // 상자가 바닥에 드리우는 비스듬한 그림자(빛은 왼쪽 위)
  function castBox(o, z) {
    const l = o.x - o.w / 2, r = o.x + o.w / 2, t = o.y - o.h / 2, b = o.y + o.h / 2, dx = z * 0.8, dy = z * 0.45;
    ctx.fillStyle = `rgba(26,16,38,${0.12 + 0.14 * stageDepth()})`;
    ctx.beginPath(); for (const [x, y] of [[r, t], [r + dx, t + dy], [r + dx, b + dy], [l + dx, b + dy], [l, b], [r, b]]) ctx.lineTo(Math.round(x), Math.round(y)); ctx.closePath(); ctx.fill();
  }
  // 장애물 그림(가운데 아래가 바닥). 맞으면 잠깐 하얗게
  function drawObstacle(o) {
    const x0 = Math.round(o.x - o.w / 2), y0 = Math.round(o.y - o.h / 2), w = Math.round(o.w), h = Math.round(o.h), px = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    if (o.kind === 'conti_wall') return; // 바닥에 이미 그렸다(drawRoom)
    if (o.kind !== 'clip_plate') { castBox(o, 10); ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.ellipse(o.x, y0 + h, w / 2 + 1, 2.5, 0, 0, Math.PI * 2); ctx.fill(); } // 그림자
    if (o.icon) { // 소재: 아이템 그림 그대로, 맞으면 하얗게
      const b = obsBox(o), c = ICONS.cell, i = ICON_AT[o.icon], img = sprite(ICONS.sheet);
      if (!img) return;
      ctx.save(); ctx.translate(b.x0 + (o.flip ? o.size : 0), b.y0); if (o.flip) ctx.scale(-1, 1);
      ctx.drawImage(o.flash > 0 ? tintSprite(img, '#ffffff') : img, (i % ICONS.cols) * c, Math.floor(i / ICONS.cols) * c, c, c, 0, 0, o.size, o.size);
      ctx.restore();
      return;
    } else if (o.kind === 'ink_bottle') { // 잉크병: 남색 병 · 흰 상표 · 코르크
      px(x0 + 1, y0 - 4, w - 2, h + 4, '#1e1b4b'); px(x0, y0 - 2, w, h + 1, '#1e1b4b');
      px(x0 + 2, y0 + 1, w - 4, Math.round(h * 0.5), '#e0e7ff'); px(x0 + 4, y0 + 3, w - 8, 1, '#1e1b4b'); px(x0 + 4, y0 + 6, w - 12, 1, '#1e1b4b');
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
    } else if (o.kind === 'filter_card') { // 보정 필터 카드: 세워 둔 사진 견본(노을 하늘 · 해 · 산) + 아래 조절 막대
      px(x0, y0 - 8, w, h + 8, '#1c1917'); px(x0 + 1, y0 - 7, w - 2, h + 6, '#fafaf9');
      ['#7dd3fc', '#fde68a', '#fdba74', '#fb7185'].forEach((c, i) => px(x0 + 3, y0 - 5 + i * 4, w - 6, 4, c));
      px(x0 + w - 13, y0 - 2, 5, 5, '#fffbeb');
      for (let i = 0; i < 7; i++) px(x0 + 5 + i, y0 + 10 - i, 14 - i * 2, 1, '#4c1d95');
      px(x0 + 4, y0 + h - 5, w - 8, 1, '#a8a29e'); px(x0 + 8 + Math.round(o.seed) % Math.max(1, w - 18), y0 + h - 7, 2, 5, '#65a30d');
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

  function updateCollapse(dt) {
    for (let i = holes.length - 1; i >= 0; i--) {
      const h = holes[i];
      h.t -= dt;
      if (h.warn && h.t <= 0) {
        h.warn = false; h.t = h.cfg.hole_time;
        if (h.rise) { const pool = (WORLD.floors[Math.max(0, floor.index - 1)] || floor.theme).enemies; const k = spawnEnemy(pick(pool), { x: h.x, y: h.y }); k.spawnT = 0.4; }
        SFX.hurt();
      } else if (!h.warn && h.t <= 0) holes.splice(i, 1);
      else if (!h.warn && player.dashT <= 0 && Math.hypot(player.x - h.x, (player.y - h.y) * 1.6) < h.cfg.hole_radius) hurtPlayer(h.cfg.damage, '구멍');
    }
    if (gimmick() !== 'ink' || room.type !== 'normal' || roomState.cleared || !enemies.length) return;
    const HC = C.ink;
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

  // ---------- 링커 단말 HUD ----------
  // 화면 네 귀퉁이에 단말기 테두리 + LCD 창을 두고, 숫자·게이지는 캔버스, 한글은 DOM으로 그린다.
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

  // 작은 방 그림(tools/make_room_icons.py): 카지노(룰렛)는 카지노 땍꾸, 나머지는 방 색에 맞춘 프로필
  const ROOM_ICON = Object.fromEntries(['roulette', 'secret', 'treasure', 'event', 'curse', 'shop'].map(k => [k, `assets/ui/room_${k}.png`]));
  // 미니맵: 지금 방 진하게, 들어간 방 중간, 옆에 있다고 아는 방은 테두리만
  function drawMap(ox, oy, cellW, cellH, gap, see, sideW = cellW) { // see: 뒤 그림이 비치게(내비게이터). sideW: 가운데 줄 밖 칸 너비
    const map = floor.map, c0 = map.rooms[map.start].x;
    const colX = c => ox + c * (sideW + gap) + (c > c0 ? cellW - sideW : 0), colW = c => c === c0 ? cellW : sideW;
    const cell = r => { // 작은 방은 작게, 이어진 큰 방 쪽에 붙여 그린다
      const x = colX(r.x), w = colW(r.x), y = oy + r.y * (cellH + gap), s = C.small_rooms[r.type];
      if (!s) return { x, y, cw: w, ch: cellH };
      const cw = Math.min(w, Math.round(Math.min(cellW, cellH) * 0.75)), ch = Math.min(cellH, Math.round(cw * s.h / s.w));
      return { x: r.x < c0 ? x + w - cw : x, y: y + Math.floor((cellH - ch) / 2), cw, ch };
    };
    for (const r of map.rooms) {
      const st = floor.state[r.id];
      if (!st.known && !st.visited) continue;
      const { x, y, cw, ch } = cell(r);
      const c = C.room_colors[r.type], icon = ROOM_ICON[r.type] && sprite(ROOM_ICON[r.type]);
      if (icon && icon.complete && icon.naturalWidth) { // 작은 방: 방 색 테의 네모 프로필(가운데 줄 큰 방 쪽을 본다: 그림은 오른쪽을 보니 오른쪽 방은 뒤집는다)
        const d = Math.min(cw, ch), ix = x + Math.floor((cw - d) / 2), iy = y + Math.floor((ch - d) / 2);
        ctx.save(); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = st.visited || r === room ? 1 : 0.55;
        if (r.x > c0) { ctx.translate(ix + d, iy); ctx.scale(-1, 1); ctx.drawImage(icon, 0, 0, d, d); } else ctx.drawImage(icon, ix, iy, d, d);
        ctx.restore();
        if (r === room) { ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.strokeRect(ix + 1, iy + 1, d - 2, d - 2); } // 지금 방은 붉은 네모
        continue;
      }
      if (see) { // 검은 테 + 안쪽 테. 지금 방은 붉고 굵게, 들어간 방은 흰 막, 아는 방은 어두운 막
        const now = r === room;
        ctx.fillStyle = now ? 'rgba(255,255,255,0.25)' : st.visited ? 'rgba(255,255,255,0.15)' : 'rgba(12,10,9,0.25)'; ctx.fillRect(x, y, cw, ch);
        ctx.lineWidth = 1; ctx.strokeStyle = '#0c0a09'; ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1);
        ctx.strokeStyle = now ? '#ef4444' : st.visited ? '#ffffff' : '#d6d3d1'; ctx.strokeRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
        if (now) ctx.strokeRect(x + 2.5, y + 2.5, cw - 5, ch - 5);
      }
      else if (r === room || st.visited) { ctx.fillStyle = r === room ? '#ffffff' : '#9ca3af'; ctx.fillRect(x, y, cw, ch); }
      else { ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, cw - 1, ch - 1); }
      const bf = r.type === 'boss' && st.visited && BOSS_FACE[(BOSS[floor.theme.boss] || {}).sprite], bimg = bf && sprite(bf[0]);
      if (bimg && bimg.complete && bimg.naturalWidth) { // 보스 방: 들어가 본 뒤에는 붉은 점 대신 보스 얼굴 네모(붉은 테)
        const [, sx, sy, sw, sh] = bf, d = Math.min(cw, ch) - 4, k = Math.max(1, Math.floor(d / sw)), fw = sw * k, fh = sh * k, fx = x + Math.floor((cw - fw) / 2), fy = y + Math.floor((ch - fh) / 2);
        ctx.fillStyle = '#ef4444'; ctx.fillRect(fx - 2, fy - 2, fw + 4, fh + 4); ctx.fillStyle = '#1c1917'; ctx.fillRect(fx, fy, fw, fh);
        ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(bimg, sx, sy, sw, sh, fx, fy, fw, fh); ctx.restore();
      }
      else if (c) { const m = Math.floor(Math.min(cw, ch) / 4) * 2 + 1; ctx.fillStyle = c; ctx.fillRect(x + Math.floor((cw - m) / 2), y + Math.floor((ch - m) / 2), m, m); }
    }
    // 내 위치: 지금 방 칸 안에서 땍꾸가 있는 자리에 빨간 점(깜빡)
    const me = map.rooms.find(r => r === room);
    if (me && player) {
      const { x, y, cw, ch } = cell(me), d = 3;
      const fx = (player.x - FLOOR.x0) / (FLOOR.x1 - FLOOR.x0), fy = (player.y - FLOOR.y0) / (FLOOR.y1 - FLOOR.y0);
      const px = x + Math.round(Math.max(0, Math.min(1, fx)) * (cw - d)), py = y + Math.round(Math.max(0, Math.min(1, fy)) * (ch - d));
      ctx.fillStyle = '#0c0a09'; ctx.fillRect(px - 1, py - 1, d + 2, d + 2);
      ctx.fillStyle = Math.floor(performance.now() / 300) % 2 ? '#ef4444' : '#fca5a5'; ctx.fillRect(px, py, d, d);
    }
  }

  // 보스 체력: 게임 화면 맨 위, LIVE 줄과 하트 사이의 가로 바(좁으면 그 아래 줄). 많이 남으면 녹색 → 노랑 → 빨강
  function bossPanel() {
    const l = VP.x + 48 + pxWidth('LIVE', true) + pxWidth(`시청 ${viewerCount(time)}명`), w = VP.x + VP.w - 20 - Math.ceil(maxHp() - 1e-6) * 25 - (noCoolShown() ? REFILL_W : 0) - l;
    return w >= 200 ? { x: l, y: VP.y + 7, w, h: 18 } : { x: VP.x + 8, y: VP.y + 28, w: VP.w - 16, h: 18 };
  }
  function drawBossBar() {
    const b = enemies.find(e => e.isBoss && !(e.spawnT > 0));
    if (!b || bossIntro || (bossFill && talk)) return; // 대사가 끝나면 나타나 0에서 차오른다
    const all = finale && inArena() ? enemies.filter(e => e.isBoss && !e.dead) : null; // 히든: 남은 보스 모두를 합친 체력
    const p = bossPanel(), k = (all ? all.reduce((s, e) => s + Math.max(0, e.hp), 0) / (FIN.boss_hp * FIN.bosses.length) : Math.max(0, b.hp) / b.maxHp) * (bossFill ? Math.min(1, bossFill.t / C.boss_warning.fill) : 1), x = p.x + 2, y = p.y + 2, w = p.w - 4, h = p.h - 4;
    const [hi, lo] = C.boss.bar_levels, [c, light] = k > hi ? ['#22c55e', '#86efac'] : k > lo ? ['#eab308', '#fde047'] : ['#dc2626', '#f87171'];
    ctx.fillStyle = '#0c0a09'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#44403c'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = c; ctx.fillRect(x, y, Math.round(w * k), h);
    ctx.fillStyle = light; ctx.fillRect(x, y, Math.round(w * k), 2);
    ctx.fillStyle = '#0c0a09'; // 페이즈가 바뀌는 자리
    if (!all) for (let i = 1; i < b.def.phases.length; i++) ctx.fillRect(x + Math.round(w * b.def.phases[i].hp_from), y, 1, h);
    const s = all ? `매니저 ${all.length}/${FIN.bosses.length}` : enemyName(b);
    outlineText(s, Math.round(x + (w - pxWidth(s, true)) / 2), y + 1, PX.white);
  }

  function drawSegments(x, y, n, filled, segW, segH, gap, on, off) {
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i < filled ? on : off;
      ctx.fillRect(x + i * (segW + gap), y, segW, segH);
    }
  }

  // 게임 중 작업 화면: 클립스튜디오 같은 무채색 회색 + 붉은 강조색. text · sub · hot은 회색 위에서 읽히는 글자색
  const CSP = { bg: '#535353', desk: '#6e6e6e', panel: '#5c5c5c', row: '#666666', head: '#484848', line: '#3a3a3a', sel: '#dc2626', icon: '#ececec', dim: '#8f8f8f', well: '#454545', edge: '#2e2e2e', text: '#f2f2f2', sub: '#c8c8c8', hot: '#ffb0aa' };
  function cspBox(x, y, w, h) {
    ctx.fillStyle = CSP.panel; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = CSP.head; ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = CSP.line; ctx.fillRect(x, y + 10, w, 1); ctx.strokeStyle = CSP.line; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  function drawToolIcon(kind, x, y, c, hole = CSP.row) { // hole: 그림 속 구멍 색(칸 바탕)
    ctx.fillStyle = c;
    const r = (a, b, w, h) => ctx.fillRect(x + a, y + b, w, h);
    if (kind === 'bubble') { r(1, 0, 8, 1); r(0, 1, 10, 5); r(1, 6, 8, 1); r(2, 7, 2, 2); r(1, 9, 1, 1); ctx.fillStyle = hole; r(4, 2, 1, 2); r(4, 5, 1, 1); r(6, 2, 1, 2); r(6, 5, 1, 1); }
    else if (kind === 'frame') { r(0, 0, 10, 2); r(0, 8, 10, 2); r(0, 0, 2, 10); r(8, 0, 2, 10); r(4, 4, 2, 2); }
    else if (kind === 'eraser') { r(0, 3, 10, 5); ctx.fillStyle = hole; r(4, 4, 1, 3); r(5, 4, 1, 3); ctx.fillStyle = c; r(1, 9, 1, 1); r(4, 9, 1, 1); r(7, 9, 1, 1); }
    else if (kind === 'vape') { r(1, 0, 3, 2); r(0, 3, 5, 7); r(7, 0, 1, 2); r(8, 2, 1, 2); r(7, 4, 1, 2); r(8, 6, 1, 1); ctx.fillStyle = hole; r(2, 5, 1, 2); } // 물부리 · 몸통 · 단추 · 피어오르는 김
    else if (kind === 'pen') { for (let i = 0; i < 7; i++) r(1 + i, 8 - i, 2, 1); r(0, 9, 1, 1); r(7, 0, 3, 2); }
    else if (kind === 'bucket') { r(2, 3, 7, 6); r(3, 1, 5, 1); r(2, 1, 1, 2); r(8, 1, 1, 2); r(9, 5, 1, 3); }
    else if (kind === 'brush') { r(7, 0, 3, 3); for (let i = 0; i < 4; i++) r(4 + i - 1, 6 - i, 2, 1); r(0, 6, 4, 2); r(1, 8, 3, 1); r(0, 9, 2, 1); }
    else if (kind === 'dash') { for (let i = 0; i < 4; i++) { r(i, i + 1, 2, 1); r(i, 8 - i, 2, 1); r(i + 4, i + 1, 2, 1); r(i + 4, 8 - i, 2, 1); } }
    else if (kind === 'hourglass') { r(1, 0, 8, 1); r(1, 10, 8, 1); r(2, 1, 6, 2); r(3, 3, 4, 1); r(4, 4, 2, 3); r(3, 7, 4, 1); r(2, 8, 6, 2); ctx.fillStyle = hole; r(3, 1, 4, 1); r(4, 7, 2, 1); r(3, 8, 1, 1); r(6, 8, 1, 1); } // 위아래 받침 · 유리 · 모래
    else if (kind === 'bolt') { r(5, 0, 3, 2); r(4, 2, 3, 2); r(2, 4, 6, 2); r(4, 6, 2, 2); r(3, 8, 2, 2); }
  }
  // 모서리를 도트 계단으로 줄인 둥근 네모. top: 위에서부터 그만큼만 채운다
  function pxRound(x, y, s, c, top) {
    const cut = s >= 40 ? [4, 2, 1, 1] : [2, 1], n = cut.length, h = top == null ? s : top;
    ctx.fillStyle = c;
    for (let i = 0; i < n; i++) for (const r of [i, s - 1 - i]) if (r < h) ctx.fillRect(x + cut[i], y + r, s - cut[i] * 2, 1);
    if (h > n) ctx.fillRect(x, y + n, s, Math.min(h, s - n) - n);
  }
  function drawTool(x, y, t) {
    const s = TOOL.s;
    const hot = overHit([x, y, s, s]), face = t.active ? CSP.sel : hot ? '#7d4b48' : CSP.row;
    pxRound(x, y, s, hot || t.active ? CSP.sel : t.ready ? CSP.edge : CSP.line);
    pxRound(x + 1, y + 1, s - 2, face);
    if (!t.ready && t.fill == null) pxRound(x + 1, y + 1, s - 2, 'rgba(0,0,0,0.2)', Math.round((s - 2) * Math.min(1, t.cd)));
    const ks = s >= 48 ? 2 : 1, k = Math.floor((s - 3 - 5 * ks) / 10); // 그림 · 글쇠 글자도 칸에 맞춰 정수배
    ctx.save(); ctx.translate(x + Math.floor((s - 10 * k) / 2), y + Math.floor((s - 10 * k - 5 * ks) / 2)); ctx.scale(k, k); drawToolIcon(t.icon, 0, 0, t.active ? PX.white : t.ready && t.fill == null ? CSP.icon : CSP.dim, face);
    if (t.fill > 0) { ctx.beginPath(); ctx.rect(0, 10 - 10 * t.fill, 10, 10 * t.fill); ctx.clip(); drawToolIcon(t.icon, 0, 0, t.fillC, face); } // 모인 만큼 아래에서부터 색을 채운다
    ctx.restore();
    pixelText(t.key, x + s - 4, y + s - 3 - 5 * ks, t.active ? PX.white : t.ready ? CSP.hot : CSP.dim, ks, 'right');
  }

  // 클리피가 다 모이면: 도구창 전체가 한 번 번쩍이고 고리가 퍼진 뒤, 필살기 칸이 쓸 때까지 노란빛으로 빛난다
  const clipFx = { full: false, t0: -9 };
  function drawClipFx(x, y) {
    const s = TOOL.s, age = time - clipFx.t0;
    ctx.save();
    ctx.fillStyle = '#fef9c3';
    for (let i = 0; i < 4; i++) { // 테두리를 따라 도는 불빛
      const u = (time * 0.6 + i / 4) % 1 * 4, e = Math.floor(u), d = Math.round((u - e) * s), [px, py] = [[d, 0], [s, d], [s - d, s], [0, s - d]][e];
      ctx.fillRect(x + px - 2, y + py - 2, 4, 4);
    }
    if (age >= 0 && age < 0.9) {
      const k = 1 - age / 0.9;
      ctx.globalAlpha = 0.55 * k; ctx.fillStyle = '#fde047'; ctx.fillRect(x - 2, UI.top, s + 4, VP.h);
      ctx.globalAlpha = k; ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
      for (const g of [age * 60, age * 34]) ctx.strokeRect(Math.round(x - g) + 0.5, Math.round(y - g) + 0.5, Math.round(s + g * 2), Math.round(s + g * 2));
    }
    ctx.restore();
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
    if (ava) ctx.drawImage(ava, 0, avatarRow(PARTNER.avatar, 'idle', 0, 'angry') * ac, ac, ac, VP.x + 20 - slide, cy - 38, ac, ac);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 9px sans-serif'; ctx.fillStyle = '#fde047'; ctx.fillText(cutIn.title, VP.x + 110 + slide, cy - 10);
    ctx.font = 'bold 18px sans-serif'; ctx.fillStyle = '#000'; ctx.fillText(cutIn.text, VP.x + 111 + slide, cy + 6);
    ctx.fillStyle = '#fff'; ctx.fillText(cutIn.text, VP.x + 110 + slide, cy + 5);
    ctx.restore();
  }

  // 오른쪽 아래 레이어 패널 자리(그리기 · 글자 · 마우스 설명이 같이 쓴다)
  function layerPanel() { const rowH = 25; /* 큰 숫자(20) + 위아래 여백 2씩 + 줄 1 */ const h = 12 + 6 * rowH; return { rx: W - UI.right + 3, rw: UI.right - 6, ly: H - UI.bottom - 3 - h, rowH, h }; }
  // 내비게이터 바탕: 지도 한 줄마다 원고 한 장(스테이지 그림)을 웹툰 원고처럼 세로로 잇는다. 1스테이지는 콘티 칸
  let navArt = null;
  // 콘티(1)부터 식자(7)까지 방마다 원고 한 쪽: 시작 방이 1쪽, 보스 방이 9쪽(assets/ref/stage_pages/cafe)
  const pageRow = row => Math.max(1, Math.min(9, row + 1));
  function stageArt(n, row) { return `assets/stage/${n}_p${pageRow(row)}.webp`; }
  function drawNavArt(x, y, w, rows, step) {
    const n = floor.tutorial ? 0 : floor.index + 1, imgs = n > 1 ? Array.from({ length: rows }, (_, i) => sprite(stageArt(n, i))) : [];
    const key = [n, w, rows, step, imgs.filter(Boolean).length].join();
    if (!navArt || navArt.key !== key) { // 크게 줄인 그림이라 한 번만 곱게 그려 둔다
      const cv = document.createElement('canvas'), g = cv.getContext('2d'), h = step - 1;
      cv.width = w; cv.height = rows * step; g.imageSmoothingQuality = 'high';
      for (let i = 0; i < rows; i++) {
        const img = imgs[i % imgs.length], ry = i * step;
        g.fillStyle = floor.theme.tiles.floor[0]; g.fillRect(0, ry, w, h);
        if (img) { const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k; g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, ry, w, h); }
        else if (n === 1) {
          g.strokeStyle = '#93c5fd'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, ry); g.lineTo(w, ry + h); g.moveTo(w, ry); g.lineTo(0, ry + h); g.stroke();
          g.beginPath(); g.ellipse(w * (i % 2 ? 0.3 : 0.7), ry + h * 0.3, w * 0.18, h * 0.14, 0, 0, Math.PI * 2); g.stroke();
        }
      }
      g.fillStyle = 'rgba(12,10,9,0.12)'; g.fillRect(0, 0, w, cv.height); // 지도 칸이 떠 보이게 살짝 어둡게
      navArt = { key, cv };
    }
    ctx.drawImage(navArt.cv, x, y);
  }
  function drawHud() {
    if (fullView) { drawFinaleHud(); return; }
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
    const need = clippyNeed(), clipOn = run.clippy >= need, clipHot = clipOn && !floor.tutorial, blink = Math.floor(time * 6) % 2; // 연습은 미리 채워 준 것이라 노랗게 강조하지 않는다
    if (clipHot && !clipFx.full) clipFx.t0 = time;
    clipFx.full = clipHot;
    const tools = [
      { icon: 'dash', key: 'SP', ready: p.moveCd <= 0, cd: p.moveCd / (mvS.cooldown * run.mods.move_cd), active: p.dashT > 0 },
      { icon: 'frame', key: 'SH', ready: !p.guardBreak, cd: 1 - (p.guardHp == null ? 1 : p.guardHp / C.guard.time), active: !!p.guarding },
      ...TOOL_AT.map((k, i) => { // 지금 든 도구는 밝게. 펜은 Q를 한 번 더 누르면 돌아오므로 글쇠를 안 적는다(지우개는 길게 누르기)
        const id = C.tools[k].id, cd = id === 'brush' ? (p.maskCd ? p.maskCd.hold : 0) / C.brush.hold.cooldown : 0;
        return { icon: id, key: ['', 'Q', ''][i], ready: cd <= 0, cd, active: id === 'eraser' ? !!(p.swing || p.press && p.press.mode === 'hold') : (p.tool || 0) === k };
      }),
      { icon: 'bubble', key: 'E', ready: p.meleeCd <= 0, cd: p.meleeCd / C.shout.cooldown, active: p.shoutT > 0 || bubbles.length > 0 },
      { icon: 'bucket', key: 'F', ready: !(p.lobCd > 0), cd: (p.lobCd || 0) / C.lob.cooldown, active: false },
      { icon: 'vape', key: 'R', ready: clipOn, fill: Math.min(1, run.clippy / need), fillC: clipHot && blink ? '#fde047' : '#2dd4bf', active: p.vapeT > 0 },
      { icon: 'bolt', key: '', ready: full, cd: 1 - Math.min(1, p.bond / C.bond.max), active: p.tempT > 0 }
    ];
    if (clipHot) { ctx.globalAlpha = 0.65 + 0.35 * Math.sin(time * 7); pxRound(TOOL.x - 2, toolY(7) - 2, TOOL.s + 4, '#fde047'); ctx.globalAlpha = 1; }
    tools.forEach((t, i) => drawTool(TOOL.x, toolY(i), t));
    drawNoCool();
    ctx.fillStyle = CSP.line; for (const i of [2, 5]) ctx.fillRect(TOOL.x, toolY(i) - 4, TOOL.s, 1);
    // 내비게이터(지도): 맨 왼쪽 세로 띠. 칸을 늘려 띠를 꽉 채운다
    const g = floor.map, gap = 1, side = g.grid_w - 1, nw = NAV.w - 2; // 가운데 줄 큰 방은 띠를 거의 채우고(3:5), 작은 방은 양옆에 작게
    const cw = Math.min(Math.floor(nw * (side ? 0.62 : 1)), Math.floor((Math.floor((VP.h - 18 + gap) / g.grid_h) - gap) * 3 / 5)), ch = Math.round(cw * 5 / 3);
    const sw = side ? Math.floor((nw - cw) / side) - gap : cw;
    cspBox(NAV.x, UI.top + 3, NAV.w, VP.h - 6);
    ctx.fillStyle = CSP.well; ctx.fillRect(NAV.x + 1, UI.top + 14, NAV.w - 2, VP.h - 18);
    const my = UI.top + 14 + Math.floor((VP.h - 18 - g.grid_h * (ch + gap) + gap) / 2);
    const mx = NAV.x + 1 + Math.floor((nw - cw - side * (sw + gap)) / 2), col = floor.map.rooms[floor.map.start].x;
    drawNavArt(mx + col * (sw + gap), my, cw, g.grid_h, ch + gap); // 가운데 줄 방 칸마다 그 방 그림(3:5)
    drawMap(mx, my, cw, ch, gap, true, sw);
    // 레이어 패널: 땍꾸 · 열쇠 · 골드 · 몰입 · 클리피 · 아이템
    const { rx, rw, ly, rowH, h: lh } = layerPanel();
    cspBox(rx, ly, rw, lh);
    for (let i = 0; i < 6; i++) {
      const y = ly + 11 + i * rowH;
      ctx.fillStyle = i === 0 ? CSP.sel : CSP.row; ctx.fillRect(rx + 1, y, rw - 2, rowH - 1);
      ctx.fillStyle = CSP.line; ctx.fillRect(rx + 1, y + rowH - 1, rw - 2, 1);
      ctx.fillStyle = i ? CSP.icon : PX.white; ctx.fillRect(rx + 3, y + 11, 3, 2); ctx.fillRect(rx + 4, y + 10, 1, 4); // 눈 아이콘
      ctx.fillStyle = PX.white; ctx.fillRect(rx + 9, y + 3, 17, 17); // 썸네일
    }
    const thumb = i => ly + 11 + i * rowH + 3, chip = (y, rim, face, s) => { // 동전 · 클리피
      ctx.fillStyle = '#1c1917'; ctx.beginPath(); ctx.arc(rx + 17.5, y + 8.5, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(rx + 17.5, y + 8.5, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = face; ctx.beginPath(); ctx.arc(rx + 17.5, y + 8.5, 5, 0, Math.PI * 2); ctx.fill();
      pixelText(s, rx + 18, y + 6, '#1c1917', 1, 'center');
    };
    const ava = sprite(PARTNER.avatar);
    if (ava) { const k = (AVATAR_SHEET[PARTNER.avatar] || { cell: 40 }).cell / 40; ctx.drawImage(ava, 8 * k, 2 * k, 24 * k, 24 * k, rx + 9, thumb(0), 17, 17); }
    for (let i = 0; i < Math.ceil(mh); i++) { // HP 칸
      const x = rx + 30 + i * 8, y = thumb(0) + 14;
      const cap = Math.min(1, mh - i), fill = Math.max(0, Math.min(cap, p.hp - i));
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, Math.round(6 * cap), 4);
      ctx.fillStyle = PX.white; ctx.fillRect(x + 2, y + 2, Math.max(0, Math.round((6 * cap - 3) * (fill / cap || 0))), 1);
    }
    const sync = p.tempT > 0 ? Math.min(10, Math.ceil(p.tempT / C.bond.temp_duration * 10)) : Math.floor(p.bond / C.bond.max * 10), syncInk = full && Math.floor(time * 6) % 2 ? '#fde047' : '#f9a8d4'; // 10칸. 몰입 중에는 남은 시간만큼 줄어든다
    ctx.fillStyle = '#f9a8d4'; ctx.fillRect(rx + 12, thumb(3) + 3, 11, 11);
    drawSegments(rx + 30, thumb(3) + 14, 10, sync, 6, 4, 1, syncInk, CSP.well);
    chip(thumb(2), '#ca8a04', '#facc15', 'G');
    drawPickup('key', rx + 18, thumb(1) + 8);
    chip(thumb(4), '#facc15', '#2dd4bf', 'C');
    // 개수는 채팅 글자의 두 배 크기로 오른쪽 끝에
    const bigNum = (i, s, color, right) => pxText(s, right - pxWidth(s) * 2 - 2, thumb(i) - 5, color, true, 2), nx = rx + rw - 4, of = run.clippy < need ? '/' + need : ''; // 다 모으면 숫자만 크게
    bigNum(1, String(run.keys), '#fdba74', nx); bigNum(2, String(run.bits), '#fde047', nx);
    pxText(of, nx - pxWidth(of), thumb(4) + 5, CSP.sub); bigNum(4, String(run.clippy), clipHot && blink ? '#fde047' : '#5eead4', nx - pxWidth(of) - 1);
    pxText('/10', nx - pxWidth('/10'), thumb(3) + 5, CSP.sub); bigNum(3, String(sync), syncInk, nx - pxWidth('/10') - 1);
    drawSegments(rx + 30, thumb(4) + 14, need, Math.min(need, run.clippy), Math.max(1, Math.floor(70 / need) - 1), 4, 1, clipHot && blink ? '#fde047' : '#2dd4bf', CSP.well);
    // 이름: 채팅과 같은 크기. 아래에 막대가 있는 줄은 위로 붙인다
    const name = (i, s, low) => pxText(s, rx + 30, thumb(i) + (low ? 2 : -2), i ? CSP.text : PX.white, true);
    const state = p.tempT > 0 ? '몰입 중' : p.exhaustT > 0 ? `지침 ${Math.ceil(p.exhaustT)}초` : full ? '곧 몰입' : '작업 중';
    name(0, PARTNER.child); pxText(state, rx + 33 + pxWidth(PARTNER.child, true), thumb(0) - 2, '#fee2e2');
    name(1, '열쇠', true); name(2, '골드', true); name(3, '몰입'); name(4, '클리피'); name(5, `아이템 ${heldItems().length}`, !run.buffs.length);
    // 아이템: 방금 먹은 것이 썸네일에, 그 전 것들은 줄 오른쪽에 자리가 되는 만큼(버프 글자가 있으면 비운다)
    const got = heldItems().reverse(), fit5 = run.buffs.length ? 0 : Math.floor((rw - 35 - pxWidth(`아이템 ${heldItems().length}`, true)) / 19);
    if (!got.length) { ctx.fillStyle = '#a78bfa'; ctx.fillRect(rx + 13, thumb(5) + 4, 9, 9); }
    got.slice(0, 1 + fit5).forEach((id, i) => {
      const x = i ? rx + rw - 1 - i * 19 : rx + 9;
      if (i) { ctx.fillStyle = PX.white; ctx.fillRect(x, thumb(5), 17, 17); }
      ctx.save(); ctx.beginPath(); ctx.rect(x, thumb(5), 17, 17); ctx.clip(); drawItemGem(x + 8, thumb(5) + 8, id); ctx.restore();
    });
    const ty = UI.top + 3 + coachH();
    if (foePanelOn()) drawFoePick(); else drawChat(rx, ty, rw, ly - 4 - ty); // 실시간 채팅(대사 · 강좌). 골라 싸우기에서는 그 자리에 소환 칸
    if (clipHot) drawClipFx(TOOL.x, toolY(7));
    drawLiveHud();
    if (cutIn) drawCutIn();
    drawBossBar();
  }
  // 게임 화면 왼쪽 위: LIVE 배지(점 깜빡) · 시청자 수 / 오른쪽 위: 체력 하트
  const HEART = ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'];
  function drawHeart(x, y, z, fill, blink) { // fill 0~1: 왼쪽부터 채운다(반 칸 = 0.5)
    const fx = Math.round(7 * fill);
    ctx.drawImage(cachedArt(`heart${z}_${fx}_${!!blink}`, 7 * z + 2, 6 * z + 2, () => {
      ctx.translate(1, 1); // 검은 테 한 점
      const each = f => HEART.forEach((row, j) => { for (let k = 0; k < 7; k++) if (row[k] === 'X') f(k, j); });
      ctx.fillStyle = '#0c0a09'; each((k, j) => ctx.fillRect(k * z - 1, j * z - 1, z + 2, z + 2));
      each((k, j) => { ctx.fillStyle = k < fx ? (blink ? '#fca5a5' : '#ef4444') : '#44403c'; ctx.fillRect(k * z, j * z, z, z); });
      if (fx >= 2) { ctx.fillStyle = '#fecaca'; ctx.fillRect(z, z, z, z); } // 반짝이
    }), x - 1, y - 1);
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
      // 왼쪽 아래: 이번 판을 한 시간(이어하기는 저장한 때부터 잇는다)
      const s = Math.floor(run.playT), pt = [Math.floor(s / 60), s % 60].map(n => String(n).padStart(2, '0')).join(' : '), py = VP.y + VP.h - 33;
      ctx.fillStyle = 'rgba(12,10,9,0.8)'; ctx.fillRect(bx, py, pxWidth(pt, true) * 2 + 12, 26);
      pxText(pt, bx + 6, py + 1, PX.white, true, 2);
    }
    const mh = maxHp(), n = Math.ceil(mh - 1e-6), z = 3, gap = 4, hw = 7 * z;
    const low = player.hp <= 1 && player.hp > 0 && Math.floor(time * 4) % 2 === 0;
    for (let i = 0; i < n; i++) {
      const x = VP.x + VP.w - 10 - (n - i) * (hw + gap) + gap, y = VP.y + 7;
      drawHeart(x, y, z, Math.max(0, Math.min(1, player.hp - i)) / Math.min(1, mh - i) * Math.min(1, mh - i), low);
    }
    drawRefill();
  }

  // Tab: 큰 지도
  function drawBigMap() {
    const g = floor.map, cw = 12, ch = 20, gap = 3; // 방과 같은 3:5
    const w = g.grid_w * (cw + gap), h = g.grid_h * (ch + gap);
    ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0, 0, W, H);
    drawMap(Math.round((W - w) / 2) + 50, Math.round((H - h) / 2), cw, ch, gap);
  }

  function slotText() {
    const parts = [];
    for (const b of run.buffs) parts.push(`${b.name || (ITEM[b.id] && ITEM[b.id].name) || '버프'} ${Math.ceil(b.t)}초`); // 룰렛 버프는 아이템이 아니다
    return parts.join(' · ');
  }
  // 마우스를 올리면 뜨는 설명: 바닥 · 받침대 · 상점 아이템, 왼쪽 도구 칸 모두, 레이어 패널의 아이템 줄
  const tipText = (name, desc) => `<b>${name}</b><br><span class="dim">${desc}</span>`;
  const itemTip = id => `${iconHtml(id)}${tipText(ITEM[id].name, ITEM[id].desc)}`;
  const gearTip = k => `<img src="${pickupIcon(k)}" alt="" style="width:16px;height:16px;image-rendering:pixelated">${tipText(...slotInfo({ kind: k }))}`;
  function hoverTip() {
    if (mode !== 'run' || talk || !player || player.dead) return null;
    const mx = mouse.sx, my = mouse.sy;
    if (noCoolShown() && inBox(noCoolBox())) return tipText(`노쿨모드 ${noCool ? '켜짐' : '꺼짐'}`, '쿨타임 없이 기술을 씁니다');
    if (noCoolShown() && inBox(refillBox())) return tipText('체력 초기화', '하트를 다시 가득 채웁니다');
    if (mouse.on && room) {
      const w = mouseWorld(), R = C.item_tip_radius;
      const near = (x, y) => Math.hypot(w.x - x, w.y - y) < R;
      const ped = roomState.pedestal;
      if (ped && !touchedPedestal() && near(itemX(), pedestalY() - 10)) return itemTip(ped.item);
      for (const sl of roomState.shop || []) if (sl.kind === 'item' && !sl.sold && near(slotX(sl), sl.y - 10))
        return itemTip(sl.item) + `<br><span class="dim">${sl.cur === 'hp' ? `체력 ${sl.price}` : `골드 ${sl.price}`}</span>`;
      for (const it of roomState.pickups) if (it.kind === 'item' && it.item && near(it.x, it.y - 2)) return itemTip(it.item);
      return null;
    }
    if (mx >= TOOL.x && mx < TOOL.x + TOOL.s) for (let i = 0; i < 9; i++) if (my >= toolY(i) && my < toolY(i) + TOOL.s) {
      const tl = C.tools[TOOL_AT[i - 2]], [key, name, desc] = tl ? [['', 'Q ', '길게 클릭 '][i - 2], tl.label, tl.desc + (i === 3 ? ' · 긋고 떼면 펜' : '')] : skillTips(player.form)[i < 2 ? i : i - 3];
      return tipText(`${key} ${name}`.trim(), desc);
    }
    const { rx, rw, ly, rowH } = layerPanel(), iy = ly + 11 + 5 * rowH;
    if (mx >= rx && mx < rx + rw && my >= iy && my < iy + rowH)
      return heldItems().length + run.gear.length ? heldItems().map(itemTip).concat(run.gear.map(gearTip)).map(s => `<div class="it">${s}</div>`).join('') : tipText('아이템', '아직 없음');
    return null;
  }
  // 둥근 말풍선: 커서 위쪽에 뜨고(자리가 없으면 아래쪽), 꼬리가 커서를 가리킨다
  function tipBubble(s) {
    const up = mouse.sy > H * 0.4, right = mouse.sx > W / 2;
    return `<div class="bubble ${s.split('class="it"').length > 5 ? 'many ' : ''}${up ? 'up' : 'down'} ${right ? 'rt' : 'lf'}" style="${right ? `right:${(W - mouse.sx - 16) * K}px` : `left:${(mouse.sx - 16) * K}px`};top:${(mouse.sy + (up ? -14 : 14)) * K}px">${s}</div>`;
  }
  function updateInfo() {
    const p = player, f = p.form;
    const boss = enemies.find(e => e.isBoss && e.spawnT <= 0), tip = hoverTip();
    const { rx, ly, rowH } = layerPanel(), lt = i => ly + 11 + i * rowH; // 레이어 i번째 줄
    const rows = [
      { l: 4, t: 2.5, s: '파일　편집　페이지 관리　레이어　선택 범위　필터　창　도움말', c: 'tiny menu' },
      { l: 236, t: 2.5, s: `<b>${stageTitle()}.clip</b> <span class="ttl">(${VIEW.z * 100}%)</span>`, c: 'tiny' },
      { r: 4, t: 2.5, s: deadlineText() || '', c: 'tiny' },
      { l: 4, t: H - UI.bottom + 2.5, s: `${VIEW.z * 100}%`, c: 'tiny ttl' },
      { l: NAV.x + 3, t: UI.top + 4, s: '내비게이터', c: 'tiny ttl' },
      !foePanelOn() && { l: rx + 3, t: ly + 1, s: '레이어', c: 'tiny ttl' },
      { l: rx + 30, t: lt(5) + 16, s: slotText(), c: 'tiny' } // 버프(줄 이름은 캔버스에 크게: drawHud)
    ];
    if (fullView) rows.length = 0;
    const html = rows.filter(r => r && r.s).map(r =>
      `<div class="row ${r.c || ''}" style="${r.r != null ? `right:${r.r * K}px` : `left:${r.l * K}px`};top:${r.t * K}px${r.w ? `;width:${r.w * K}px` : ''}">${r.s}</div>`).join('') + (tip ? tipBubble(tip) : '');
    if (html !== infoEl._last) { infoEl.innerHTML = html; infoEl._last = html; }
  }

  // 형태의 기술 이름 목록 (Tab 창 · 도감)
  // 왼쪽 도구 칸의 기술 여섯(칸 순서대로, 펜 · 퀵마스크 · 지우개는 빼고): [글쇠, 이름, 설명]. 칸에 마우스를 올릴 때와 기술 목록이 같이 쓴다
  function skillTips(f) {
    const N = Object.assign({}, f.attacks, PARTNER && PARTNER.skill_names || {});
    return [
      ['Space', N.move || C.move_skills.dash.label, '미끄러지며 지나가는 길의 적 탄을 지움'],
      ['Shift', N.guard, `꾹 누르는 동안(최대 ${C.guard.time}초) 탄 · 적이 몸을 그냥 지나감 · 다 닳으면 ${C.guard.repair_time}초 동안 고침`],
      ['E', N.melee, '"악!" 말풍선이 커서 쪽으로 벽까지 날아감 · 적과 장애물을 모두 관통 · 적 탄을 터뜨림'],
      ['F', N.lob, `커서 쪽으로 던짐 · 맞은 적은 ${C.lob.stun}초 정지(보스 ${C.lob.boss_stun}초) · 숨은 적을 끌어냄`],
      ['R', N.special || '전자담배의 호흡!', `안개가 깔리고 ${C.vape.time}초 동안 나만 빼고 모두 ${C.vape.slow * 100}% 속도 · 클리피 ${run ? clippyNeed() : C.clippy.need}개를 모으면 사용`],
      ['자동', N.temp || '몰입 모드', `시간이 지나거나 적을 지우면 몰입이 참 · 가득 차면 저절로 ${C.bond.temp_duration}초 동안 강해지고 한 번에 ${C.bond.shots}발씩 나감`]
    ];
  }
  function skillLines(f) {
    const N = Object.assign({}, f.attacks, PARTNER && PARTNER.skill_names || {});
    return `원거리 (마우스 왼쪽) <b>${N.shot}</b> <span class="dim">${C.shot_labels[f.shot]}</span><br>
      ${skillTips(f).slice(0, 5).map(([key, name, desc]) => `${key} <b>${name}</b> <span class="dim">${desc}</span><br>`).join('')}
      Q <b>퀵마스크</b> <span class="dim">끌어서 칠함 · ${C.brush.hold.life}초 남고 닿은 적은 못 움직임(피해 없음) · 긋고 떼면 펜 · 쿨타임이 차야 듦</span><br>
      끌기 <b>레이어 마스크</b> <span class="dim">펜을 든 채 끌면 선이 적 탄을 지움</span><br>
      길게 눌렀다 떼기 <b>지우개</b> <span class="dim">커서 쪽 ${ERASER.arc}도를 왕복으로 휘둘러 적을 크게 밀치고 적 탄을 지움</span>`;
  }

  const pickupIcons = {};
  function pickupIcon(kind) { // 바닥에 그리는 하트 그림을 선택창에서도 쓴다
    if (!pickupIcons[kind]) {
      const cv = document.createElement('canvas'), game = ctx; cv.width = cv.height = 12;
      ctx = cv.getContext('2d'); drawPickup(kind, 6, 6); ctx = game;
      pickupIcons[kind] = cv.toDataURL();
    }
    return pickupIcons[kind];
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
    const items = heldItems().map(id => `${iconHtml(id)}${ITEM[id].name} <span class="dim">${ITEM[id].desc}</span>`).concat(run.gear.map(k => { const [n, d] = slotInfo({ kind: k }); return `${n} <span class="dim">${d}</span>`; })).join('<br>') || '없음';
    const codes = Object.keys(C.code_families).map(k =>
      `${C.code_families[k]} ${run.codes[k] || 0} <span class="dim">(저장 ${save.codes[k] || 0})</span>`).join(' · ');
    const html = `<div class="ptitle">형태 정보</div>
      <b>${f.name}</b><br>
      단계 ${C.stage_labels[f.stage]}<br>

      공격 ${st('attack')} · ${bonusRate() > 1e-6 ? `보너스 탄 ${bonusRate() >= 1 ? `클릭마다 ${+bonusRate().toFixed(1)}발` : `약 ${+(1 / bonusRate()).toFixed(1)}번 클릭마다`} · ` : ''}이동 ${st('speed')} · 사거리 ${st('range')}<br>
      용량 <b>${playerCapacity()}${C.capacity.unit}</b> <span class="dim">(강함을 한 숫자로 본 값)</span>
      <div class="ptitle">기술</div>${skillLines(f)}
      <div class="ptitle">아이템</div>${items}
      <div class="ptitle">소스 코드 · 골드 ${run.bits} · 열쇠 ${run.keys} · 클리피 ${run.clippy}/${clippyNeed()}</div>${codes}
      <div class="dim">시드 ${run.seed}</div>`;
    if (panelEl._last !== html) { panelEl.innerHTML = html; panelEl._last = html; }
    panelEl.style.display = 'block';
  }

  // ---------- 작업실 · 타이틀 · 결과 ----------
  const HUB_MAIN_ALL = [
    { id: 'continue', label: '이어하기', sub: () => `${checkpointLabel()}부터 (Ctrl+S로 저장한 곳)` },
    { id: 'go', label: '원고 그리기', sub: () => {
      const sp = setupPick();
      return `${sp.partner.child} / ${sp.world.name} ${stageLabel(sp)} / ${modeLabel(sp.diff, sp.level)}`;
    } },
    { id: 'tutorial', label: '연습', sub: () => practiceOpen() ? '조작 배우기 · 택청자들과 싸우기' : '잠김 · 스토리 모드 1스테이지를 깨면 열려요' },
    { id: 'upgrade', label: '상점', sub: () => `기록 조각 ${save.fragments} · 골드 ${save.gold}` },
    { id: 'dex', label: '소재', sub: () => '등장 캐릭터 · 아이템' },
    { id: 'options', label: '설정', sub: () => '게임 · 소리 · 화면' },
    { id: 'wipe', label: '초기화', sub: () => '저장을 처음으로' }
  ];
  // 연습: 두 가지 중에서 고른다. go는 newRun의 tutorial 값
  const HUB_PRACTICE = [
    { label: '조작 배우기', sub: '나이트봇과 하나씩 해 보기', go: true },
    { label: '택청자들과 싸우기', sub: '원하는 택청자들과 매니저를 불러 싸우기', go: 'free' },
    { label: '돌아가기', sub: 'Esc' }
  ];
  function hubMain() { return HUB_MAIN_ALL.filter(m => m.id !== 'continue' || checkpointLabel()); }
  // 원정 준비: 열린 파트너 · 월드 · 난이도 중에서 고른다 (save.last에 남긴다)
  function setupLists() {
    return {
      partners: D.partners,
      worlds: D.worlds,
      diffs: Object.keys(C.difficulty).filter(id => Core.Meta.difficultyUnlocked(save, C.difficulty[id]))
    };
  }
  function setupPick() {
    const L = setupLists(), last = save.last;
    const partner = L.partners.find(p => p.id === last.partner) || L.partners[0];
    const world = L.worlds.find(w => w.id === last.world) || L.worlds[0];
    const diffId = L.diffs.includes(last.difficulty) ? last.difficulty : 'story';
    const stages = stageList(world);
    return { partner, world, stages, floor: stages[last.floor] ? last.floor : 0, diffId, diff: C.difficulty[diffId], level: C.levels[last.level] ? last.level : 'normal' };
  }
  const modeLabel = (diff, level) => diff.practice ? diff.label : `${diff.label} · ${C.levels[level].label}`; // 평화는 체력이 안 닳아 난이도가 없다
  const stageLabel = sp => sp.stages[sp.floor].special ? '스페셜 스테이지' : `${sp.floor + 1}. ${sp.stages[sp.floor].name}`;
  function cycleSetup(row, step) {
    const L = setupLists(), sp = setupPick();
    const turn = (list, cur) => list[(list.indexOf(cur) + step + list.length) % list.length];
    if (row === 0) save.last.partner = turn(L.partners, sp.partner).id;
    if (row === 1) save.last.world = turn(L.worlds, sp.world).id;
    if (row === 2) save.last.floor = turn([...sp.stages.keys()], sp.floor);
    if (row === 3) save.last.difficulty = turn(L.diffs, sp.diffId);
    if (row === 5) save.last.level = turn(Object.keys(C.levels), sp.level);
    PARTNER = setupPick().partner;
    writeSave();
  }
  function goHub() {
    mode = 'hub';
    hub = { page: 'main', sel: 0, ask: null, line: '' };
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
  let PXF = D.font; // 마지막 캠 화면의 말풍선만 한 단계 작은 글자판(D.font.small, 글자 순서는 같다)으로 잠깐 바꿔 그린다
  const PXF_AT = {};
  if (PXF) for (let i = 0; i < PXF.chars.length; i++) PXF_AT[PXF.chars[i]] = i;
  const fontTint = {};
  function fontSheet(color) {
    const base = sprite(PXF.src);
    if (!base) return null;
    const key = PXF.src + color; let c = fontTint[key];
    if (!c) {
      c = fontTint[key] = document.createElement('canvas');
      c.width = base.width; c.height = base.height;
      const g = c.getContext('2d');
      g.drawImage(base, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    }
    return c;
  }
  function pxAdv(ch) { const i = PXF_AT[ch]; return i == null ? PXF.cw - 1 : PXF.adv[i]; }
  // 보스가 등장하거나 말하는 동안(조작이 멈춘 동안): 말하는 쪽만 밝고 둘레는 어둡다
  let vignetteK = 0;
  function drawBossVignette() {
    const at = mode === 'run' && (bossIntro ? bossIntro.boss : talk && talk.boss ? talk.by || player : null);
    vignetteK = at ? Math.min(1, vignetteK + 0.05) : 0;
    if (!at) return;
    const size = at === player ? AVATAR_SIZE : drawSizeOf(at), z = VIEW.z;
    const x = VIEW.cx + (at.x - cam.x) * z, y = VIEW.cy + (at.y - size / 2 - cam.y) * z, r = size * z;
    const gr = ctx.createRadialGradient(x, y, r * 0.75, x, y, r * 2.6);
    gr.addColorStop(0, 'rgba(8,6,10,0)'); gr.addColorStop(0.45, `rgba(8,6,10,${0.55 * vignetteK})`); gr.addColorStop(1, `rgba(8,6,10,${0.88 * vignetteK})`);
    ctx.fillStyle = gr; ctx.fillRect(VP.x, VP.y, VP.w, VP.h);
  }
  // 보스 등장: 판이 붉게 깜빡이고(0.3초마다 켜고 끔) 가운데 위아래로 WARNING 띠. 흰 글자 · 검은 테두리, 2배 크기
  function drawWarning() {
    if (warnT <= 0 || mode !== 'run') return;
    const on = Math.floor(warnT / 0.3) % 2 === 0;
    ctx.save(); ctx.beginPath(); ctx.rect(VP.x, VP.y, VP.w, VP.h); ctx.clip();
    if (on) { ctx.fillStyle = 'rgba(220,38,38,0.28)'; ctx.fillRect(VP.x, VP.y, VP.w, VP.h); }
    const z = 2, txt = 'WARNING  WARNING', tw = pxWidth(txt, true) * z, cy = Math.round(VP.y + Math.max(50, VP.h * 0.16)); // 가운데 선 보스를 가리지 않게 위쪽
    for (const yy of [cy - 14, cy + PXF.line * z + 6]) { ctx.fillStyle = on ? '#dc2626' : '#7f1d1d'; ctx.fillRect(VP.x, yy, VP.w, 4); }
    ctx.fillStyle = 'rgba(17,24,39,0.82)'; ctx.fillRect(VP.x, cy - 10, VP.w, PXF.line * z + 16);
    const x0 = Math.round(VP.x + (VP.w - tw) / 2);
    pxText(txt, x0, cy, on ? '#fef2f2' : '#f87171', true, z);
    const age = bossIntro ? C.boss_warning.time - bossIntro.t - 0.3 : 0;
    if (age > 0) { // 보스 이름: WARNING 바로 밑 띠(보스는 맵 아래쪽이라 안 가린다), 큰 글자가 오른쪽에서 들어온다
      const s = enemyName(bossIntro.boss), nz = 3, k = 1 - Math.pow(1 - Math.min(1, age / 0.25), 3), bh = PXF.line * nz + 14, by = cy + PXF.line * z + 16, bw = Math.round(VP.w * k);
      ctx.fillStyle = '#dc2626'; ctx.fillRect(VP.x, by - 3, bw, bh + 6);
      ctx.fillStyle = '#0c0a09'; ctx.fillRect(VP.x, by, bw, bh);
      pxText(s, Math.round(VP.x + (VP.w - pxWidth(s, true) * nz) / 2 + (1 - k) * VP.w), by + 7, '#fde047', true, nz);
    }
    ctx.restore();
  }
  function pxWidth(str, bold) { let w = 0; for (const ch of str) w += pxAdv(ch); return w + (bold && str ? 1 : 0); }
  // 글 한 덩어리를 작은 그림으로 만들어 두고 한 번에 찍는다. 글자판(색)마다 따로 모은다
  const strips = new WeakMap();
  function pxStrip(sh, str, bold, line) { // line: 외곽선 색의 글자판. 있으면 사방 한 점씩 테를 둘러 둔다
    let m = strips.get(sh); if (!m) strips.set(sh, m = new Map());
    const k = (line ? '2' : bold ? '1' : '0') + str;
    let cv = m.get(k);
    if (!cv) {
      if (m.size > 300) m.clear(); // 시계 · 점수처럼 계속 바뀌는 글이 쌓이지 않게
      m.set(k, cv = document.createElement('canvas')); cv.width = pxWidth(str) + PXF.cw + 1; cv.height = PXF.ch;
      if (line) {
        const edge = pxStrip(line, str, bold), face = pxStrip(sh, str, bold);
        cv.width += 2; cv.height += 2;
        const c = cv.getContext('2d');
        for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) c.drawImage(edge, dx, dy);
        c.drawImage(face, 1, 1);
        return cv;
      }
      const c = cv.getContext('2d');
      let x = 0;
      for (const ch of str) {
        const i = PXF_AT[ch] != null ? PXF_AT[ch] : PXF_AT['?'], sx = (i % PXF.cols) * PXF.cw, sy = Math.floor(i / PXF.cols) * PXF.ch;
        for (let b = 0; b <= (bold ? 1 : 0); b++) c.drawImage(sh, sx, sy, PXF.cw, PXF.ch, x + b, 0, PXF.cw, PXF.ch);
        x += pxAdv(ch);
      }
    }
    return cv;
  }
  function pxText(str, x, y, color, bold, scale) {
    const sh = fontSheet(color), z = scale || 1;
    if (!sh || !str) return;
    const cv = pxStrip(sh, String(str), bold);
    ctx.drawImage(cv, x, y, cv.width * z, cv.height * z);
  }
  const PX = { ink: '#1c1917', dim: '#625d59', red: '#b91c1c', paper: '#ececec', bar: '#dad8d8', rim: '#8e8c8c', off: '#aaa8a8', line: '#0c0a09',
    shadow: '#2a2522', sel: '#fde0dc', selLine: '#dc2626', white: '#ffffff' };
  const docCache = {};
  function parseDoc(html) {
    if (!docCache[html]) {
      const keys = Object.keys(docCache); if (keys.length > 40) delete docCache[keys[0]];
      docCache[html] = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstChild;
    }
    return docCache[html];
  }
  // 매 프레임 그리는 채팅용: 같은 글 · 같은 자리면 지난 배치를 다시 쓴다(돌려받은 목록은 고치지 않는다)
  const layCache = new Map();
  function layoutHtml(html, x, y, w) {
    const k = [x, y, w, html].join('|');
    let l = layCache.get(k);
    if (!l) { if (layCache.size > 200) layCache.clear(); layCache.set(k, l = layoutDoc(parseDoc(html), x, y, w)); }
    return l;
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
        if (cl.contains('pic')) { // 도감 그림 칸
          newline(); ops.push({ pic: n.dataset, x: x0, y }); y += dexPic() + 4; continue;
        }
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
        if (cl.contains('sky')) s2.color = '#0284c7'; // 도감의 매니저 이름
        if (cl.contains('bot')) s2.color = '#3ea6ff'; // 나이트봇: 이름은 하늘색, 글은 옅은 하늘색
        if (cl.contains('botsay')) s2.color = '#c4e6ff';
        if (cl.contains('gold')) s2.color = '#a16207';
        if (cl.contains('x2')) s2.big = true; // 굵기는 그대로 두 배
        if (cl.contains('big')) { s2.big = true; s2.bold = true; }
        if (cl.contains('ptitle')) { s2.color = PX.red; s2.bold = true; }
        if (cl.contains('foot')) s2.color = st.color;
        const pc = /\bpc(\d)\b/.exec(n.className); if (pc) s2.color = NICK_COLORS[+pc[1]]; // 시청자 이름: 옅은 색
        if (cl.contains('check')) { // 확인된 계정 배지(흰 동그라미에 체크)
          ['..XXXXX..', '.XXXXXXX.', 'XXXXXXXoX', 'XXXXXXoXX', 'XoXXXoXXX', 'XXoXoXXXX', 'XXXoXXXXX', '.XXXXXXX.', '..XXXXX..'].forEach((row, j) => { for (let k = 0; k < 9; k++) if (row[k] !== '.') ops.push({ r: [x + 3 + k, y + 1 + j, 1, 1], c: row[k] === 'X' ? '#e7e5e4' : '#10233f' }); });
          x += 13; lineStart = false; continue;
        }
        if (cl.contains('shield')) { // 매니저 방패 배지(파란 방패 · 밝은 테두리)
          const sx = x + 2, sy = y + 1, S = ['XXXXXXXXX', 'XXXXXXXXX', 'XXXXXXXXX', 'XXXXXXXXX', 'XXXXXXXXX', '.XXXXXXX.', '.XXXXXXX.', '..XXXXX..', '...XXX...', '....X....'];
          S.forEach((row, j) => { for (let k = 0; k < 9; k++) if (row[k] === 'X') ops.push({ r: [sx + k, sy + j, 1, 1], c: cl.contains('bot') ? '#3ea6ff' : (j > 0 && j < 5 && k > 0 && k < 4) ? '#bfdbfe' : '#3b82f6' }); });
          x += 13; lineStart = false; continue;
        }
        if (cl.contains('sw')) { // 켬 · 끔 스위치: 켜면 초록에 손잡이 오른쪽, 끄면 회색에 손잡이 왼쪽
          const on = cl.contains('on');
          ops.push({ r: [x, y + 1, 24, 11], c: PX.line }, { r: [x + 1, y + 2, 22, 9], c: on ? '#16a34a' : PX.off }, { r: [on ? x + 13 : x + 2, y + 3, 9, 7], c: PX.white });
          x += 27; lineStart = false; continue;
        }
        if (cl.contains('vol')) { // 소리 크기 막대 10칸
          for (let k = 0; k < 10; k++) ops.push({ r: [x + 4 + k * 6, y + 2, 5, 9], c: k < n.dataset.vol ? PX.ink : '#d6d3d1' });
          ops.push({ hit: [x + 2, y, 64, 13], vol: true });
          x += 68; lineStart = false; continue;
        }
        const block = tag === 'DIV' || (cl.contains('dim') && node.classList && node.classList.contains('opt'));
        if (!block) {
          const xa = x; walk(n, s2);
          if (n.dataset.d) ops.push({ hit: [Math.min(xa, x) - 3, y - 1, Math.abs(x - xa) + 6, PXF.line + 2], d: n.dataset.d });
          continue;
        }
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
          if (n.dataset.i) ops.splice(at, 0, { hit: [x0, top - 1, w, y - top + 1], i: +n.dataset.i });
          if (cl.contains('sel')) { // 고른 줄: 옅은 빨강 단색 + 빨간 1px 테 + ▶
            ops.splice(at, 0, { r: [x0, top - 1, w, y - top + 1], c: PX.selLine }, { r: [x0 + 1, top, w - 2, y - top - 1], c: PX.sel });
            for (let k = 0; k < 4; k++) ops.push({ r: [x0 + 3 + k, top + 3 + k, 1, 7 - k * 2], c: PX.selLine }); // ▶ 도트 삼각형
          }
          indent = ind0;
        }
        if (cl.contains('dim') && node.classList.contains('opt')) indent = ind0;
        x = x0 + indent;
      }
    }
    walk(root, { color: PX.ink, bold: false, big: false });
    newline();
    return { ops, y };
  }
  // 맥풍 도트 창: 둥근 모서리 · 회색 테 · 회색 제목 줄(신호등 점 셋) · 밝은 회색 바탕 · 단색 그림자
  function pxWindow(x, y, w, h) {
    const round = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y + 3, w, h - 6); [3, 1, 1].forEach((d, i) => { ctx.fillRect(x + d, y + i, w - d * 2, 1); ctx.fillRect(x + d, y + h - 1 - i, w - d * 2, 1); }); };
    round(x + 2, y + 3, w + 2, h + 2, PX.shadow);
    round(x - 1, y - 1, w + 2, h + 2, PX.rim);
    round(x, y, w, h, PX.bar);
    ctx.fillStyle = PX.paper; ctx.fillRect(x, y + 11, w, h - 14); ctx.fillRect(x + 1, y + h - 3, w - 2, 2); ctx.fillRect(x + 3, y + h - 1, w - 6, 1);
    ctx.fillStyle = '#bdbbbb'; ctx.fillRect(x, y + 10, w, 1);
    [['#ef4444', 5], ['#f59e0b', 13], ['#22c55e', 21]].forEach(([c, dx]) => {
      ctx.fillStyle = c; ctx.fillRect(x + dx - 2, y + 3, 5, 4); ctx.fillRect(x + dx - 1, y + 2, 3, 6);
    });
  }
  // 방송 켜기 · 끄기 버튼(붉은 둥근 칸 + 녹화 점)을 그리기 목록 ops에 넣는다
  function liveButton(ops, t, bx, y, bw, bh, on) {
    ops.push({ r: [bx + 2, y, bw - 4, bh], c: PX.line }, { r: [bx, y + 2, bw, bh - 4], c: PX.line });
    ops.push({ r: [bx + 2, y + 1, bw - 4, bh - 2], c: on ? '#ef4444' : '#b91c1c' }, { r: [bx + 1, y + 2, bw - 2, bh - 4], c: on ? '#ef4444' : '#b91c1c' });
    ops.push({ r: [bx + 3, y + 2, bw - 6, 1], c: on ? '#fca5a5' : '#dc2626' });
    const dot = on && Math.floor(time * 3) % 2 ? '#fde047' : PX.white, dy = y + Math.round(bh / 2) - 3; // 녹화 점(고르면 깜빡)
    ops.push({ r: [bx + 13, dy, 4, 6], c: dot }, { r: [bx + 12, dy + 1, 6, 4], c: dot });
    ops.push({ t, x: bx + 26, y: y + Math.round((bh - PXF.line) / 2), c: PX.white, b: true });
  }
  // 마감 준비 창: 가운데 정렬. 고를 게 둘 이상인 줄만(파트너 · 월드는 하나뿐이면 숨김), 맨 아래는 방송 켜기 버튼
  function setupRows() {
    const L = setupLists();
    return [L.partners.length > 1 && 0, L.worlds.length > 1 && 1, 3, !setupPick().diff.practice && 5, 2, 4].filter(i => i !== false);
  }
  function layoutSetup(x0, y0, w) {
    const ops = [], sp = setupPick(), L = setupLists(), cx = x0 + w / 2, sel = hub.sel, line = PXF.line;
    const center = (t, y, c, b) => { const tx = Math.round(cx - pxWidth(t, b) / 2); ops.push({ t, x: tx, y, c, b }); return tx; };
    const wrap = (t, max) => { const out = []; let cur = ''; for (const wd of t.split(' ')) { const nx = cur ? cur + ' ' + wd : wd; if (cur && pxWidth(nx) > max) { out.push(cur); cur = wd; } else cur = nx; } if (cur) out.push(cur); return out; };
    let y = y0;
    ops.push({ t: '마감 준비', x: x0, y, c: PX.red, b: true }); y += line + 1; ops.push({ r: [x0, y, w, 1], c: PX.ink }); y += 7;
    const lockedD = Object.entries(C.difficulty).filter(([id]) => !L.diffs.includes(id)).map(([, d]) => d.label);
    const ROW = {
      0: ['파트너', sp.partner.child, C.virtue_labels[sp.partner.virtue_passive.id], L.partners.length],
      1: ['월드', sp.world.name, C.gimmick_labels[sp.world.gimmick], L.worlds.length],
      2: ['시작 스테이지', stageLabel(sp), sp.diff.story ? '스토리는 1단계부터 시작해요' : '고른 스테이지부터 끝까지 · 그림을 눌러 골라요' + (specialOpen() ? '' : ' · 스페셜은 스토리 모드를 끝까지 깨면 열려요'), sp.stages.length],
      3: ['게임모드', sp.diff.label, sp.diff.desc + (lockedD.length ? ` · 스토리 1스테이지를 깨면 ${lockedD.join(', ')} 모드가 열려요` : ''), L.diffs.length],
      5: ['난이도', C.levels[sp.level].label, `하트 ${C.levels[sp.level].hearts}칸으로 시작`, Object.keys(C.levels).length]
    };
    for (const i of setupRows()) {
      const top = y, at = ops.length;
      if (i === 4) { // 방송 켜기 버튼: 붉은 둥근 칸, 고르면 밝아지고 ▶가 깜빡
        const t = '방송 켜기', bw = pxWidth(t, true) + 40, bh = line + 12, bx = Math.round(cx - bw / 2), on = sel === 4 || overHit([bx, y + 4, bw, bh]);
        y += 4;
        liveButton(ops, t, bx, y, bw, bh, on);
        ops.push({ hit: [bx, y, bw, bh], i: 4 });
        y += bh + 4;
        continue;
      }
      const [label, val, desc, cnt] = ROW[i];
      y += 3;
      center(label, y, PX.dim); y += line;
      if (cnt > 1) { // ◀ 값 ▶: 화살표를 누르면 바뀐다
        const vw = pxWidth(val, true), aw = pxWidth('◀', true), gap = 10, tx = Math.round(cx - vw / 2);
        ops.push({ t: '◀', x: tx - gap - aw, y, c: sel === i ? PX.red : PX.ink, b: true }, { hit: [tx - gap - aw - 4, y - 1, aw + 8, line + 2], d: '-1', i });
        ops.push({ t: val, x: tx, y, c: PX.ink, b: true });
        ops.push({ t: '▶', x: tx + vw + gap, y, c: sel === i ? PX.red : PX.ink, b: true }, { hit: [tx + vw + gap - 4, y - 1, aw + 8, line + 2], d: '1', i });
      } else center(val, y, PX.ink, true);
      y += line + 1;
      if (i === 2) { // 스테이지 그림 카드
        const n = sp.stages.length, gap = 4, tw = Math.min(64, Math.floor((w - 8 - gap * (n - 1)) / n)), gx = Math.round(cx - (tw * n + gap * (n - 1)) / 2);
        for (let j = 0; j < n; j++) {
          const tx = gx + j * (tw + gap);
          ops.push({ thumb: { n: j + 1, sel: j === sp.floor, name: sp.stages[j].name, tag: sp.stages[j].special ? 'S' : String(j + 1) }, x: tx, y: y + 3, tw, th: tw });
          ops.push({ hit: [tx, y + 3, tw, tw + line + 2], i: 2, f: j });
        }
        y += tw + line + 7;
      }
      for (const l of wrap(desc, w - 24)) { center(l, y, PX.dim); y += line; }
      y += 3;
      ops.splice(at, 0, { hit: [x0, top, w, y - top], i });
      if (sel === i) ops.splice(at, 0, { r: [x0, top, w, y - top], c: PX.selLine }, { r: [x0 + 1, top + 1, w - 2, y - top - 2], c: PX.sel });
    }
    y += 6;
    const foot = '↑↓ 줄 · ←→ 바꾸기 · Enter · Space 방송 켜기 · ', back = 'Esc 돌아가기', fx = Math.round(cx - (pxWidth(foot) + pxWidth(back)) / 2);
    ops.push({ t: foot, x: fx, y, c: PX.dim }, { t: back, x: fx + pxWidth(foot), y, c: PX.ink }, { hit: [fx + pxWidth(foot) - 3, y - 1, pxWidth(back) + 6, line + 2], d: 'back' });
    y += line;
    return { ops, y };
  }
  const roundBox = (x, y, w, h, c) => [{ r: [x + 2, y, w - 4, h], c }, { r: [x + 1, y + 1, w - 2, h - 2], c }, { r: [x, y + 2, w, h - 4], c }];
  function layoutOptions(bx, by, bw) {
    const ops = [], line = PXF.line, side = 62, x0 = bx + side + 8, w = bw - side - 16, rowH = 20, top = by + 11, cur = settingGroup(hub.sel);
    let y = top + 7, i = 0;
    const main = [];
    for (const g of SETTING_GROUPS) {
      main.push({ t: g.label, x: x0 + 2, y, c: PX.dim, b: true }); y += line + 2;
      const h = g.ids.length * rowH + 2;
      main.push(...roundBox(x0, y, w, h, '#cfcdcd'), ...roundBox(x0 + 1, y + 1, w - 2, h - 2, PX.white));
      g.ids.forEach((id, k) => {
        const ry = y + 1 + k * rowH, ty = ry + 3, on = settingOn(id), s = save.sound[id], sx = x0 + w - 30;
        if (hub.sel === i) main.push(...roundBox(x0 + 1, ry, w - 2, rowH, PX.selLine), ...roundBox(x0 + 2, ry + 1, w - 4, rowH - 2, PX.sel));
        else if (k && hub.sel !== i - 1) main.push({ r: [x0 + 8, ry, w - 16, 1], c: '#e4e2e2' });
        main.push({ hit: [x0 + 1, ry, w - 2, rowH], i }, { t: settingLabel(id), x: x0 + 8, y: ty, c: PX.ink });
        main.push(...roundBox(sx, ry + 4, 23, 12, on ? '#16a34a' : PX.off), ...roundBox(on ? sx + 12 : sx + 1, ry + 5, 10, 10, PX.white)); // 켬 · 끔 스위치
        if (s) { // 소리 크기: 가는 줄에 둥근 손잡이
          const vw = 60, pc = s.vol * 10 + '%', vx = sx - 34 - vw, kx = vx + Math.round((vw - 7) * s.vol / 10);
          main.push({ r: [vx, ry + 9, vw, 3], c: '#d6d3d1' }, { r: [vx, ry + 9, kx - vx, 3], c: on ? PX.selLine : PX.off });
          main.push(...roundBox(kx, ry + 5, 7, 11, PX.rim), ...roundBox(kx + 1, ry + 6, 5, 9, PX.white));
          main.push({ t: pc, x: sx - 4 - pxWidth(pc), y: ty, c: PX.dim }, { hit: [vx, ry + 2, vw, rowH - 4], vol: true });
        }
        i++;
      });
      y += h + 6;
    }
    const foot = layoutDoc(parseDoc('<div class="dim">↑↓ 고르기 · Enter · 클릭 켜고 끄기 · ←→ 소리 크기 · <span data-d="back">Esc 돌아가기</span></div>'), x0 + 2, y, w - 2);
    main.push(...foot.ops); y = foot.y;
    const h = y + 8 - top; // 창 아래 모서리의 둥근 자리는 비워 둔다
    ops.push({ r: [bx, top, side, h - 3], c: '#dcdada' }, { r: [bx + 1, top + h - 3, side - 1, 2], c: '#dcdada' }, { r: [bx + 3, top + h - 1, side - 3, 1], c: '#dcdada' }, { r: [bx + side, top, 1, h], c: '#c4c2c2' });
    ops.push({ t: '설정', x: bx + 8, y: top + 7, c: PX.ink, b: true });
    SETTING_GROUPS.forEach((g, k) => {
      const gy = top + 25 + k * 19, on = k === cur;
      if (on) ops.push(...roundBox(bx + 4, gy, side - 8, 18, PX.selLine));
      ops.push({ hit: [bx + 4, gy, side - 8, 18], d: 'go' + g.first }, ...roundBox(bx + 8, gy + 3, 12, 12, g.color));
      SET_ICON[g.id].forEach((row, j) => [...row].forEach((c, m) => { if (c === 'X') ops.push({ r: [bx + 11 + m, gy + 6 + j, 1, 1], c: PX.white }); }));
      ops.push({ t: g.label, x: bx + 25, y: gy + 2, c: on ? PX.white : PX.ink, b: on });
    });
    return { ops: ops.concat(main), y };
  }
  // 상점 창: 강화 카드(그림 · 단계 칸 · 지금 → 다음 효과 · 값) 아래에 남은 골드로 기록 조각 사기
  const SHOP_COLOR = { k: '#1c1917', w: '#ffffff', r: '#dc2626', y: '#facc15', o: '#d97706', b: '#38bdf8', d: '#0369a1' };
  const SHOP_ART = {
    shop_discount: ['.....kkkkkkk', '....krrrrrrk', '...krrrrkkrk', '..krrrrrkkrk', '.krwwrrwrrrk', 'krrwwrwrrrrk', 'krrrrwrrrrk.', '.krrwrwwrk..', '..kwrrwwk...', '...krrrk....', '....krk.....', '.....k......'],
    start_bits: ['...kk..kk...', '...kokkok...', '....koook...', '.....kk.....', '...kkookk...', '..kooooook..', '.kooyyyyook.', '.kooyooyook.', '.kooyooyook.', '.kooyyyyook.', '..kooooook..', '...kkkkkk...'],
    steady: ['.........kk.', '........krrk', '........krrk', '.........kk.', '........b...', '.......bb...', '......bb....', '....bbb.....', '.bbbb.......', 'kk..........', 'kwk.........', '.kkk........'],
    coin: ['...kkkkkk...', '..kyyyyyyk..', '.kywyyyyyok.', 'kywyyooyyyok', 'kyyyoyyyyyok', 'kyyyoyooyyok', 'kyyyoyyoyyok', 'kyyyyooyyyok', 'kyyyyyyyyyok', '.kyyyyyyook.', '..kooooook..', '...kkkkkk...'],
    shard: ['.....kk.....', '....kwbk....', '...kwbbdk...', '..kwbbbddk..', '.kwbbbbdddk.', '.kbbbbbdddk.', '.kbbbbbdddk.', '..kbbbbddk..', '...kbbbdk...', '....kbdk....', '.....kk.....', '............']
  };
  const shopArt = (id, x, y, z) => SHOP_ART[id].flatMap((row, j) => [...row].map((c, i) => c === '.' ? null : { r: [x + i * z, y + j * z, z, z], c: SHOP_COLOR[c] }).filter(Boolean));
  function layoutShop(bx, by, bw) {
    const ops = [], line = PXF.line, x0 = bx + 8, w = bw - 16, L = HUB.upgrades, rate = C.meta.gold_per_fragment;
    let y = by + 17;
    const card = (i, h) => { // 흰 카드. 고른 줄은 붉은 테
      const on = hub.sel === i;
      ops.push({ hit: [x0, y, w, h], i }, ...roundBox(x0, y, w, h, on ? PX.selLine : '#cfcdcd'), ...roundBox(x0 + 1, y + 1, w - 2, h - 2, on ? PX.sel : PX.white));
    };
    const price = (t, ok, right, cy) => { // 값: 살 수 있으면 붉은 단추, 아니면 회색
      const pw = pxWidth(t, true) + 14; ops.push(...roundBox(right - pw, cy - 9, pw, 18, ok ? PX.selLine : PX.off), { t, x: right - pw + 7, y: cy - 7, c: PX.white, b: true });
    };
    const chip = (art, t, right) => { const cw = pxWidth(t, true) + 26; ops.push(...roundBox(right - cw, y - 2, cw, 18, '#dcdada'), ...art(right - cw + 5, y + 1), { t, x: right - cw + 20, y, c: PX.ink, b: true }); return right - cw - 5; };
    ops.push({ t: '상점', x: x0 + 2, y, c: PX.ink, b: true });
    chip((x, cy) => shopArt('shard', x, cy, 1), `조각 ${save.fragments}`, chip((x, cy) => shopArt('coin', x, cy, 1), `골드 ${save.gold}`, x0 + w));
    y += line + 8;
    L.forEach((up, i) => {
      const lv = Core.Meta.level(save, up.id), max = up.costs.length, cost = Core.Meta.nextCost(save, up), h = line * 3 + 8, nx = x0 + 42;
      card(i, h);
      ops.push(...roundBox(x0 + 6, y + 9, 30, 30, '#e7e5e4'), ...shopArt(up.id, x0 + 9, y + 12, 2));
      ops.push({ t: up.name, x: nx, y: y + 4, c: PX.ink, b: true });
      const px = nx + pxWidth(up.name, true) + 8;
      for (let k = 0; k < max; k++) ops.push(...roundBox(px + k * 13, y + 7, 11, 8, k < lv ? PX.selLine : '#cfcdcd')); // 단계 칸
      ops.push({ t: up.desc, x: nx, y: y + 4 + line, c: PX.dim });
      const now = lv ? up.steps[lv - 1] : '없음';
      ops.push({ t: cost == null ? `지금 ${now}` : `지금 ${now} → ${up.steps[lv]}`, x: nx, y: y + 4 + line * 2, c: PX.red });
      price(cost == null ? '최대' : `조각 ${cost}`, cost != null && save.fragments >= cost, x0 + w - 7, y + Math.round(h / 2));
      y += h + 4;
    });
    y += 3; ops.push({ t: '남은 골드로 기록 조각 사기', x: x0 + 2, y, c: PX.dim, b: true }); y += line + 3;
    const all = Math.floor(save.gold / rate);
    [['기록 조각 1개', rate, all > 0], [`모두 바꾸기${all ? ` · 조각 ${all}개` : ''}`, all * rate, all > 0]].forEach(([t, g, ok], k) => {
      card(L.length + k, 24);
      ops.push(...shopArt('shard', x0 + 8, y + 6, 1), { t, x: x0 + 26, y: y + 5, c: PX.ink }); price(`골드 ${g}`, ok, x0 + w - 7, y + 12);
      y += 27;
    });
    const foot = layoutDoc(parseDoc('<div class="dim">↑↓ 고르기 · Enter · 클릭 사기 · <span data-d="back">Esc 돌아가기</span></div>'), x0 + 2, y + 2, w - 2);
    return { ops: ops.concat(foot.ops), y: foot.y };
  }
  let pxDoc = null;
  const overHit = ([x, y, w, h]) => mouse.sx >= x && mouse.sx < x + w && mouse.sy >= y && mouse.sy < y + h;
  function drawPxDoc() {
    if (!pxDoc || !PXF) return;
    const full = pxDoc.cls === 'dex', mid = mode === 'hub' && hub.page === 'setup'; // 마감 준비: 화면 가운데에 천천히 떠오른다
    const fade = mid ? Math.min(1, (hub.pageT || 0) / C.hub_setup_fade) : 1, ease = 1 - Math.pow(1 - fade, 3);
    const bw = full ? W - 24 : mid ? Math.min(W - 24, Math.round(W * 0.46)) : W - Math.round(W * 0.52) - 12, bh = H - 24;
    let bx = full ? 12 : mid ? Math.round((W - bw) / 2) : Math.round(W * 0.52), by = 12;
    const lays = () => full ? layoutDex(bx, by, bw, bh) : mode === 'hub' && hub.page === 'options' ? layoutOptions(bx, by, bw) : mode === 'hub' && hub.page === 'upgrade' ? layoutShop(bx, by, bw) : mid ? layoutSetup(bx + 10, by + 16, bw - 20) : layoutDoc(parseDoc(pxDoc.html), bx + 8, by + 15, bw - 16);
    let lay = lays();
    if (mid) { by = Math.max(12, Math.round((H - (lay.y - by + 8)) / 2 + 10 * (1 - ease))); lay = lays(); }
    const h = full ? bh : Math.min(bh, lay.y - by + 8);
    ctx.save(); ctx.globalAlpha = ease;
    if (mid) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; drawHubTtaekku(Math.round(hub.fx)); ctx.globalAlpha = ease; } // 배경만 어둡게, 땍꾸는 밝게
    pxWindow(bx, by, bw, h);
    ctx.save(); ctx.beginPath(); ctx.rect(bx, by + 11, bw, h - 11); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    // 커서를 올린 버튼(겹치면 가장 작은 것): 옅은 붉은 바탕 + 붉은 테
    const hot = fade < 0.5 ? null : lay.ops.filter(o => o.hit && !o.vol && overHit(o.hit)).sort((a, b) => a.hit[2] * a.hit[3] - b.hit[2] * b.hit[3])[0];
    if (hot) { ctx.fillStyle = '#f8d9d6'; ctx.fillRect(...hot.hit); }
    for (const o of lay.ops) if (!o.hit) drawOp(o);
    if (hot) { const [x, y, w, h] = hot.hit; ctx.strokeStyle = PX.selLine; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
    ctx.restore(); ctx.restore();
    pxDoc.hits = fade < 0.5 ? [] : lay.ops.filter(o => o.hit); // 반쯤 떠오르기 전에는 누를 수 없다
    if (mode === 'hub' && hub.ask) pxDoc.hits = drawWipeAsk();
    canvas.style.cursor = ''; // 메뉴 커서는 index.html의 검은 화살표
  }
  // 초기화 확인 창: 뒤를 어둡게 하고 화면 한가운데에. 누를 수 있는 자리를 돌려준다(뒤의 메뉴는 못 누른다)
  function drawWipeAsk() {
    const line = PXF.line, ask = '정말 초기화하시겠습니까?', sub = '저장한 기록과 설정이 모두 지워집니다', bw = 76, bh = line + 10, gap = 14;
    const w = Math.max(pxWidth(ask, true), pxWidth(sub)) + 48, h = 11 + 14 + line + 6 + line + 14 + bh + 14, x = Math.round((W - w) / 2), y = Math.round((H - h) / 2);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(0, 0, W, H);
    pxWindow(x, y, w, h);
    const mid = (s, ty, c, b) => pxText(s, Math.round((W - pxWidth(s, b)) / 2), ty, c, b);
    mid(ask, y + 25, PX.red, true); mid(sub, y + 31 + line, PX.dim);
    const by = y + h - 14 - bh, x0 = Math.round(W / 2 - gap / 2 - bw);
    return [['예', 'yes', x0], ['아니오', 'no', x0 + bw + gap]].map(([s, d, bx]) => {
      const hit = [bx, by, bw, bh], on = hub.ask.yes === (d === 'yes'), hot = overHit(hit);
      for (const o of [...roundBox(bx, by, bw, bh, on || hot ? PX.selLine : PX.rim), ...roundBox(bx + 1, by + 1, bw - 2, bh - 2, on ? PX.sel : hot ? '#f8d9d6' : PX.white)]) drawOp(o);
      pxText(s, bx + Math.round((bw - pxWidth(s, true)) / 2), by + 5, on ? PX.red : PX.ink, true);
      return { hit, d };
    });
  }
  // 커서 아래의 누를 수 있는 자리: i 줄 번호 · d 글자 버튼(-1 · 1 · back) · v 소리 칸(1~10)
  function hubHit() {
    const at = ((pxDoc && pxDoc.hits) || []).filter(o => overHit(o.hit));
    if (!at.length) return null;
    const row = at.find(o => o.i != null), btn = at.find(o => o.d), vol = at.find(o => o.vol);
    const card = at.find(o => o.f != null);
    return { i: card ? card.i : row ? row.i : null, f: card ? card.f : null, d: btn ? btn.d : null, v: vol ? Math.max(1, Math.min(10, Math.ceil((mouse.sx - vol.hit[0]) / vol.hit[2] * 10))) : 0 };
  }
  // 도감 그림: 도트가 뭉개지지 않게 정수배로 칸에 맞춘다. 못 본 것은 검은 그림자에 흰 ?
  const dexPic = () => H >= 600 ? 216 : 108; // 화면이 넉넉하면 2배
  function drawDexPic(o) {
    const S = o.w || dexPic(), hh = o.h || S, { kind, id, hide } = o.pic;
    if (!o.w) { ctx.fillStyle = PX.ink; ctx.fillRect(o.x, o.y, S, hh); ctx.fillStyle = '#e0e7ef'; ctx.fillRect(o.x + 1, o.y + 1, S - 2, hh - 2); }
    const fit = cell => cell * Math.max(1, Math.floor(Math.min(S, hh) / cell)), cx = Math.round(o.x + S / 2);
    if (kind === 'item') { // 아이템 시트 한 칸, 시트에 없는 것(하트 · 열쇠 · 소모품)은 바닥에 그리는 도트
      const i = ICON_AT[id], img = sprite(i != null ? ICONS.sheet : pickupIcon(id)), c = i != null ? ICONS.cell : 12, z = fit(c);
      if (img) ctx.drawImage(img, i != null ? (i % ICONS.cols) * c : 0, i != null ? Math.floor(i / ICONS.cols) * c : 0, c, c, cx - z / 2, o.y + Math.round((hh - z) / 2), z, z);
      return;
    }
    const path = kind === 'form' ? PARTNER.avatar : (kind === 'enemy' ? ENEMY : BOSS)[id].sprite, img = sprite(path);
    if (!img) return;
    const cell = kind === 'form' ? AVATAR_SHEET[path].cell : img.height, size = fit(cell);
    ctx.save(); ctx.beginPath(); ctx.rect(o.x, o.y, S, hh); ctx.clip();
    drawBody(cx, o.y + (size > hh ? size : Math.round((hh + size) / 2)), size, '#000', '', { sprite: path, facing: 1, dir: { x: 0, y: 1 }, tint: hide ? '#000' : null, tintA: 1, // 칸보다 큰 그림은 머리부터 보인다
      row: kind === 'form' ? idleRow(path) : 0, anim: kind === 'boss' ? Math.floor(time * 3) % 2 : null });
    ctx.restore();
    if (hide) { // 가는 그림 위에서도 보이게 ?에 검은 테
      const z = S > 108 ? 4 : S > 100 ? 2 : 1, x = Math.round(cx - pxWidth('?', true) * z / 2), y = Math.round(o.y + hh / 2 - PXF.line * z / 2);
      for (const [dx, dy] of [[-z, 0], [z, 0], [0, -z], [0, z]]) pxText('?', x + dx, y + dy, '#000', true, z);
      pxText('?', x, y, '#fff', true, z);
    }
  }
  // 마감 준비의 스테이지 카드(1:1): 표지 한 장을 단계마다 가공한 그림(tools/make_stage_cards.py), 고른 카드는 붉은 테로 살짝 떠오르고 나머지는 흐리게
  function drawStageThumb(o) {
    const { n, sel, name, tag } = o.thumb, y = o.y - (sel ? 2 : 0), w = o.tw, h = o.th, img = sprite(`assets/stage/${n}_card.webp`);
    ctx.fillStyle = sel ? PX.selLine : PX.line; ctx.fillRect(o.x - (sel ? 1 : 0), y - (sel ? 1 : 0), w + (sel ? 2 : 0), h + (sel ? 2 : 0));
    ctx.fillStyle = '#f5f5f4'; ctx.fillRect(o.x + 1, y + 1, w - 2, h - 2);
    if (img && img.complete && img.naturalWidth) { // 가운데를 칸에 꽉 차게
      const k = Math.max((w - 2) / img.naturalWidth, (h - 2) / img.naturalHeight), sw = (w - 2) / k, sh = (h - 2) / k;
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, o.x + 1, y + 1, w - 2, h - 2); ctx.restore();
    } else { // 그림을 못 읽으면 빈 원고에 파란 X
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(o.x + 3, y + 3); ctx.lineTo(o.x + w - 3, y + h - 3); ctx.moveTo(o.x + w - 3, y + 3); ctx.lineTo(o.x + 3, y + h - 3); ctx.stroke();
    }
    if (sel) { ctx.fillStyle = PX.selLine; ctx.fillRect(o.x + 1, y + 1, w - 2, 1); ctx.fillRect(o.x + 1, y + h - 2, w - 2, 1); ctx.fillRect(o.x + 1, y + 1, 1, h - 2); ctx.fillRect(o.x + w - 2, y + 1, 1, h - 2); }
    else { ctx.fillStyle = 'rgba(250,250,249,0.45)'; ctx.fillRect(o.x + 1, y + 1, w - 2, h - 2); }
    ctx.fillStyle = sel ? PX.selLine : PX.ink; ctx.fillRect(o.x + 2, y + 2, pxWidth(tag, true) + 4, PXF.line); // 왼쪽 위 번호
    pxText(tag, o.x + 4, y + 2, PX.white, true);
    const t = pxWidth(name) > w ? name.slice(0, 3) : name;
    pxText(t, Math.round(o.x + (w - pxWidth(t, sel)) / 2), o.y + h + 3, sel ? PX.red : PX.dim, sel);
  }
  function drawOp(o) {
    if (o.clip !== undefined) { if (o.clip) { ctx.save(); ctx.beginPath(); ctx.rect(...o.clip); ctx.clip(); } else ctx.restore(); return; }
    if (o.thumb) { drawStageThumb(o); return; }
    if (o.pic) { drawDexPic(o); return; }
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



  // ---------- 소재(도감) ----------
  // 클립스튜디오 소재 홈페이지 같은 자리 배치: 위에 이름과 탭(등장 캐릭터 · 아이템), 왼쪽에 그림 카드, 오른쪽에 고른 것의 자세한 내용. 못 본 캐릭터는 ？？？
  // 도감에 보이는 이름. 보스는 매니저 ○○○
  function dexName(en) { return en.kind === 'form' ? MON[en.id].name : en.kind === 'enemy' ? ENEMY[en.id].name : `매니저 ${BOSS[en.id].name}`; }
  function dexEntries() {
    const out = [];
    for (const p of D.partners) {
      out.push({ kind: 'form', id: p.start_monster, partner: p });
    }
    for (const e of D.enemies) if (!/_small$/.test(e.id)) out.push({ kind: 'enemy', id: e.id });
    for (const b of D.bosses) out.push({ kind: 'boss', id: b.id });
    out.sort((a, b) => dexName(a).localeCompare(dexName(b), 'ko', { numeric: true })); // 가나다 순(택사단2 다음에 택사단10)
    return out;
  }
  // 아이템 탭: 소재(D.items) 다음에 소재장터 소모품과 바닥에서 줍는 것. [그림 id, 이름, 분류, 설명, 얻는 곳]
  const DEX_GOODS = [
    ...['boost', 'focus', 'clock'].map(k => [k, ...slotInfo({ kind: k }), '소재장터']).map(([k, name, desc, at]) => [k, name, C.shop[k].time ? '소모품 · 사면 바로 씀' : '장비 · 이번 판 내내', desc, at]),
    ['heart', '하트', '회복', '닳은 하트를 채움', '방을 다 지웠을 때(방 2개에 반 개) · 룰렛 방 · 소재장터 · 보스 방'],
    ['dinner', DINNER.name, '회복', DINNER.desc + '. 가까이 가서 Space로 먹음', '7스테이지의 너굴을 데려온 뒤'],
    ['coin', '골드', '재화', '소재장터와 룰렛 방에서 씀. 판이 끝나면 남은 만큼 모여서 작업실 상점에서 기록 조각을 삼', '적 · 보스 · 작업 장비를 부쉈을 때 · 룰렛 방'],
    ['clippy', '클리피', '재화', `${C.clippy.need}개를 모으면 필살기 R`, '적 · 보스 · 소재장터에서 골드로 바꾸기'],
    ['key', '열쇠', '재화', '이벤트 방에서 열쇠로 여는 선택지에 씀', '방을 다 지웠을 때 · 이벤트 방']
  ];
  const DEX_ITEMS = [
    ...D.items.map(it => ({ kind: 'item', id: it.id, name: it.name, type: it.type === 'passive' ? '패시브 · 주우면 계속 적용' : '소모품 · 주우면 바로 씀', desc: it.desc,
      tags: (it.tags || []).map(t => C.tags[t].label).join(' · '),
      at: it.type === 'consumable' ? '방을 다 지웠을 때' : `보물 방 · 소재장터 · 룰렛 방 · 이벤트 방 · 보스 보상${(it.tags || []).includes('damaged') ? ' · 저주 방' : ''}` })),
    ...DEX_GOODS.map(([id, name, type, desc, at]) => ({ kind: 'item', id, name, type, desc, at }))
  ];
  const dexList = () => hub.tab ? DEX_ITEMS : dexEntries();
  // 나오는 곳: 방에 나오는 스테이지 + 그 적을 부르는 보스
  const dexFloors = D.worlds.flatMap(w => w.floors);
  const callers = id => D.bosses.filter(b => (b.spawn_every && b.spawn_every.enemy === id) || b.phases.some(ph => ph.patterns.some(pt => pt.enemy === id)));
  const livesIn = (def, f) => f.boss === def.id || (f.enemies || []).includes(def.id);
  function dexStage(def) { return dexFloors.findIndex(f => livesIn(def, f) || callers(def.id).some(b => b.id === f.boss)); }
  function dexWhere(def) {
    return dexFloors.map((f, i) => livesIn(def, f) ? `${i + 1}스테이지 ${f.name}` : '').filter(Boolean)
      .concat(callers(def.id).map(b => `${b.name}${/[가-힣]$/.test(b.name) && (b.name.charCodeAt(b.name.length - 1) - 44032) % 28 ? '이' : '가'} 부름`)).join(' · ') || '-';
  }
  // 공격 패턴 설명: 데이터의 숫자를 그대로 읽어서 쓰므로 밸런스를 고쳐도 도감이 따라온다
  const STRIKE_TEXT = {
    snipe: S => `${S.aim}초 동안 붉은 레이저로 겨눈 뒤(마지막 ${S.lock}초는 방향이 굳음) 아주 빠른 탄 한 발${S.through ? '(떠다니는 말풍선을 뚫음)' : ''}. ${S.rest}초 쉼`,
    spin: S => `둥근 범위를 ${S.aim}초 보여 준 뒤 한 바퀴 돌며 때림(반지름 ${S.range}). ${S.rest}초 쉼`,
    paint: S => `걸어다니며 ${S.aim}초 동안 제 둘레에 큰 원을 그린 뒤 이미지 후원을 터뜨림. ${S.time}초 동안 원(반지름 ${S.range})에 닿으면 피가 닳음. ${S.rest}초 쉼`,
    swing: S => `부채꼴 범위를 ${S.aim}초 보여 준 뒤 팔을 휘두름(거리 ${S.range}). ${S.rest}초 쉼`
  };
  const FOE_TEXT = {
    charge: (P, def) => def.speed === 0 ? `움직이지 않는 장애물. 닿으면 피가 닳음${def.fuse ? `. ${def.fuse.time}초 뒤 터짐(반지름 ${def.fuse.radius})` : ''}` : P.trigger_range ? `가까이 가면 ${P.windup}초 힘을 모았다가 똑바로 돌진(거리 ${P.dash_dist}). 끝나면 ${P.rest}초 쉼` : '돌진 없이 다가와 몸으로 부딪힘',
    shooter: (P, def) => `거리를 두고 돌면서 ${P.count > 1 ? `${P.count}발을 부채꼴로` : '한 발씩'} 쏨(사거리 ${def.shot_range}). 다시 쏘기까지 ${+reloadTime(P).toFixed(1)}초${def.shot === 'tri' ? '. 세모 탄은 느리게 나가다 점점 빨라짐' : def.shot === 'big' ? '. 2배 큰 탄이 느리게 날아옴' : def.shot_size ? `. ${def.shot_size}배 큰 탄이 ${def.shot_speed}배 빠르게 날아옴` : ''}`,
    flyer: P => `떠다니다가 ${P.dive_interval}초마다 ${P.telegraph}초 멈칫한 뒤 내려 덮침(거리 ${P.dive_dist})${P.dive_rest ? `. 비쳐 보일 때는 서로 못 때리고, 덮친 뒤 ${P.dive_rest}초 쉼` : ''}`,
    splitter: P => `천천히 다가와 부딪힘${P.child ? `. 쓰러지면 ${ENEMY[P.child].name} ${P.split_count}마리로 나뉨` : ''}`,
    burrower: P => `바닥에 숨어 다가오다가 튀어나오며 ${P.burst_count ? `땍꾸 쪽으로 ${P.burst_count}발을 연달아` : `사방으로 ${P.ring_count}발`}. ${P.up_time}초 뒤 다시 숨음. 숨어 있을 때는 페인트통(F)으로 끌어냄`,
    summoner: P => `제자리에서 ${P.interval}초마다 ${ENEMY[P.child].name} 소환(한 번에 ${P.max_children}마리까지)`
  };
  const BOSS_TEXT = {
    aimed_spread: p => `땍꾸 쪽으로 ${p.count}발을 부채꼴로 ${p.beat ? '엇박자로 나눠 ' : ''}쏨`,
    ring: p => `사방으로 ${p.count}발${p.repeat > 1 ? `씩 ${p.repeat}번` : ''}${p.beat ? ', 엇박자로 나눠 쏨' : ''}${p.ink ? ' (먹물 탄)' : ''}`,
    bounce_ring: p => `사방으로 ${p.count}발, 벽에 ${p.bounces}번 튕김`,
    charge: p => `${p.telegraph}초 예고 뒤 똑바로 돌진`,
    rush: p => `톱니바퀴로 바뀌어 무적인 채, ${p.telegraph}초 예고 뒤 점점 빨라지며 벽까지 돌진`,
    summon: p => `${ENEMY[p.enemy].name} ${p.count}마리를 부름`,
    slam: p => `${p.telegraph}초 동안 장판을 보여 준 뒤 ${p.self ? '제 둘레를' : '땍꾸가 있던 자리를'} 내려찍음`,
    pounce: p => `옆으로 뛰어와 ${p.telegraph}초 예고 뒤 덮침${p.count > 1 ? `, ${p.count}번 연속` : ''}`,
    stack: p => `둘레에 탄 ${p.count}개를 쌓았다가 ${p.hold}초 뒤 바깥으로 터뜨림`,
    seek: p => `둘레에 ${p.fast ? '단풍잎과 빠른 잎을 섞어' : '단풍잎'} ${p.count}개를 만든 뒤 ${p.shot_gap}초마다 하나씩 날림. 단풍잎은 좌우로 흔들리며 ${p.seek_time}초 동안 따라옴`,
    snipe: p => `${p.telegraph}초 동안 연두색 조준선으로 겨눈 뒤(마지막 ${p.lock}초는 방향이 굳음) 아주 빠른 탄 한 발`,
    log: p => `지나갈 길을 ${p.telegraph}초 보여 준 뒤 통나무를 넓은 면으로 굴림${p.count > 1 ? `, ${p.count}번` : ''}. 장애물도 넘어가고 마스크로 못 지움`,
    gust: p => `${p.telegraph}초 힘을 모은 뒤 날개를 쳐서, 날아가던 땍꾸의 탄을 모두 지우고 멀리 떠밀어냄. 피는 안 닳음`,
    leaf_shot: p => `큰 단풍잎 ${p.count}장을 ${p.gap}초마다 하나씩, 던지는 순간 땍꾸가 있는 쪽으로 날림. 좌우로 흔들림`,
    shock: p => `${p.telegraph}초 뒤 포효가 방 전체로 퍼진다. 초록색 안전 원 안에 있으면 안 맞음`,
    rewind: p => `날아가던 탄을 되돌리고 체력을 최대 ${Math.round(p.heal_max * 100)}% 회복`,
    ink_stream: p => `${p.telegraph}초 예고 뒤 먹물 ${p.count}발을 한 줄로 뿜음${p.repeat > 1 ? `, ${p.repeat}번` : ''}`,
    ink_lob: p => `먹물 덩이 ${p.count}개를 던짐. 떨어진 웅덩이는 ${p.pool_time}초 남고 밟으면 느려짐`,
    ink_cloud: p => `${p.time}초 동안 둘레만 빼고 어두워지고, 그 사이 사방 탄 ${p.rings}번`
  };
  const MOVE_TEXT = { scamper: '짧게 뛰어다니다 멈추기를 되풀이(뛸 때는 닿아도 안 다침)', flap: '날개를 치며 떠다님', keep_away: '거리를 두고 물러나며 싸움' };
  function dexSeen(en) {
    if (en.kind === 'form') return !!save.dex.forms[en.id] || en.id === en.partner.start_monster;
    return en.kind === 'item' || !!save.dex.enemies[en.id]; // 아이템은 처음부터 모두 보인다
  }
  function routeOf(partner, formId) {
    const hits = Object.entries(partner.routes).filter(([, r]) => r.forms.includes(Core.Evolution.mainForm(partner, formId)));
    return hits.find(([n]) => n === 'normal') || hits[0] || null;
  }
  function renderDex() {
    const list = dexList(), sel = Math.min(hub.sel, list.length - 1), en = list[sel];
    const pic = x => `<div class="pic" data-kind="${x.kind || ''}" data-id="${x.id || ''}"${dexSeen(x) ? '' : ' data-hide="1"'}></div>`;
    let detail;
    if (en.kind === 'item') {
      detail = `<div class="cols"><div>${pic(en)}</div><div><div class="blue">${en.type}</div><div class="big">${en.name}</div>
        ${en.tags ? `<div class="dim">태그 ${en.tags}</div>` : ''}</div></div>
        <div class="ptitle">효과</div><div>${en.desc}</div><div class="ptitle">얻는 곳</div><div>${en.at}</div>`;
    } else if (en.kind === 'form') {
      const m = MON[en.id], seen = dexSeen(en), rr = routeOf(en.partner, en.id);
      const routeTxt = !rr ? '시작 형태' : (() => {
        const [name, r] = rr;
        const cond = name === 'normal' ? '조건 없음' :
          `태그 ${Object.entries(r.tags).map(([t, n]) => `${C.tags[t].label} ${n}`).join(' · ')}`;
        return `${C.route_labels[name]} 루트 · ${cond}`;
      })();
      detail = seen ? `<div class="cols"><div>${pic(en)}</div><div><div class="big">${m.name}</div>
        <div>${C.stage_labels[m.stage]} · 용량 ${Core.dataCapacity(m, {}, C.capacity)}${C.capacity.unit}</div>
        <div class="dim">체력 ${m.stats.hp} · 이동 ${m.stats.speed} · 공격 ${m.stats.attack} · 연사 ${m.stats.fire_rate} · 사거리 ${m.stats.range}</div>
        ${m.style ? `<div>${m.style}</div>` : ''}<div class="dim">각성: ${routeTxt}</div></div></div>
        <div class="ptitle">기술</div>${skillLines(m)}`
        : `${pic(en)}<div class="big">？？？</div><div>${C.stage_labels[m.stage]}</div>
        <div class="ptitle">여는 법</div>${routeTxt}에서 각성하면 기록됩니다`;
    } else {
      const def = en.kind === 'enemy' ? ENEMY[en.id] : BOSS[en.id], n = save.dex.enemies[en.id] || 0;
      const where = dexWhere(def);
      if (!dexSeen(en)) detail = `${pic(en)}<div class="big">？？？</div><div>${en.kind === 'boss' ? '보스' : '적'} · 나오는 곳 ${where}</div><div class="dim">쓰러뜨리면 기록됩니다</div>`;
      else if (en.kind === 'enemy') detail = `<div class="cols"><div>${pic(en)}</div><div><div class="big">${def.name}</div>
        <div>${def.strike ? C.strike_labels[def.strike.type] : C.behavior_labels[def.behavior]}</div>
        <div>체력 ${foeHp(def)} · 닿으면 하트 -${def.contact_damage}</div>
        <div class="dim">나오는 곳 ${where}</div><div class="dim">쓰러뜨린 수 ${n} · ${C.code_families[def.code_family]} 코드</div></div></div>
        <div class="ptitle">공격 패턴</div><div>${def.hop ? '통통 튀어 다님. ' : ''}${def.strike ? STRIKE_TEXT[def.strike.type](def.strike) : FOE_TEXT[def.behavior](def.params, def)}</div>`;
      else detail = `<div class="cols"><div>${pic(en)}</div><div><div class="big sky">${dexName(en)}</div>
        <div>보스 · 체력 ${Math.round(bossHp(def, dexStage(def)))} · 닿으면 하트 -${def.contact_damage}</div>
        <div>${MOVE_TEXT[def.move && def.move.type] || '천천히 다가옴'}</div>
        ${def.aura ? `<div>연두색 오라: ${def.aura.every}초마다 ${def.aura.time}초 동안, 보스 쪽 걸음 +${Math.round((def.aura.toward - 1) * 100)}% · 반대쪽 -${Math.round((1 - def.aura.away) * 100)}%</div>` : ''}
        <div class="dim">나오는 곳 ${where}</div><div class="dim">쓰러뜨린 수 ${n}</div></div></div>
        ${def.phases.map((ph, i) => `<div class="ptitle">${i + 1}페이즈${ph.hp_from < 1 ? ` (체력 ${ph.hp_from * 100}%부터)` : ''}</div>${
          ph.patterns.filter((pt, j, a) => a.findLastIndex(q => q.type === pt.type && q.enemy === pt.enemy) === j).map(pt => `<div><b>${C.pattern_labels[pt.type]}</b> <span class="dim">${BOSS_TEXT[pt.type](pt)}</span></div>`).join('')}`).join('')}`;
    }
    screenShow('dex', detail);
  }
  function layoutDex(bx, by, bw, bh) {
    const ops = [], line = PXF.line, x0 = bx + 8, w = bw - 16, top = by + 11, all = dexEntries(), list = dexList(), sel = Math.min(hub.sel, list.length - 1);
    const text = (t, x, y, c, b) => ops.push({ t, x, y, c, b });
    // 위 줄: 이름 · 탭 · 모은 소스 코드
    ops.push({ r: [bx, top, bw, 24], c: PX.white }, { r: [bx, top + 24, bw, 1], c: '#cfcdcd' });
    text('땍꾸 소재', x0, top + 5, PX.red, true);
    let x = x0 + pxWidth('땍꾸 소재', true) + 18;
    [`등장 캐릭터 ${all.filter(dexSeen).length}/${all.length}`, `아이템 ${DEX_ITEMS.length}`].forEach((t, i) => {
      const on = i === (hub.tab || 0), tw = pxWidth(t, true);
      ops.push({ hit: [x - 8, top + 1, tw + 16, 22], d: 'tab' + i });
      text(t, x, top + 5, on ? PX.ink : PX.dim, on);
      if (on) ops.push({ r: [x - 8, top + 22, tw + 16, 3], c: PX.selLine });
      x += tw + 24;
    });
    const codes = '소스 코드 ' + Object.keys(C.code_families).map(k => `${C.code_families[k]} ${save.codes[k] || 0}`).join(' · '), cw0 = pxWidth(codes);
    if (x0 + w - cw0 > x) text(codes, x0 + w - cw0, top + 5, PX.dim);
    // 왼쪽 카드: 고른 카드가 든 줄이 가운데 오게 넘긴다
    const y1 = top + 30, footY = by + bh - 4 - line, lw = Math.floor(w * 0.34), gap = 4, cols = 3, cw = Math.floor((lw - 14 - gap * (cols - 1)) / cols);
    const vis = 4, th = Math.min(Math.round(cw * 0.82), Math.floor((footY - y1) / vis) - line - 4 - gap), rowH = th + line + 4 + gap, rows = Math.ceil(list.length / cols); // 한 번에 3 × 4 = 12칸
    const from = Math.max(0, Math.min(Math.floor(sel / cols) - (vis >> 1), rows - vis));
    hub.dexCols = cols;
    list.slice(from * cols, (from + vis) * cols).forEach((en, k) => {
      const i = from * cols + k, cx = x0 + 1 + (k % cols) * (cw + gap), cy = y1 + Math.floor(k / cols) * rowH, h = th + line + 4, on = i === sel, seen = dexSeen(en);
      let name = !seen ? '？？？' : en.kind === 'item' ? en.name : en.kind === 'boss' ? BOSS[en.id].name : dexName(en);
      if (pxWidth(name) > cw - 6) { while (pxWidth(name + '…') > cw - 6) name = name.slice(0, -1); name += '…'; }
      ops.push({ r: [cx, cy, cw, h], c: on ? PX.selLine : '#c4c2c2' }, { r: [cx + 1, cy + 1, cw - 2, h - 2], c: on ? PX.sel : PX.white }, { r: [cx + 1, cy + 1, cw - 2, th], c: '#e0e7ef' });
      if (on) ops.push({ r: [cx - 1, cy - 1, cw + 2, 1], c: PX.selLine }, { r: [cx - 1, cy + h, cw + 2, 1], c: PX.selLine }, { r: [cx - 1, cy, 1, h], c: PX.selLine }, { r: [cx + cw, cy, 1, h], c: PX.selLine });
      ops.push({ pic: { kind: en.kind, id: en.id, hide: !seen }, x: cx + 1, y: cy + 1, w: cw - 2, h: th });
      text(name, cx + 4, cy + th + 2, seen && en.kind === 'boss' ? '#0284c7' : PX.ink);
      ops.push({ hit: [cx, cy, cw, h], i });
    });
    if (rows > vis) { // 스크롤 막대
      const bar = vis * rowH - gap, bh2 = Math.max(12, Math.round(bar * vis / rows)), sx = x0 + lw - 9;
      ops.push({ r: [sx, y1, 4, bar], c: '#dad8d8' }, { r: [sx, y1 + Math.round((bar - bh2) * from / (rows - vis)), 4, bh2], c: PX.rim });
    }
    // 오른쪽: 자세한 내용
    const dx = x0 + lw + 2, dw = w - lw - 2, doc = parseDoc(pxDoc.html), lay = layoutDoc(doc, dx, y1, dw), over = Math.max(0, lay.y - footY + 4);
    if (hub.dexDoc !== pxDoc.html) { hub.dexDoc = pxDoc.html; hub.dexScroll = 0; }
    hub.dexX = over ? dx : W; // 작은 화면에서 넘치는 설명은 그 위에서 휠을 굴려 읽는다
    const sc = hub.dexScroll = Math.max(0, Math.min(over, hub.dexScroll));
    ops.push({ clip: [dx, y1, dw + 6, footY - y1 - 2] }, ...(sc ? layoutDoc(doc, dx, y1 - sc, dw).ops : lay.ops), { clip: null });
    if (over) { const bar = footY - y1 - 2, k = Math.round(bar * bar / (bar + over)); ops.push({ r: [x0 + w + 3, y1, 3, bar], c: '#dad8d8' }, { r: [x0 + w + 3, y1 + Math.round((bar - k) * sc / over), 3, k], c: PX.rim }); }
    const foot = '←→ 탭 · ↑↓ 고르기 · 휠 넘기기 · ', back = 'Esc 돌아가기', fw = pxWidth(foot);
    text(foot, x0, footY, PX.dim); text(back, x0 + fw, footY, PX.ink); ops.push({ hit: [x0 + fw - 3, footY - 1, pxWidth(back) + 6, line + 2], d: 'back' });
    return { ops, y: lay.y, max: footY };
  }

  function renderHub() {
    const h = hub;
    let body = '';
    if (h.page === 'main') {
      body = hubMain().map((m, i) => `<div data-i="${i}" class="opt ${i === h.sel ? 'sel' : ''}">${m.label}
        <span class="dim">${m.sub()}</span></div>`).join('');
      body = `<div class="ptitle">땍꾸의 작업실</div>${body}
        <div class="dim foot">원정 ${save.runs}회 · 클리어 ${save.clears}회 · ↑↓ 고르기 · Enter · 클릭 결정</div>`;
    } else if (h.page === 'practice') {
      body = `<div class="ptitle">연습</div>` + HUB_PRACTICE.map((m, i) => `<div data-i="${i}" class="opt ${i === h.sel ? 'sel' : ''}">${m.label}
        <span class="dim">${m.sub}</span></div>`).join('') + '<div class="dim foot">↑↓ 고르기 · Enter · 클릭 결정</div>';
    } else if (h.page === 'dex') {
      renderDex(); return;
    } // 마감 준비 · 설정 · 상점은 layoutSetup · layoutOptions · layoutShop이 그린다
    screenShow('hub', body);
  }

  function updateHub() {
    const h = hub, k = menuKeys();
    const n = h.page === 'main' ? hubMain().length : h.page === 'practice' ? HUB_PRACTICE.length : h.page === 'upgrade' ? HUB.upgrades.length + 2
      : h.page === 'setup' ? 6 : h.page === 'options' ? SETTING_IDS.length : h.page === 'dex' ? dexList().length : 1;
    const c = h.click; h.click = null;
    if (h.ask) { // 초기화 확인 창이 떠 있으면 예 · 아니오만 받는다
      if (k.left || k.right || k.up || k.down) h.ask.yes = !h.ask.yes;
      const yes = c && c.d === 'yes' || k.ok && h.ask.yes, no = c && c.d === 'no' || k.back || k.ok && !h.ask.yes;
      if (yes) { save = Core.Meta.newSave(); writeSave(); guideShown = false; beep(200, 0.3, 'sawtooth', 0.5, 60); h.sel = 0; } // 처음으로 돌리면 조작 안내도 다시
      else if (no && c) SFX.uiBack();
      if (yes || no) h.ask = null;
      renderHub(); return;
    }
    if (c && c.d === 'back') { k.back = true; SFX.uiBack(); }
    else if (c && /^tab/.test(c.d)) { if (c.d === 'tab1') k.right = true; else k.left = true; SFX.uiMove(); }
    else if (c && /^go/.test(c.d)) { h.sel = +c.d.slice(2); SFX.uiMove(); } // 설정 사이드바: 그 묶음의 첫 줄로
    else if (c && c.i != null && c.i < n) {
      h.sel = c.i;
      if (c.v) setVolume(SETTING_IDS[c.i], c.v);
      else if (h.page === 'dex') SFX.uiMove();
      else if (h.page === 'setup' && c.f != null) { save.last.floor = c.f; writeSave(); SFX.uiMove(); } // 스테이지 그림을 누르면 그 스테이지
      else if (h.page === 'setup' && c.i !== 4) { if (c.d !== '-1') k.right = true; else k.left = true; SFX.uiMove(); }
      else { k.ok = true; SFX.uiSelect(); }
    }
    const vis = h.page === 'setup' ? setupRows() : null; // 마감 준비: 보이는 줄만 오간다
    if (vis && !vis.includes(h.sel)) h.sel = vis[vis.length - 1];
    if (h.page === 'dex') {
      if (k.left || k.right) { const t = k.right ? 1 : 0; if (t !== (h.tab || 0)) { h.tab = t; h.sel = 0; renderHub(); return; } }
      if (h.wheel && mouse.sx >= h.dexX) { h.dexScroll += h.wheel / 3; h.wheel = 0; }
      const step = Math.trunc((h.wheel || 0) / 50); // 휠: 카드 한 줄씩
      if (step) { h.sel = Math.max(0, Math.min(n - 1, h.sel + step * (h.dexCols || 3))); h.wheel = 0; }
    }
    if (k.up) { if (vis) h.sel = vis[(vis.indexOf(h.sel) + vis.length - 1) % vis.length]; else h.sel = (h.sel + n - 1) % n; }
    if (k.down) { if (vis) h.sel = vis[(vis.indexOf(h.sel) + 1) % vis.length]; else h.sel = (h.sel + 1) % n; }
    if (h.page === 'setup' && h.sel !== 4 && (k.left || k.right)) cycleSetup(h.sel, k.left ? -1 : 1);
    if (h.page === 'options' && (k.left || k.right)) nudgeVolume(SETTING_IDS[h.sel], k.left ? -1 : 1);
    if (k.back && h.page !== 'main') { h.page = 'main'; h.sel = 0; }
    if (k.ok) {
      if (h.page === 'main') {
        const id = hubMain()[h.sel].id;
        if (id === 'go') { h.page = 'setup'; h.sel = 3; } // 마감 준비는 맨 위 게임모드 줄부터
        if (id === 'continue') { resumeCheckpoint(); return; }
        if (id === 'tutorial') { if (practiceOpen()) { h.page = 'practice'; h.sel = 0; } else SFX.uiError(); }
        if (['options', 'upgrade', 'dex'].includes(id)) { h.page = id; h.sel = 0; h.tab = 0; h.wheel = 0; }
        if (id === 'wipe') h.ask = { yes: false }; // 가운데에 물어보는 창. 처음에는 '아니오'가 골라져 있다
      } else if (h.page === 'practice') {
        const go = HUB_PRACTICE[h.sel].go;
        if (go) { newRun(randomSeed(), { tutorial: go }); return; }
        h.page = 'main'; h.sel = 0;
      } else if (h.page === 'upgrade') {
        const x = h.sel - HUB.upgrades.length, rate = C.meta.gold_per_fragment; // 강화 줄 다음: 조각 1개 · 모두 바꾸기
        const out = x < 0 ? Core.Meta.buy(save, HUB.upgrades[h.sel]) : Core.Meta.exchange(save, x ? Math.floor(save.gold / rate) : 1, rate);
        if (out.ok) { save = out.save; writeSave(); SFX.item(); } else SFX.uiError();
      } else if (h.page === 'setup') { newRun(randomSeed()); return; }
      else if (h.page === 'options') { toggleSetting(SETTING_IDS[h.sel]); }
    }
    renderHub();
  }

  function renderResult() {
    const r = result;
    const head = r.how === 'clear' ? (r.deadline != null ? `${r.world.name} 업로드 완료!` : `${r.world.name} 클리어!`) : r.how === 'dead' ? '쓰러짐 — 작업실로' : '원정 포기';
    const opened = r.unlocked.length ? `<div class="ptitle">새로 열림</div><div><b>${r.unlocked.join(' · ')}</b></div>` : '';
    const codes = Object.entries(r.res.codes).map(([k, n]) => `${C.code_families[k] || k} +${n}`).join(' · ') || '없음';
    screenShow('result', `<div class="big">${head}</div>
      <div class="dim">${r.partner.child} · ${r.world.name} · ${modeLabel(r.diff, r.level)}</div>
      <div>도달 ${r.floor}층 · 형태 ${r.form.name}(${C.stage_labels[r.form.stage]}) · 용량 ${Core.dataCapacity(r.form, {}, C.capacity)}${C.capacity.unit}</div>
      ${r.deadline != null ? `<div>${r.late ? '<b style="color:#f87171">휴재</b> · 기록 조각 절반' : r.how === 'clear' ? `마감 ${Math.floor(r.deadline)}시간 전 업로드 · 조각 +${Math.floor(r.deadline) * C.deadline.fragments_per_hour}` : `남은 마감 ${Math.floor(r.deadline)}시간`}</div>` : ''}
      <div>처치 ${r.killTotal} · 보스 ${r.bosses} · 아이템 ${r.items}개</div>
      <div>소스 코드 ${codes} <span class="dim">(저장됨)</span></div>
      <div>기록 조각 <b>+${r.fragments}</b> <span class="dim">(가진 조각 ${save.fragments})</span></div>
      <div class="dim">${r.diff.fragments ? `남은 골드 +${r.res.gold} 모음 (모은 골드 ${save.gold} · 상점에서 기록 조각으로)` : '이 모드의 골드는 모이지 않습니다'} · 시드 ${r.seed}</div>${opened}
      <div class="foot">${retryTip()} · Enter 작업실로</div>`);
  }

  function drawIsland(focusX) {
    // 땍꾸의 작업실: 회색 채널아트를 어둡게 깔고 땍꾸만 세운다
    drawBg('hub'); // 어둡게 한 색은 그림에 구워 둠(tools/make_title.py), 반투명 덧칠 없음
    drawHubTtaekku(focusX);
  }
  function drawHubTtaekku(focusX) {
    drawBody(Math.round(focusX), H - 34, 168, '#000', '', { sprite: PARTNER.avatar || MON[PARTNER.start_monster].sprite, facing: 1, dir: { x: 1, y: 1 }, row: idleRow(PARTNER.avatar) }); // 시트 2배(정수배)
  }

  function frameScreens(dt) {
    time += dt;
    if (mode === 'result') canvas.style.cursor = ''; // 게임 중에 숨긴 커서를 돌려놓는다
    if (msgT > 0 && msgT < 9000) { msgT -= dt; if (msgT <= 0) msgEl.textContent = ''; }
    infoEl.innerHTML = ''; infoEl._last = null;
    panelEl.style.display = 'none';
    if (mode === 'title') {
      // 오프닝: 도트 배경 + 정수배 땍꾸(2배, 숨쉬기 · 깜빡임) + 1비트 글자(tools/make_title.py). 글자 띠 · 웹 글꼴 없음
      drawBg('title');
      screenEl.style.display = 'none';
      helpEl.style.visibility = 'hidden'; // 조작 안내 줄은 오프닝 글자와 겹쳐서 오프닝에서만 숨긴다
      drawBody(Math.round(W * 0.16), H - 8, 168, '#000', '', { sprite: PARTNER.avatar, facing: 1, dir: { x: 1, y: 1 }, row: idleRow(PARTNER.avatar, 'smile') });
      const logo = sprite(UI_IMG.logo), sub = sprite(UI_IMG.sub), press = sprite(UI_IMG.press);
      ctx.imageSmoothingEnabled = false;
      const mid = (im, y, z) => ctx.drawImage(im, Math.round((W - im.width * z) / 2), Math.round(y), im.width * z, im.height * z);
      if (logo) mid(logo, H * 0.05, 2); // 제목 · 부제는 위쪽 가운데
      if (sub) mid(sub, H * 0.05 + (logo ? logo.height * 2 : 0) + 2, 1);
      if (press && Math.floor(time * 2) % 2 === 0) mid(press, H - 14 - press.height * 2, 2); // 시작 안내는 아래쪽 가운데에서 깜빡인다
      if (bgmBlocked) { const s = '아무 키나 누르면 노래가 나와요'; outlineText(s, Math.round((W - pxWidth(s, true)) / 2), H - 70, PX.white); } // 시작 안내 바로 위
      if (menuKeys().ok) goHub();
    } else if (mode === 'hub') {
      helpEl.style.visibility = 'hidden'; // 게임 조작 안내는 원정 중에만
      if (hub.page !== hub.shown) { hub.shown = hub.page; hub.pageT = 0; } // 쪽이 바뀌면 다시 떠오른다
      hub.pageT = (hub.pageT || 0) + dt;
      const to = hub.page === 'setup' ? W * 0.14 : W * 0.26; // 마감 준비: 땍꾸는 왼쪽으로 비켜 선다
      hub.fx = hub.fx == null ? to : hub.fx + (to - hub.fx) * Math.min(1, dt * 6);
      drawIsland(Math.round(hub.fx));
      updateHub();
      if (mode === 'hub') drawPxDoc();
    } else if (mode === 'result' && result.overT != null) {
      // 마감 실패: 붉은 바탕에 교도소 사진 · GAME OVER · 마감완료: 하얀 바탕에 웃는 땍꾸. 사진이 천천히 떠오른 뒤 글이 뒤따른다. Enter: 다 보이기 → 결과 표
      const win = result.how === 'clear', photo = win ? 'clearPhoto' : 'mug';
      const fade = win ? FIN.over_time : C.game_over_fade, img = k => sprite(UI_IMG[k]);
      result.overT += dt;
      helpEl.style.visibility = 'hidden';
      const glow = ctx.createRadialGradient(W / 2, H / 2, H * 0.15, W / 2, H / 2, Math.hypot(W, H) / 2);
      if (win) { glow.addColorStop(0, '#ffffff'); glow.addColorStop(0.6, '#ffffff'); glow.addColorStop(1, '#e9eaee'); }
      else { glow.addColorStop(0, '#b91c1c'); glow.addColorStop(0.45, '#7f1d1d'); glow.addColorStop(0.85, '#000'); glow.addColorStop(1, '#000'); }
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;
      const u = Math.max(1, Math.round(H / 350)); // 화면이 크면 사진 · 글자도 정수배로 크게
      const rows = [[photo, u, 10 * u], [win ? 'clearTitle' : 'overTitle', win ? u + 1 : 2 * u + 1, 4 * u], [win ? 'clearSub' : 'overSub', win ? u : 2 * u, 0]].filter(r => img(r[0])); // 그림, 배율, 아래 틈
      let y = Math.max(4, Math.round((H - rows.reduce((h, [k, z, gap]) => h + img(k).height * z + gap, 0)) / 2) - 6);
      for (const [k, z, gap] of rows) {
        const im = img(k), w = im.width * z, x = Math.round((W - w) / 2);
        ctx.globalAlpha = Math.max(0, Math.min(1, k === photo ? result.overT / fade : (result.overT / fade - 0.6) / 0.4)); // 다 깬 화면은 아래의 TV 잡음이 걷히며 떠오른다
        if (k === photo && !win) { ctx.fillStyle = '#000'; ctx.fillRect(x - 3, y - 3, w + 6, im.height * z + 6); }
        ctx.drawImage(im, x, y, w, im.height * z);
        y += im.height * z + gap;
      }
      ctx.globalAlpha = 1;
      if (win) { updateFireworks(dt); drawFireworks(); drawTvStatic(Math.min(1, 1 - (result.overT - 0.5) / (fade * 0.6))); }
      const tip = 'Enter 결과 보기 · ' + retryTip();
      if (result.overT >= fade) pxText(tip, Math.round((W - pxWidth(tip)) / 2), H - 20, win ? PX.dim : PX.white);
      if (pressed('restart')) { retryRun(); return; }
      if (menuKeys().ok) { if (result.overT < fade) result.overT = fade; else { result.overT = null; renderResult(); } }
    } else if (mode === 'result') {
      drawBg('title', 0.55);
      if (result && (result.how === 'dead' || result.late)) {
        const mug = sprite(UI_IMG.mug);
        if (mug) { ctx.fillStyle = '#000'; ctx.fillRect(30, 60, 124, 116); ctx.drawImage(mug, 32, 62); }
      } else drawBody(110, H - 40, 168, '#000', '', { sprite: PARTNER.avatar, facing: 1, dir: { x: 1, y: 1 }, row: idleRow(PARTNER.avatar, 'smile') });
      if (pressed('restart')) { retryRun(); return; } // R 한 번 더: 같은 설정으로 바로 새 판
      if (menuKeys().ok) goHub();
    }
  }

  // ---------- 마지막 이야기(data/finale.js) ----------
  // cheer 방종 선언 → door 아래로 비추면 큰 문 → walk 문까지 걷기 → burst 채팅 폭발 → gather 택청자가 시계방향으로 → plead 대사 → crowd 싸움
  // → rest 숨 돌리기 → sleepy 대사 → dark 어두워지며 보스 7명 → bench 보스들이 위쪽에 줄 섬 → ambush 7명이 한꺼번에(반드시 진다)
  // → fallen 쓰러짐 → scold 잔소리 → cheers 택청자들의 응원 → backup 백업 → revive 부활 연출 → duel 풀피로 다시, 숨겼던 전리품도 돌아옴 → party 폭죽
  // → wobble 화면이 울렁이다 하얘짐 → wake 캠 화면에서 울렁임이 가라앉음 → cam 마지막 말풍선 · 방송 끄기 버튼 → off 원이 퍼지고 지지직 → 마감 완료
  const FIN = D.finale, FIN_FREE = ['walk', 'crowd', 'rest', 'ambush', 'duel']; // 이때만 땍꾸가 움직인다
  const finaleHolds = () => !!finale && !FIN_FREE.includes(finale.phase);
  const inArena = () => !!room && room.type === 'arena';
  function setFullView(on) { if (fullView !== on) { fullView = on; fit(); } }
  function resetFinale() { finale = null; shards = null; fireworks.length = 0; setFullView(false); }
  function setFinale(phase, lines) { finale.phase = phase; finale.t = 0; if (lines) startTalk(lines, null, finaleCast); }
  // 여럿이 함께 하는 말: 화면 아래쪽 가운데에 뜬다
  const finaleCast = () => ({ x: cam.x, y: cam.y + VP.h / VIEW.z * 0.32, def: { size: 0 } });
  function startFinale() {
    finale = { phase: '', t: 0, ring: null, dark: 0, duel: 0, door: { x: FCX, y: FLOOR.y1 }, bgm: FIN.bgm.door };
    for (const id of FIN.crowd) sprite(ENEMY[id].sprite);
    for (const id of FIN.bosses) { sprite(BOSS[id].sprite); sprite(bossEyes(BOSS[id].sprite)); for (const ph of BOSS[id].phases) if (ph.sprite) sprite(ph.sprite); }
    setExpr('smile', 3);
    setFinale('cheer', FIN.talk.cheer);
  }
  function startRing(ids, gap, boss) { finale.ring = { ids, gap, boss, i: 0, t: 0 }; }
  const ringDone = () => finale.ring.i >= finale.ring.ids.length;
  function updateRing(dt) { // 대사 중에도 흐른다
    const R = finale.ring;
    if (!R || ringDone() || (finale.phase === 'dark' && talk && talk.i < 1) || (R.t -= dt) > 0) return;
    R.t = R.gap;
    const a = R.i / R.ids.length * Math.PI * 2 - Math.PI / 2, vw = VP.w / VIEW.z, vh = VP.h / VIEW.z;
    const at = inFloor(FCX + Math.cos(a) * Math.min(vw / 2 - 26, 200), FCY + 14 + Math.sin(a) * Math.min(vh / 2 - 34, 130), 16);
    const e = R.boss ? hiddenBoss(R.ids[R.i], at) : spawnEnemy(R.ids[R.i], at);
    Object.assign(e, { asleep: true, spawnT: Infinity, hidden: false, cast: true });
    splashes.push({ kind: 'wave', x: at.x, y: at.y, r: R.boss ? 30 : 16, t: 0.3, t0: 0.3, color: R.boss ? '#ef4444' : '#ffffff' });
    if (R.boss) { shake(3, 0.2); thud(1.8, true); } else beep(420 + R.i * 28, 0.06, 'square', 0.35);
    R.i++;
  }
  // 히든 보스: 체력은 늘 boss_hp, 페이즈는 그 체력을 hp_from 비율로 나눈다. 소환과 영상 후원은 없다
  const HIDDEN_SKIP = ['summon', 'gust', 'shock', 'ink_cloud'];
  function hiddenBoss(id, at) {
    const B = BOSS[id], def = { ...B, spawn_every: null, video_loop: null, wind: null, aura: null, // 7명이 겹치므로 이동을 방해하는 것(바람 · 날갯짓 · 오라 · 느려지는 웅덩이)과 안전 지대 포효(shock) · 시야를 가리는 연막(ink_cloud)은 뺀다. 쉬는 시간은 boss_wait배
      phases: B.phases.map(p => ({ ...p, patterns: p.patterns.filter(q => !HIDDEN_SKIP.includes(q.type)).map(q => ({ ...q, wait: q.wait * FIN.boss_wait, ...(q.every && { every: q.every * FIN.boss_wait }), ...(q.type === 'ink_lob' && { pool_time: 0, slow: 1 }) })) })) };
    return Object.assign(spawnBoss(def), at, { hp: FIN.boss_hp, maxHp: FIN.boss_hp });
  }
  function startSpecial() { // 다시 하기 · 작업실 · 이어하기: 이야기 없이 택청자들이 나오는 데서 바로 시작
    talk = null; renderTalk(); stopVoices(); startFinale(); talk = null; renderTalk(); beginCrowd();
  }
  function beginCrowd() {
    enterArena(); finale.bgm = FIN.bgm.crowd; startRing(FIN.crowd, FIN.crowd_gap); finale.ring.t = 0.9; setFinale('gather');
  }
  function atBigDoor() { return room.type === 'boss' && player.y > FLOOR.y1 - 42 && Math.abs(player.x - FCX) < 30; }
  function enterArena() { // 화면을 꽉 채우는 싸움터: 화면보다 작아지지 않는다
    setFullView(true);
    const A = FIN.arena, id = floor.map.rooms.length;
    floor.map.rooms.push({ id, type: 'arena', x: room.x, y: room.y, doors: {}, size: { w: Math.max(A.w, Math.ceil(VP.w / VIEW.z / T)), h: Math.max(A.h, Math.ceil(VP.h / VIEW.z / T)) } });
    floor.state.push({ visited: false, known: false, cleared: false, spawned: true, pedestal: null, trapdoor: false, bossDone: false, pickups: [], shop: null, event: null, found: false });
    enterRoom(id, null); fadeT = 0;
  }
  function updateFinale(dt) {
    if (player.dead) return;
    const f = finale, t = (f.t += dt), alive = () => enemies.some(e => !e.dead);
    if (finaleHolds()) { time += dt; wtime += dt; updateFx(dt); }
    if (f.phase === 'cheer') { setFinale('door'); shake(2, 1.4); SFX.roar(); }
    else if (f.phase === 'door') {
      if (atBigDoor()) player.y -= 60 * dt; // 문이 솟는 자리에 서 있었으면 위로 밀려난다
      if (t < 2.2) return;
      roomState.pickups.push({ x: FCX, y: FLOOR.y1 - 100, kind: 'dinner', amount: 1 });
      SFX.item(); setFinale('walk'); showMsg('방송 종료 문이 열렸습니다', 1.6);
    } else if (f.phase === 'walk') { if (atBigDoor()) { player.vx = player.vy = 0; SFX.door(); setFinale('burst'); f.flood = 0; } }
    else if (f.phase === 'burst') { // 채팅이 쏟아지다가 화면째 깨진다
      while (f.flood < t / 0.035) { f.flood++; chatPush('시청자 ' + pick(CHAT_NICKS), pick(FIN.flood)); if (f.flood % 3 === 0) beep(900 + Math.random() * 900, 0.03, 'square', 0.3); }
      shake(1 + Math.round(t * 5), 0.1);
      if (t < 1.1) return;
      breakScreen(); beginCrowd(); flashT = 0.3; thud(2.4, true); SFX.bossGone();
    } else if (f.phase === 'gather') { if (ringDone() && !(shards) && t > 1.5) setFinale('plead', FIN.talk.stay); }
    else if (f.phase === 'plead') {
      for (const e of enemies) { Object.assign(e, { asleep: false, spawnT: 0, alert: false, home: { x: e.x, y: e.y } }); if (e.def.behavior === 'burrower') { e.state = 'up'; e.t = e.def.params.up_time; } }
      player.invuln = Math.max(player.invuln, 1.5); SFX.warning(); showMsg('택청자 전원 집합!', 1.2); setFinale('crowd');
    } else if (f.phase === 'crowd') { if (!alive()) { clearEnemyBullets(); SFX.good(); setFinale('rest'); } }
    else if (f.phase === 'rest') { if (t > 3.5) setFinale('sleepy', FIN.talk.rest); } // 떨어진 것을 주울 틈
    else if (f.phase === 'sleepy') { // 캄캄해진 사이 가운데로
      f.stash = roomState.pickups; roomState.pickups = []; // 못 주운 전리품은 숨겼다가 백업 뒤에 돌려준다
      player.x = FCX; player.y = FCY; player.vx = player.vy = 0; player.look = { x: 0, y: 1 }; fadeT = 0.7; f.bgm = FIN.bgm.hidden;
      startRing(FIN.bosses, FIN.boss_gap, true); f.ring.t = 0.5; setFinale('dark', FIN.talk.hidden);
    } else if (f.phase === 'dark') {
      if (!ringDone()) { f.t = 0; return; }
      if (t < 0.6) return;
      enemies.forEach((e, i) => { e.bench = { x0: e.x, y0: e.y, x1: FLOOR.x0 + 34 + i * (FLOOR.x1 - FLOOR.x0 - 68) / (FIN.bosses.length - 1), y1: FLOOR.y0 + 34 }; });
      setFinale('bench');
    } else if (f.phase === 'bench') {
      const k = Math.min(1, t / 0.7);
      for (const e of enemies) { const b = e.bench; e.x = b.x0 + (b.x1 - b.x0) * k; e.y = b.y0 + (b.y1 - b.y0) * k; }
      if (k === 1) { wakeBosses(); setFinale('ambush'); f.finish = false; showMsg('매니저 전원 습격!', 1.2); }
    } else if (f.phase === 'ambush') { // 말도 안 되는 합동 공격: 체력이 다 닳으면 hurtPlayer가 쓰러뜨린다
      doomAttack(t);
    } else if (f.phase === 'fallen') { if (t > 1.6) setFinale('scold', FIN.talk.scold); }
    else if (f.phase === 'scold') { f.cheers = f.wave = 0; setFinale('cheers'); }
    else if (f.phase === 'cheers') {
      addCheer(t);
      if (t > cheerWave().length * FIN.cheer_gap + 1.2) setFinale('backup', FIN.talk.backup);
    } else if (f.phase === 'backup') { // 백업을 받았다: 화면을 다시 잡고 되살리기 시작
      f.cheers = 0; f.wave = 1; f.duel = 0; player.x = FCX; player.y = FCY + 30; fadeT = 0.4;
      enemies.forEach(e => Object.assign(e, { x: e.home.x, y: e.home.y, hp: e.maxHp, phase: 0, name: e.def.phases[0].name || e.def.name, sizeMult: e.def.phases[0].size_mult || 1, patternIdx: 0 }));
      setFinale('revive'); SFX.phaseShift();
    } else if (f.phase === 'revive') { // 나머지 택청자가 응원하는 동안 하트가 하나씩 차고, 몸이 일어선다
      addCheer(t);
      const k = Math.max(0, Math.min(1, (t - 0.4) / (FIN.revive_time - 1.2))), hp = Math.floor(k * maxHp() * 2) / 2;
      if (hp > player.hp) { player.hp = hp; beep(440 + hp * 110, 0.07, 'triangle', 0.6, 520 + hp * 110); }
      burst(player.x + (Math.random() - 0.5) * 24, player.y, 4, 1, { colors: ['#ffffff', '#bbf7d0', '#4ade80'], speed: 20, size: 2, t: 0.6 });
      if (t < FIN.revive_time) return;
      f.down = false; f.cheers = 0; player.hp = maxHp(); player.invuln = 3; setExpr('smile', 2);
      roomState.pickups.push(...f.stash); f.stash = [];
      wakeBosses(); flashT = 0.3; SFX.item(); SFX.evolve();
      burst(player.x, player.y, 18, 30, { colors: ['#ffffff', '#bbf7d0', '#4ade80', '#fde047'], speed: 130, size: 4, t: 0.7 });
      splashes.push({ kind: 'wave', x: player.x, y: player.y, r: 60, t: 0.5, t0: 0.5, color: '#4ade80' });
      setFinale('duel'); showMsg('백업 불러오기 완료!', 1.4);
    } else if (f.phase === 'duel') { // 7명과 한꺼번에. 이번에 쓰러지면 진짜 게임오버
      if (alive() || bossOut) return;
      clearEnemyBullets(); voice('floor_clear'); setExpr('smile', 99); setFinale('party');
    } else if (f.phase === 'party') { if (t > FIN.party_time) { setFinale('wobble'); SFX.phaseShift(); } }
    else if (f.phase === 'wobble') { if (t > FIN.wobble_time) { chatLog = []; f.night = 0; setFinale('wake'); } }
    else if (f.phase === 'wake') { if (t > 1.2) setFinale('cam', FIN.talk.end); }
    else if (f.phase === 'cam') { // 마지막 인사가 끝나면 방송 끄기 버튼. 누를 때까지 기다린다
      if (t > 0.4 && (frameClicks.length && overHit(offButton()) || menuKeysRaw().ok)) { setFinale('off'); SFX.mouse(); SFX.tv(); }
    } else if (f.phase === 'off' && t > FIN.off_time) goNextFloor();
  }
  // 첫 판의 합동 공격: rage초 뒤부터 매니저가 돌아가며 둥근 탄막 + 쫓아오는 탄. 갈수록 빨라진다
  function doomAttack(t) {
    const A = FIN.ambush, f = finale;
    if (t < A.rage) return;
    if (!f.finish) { f.finish = true; f.doomT = 0.6; f.doomN = 0; SFX.warning(); shake(4, 0.6); flashT = 0.2; showMsg('매니저 합동 공격!!', 1.4); }
    if ((f.doomT -= realDt || 1 / 60) > 0) return;
    f.doomT = Math.max(A.gap[1], A.gap[0] - f.doomN * 0.07);
    const e = enemies[f.doomN++ % enemies.length], src = enemyName(e);
    spawnBullet({ x: e.x, y: e.y - 16, vx: 0, vy: 0, life: 9, r: 6, dmg: A.dmg, friendly: false, doom: true, src });
    fireRing(e.x, e.y - 16, 16, 90, f.doomN * 0.2, { src });
    splashes.push({ kind: 'wave', x: e.x, y: e.y, r: 30, t: 0.3, t0: 0.3, color: '#ef4444' }); shake(2, 0.15);
  }
  function drawRevive() { // 초록 빛기둥과 바닥의 고리
    const p = player, t = finale.t, a = Math.min(1, t / 0.4), w = Math.round(14 + Math.sin(t * 14) * 2);
    ctx.save();
    ctx.globalAlpha = 0.22 * a; ctx.fillStyle = '#4ade80'; ctx.fillRect(p.x - w, p.y - 150, w * 2, 154);
    ctx.globalAlpha = 0.45 * a; ctx.fillStyle = '#bbf7d0'; ctx.fillRect(p.x - w / 2, p.y - 150, w, 154);
    ctx.globalAlpha = a; ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) { const u = (t * 1.4 + i * 0.5) % 1; ctx.beginPath(); ctx.ellipse(p.x, p.y, 34 * (1 - u) + 8, (34 * (1 - u) + 8) * 0.45, 0, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
  function wakeBosses() {
    enemies.forEach((e, i) => Object.assign(e, { bench: null, asleep: false, spawnT: 1, act: null, h: 0, kx: 0, ky: 0, stunT: 0, invulnT: 0, waitT: 0.6 + i * 0.25, home: { x: e.x, y: e.y } })); // 첫 공격만 조금씩 엇갈린다
    SFX.warning(); shake(3, 0.4);
  }
  function finaleFall() {
    const p = player;
    Object.assign(p, { hp: 0, vx: 0, vy: 0, dashT: 0, guarding: false, vapeT: 0, h: 0 }); mouse.left = false; stroke = null;
    finale.down = true; clearEnemyBullets(); clearInk(); zones.length = 0;
    for (const e of enemies) Object.assign(e, { act: null, h: 0 });
    flashT = 0.3; shake(5, 0.5); thud(2.4, true); voice('dead'); msgT = 0; msgEl.textContent = '';
    burst(p.x, p.y, 18, 26, { colors: ['#ffffff', '#fca5a5', '#ef4444', '#991b1b'], speed: 110, size: 4, t: 0.7 });
    setFinale('fallen');
  }
  function drawFallen() { // 바닥에 쓰러진 땍꾸: 옆으로 눕힌다
    const p = player, k = finale.phase === 'fallen' ? Math.min(1, finale.t / 0.35) : finale.phase === 'revive' ? Math.max(0, Math.min(1, (FIN.revive_time - 0.2 - finale.t) / 0.4)) : 1;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(-Math.PI / 2 * k); ctx.translate(-p.x + 12 * k * -1, -p.y + 20 * k);
    drawBody(p.x, p.y, AVATAR_SIZE, '#000', '', { sprite: PARTNER.avatar, facing: 1, dir: { x: 0, y: 1 }, row: idleRow(PARTNER.avatar) });
    ctx.restore();
  }
  // 응원: 택청자 전원이 두 번에 나눠(쓰러졌을 때 · 되살아날 때) 양쪽에서 하나씩 떠오른다. 프로필 옆의 흰 말풍선에 이름 · 한마디
  const cheerWave = () => { const n = Math.ceil(FIN.cheers.length / 2); return finale.wave ? FIN.cheers.slice(n) : FIN.cheers.slice(0, n); };
  function addCheer(t) {
    const n = Math.min(cheerWave().length, Math.floor(t / FIN.cheer_gap) + 1);
    if (n > finale.cheers) { finale.cheers = n; beep(620 + n * 45, 0.07, 'triangle', 0.6, 900 + n * 45); }
  }
  function drawCheers() {
    if (!finale.cheers) return;
    const L = cheerWave(), half = Math.ceil(L.length / 2), z = W >= 1000 && H >= 90 + half * 56 ? 2 : 1, h = 26 * z, step = Math.min(h + 8 * z, (H - 90) / half);
    for (let i = 0; i < finale.cheers; i++) {
      const [id, text] = L[i], d = ENEMY[id], img = sprite(d.sprite), left = i % 2 === 0;
      const age = finale.phase === 'backup' ? 9 : finale.t - i * FIN.cheer_gap, u = 1 - Math.pow(1 - Math.min(1, age / 0.25), 3);
      const nw = pxWidth(d.name, true), w = (nw + 6 + pxWidth(text) + 12) * z, y = Math.round(56 + (i >> 1) * step), slide = Math.round((1 - u) * 60);
      const px = left ? 14 * z - slide : W - 14 * z - h + slide, x = left ? px + h + 6 * z : px - 6 * z - w, by = y + 3 * z, bh = 20 * z; // px: 프로필, x: 말풍선
      ctx.globalAlpha = Math.max(0, u);
      ctx.fillStyle = PX.selLine; ctx.fillRect(px, y, h, h); ctx.fillStyle = '#dbeafe'; ctx.fillRect(px + z, y + z, h - 2 * z, h - 2 * z);
      if (img) { const c = Math.min(img.height, img.width); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, 0, 0, c, c, px + 2 * z, y + 2 * z, 22 * z, 22 * z); }
      ctx.fillStyle = PX.line; ctx.fillRect(x - z, by - z, w + 2 * z, bh + 2 * z); ctx.fillStyle = PX.white; ctx.fillRect(x, by, w, bh);
      for (let k = 0; k < 4; k++) { // 프로필 쪽으로 좁아지는 꼬리
        const tx = left ? x - (k + 1) * z : x + w + k * z, th = (4 - k) * 2 * z, ty = by + bh / 2 - th / 2;
        ctx.fillStyle = PX.line; ctx.fillRect(tx, ty - z, z, th + 2 * z); ctx.fillStyle = PX.white; ctx.fillRect(tx, ty, z, th);
      }
      pxText(d.name, x + 6 * z, y + 7 * z, PX.red, true, z); pxText(text, x + (12 + nw) * z, y + 7 * z, PX.ink, false, z);
    }
    ctx.globalAlpha = 1;
  }
  function dropFinale(e) { // 택청자: 클리피는 반드시, 그와 따로 drop_chance로 FIN.drops 중 하나. 골드는 쓸 데가 없어 안 나온다
    dropAt(e.x + 10, e.y + 6, 'clippy', FIN.drop_clippy);
    if (run.rng() >= FIN.drop_chance) return;
    const got = finale.once || (finale.once = []), d = Core.pickWeighted(run.rng, FIN.drops.filter(q => !got.includes(q.kind)));
    if (d.once) got.push(d.kind);
    let item = d.item;
    if (d.kind === 'gear') for (let i = 0; i < 9 && (!item || ITEM[item].effects.some(ef => ef.type === 'bits')); i++) item = drawItem(); // 골드를 주는 장비(후원 알림)는 다시 뽑는다
    roomState.pickups.push({ ...inFloor(e.x - 8, e.y, 8), kind: d.kind, amount: d.amount, item });
  }
  function dropDuel(e) {
    const list = Object.entries(FIN.boss_drops).flatMap(([kind, n]) => Array(n).fill(kind));
    list.forEach((kind, i) => { const a = i / list.length * Math.PI * 2; roomState.pickups.push({ ...inFloor(e.x + Math.cos(a) * 16, e.y + Math.sin(a) * 12, 8), kind, amount: 1 }); });
    SFX.coin();
  }
  // 방송 끄기: 버튼 자리에서 원이 여러 개 잇달아 퍼져 나가고, 뒤이어 TV 잡음이 차오른다
  const offZoom = () => Math.max(2, Math.round(H / 235)); // 로비 버튼의 몇 배로 크게(도트가 고르게 정수배)
  const offButton = () => { const z = offZoom(), w = (pxWidth('방송 끄기', true) + 40) * z, h = (PXF.line + 12) * z; return [Math.round((W - w) / 2), Math.round(H * 0.8 - h / 2), w, h]; };
  function drawCamOff() {
    if (!finale || talk || (finale.phase !== 'cam' && finale.phase !== 'off')) return;
    const [x, y, w, h] = offButton(), t = finale.t;
    if (finale.phase === 'off') {
      const cx = x + w / 2, cy = y + h / 2, far = Math.hypot(W / 2, cy) + 40, n = 9, life = FIN.off_time * 0.6, gap = (FIN.off_time - life) / (n - 1);
      for (let i = 0; i < n; i++) {
        const u = (t - i * gap) / life; if (u <= 0 || u >= 1) continue;
        const r = far * u * u * (3 - 2 * u); // 천천히 떠나 빨라졌다가 화면 밖에서 멎는다
        ctx.globalAlpha = 0.9 - 0.5 * u; ctx.lineWidth = 4 + 26 * u; ctx.strokeStyle = ['#dc2626', '#ffffff', '#0c0a09'][i % 3];
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (finale.phase === 'cam' ? t > 0.15 : t < 0.25) { // 누르면 1px 들어갔다가 사라진다
      const ops = [], z = offZoom(); liveButton(ops, '방송 끄기', 0, finale.phase === 'off' ? 1 : 0, w / z, h / z, finale.phase === 'off' || overHit([x, y, w, h]));
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.translate(x, y); ctx.scale(z, z); ops.forEach(drawOp); ctx.restore();
    }
    if (finale.phase === 'cam') canvas.style.cursor = overHit([x, y, w, h]) ? 'pointer' : '';
    else drawTvStatic((t / FIN.off_time - 0.45) / 0.55);
  }
  // 흑백 TV 지지직(k 0~1): 화면의 색을 빼고, 줄을 어긋나게 밀고, 잡음 · 주사선 · 굴러 내려오는 검은 띠를 덮는다
  let snow = null;
  function drawTvStatic(k) {
    if (k <= 0) return;
    const sw = Math.ceil(W / 2), sh = Math.ceil(H / 2), t = performance.now() / 1000;
    if (!snow || snow.c.width !== sw || snow.c.height !== sh) {
      const c = document.createElement('canvas'); c.width = sw; c.height = sh;
      const q = c.getContext('2d'); snow = { c, q, d: q.createImageData(sw, sh), at: -1 };
    }
    if (t - snow.at > 0.04) { // 1초에 25번 새 잡음
      const px = new Uint32Array(snow.d.data.buffer);
      for (let i = 0; i < px.length; i++) { const v = 30 + Math.random() * 200 | 0; px[i] = 0xff000000 | v << 16 | v << 8 | v; }
      snow.q.putImageData(snow.d, 0, 0); snow.at = t;
    }
    ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = Math.min(1, k * 3); ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    for (let i = 0; i < 10; i++) { // 가로로 어긋나는 줄
      const h = 4 + i % 4 * 9, y = Math.floor((Math.sin(Math.floor(t * 16) * 5.7 + i * 2.3) * 0.5 + 0.5) * (H - h)), dx = Math.round(Math.sin(t * 50 + i * 7) * W * 0.06 * k);
      if (dx) ctx.drawImage(canvas, 0, y, W, h, dx, y, W, h);
    }
    ctx.globalAlpha = Math.min(1, k); ctx.drawImage(snow.c, 0, 0, W, H);
    ctx.globalAlpha = 0.3 * k; ctx.fillStyle = '#000'; for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
    const by = (t * 0.7 % 1.3 - 0.3) * H; ctx.globalAlpha = 0.45 * k; ctx.fillRect(0, by, W, H * 0.16);
    ctx.restore();
  }
  // 꿈에서 깨듯 화면 전체가 물결친다: wobble은 점점 세지며 하얘지고, wake는 캠 화면에서 가라앉는다
  let wobbleShot = null;
  function drawWobble() {
    if (!finale || (finale.phase !== 'wobble' && finale.phase !== 'wake')) return;
    const out = finale.phase === 'wobble', t = finale.t, k = out ? Math.min(1, t / FIN.wobble_time) : Math.max(0, 1 - t / 1.2), A = W * 0.045 * k, s = 3;
    const c = wobbleShot || (wobbleShot = document.createElement('canvas')); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    c.getContext('2d').drawImage(canvas, 0, 0);
    for (let y = 0; y < H; y += s) { // 가로줄마다 다르게 밀고, 세로로도 살짝 늘였다 줄인다. 양옆은 화면을 조금 키워 메운다
      const dx = Math.sin(y / H * 13 + t * 6) * A + Math.sin(y / H * 5 - t * 4) * A * 0.5, sy = Math.max(0, Math.min(H - s, y + Math.sin(y / H * 9 + t * 5) * H * 0.02 * k)), m = A * 1.5;
      ctx.drawImage(c, 0, sy, W, s, dx - m, y, W + m * 2, s);
    }
    ctx.fillStyle = `rgba(255,255,255,${out ? Math.max(0, (k - 0.55) / 0.45) : k})`; ctx.fillRect(0, 0, W, H);
  }
  // 화면 깨짐: 지금 화면을 조각내서, 채팅창에 가까운 조각부터 터져 나간다
  let shards = null;
  function breakScreen() {
    const cv = document.createElement('canvas'), s = 28, list = [], [cx, cy] = chatRect ? [chatRect[0] + chatRect[2] / 2, chatRect[1] + chatRect[3] / 2] : [W, H / 2];
    cv.width = W; cv.height = H; cv.getContext('2d').drawImage(canvas, 0, 0);
    for (let y = 0; y < H; y += s) for (let x = 0; x < W; x += s) {
      const dx = x + s / 2 - cx, dy = y + s / 2 - cy, d = Math.hypot(dx, dy) || 1, v = 160 + Math.random() * 260;
      list.push({ x, y, wait: d / W * 0.5, vx: dx / d * v, vy: dy / d * v - 120, spin: (Math.random() - 0.5) * 12 });
    }
    shards = { cv, s, list, t: 0 };
  }
  function drawShards() {
    const S = shards, s = S.s;
    for (const p of S.list) {
      const t = Math.max(0, S.t - p.wait), a = 1 - t / 1.1;
      if (a <= 0) continue;
      ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.6); ctx.translate(Math.round(p.x + s / 2 + p.vx * t), Math.round(p.y + s / 2 + p.vy * t + 420 * t * t)); ctx.rotate(p.spin * t);
      ctx.drawImage(S.cv, p.x, p.y, s, s, -s / 2, -s / 2, s, s); ctx.restore();
    }
  }
  // 폭죽(화면 좌표). 히든 스테이지를 깨면 터지고, 마감 완료 화면까지 이어진다
  const fireworks = [], FW_COLORS = ['#f87171', '#fde047', '#4ade80', '#38bdf8', '#c084fc', '#fb923c', '#f9a8d4'];
  let fireworkT = 0;
  function updateFireworks(dt, sound) {
    if ((fireworkT -= dt) <= 0) {
      fireworkT = 0.18 + Math.random() * 0.25;
      fireworks.push({ up: true, x: W * (0.1 + Math.random() * 0.8), y: H, vx: (Math.random() - 0.5) * 30, vy: -H * (0.75 + Math.random() * 0.35), t: 0.75, color: pick(FW_COLORS) });
    }
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const p = fireworks[i];
      p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.up ? H * 0.6 : 70) * dt;
      if (!p.up) { p.vx *= 1 - 1.4 * dt; p.vy *= 1 - 1.4 * dt; }
      if (p.t > 0) continue;
      fireworks.splice(i, 1);
      if (!p.up) continue;
      const n = 56, big = H * (0.35 + Math.random() * 0.3);
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, v = big * [0.4, 1, 0.7, 1][k % 4], t = 1 + Math.random() * 0.5; fireworks.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t, T: t, color: k % 2 ? p.color : '#ffffff' }); }
      if (sound) thud(1.2, true);
    }
  }
  function drawFireworks() {
    for (const p of fireworks) {
      ctx.globalAlpha = p.up ? 1 : Math.min(1, p.t / p.T * 1.5); ctx.fillStyle = p.color === '#ffffff' && mode === 'result' ? '#fbbf24' : p.color; // 하얀 바탕에서는 흰 불꽃을 금색으로
      const s = p.up ? 4 : p.t > p.T * 0.4 ? 4 : 2; ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
      ctx.globalAlpha *= 0.4; ctx.fillRect(Math.round(p.x - p.vx * 0.04), Math.round(p.y - p.vy * 0.04), s, s);
    }
    ctx.globalAlpha = 1;
  }
  // 싸움터 바닥: 택청자 판은 흰 원고지, 히든은 캄캄한 바닥에 붉은 모눈
  function drawArena() {
    const k = finale ? finale.dark : 0, x = FLOOR.x0, y = FLOOR.y0, w = FLOOR.x1 - x, h = FLOOR.y1 - y;
    ctx.fillStyle = k ? '#050408' : '#1c1917'; ctx.fillRect(RX - 400, RY - 400, RW + 800, RH + 800);
    ctx.fillStyle = '#f5f5f4'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(56,189,248,0.22)';
    for (let i = 32; i < w; i += 32) ctx.fillRect(x + i, y, 1, h);
    for (let j = 32; j < h; j += 32) ctx.fillRect(x, y + j, w, 1);
    if (k > 0) {
      ctx.globalAlpha = k; ctx.fillStyle = '#15111c'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#2b1a2a'; for (let i = 32; i < w; i += 32) ctx.fillRect(x + i, y, 1, h); for (let j = 32; j < h; j += 32) ctx.fillRect(x, y + j, w, 1);
      const g = ctx.createRadialGradient(player.x, player.y, 10, player.x, player.y, 130); // 땍꾸 둘레만 어렴풋이 밝다
      g.addColorStop(0, 'rgba(196,181,253,0.28)'); g.addColorStop(1, 'rgba(196,181,253,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = k ? '#7f1d1d' : '#0c0a09'; ctx.lineWidth = 3; ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
  }
  // 보스 방 아래쪽의 큰 문: 바닥에서 솟아오르고, 다 솟으면 양쪽으로 열려 빛이 샌다
  function drawBigDoor() {
    if (!finale || room.type !== 'boss' || finale.phase === 'cheer') return;
    const u = finale.phase === 'door' ? Math.min(1, finale.t / 1.3) : 1, open = finale.phase === 'door' ? Math.max(0, Math.min(1, (finale.t - 1.5) / 0.6)) : 1;
    const w = 72, h = 74, x = FCX - w / 2, y = FLOOR.y1 - h * u, r = (c, a, b, ww, hh) => { ctx.fillStyle = c; ctx.fillRect(Math.round(a), Math.round(b), Math.round(ww), Math.round(hh)); };
    ctx.save(); ctx.beginPath(); ctx.rect(x - 40, FLOOR.y1 - h - 40, w + 80, h + 40); ctx.clip();
    if (open) { // 문 앞으로 새는 빛
      const g = ctx.createRadialGradient(FCX, y + 30, 8, FCX, y + 30, 74); g.addColorStop(0, `rgba(253,224,71,${0.6 * open})`); g.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = g; ctx.fillRect(x - 40, y - 40, w + 80, h + 40);
    }
    r('#0c0a09', x - 3, y - 3, w + 6, h + 6); r('#991b1b', x, y, w, h); r('#ef4444', x, y, w, 3); r('#ef4444', x, y, 3, h); r('#7f1d1d', x + w - 3, y, 3, h);
    r('#0c0a09', x + 7, y + 20, w - 14, h);
    const g = ctx.createLinearGradient(0, y + 20, 0, FLOOR.y1); g.addColorStop(0, '#fffbeb'); g.addColorStop(1, '#fde047'); ctx.fillStyle = g; ctx.fillRect(x + 9, y + 22, w - 18, h);
    const leaf = (w - 18) / 2 * (1 - open * 0.8); // 문짝 둘
    for (const [a, knob] of [[x + 9, x + 9 + leaf - 5], [x + w - 9 - leaf, x + w - 9 - leaf + 2]]) {
      r('#57341f', a, y + 22, leaf, h); r('#7c4a2b', a + 1, y + 23, Math.max(0, leaf - 2), 24); r('#7c4a2b', a + 1, y + 50, Math.max(0, leaf - 2), 24); r('#fde047', knob, y + 48, 3, 4);
    }
    r('#0c0a09', x + 8, y + 4, w - 16, 14); if (Math.floor(time * 3) % 2) r('#450a0a', x + 9, y + 5, w - 18, 12);
    pxText('방송 종료', Math.round(FCX - pxWidth('방송 종료', true) / 2), Math.round(y + 4), '#fca5a5', true);
    ctx.restore();
  }
  function drawFinaleHud() { // 꽉 찬 화면: 하트 · 보스 체력 · 클리피만
    drawLiveHud(); drawBossBar(); if (cutIn) drawCutIn();
    const n = clippyNeed(), on = run.clippy >= n, s = on ? 'R 전자담배의 호흡!' : `클리피 ${run.clippy}/${n}`;
    outlineText(s, W - 10 - pxWidth(s, true), 32 + (bossPanel().y > 20 ? 18 : 0), on && Math.floor(time * 4) % 2 ? '#fde047' : '#5eead4');
  }
  function drawFinaleTop() { // 맨 위: 깨진 조각 · 보스의 마지막 인사 · 폭죽
    if (shards) drawShards();
    if (!finale) return;
    if (finale.phase === 'revive') { // 백업 불러오기 진행 막대
      const k = Math.min(1, finale.t / (FIN.revive_time - 0.4)), s = `백업 불러오는 중… ${Math.round(k * 100)}%`, z = 2, bw = 320, x = Math.round((W - bw) / 2), y = Math.round(H * 0.22);
      outlineText(s, Math.round((W - pxWidth(s, true)) / 2), y - 18, '#bbf7d0');
      ctx.fillStyle = PX.line; ctx.fillRect(x - z, y - z, bw + 2 * z, 10 + 2 * z); ctx.fillStyle = '#1c1917'; ctx.fillRect(x, y, bw, 10); ctx.fillStyle = '#4ade80'; ctx.fillRect(x, y, Math.round(bw * k), 10);
    }
    if (bossOut && inArena()) sayBubble(bossOut.boss, drawSizeOf(bossOut.boss), `<b>${FIN.bye[Math.max(0, finale.duel - 1) % FIN.bye.length]}</b>`, 1);
    if (finale.phase === 'party' || finale.phase === 'wobble') {
      drawFireworks();
      const s = '마감 완료!!', z = 4, x = Math.round((W - pxWidth(s, true) * z) / 2), y = Math.round(H * 0.16), up = Math.round(Math.sin(time * 5) * 2);
      for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) pxText(s, x + a, y + b + up, PX.line, true, z);
      pxText(s, x, y + up, '#fde047', true, z);
    }
  }

  // ---------- 루프 ----------
  let last = performance.now();
  function updateFx(dt) { // 떠오르는 글자 · 물보라 · 조각 · 흔들림 · 안내 글
    for (const f of floaters) { f.t -= dt; f.y -= 14 * dt; }
    for (let i = floaters.length - 1; i >= 0; i--) if (floaters[i].t <= 0) floaters.splice(i, 1);
    for (let i = splashes.length - 1; i >= 0; i--) { splashes[i].t -= dt; if (splashes[i].t <= 0) splashes.splice(i, 1); }
    updateSparks(dt); if (shakeT > 0) shakeT -= dt;
    if (msgT > 0 && msgT < 9000) { msgT -= dt; if (msgT <= 0) msgEl.textContent = ''; }
  }
  let realDt = 0; // 누른 시간을 재는 실제 시간. dt는 1/30초에서 잘려서, 화면이 끊기면 길게 누르기가 늦게 인정된다
  function frame(now) {
    const dt = Math.max(0, Math.min(1 / 30, (now - last) / 1000));
    realDt = Math.max(0, Math.min(0.25, (now - last) / 1000));
    last = now;
    pollActions();
    if (pressed('mute')) { showMsg(toggleMute() ? '소리 켬' : '소리 끔', 0.8); if (quitMenu) renderQuitMenu(); }
    updateBgm(dt);
    if (mode !== 'run') { frameScreens(dt); requestAnimationFrame(frame); return; }
    if (pressed('debug_hitbox')) showHitbox = !showHitbox;
    if (DEBUG && pressed('debug_bond') && player.tempT <= 0) player.bond = C.bond.max;
    if (DEBUG && pressed('debug_clear') && !evoMenu) for (const e of enemies) if (!e.dead) killEnemy(e);
    if (pressed('quit') && !player.dead) { if (quitMenu) closeQuit(false); else if (floor.tutorial) openQuit(); else if (tut && canSkip()) endGuide(); else if (choiceMenu && (choiceMenu.shop || choiceMenu.next)) closeShop(); else if (!talk || !canSkip()) openQuit(); } // 대사 중 Esc는 건너뛰기(스토리에서 처음 보는 스테이지는 건너뛰지 못하고 ESC 창)
    if (quitMenu && pickCard(quitMenu, SETTING_IDS.length + 2, renderQuitMenu)) chooseQuit(quitMenu.sel);
    if (mode !== 'run') { requestAnimationFrame(frame); return; }
    const mapOpen = held('map') && !fullView && !evoMenu && !choiceMenu;
    if ((talk || evoMenu || choiceMenu) && (dono.video || dono.wheel)) closeDono();
    if (!quitMenu && !player.dead) run.playT += dt; // 대사 · 고르는 시간도 플레이 시간
    if (quitMenu) { /* 나갈지 묻는 동안 모두 멈춘다 */ }
    else if (hitStopT > 0) { // 타격 정지: 그동안 누른 것은 다음 프레임으로 넘긴다
      hitStopT -= dt;
      for (const c of frameTaps) if (!C.input.mute.includes(c)) tapped.add(c);
      mouse.clicks.push(...frameClicks);
    }
    else if (talk) {
      updateTalk(dt);
    } else if (bossIntro) {
      updateBossIntro(dt);
    } else if (bossFill) {
      updateBossFill(dt);
    } else if (bossOut && !inArena()) {
      updateBossOut(dt);
    } else if (evoMenu) {
      updateEvoMenu();
    } else if (choiceMenu) {
      updateChoiceMenu(dt);
      if (mode !== 'run') { requestAnimationFrame(frame); return; } // 로비로 나갔다
    } else if (finaleHolds()) {
      updateFinale(dt);
      if (mode !== 'run') { requestAnimationFrame(frame); return; }
    } else {
      if (deathT > 0) { deathT -= dt; if (deathT <= 0) { endRun('dead'); requestAnimationFrame(frame); return; } }
      time += dt;
      updatePlayer(dt);
      const wdt = dt * worldSlow(); // 전자담배의 호흡: 땍꾸 말고는 느리게
      wtime += wdt;
      if (!floor.tutorial && !floor.guide && !finale) updateDeadline(dt); // 다 그린 뒤에는 시계가 멈춘다
      updateCollapse(wdt);
      updateObstacles(wdt);
      updateEnemies(wdt);
      checkBossSight();
      updateBullets(dt);
      updateHeart(dt);
      updateLobs(dt);
      updateInk(wdt);
      updateSkillFx(dt);
      if (lectureT > 0) lectureT -= dt;
      if (cutIn) { cutIn.t -= dt; if (cutIn.t <= 0) cutIn = null; }
      updateTutorial(dt);
      updateGuide();
      if (mode === 'run' && !floor.tutorial && !floor.guide && !finale) updateDono(dt); if (chatFocusT > 0) chatFocusT -= dt;
      if (!floor.guide) updateIdleVoice(dt);
      if (mode !== 'run') { requestAnimationFrame(frame); return; } // 마지막 층 구멍으로 런이 끝났을 때
      if (!player.dead && !roomState.cleared && roomState.spawned && enemies.length === 0 && !bossOut && !floor.tutorial && !inArena()) onRoomCleared(); // 연습 방은 단계가 연다(nextTutStep)
      if (evoWait > 0 && !player.dead && (evoWait -= dt) <= 0) openEvolutionMenu();
      updateFx(dt);
      if (bossOut) updateBossOut(dt); // 싸움터: 보스가 흩어지는 동안에도 나머지와 계속 싸운다
      if (finale) updateFinale(dt);
    }
    if (finale && !quitMenu) {
      updateRing(dt);
      if (camEnd() && finale.phase !== 'off' && (finale.nightT = (finale.nightT || 0) - dt) <= 0) { // 마지막 캠 화면: 시청자들의 잘 자라는 인사
        const n = finale.night++; finale.nightT = FIN.night_gap;
        chatPush('시청자 ' + ENEMY[FIN.crowd[n * 7 % FIN.crowd.length]].name, FIN.night[n % FIN.night.length]);
      }
      if (['dark', 'bench', 'ambush', 'fallen', 'scold', 'cheers', 'backup', 'revive', 'duel', 'party', 'wobble'].includes(finale.phase)) finale.dark = Math.min(1, finale.dark + dt / 0.4);
      if (finale.phase === 'party' || finale.phase === 'wobble') updateFireworks(dt, true);
      if (shards && (shards.t += dt) > 1.7) shards = null;
    }
    if (warnT > 0) warnT -= dt;
    if (camGlide.t > 0) camGlide.t -= dt;
    if (deadlineFx && (deadlineFx.t -= dt) <= 0) deadlineFx = null; // WARNING처럼 보스 대사 중에도 지나간다
    if (flashT > 0) flashT -= dt; // 대사 연출의 번쩍임도 대화 중에 사라진다
    if (hurtFlashT > 0) hurtFlashT -= dt;
    if (fadeT > 0) fadeT -= dt; // 대화 · 메뉴 중에도 화면 전환은 끝난다
    updateArriveFade(dt);

    ctx.fillStyle = CSP.desk; ctx.fillRect(0, 0, W, H);
    applyTalkFx();
    beginWorldView();
    drawRoom();
    drawFloorGuide();
    if (gimmick() === 'layer') { ctx.fillStyle = C.layer.tint; ctx.fillRect(FLOOR.x0, FLOOR.y0, FLOOR.x1 - FLOOR.x0, FLOOR.y1 - FLOOR.y0); }
    drawHoles();
    drawInkPools();
    drawZones();
    drawStrikes(false); drawFuses();
    drawStrokes();
    drawPaintSplats();
    drawAuras(); drawLogLanes(); drawBotLane();
    drawWorld();
    if (!inArena()) drawStageFilter();
    drawDragDemo();
    drawStrikes(true); drawSnipes(); drawWinds();
    drawQuickMask();
    drawInkLobs();
    drawInkCloud();
    drawLobs();
    drawSkillFx();
    drawVapeFog();
    ctx.restore();
    drawNameTags();
    drawInkBar();
    drawDono();
    drawHud();
    if (talk && !talk.say && !camScene()) { // 시청자 채팅을 볼 때: 화면을 어둡게 하고 채팅만 밝게 · 굵은 빨간 테로 강조
      ctx.fillStyle = 'rgba(12,10,9,0.62)'; ctx.fillRect(0, 0, W, H);
      if (chatRect) {
        const [x, y, w, h] = chatRect;
        ctx.fillStyle = PX.selLine; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
        drawChat(x, y, w, h);
        drawChatArrow(x, y + h - 30);
      }
    }
    drawTalkFx();
    drawBossVignette();
    drawItemCloud();
    drawFinaleTop();
    if (finale) drawCheers();
    drawDoorSay();
    drawSayBubble();
    drawCoachBubble(); drawPracticeKeys();
    drawGuide();
    drawTalkHint();
    updateNextHover(); drawNextMenu();
    drawCamWarp();
    drawWobble();
    drawCamOff();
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
    drawArriveFade();
    if (mapOpen) drawBigMap();
    drawNextBtn();
    updatePanel(mapOpen);
    updateInfo();
    helpEl.style.visibility = camScene() || fullView ? 'hidden' : '';
    infoEl.style.opacity = camScene() ? '0' : talk && !talk.say ? '0.3' : '';
    msgEl.style.visibility = camScene() || bossIntro || talk && talk.say ? 'hidden' : ''; // 땍꾸 말풍선 위에 층 이름이 겹치지 않게 // HTML 글자도 같이 어둡게
    requestAnimationFrame(frame);
  }

  // ?seed= 가 있으면 바로 그 시드로 런을 시작한다 (확인용)
  const urlSeed = seedFromUrl();
  if (urlSeed != null) newRun(urlSeed); else mode = 'title';
  if (dataErrors.length) showMsg('데이터 오류: 콘솔을 보세요', 9999);
  requestAnimationFrame(frame);

  // 확인용 (콘솔에서 상태 보기)
  window.__game = { swingAngle, sayBox, get sayAge() { return sayAge(); }, sayNext() { if (talk || sayAge() >= 0) sayPass = true; }, // sayNext: 기다리지 않고 '다음'
   
    get player() { return player; }, get enemies() { return enemies; }, get run() { return run; },
    get floorBox() { return FLOOR; }, get coach() { return coach; }, get tut() { return tut; }, get toolTip() { return toolTip; }, tutStep: () => tutSteps()[tut.i],
    get floor() { return floor; }, get room() { return room; }, get roomState() { return roomState; },
    get evoMenu() { return evoMenu; }, get choiceMenu() { return choiceMenu; }, get nextBox() { return nextReady() ? { ...nextBox(), open: nextOpen } : null; }, trapdoorY, get pxDocState() { if (pxDoc.cls === 'dex') { const { y, max } = layoutDex(12, 12, W - 24, H - 24); return { html: pxDoc.html, y, max }; } return { html: pxDoc.html, y: layoutDoc(parseDoc(pxDoc.html), 20, 27, W - 40).y, max: H - 12 }; }, dexEntries, get quitMenu() { return quitMenu; }, get mode() { return mode; },
    get save() { return save; }, get hub() { return hub; }, get pxHits() { return pxDoc && pxDoc.hits; }, get dono() { return dono; }, get result() { return result; },
    // 점검용: 화면이 숨어 있어도 n프레임(1/60초씩)을 바로 진행한다(그동안 다음 프레임 예약은 막는다)
    step(n, ms = 1000 / 60) { const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; try { for (let i = 0; i < n; i++) { const t = performance.now(); last = t - ms; frame(t); } } finally { window.requestAnimationFrame = raf; } },
    bullets, splashes, sparks, inkPools, spawnEnemy, obsPush, enterRoom, newRun, endRun, goHub, startFloor, goNextFloor, saveCheckpoint, resumeCheckpoint,
    spawnBoss: id => Object.assign(spawnBoss(BOSS[id]), { asleep: false, spawnT: 0.8 }), pickUpItem, heldItems, foeBox, FOE_PICKS, FOE_GROUPS, get foeLock() { return foeLock; }, noCoolBox, refillBox, dropFinale, get noCool() { return noCool; }, damageEnemy, hurtPlayer, SFX, clips, rouletteSegs, get talk() { return talk; }, get guideShown() { return guideShown; }, set guideShown(v) { guideShown = v; }, get bossIntro() { return bossIntro; }, get bossFill() { return bossFill; }, get bossOut() { return bossOut; }, get evoWait() { return evoWait; }, get finale() { return finale; }, get camScene() { return camScene(); }, get arriving() { return arriveFade > 0; }, VIEW, get bgm() { return bgmEl; }, get strokes() { return strokes; }, updateDeadline, get gimmick() { return gimmick(); }, get holes() { return holes; }, get obsFx() { return { zones }; }, get dono() { return dono; }, get view() { return { TOOL, VIEW, cam, VP, itemX }; }, get voice() { return { loaded: Object.values(voiceEl).filter(el => el.duration > 0).length, last: { ...voiceLast }, now: performance.now() / 1000, q: voiceQ.map(q => ({ s: q.s, e: q.e, pri: q.pri })) }; }
  };
})();
