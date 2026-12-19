// 실제 게임을 Chrome에서 켜서 돌려 보는 테스트. 실행: node tests/smoke.mjs [화면을 저장할 폴더]
// Chrome 자리가 다르면 CHROME 환경 변수로 알려 준다. 사용자의 Chrome · 저장과 섞이지 않게 임시 프로필을 쓰고 끝나면 지운다.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), shots = process.argv[2];
const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
if (!chrome) { console.log('Chrome을 찾지 못했습니다(CHROME 환경 변수로 알려 주세요)'); process.exit(2); }
if (shots) fs.mkdirSync(shots, { recursive: true });
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ttaekku-smoke-'));
const ch = spawn(chrome, ['--headless=new', '--mute-audio', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--no-first-run',
  '--window-size=1340,800', pathToFileURL(path.join(root, 'index.html')).href]);
let fail = 0, pass = 0;
const errors = [];
try {
  const port = await new Promise((ok, no) => {
    let b = ''; setTimeout(() => no(new Error('Chrome이 20초 안에 켜지지 않음')), 20000).unref();
    ch.stderr.on('data', d => { b += d; const m = b.match(/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); });
  });
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page' && x.url.startsWith('file'));
    if (!page) await new Promise(r => setTimeout(r, 100));
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const wait = {};
  ws.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.id) wait[m.id](m); else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise(r => { wait[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const ev = async x => {
    const m = await send('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true });
    if (m.result.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || m.result.exceptionDetails.text);
    return m.result.result.value;
  };
  await send('Runtime.enable');
  for (let i = 0; i < 100 && !(await ev('!!window.__game')); i++) await new Promise(r => setTimeout(r, 100));
  // 프레임은 테스트가 직접 넘긴다. tap(키): 눌렀다 떼고 한 프레임. go(층, 방 종류): 대사를 넘기고 그 방으로
  await ev(`window.requestAnimationFrame = () => 0; window.G = __game;
    window.need = (c, m) => { if (!c) throw new Error(m); };
    window.key = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c, key: c, bubbles: true }));
    window.tap = c => { key('keydown', c); G.step(1); key('keyup', c); G.step(1); };
    window.fire = on => { const { VIEW, cam } = G.view, p = G.player, cv = document.getElementById('game'), r = cv.getBoundingClientRect(), sx = VIEW.cx + (p.x - cam.x) * VIEW.z, sy = VIEW.cy + (p.y - 60 - cam.y) * VIEW.z; // 마우스 왼쪽으로 위를 쏜다
      (on ? cv : window).dispatchEvent(new MouseEvent(on ? 'mousedown' : 'mouseup', { bubbles: true, button: 0, clientX: r.left + sx * r.width / cv.width, clientY: r.top + sy * r.height / cv.height })); };
    window.skip = () => { for (let i = 0; i < 40; i++) tap('Enter'); };
    window.go = (f, type, dir) => { G.newRun(7); G.startFloor(f); skip(); const r = G.floor.map.rooms.find(r => r.type === type); G.enterRoom(r.id, dir || (r.x < 1 ? 'left' : 'right')); skip(); G.player.invuln = 999; };
    window.wipe = () => { for (let k = 0; k < 8 && G.enemies.length; k++) { for (const e of G.enemies.slice()) { e.spawnT = 0; e.hidden = false; e.invulnT = 0; G.damageEnemy(e, 1e6, 0, 0); } G.step(2); } };
    document.fonts.ready.then(() => new Promise(r => setTimeout(r, 300)))`);
  const shot = async name => { if (shots) fs.writeFileSync(path.join(shots, name + '.png'), Buffer.from((await send('Page.captureScreenshot')).result.data, 'base64')); };
  const test = async (name, code, pic) => {
    const n = errors.length;
    try { await ev(`(() => { ${code} })()`); if (errors.length > n) throw new Error(errors[n]); pass++; console.log('  ok  ' + name); }
    catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message.split('\n').slice(0, 3).join('\n       ')); }
    if (pic) await shot(pic);
  };

  await test('첫 방이 그려지고 적이 없다', `G.newRun(7); skip(); G.step(30); need(G.mode === 'run' && !G.enemies.length, G.mode);`, 'start');
  for (const t of ['treasure', 'shop', 'event', 'secret', 'roulette']) await test('아이템 방이 작다: ' + t, `
    let f = 0; while (f < 7 && !GAME_DATA.worlds[0].floors[f].layout.join('').includes({ treasure: 'T', shop: '$', event: 'E', secret: '?', roulette: 'R' }['${t}'])) f++;
    go(f, '${t}'); G.step(30); const s = G.roomState;
    if ('${t}' === 'shop') { need(s.shop.length === 3 && new Set(s.shop.map(x => x.y)).size === 3, '물건 3개가 세로가 아님'); }
    if ('${t}' === 'treasure') need(s.pedestal, '보물 없음'); if ('${t}' === 'event') need(s.event, '이벤트 없음');
    const p = G.player, r0 = G.room, walk = c => { key('keydown', c); G.step(120); key('keyup', c); return p.x; }; p.y += 22; // 문 자리를 비켜서 양쪽 벽까지 걷는다
    const l = walk('KeyA'), w = walk('KeyD') - l; need(G.room === r0 && w > 50 && w < 100, '폭 ' + w); p.x = l + w / 2; G.step(20);`, t);
  await test('상점: 골드로 산다', `go(0, 'shop'); const s = G.roomState.shop, k = s.find(x => x.kind === 'key'), q = s.find(x => x.kind === 'item'), mid = G.player.x + 46;
    G.run.bits = k.price; G.player.x = mid; G.player.y = k.y; G.step(1); need(G.run.keys === 1 && G.run.bits === 0, '열쇠 ' + G.run.keys + ' 골드 ' + G.run.bits);
    G.player.y = q.y; G.step(1); need(G.roomState.shop.length === 2, '골드 없이 샀다');`);
  await test('적은 고르게 태어나고, 멀리 있으면 다가오지 않는다', `go(1, 'normal', 'up'); const p = G.player, far = G.enemies.filter(e => Math.hypot(e.x - p.x, e.y - p.y) > 160);
    need(G.enemies.length >= 4 && far.length >= 1, '먼 적 ' + far.length); need(far.every(e => !e.alert), '멀리서 벌써 알아챔'); G.step(600);
    need(far.every(e => !e.alert && Math.hypot(e.x - e.home.x, e.y - e.home.y) < 60), '먼 적이 다가옴');`, 'spawn');
  await test('가까이 가거나 때리면 알아챈다', `go(1, 'normal', 'up'); G.step(60); const p = G.player, [a, b] = G.enemies.slice().sort((x, y) => Math.hypot(y.x - p.x, y.y - p.y) - Math.hypot(x.x - p.x, x.y - p.y));
    G.damageEnemy(a, 0.01, 0, 0); need(a.alert, '맞고도 모름'); need(!b.alert, '다른 적까지'); p.x = b.x + 20; p.y = b.y; G.step(2); need(b.alert, '곁에 와도 모름');`, 'notice');
  await test('우클릭 마스크: 칠한 자리의 적은 다치지도 묶이지도 않는다', `go(1, 'normal', 'up'); G.step(60); const e = G.enemies.filter(x => x.def.behavior !== 'burrower')[0], p = G.player; e.stunT = 9; e.stunFace = 1; e.stunColor = '#ef4444'; e.hp = e.maxHp = 50;
    p.x = e.x + 40; p.y = e.y; G.step(2); const cv = document.getElementById('game'), r = cv.getBoundingClientRect(), M = (t, dx, dy, b) => {
      const { VIEW, cam } = G.view, s = { x: VIEW.cx + (e.x + dx - cam.x) * VIEW.z, y: VIEW.cy + (e.y + dy - cam.y) * VIEW.z }; (t === 'mousedown' ? cv : window).dispatchEvent(new MouseEvent(t, { bubbles: true, button: 2, buttons: b, clientX: r.left + s.x * r.width / cv.width, clientY: r.top + s.y * r.height / cv.height })); };
    M('mousemove', -22, -14, 0); M('mousedown', -22, -14, 2); for (let x = -22; x <= 22; x += 2) { M('mousemove', x, -14, 2); G.step(1); } M('mouseup', 22, -14, 0); G.step(2);
    need(e.hp === 50, '피해 ' + e.hp); need(!(e.maskT > 0), '묶임');`, 'mask');
  await test('Q 퀵마스크: 왼쪽 버튼으로 칠하면 묶기만 하고 피해는 없다', `go(1, 'normal', 'up'); G.step(60); const e = G.enemies.filter(x => x.def.behavior !== 'burrower')[0], p = G.player; e.stunT = 9; e.stunFace = 1; e.stunColor = '#3b82f6'; e.hp = e.maxHp = 50; tap('KeyQ');
    p.x = e.x + 40; p.y = e.y; G.step(2); const cv = document.getElementById('game'), r = cv.getBoundingClientRect(), M = (t, dx, dy, b) => {
      const { VIEW, cam } = G.view, s = { x: VIEW.cx + (e.x + dx - cam.x) * VIEW.z, y: VIEW.cy + (e.y + dy - cam.y) * VIEW.z }; (t === 'mousedown' ? cv : window).dispatchEvent(new MouseEvent(t, { bubbles: true, button: 0, buttons: b, clientX: r.left + s.x * r.width / cv.width, clientY: r.top + s.y * r.height / cv.height })); };
    M('mousemove', -22, -14, 0); M('mousedown', -22, -14, 1); for (let x = -22; x <= 22; x += 2) { M('mousemove', x, -14, 1); G.step(1); } M('mouseup', 22, -14, 0); G.step(2);
    need(e.hp === 50, '피해 ' + e.hp); need(e.maskT > 0, '안 묶임'); e.stunT = 0.5;`, 'quick');
  await test('우클릭 마스크에 닿은 적 탄은 사라진다(빨리 그은 선 가운데도) · Q 퀵마스크와 내 탄은 그대로', `go(1, 'normal', 'up'); G.step(60); G.roomState.obs = []; const p = G.player; for (const q of G.enemies) q.stunT = 99, q.stunColor = '#ef4444'; for (const q of G.bullets) q.active = false; p.invuln = 9;
    const put = (i, x, friendly) => Object.assign(G.bullets[i], { active: true, friendly, x, y: p.y - 60, vx: 0, vy: 0, life: 9, range: 1e9, acc: 0, tri: false, r: 3, dmg: 1, hits: [], bounces: 0, homing: 0, tool: 'pen' });
    const line = kind => G.strokes.push({ kind, pts: [{ x: p.x - 40, y: p.y - 64 }, { x: p.x + 40, y: p.y - 64 }], len: 80, life: 2, hit: new Map() });
    const a = put(0, p.x, false), far = put(1, p.x + 70, false), mine = put(2, p.x + 10, true); line('hold'); G.step(2); need(a.active, 'Q가 지움'); line('erase'); G.step(2); need(!a.active, '탄이 남음'); need(far.active && mine.active, '엉뚱한 탄이 지워짐'); G.strokes.length = 0;`);
  await test('일반 몹이 직접 쏜 탄도 지우개와 우클릭 마스크로 지워진다', `for (const how of ['eraser', 'erase']) { go(2, 'normal', 'up'); G.step(60); const p = G.player; p.x = 0; G.step(1); const e = G.spawnEnemy('panel_box', { x: p.x, y: p.y - 70 }); for (const q of G.enemies) if (q !== e) q.dead = true; G.roomState.obs = []; e.spawnT = 0; e.hp = e.maxHp = 1e6; e.alert = true; for (const q of G.bullets) q.active = false;
    if (how === 'eraser') { tap('KeyE'); p.tool = 1; } let made = 0, gone = 0; const seen = new Set(); p.hp = p.maxHp;
    for (let i = 0; i < 400; i++) { p.invuln = 9; e.y = p.y - 70; e.x = p.x; if (how === 'eraser') fire(true); else if (!G.strokes.length) G.strokes.push({ kind: 'erase', pts: [{ x: p.x - 30, y: p.y - 34 }, { x: p.x + 30, y: p.y - 34 }], len: 60, life: 99 }); G.step(1);
      for (const b of G.bullets) if (b.active && !b.friendly) { seen.add(b); made++; if (b.y > p.y - 8) gone++; } }
    fire(false); need(seen.size > 0, how + ' 안 쏨'); need(gone === 0, how + ' 뚫고 옴 ' + gone); }`);
  await test('몰입: 시간으로 차고, 적을 지우면 더 차고, 가득 차면 바로 저절로 켜진다', `go(1, 'normal', 'up'); G.step(60); const p = G.player, e = G.enemies[0]; for (const q of G.enemies) { q.stunT = 99, q.stunColor = '#ef4444'; q.hp = q.maxHp = 1e6; } p.bond = 0; G.step(60); const a = p.bond; need(a > 0.5 && a < 3, '시간 ' + a); e.hp = 0.1; e.hidden = false; e.invulnT = 0; G.damageEnemy(e, 5, 0, 0); need(p.bond > a + 5, '처치 ' + p.bond); p.bond = 99.99; p.tempT = 0; G.step(3); need(p.tempT > 0, '안 켜짐');`);
  await test('방향키로는 쏘지 않고, 마우스로는 쏜다', `go(1, 'normal', 'up'); G.step(60); G.roomState.obs = []; for (const e of G.enemies) { e.stunT = 99, e.stunColor = '#ef4444'; e.x = G.player.x + 110; } const n = () => G.bullets.filter(b => b.active && b.friendly).length; key('keydown', 'ArrowUp'); G.step(30); key('keyup', 'ArrowUp'); need(n() === 0, '방향키로 나감'); fire(true); G.step(5); fire(false); need(n() > 0, '마우스로 안 나감');`);
  await test('ESC: 나갈지 묻고 멈춘다 · 한 번 더 = 계속 · 나가기 = 결과 화면', `go(1, 'normal', 'up'); G.step(60); const p = G.player, w = document.getElementById('evo'); tap('Escape'); need(G.quitMenu && w.textContent.includes('나갈까요'), '창 없음'); const x = p.x, y = p.y; key('keydown', 'KeyW'); G.step(20); key('keyup', 'KeyW'); need(p.x === x && p.y === y, '안 멈춤');
    tap('Escape'); need(!G.quitMenu && G.mode === 'run' && w.style.display === 'none', '안 닫힘'); tap('Escape'); tap('Enter'); need(!G.quitMenu && G.mode === 'run', '계속하기'); tap('Escape'); tap('ArrowRight'); tap('Enter'); need(G.mode === 'result', '안 나감 ' + G.mode); go(1, 'normal', 'up'); tap('Escape');`, 'quit');
  await test('ESC 창의 설정: 키보드 · 클릭으로 바꾸면 저장되고 바로 적용된다', `go(1, 'normal', 'up'); const w = document.getElementById('evo'), O = () => G.save.options, a = !!O().slow_bullets, h = !!O().show_hitbox; tap('Escape'); tap('ArrowDown'); tap('ArrowDown'); tap('Enter'); need(G.quitMenu && !!O().slow_bullets === !a, '키보드'); tap('Enter'); need(!!O().slow_bullets === a, '되돌리기');
    w.querySelectorAll('.card')[3].click(); need(!!O().show_hitbox === !h && G.quitMenu, '클릭'); w.querySelectorAll('.card')[3].click(); const S = G.save.sound; w.querySelectorAll('.card')[4].click(); need(!S.sfx.on && S.bgm.on && w.querySelectorAll('.sw.on').length === 1 + (a ? 1 : 0) + (h ? 1 : 0), '효과음만 끔'); tap('KeyM'); need(!S.sfx.on && !S.bgm.on, 'M으로 모두 끔'); tap('KeyM'); need(S.sfx.on && S.bgm.on, 'M으로 모두 켬');
    tap('ArrowDown'); for (let i = 0; i < 3; i++) tap('ArrowLeft'); need(S.bgm.vol === 7 && G.quitMenu.sel === 5, '배경 음악 크기 ' + S.bgm.vol); w.querySelectorAll('.card')[4].querySelectorAll('[data-vol]')[3].click(); need(S.sfx.vol === 4 && S.sfx.on && G.quitMenu, '막대 클릭 ' + S.sfx.vol);`, 'esc_sound');
  await test('소리 크기 되돌리고 ESC 창 닫기', `const w = document.getElementById('evo'); G.save.sound.sfx.vol = G.save.sound.bgm.vol = 10; w.querySelectorAll('.card')[0].click(); need(!G.quitMenu && G.mode === 'run', '계속'); need(G.player.hp === 5, '하트 ' + G.player.hp);`);
  for (let f = 0; f < 7; f++) await test('스테이지 ' + (f + 1) + ': 보스 직전 방 오른쪽 문이 상점이고, 들어가면 물건이 있다', `go(${f}, 'boss', 'up'); const list = G.floor.map.rooms, b = list.find(r => r.type === 'boss'), pre = list.find(r => r.doors.down === b.id), shop = pre && list[pre.doors.right]; need(shop && shop.type === 'shop', '오른쪽: ' + (shop && shop.type)); go(${f}, 'shop'); need(G.roomState.shop.length === 3, '물건'); G.step(60);`, f ? '' : 'preshop');
  await test('적 탄: 사거리 끝에서 투명해지며 사라지고, 세모 탄은 점점 빨라진다 · 돌진 거리는 적마다 다르다', `go(1, 'normal', 'up'); G.step(60); const p = G.player; for (const q of G.enemies) q.dead = true; G.roomState.obs = []; p.invuln = 1e9;
    const run1 = id => { for (const q of G.bullets) q.active = false; const e = G.spawnEnemy(id, { x: p.x, y: p.y - 100 }); e.spawnT = 0; e.alert = true; e.hp = e.maxHp = 1e6; e.fireT = 0; G.step(1); const b = G.bullets.find(q => q.active && !q.friendly); need(b, id + ' 안 쏨'); b.vx = 0; const v0 = Math.hypot(b.vx, b.vy), sp = []; b.x = p.x; b.y = p.y - 230; b.vy = Math.abs(b.vy); const y0 = b.y; let y1 = y0, faded = false, v1 = 0; e.dead = true;
      for (let i = 0; i < 400 && b.active; i++) { y1 = b.y; v1 = Math.hypot(b.vx, b.vy); if (b.life < 0.3) faded = true; G.step(1); } need(!b.active && faded, id + ' 안 흐려짐'); return { tri: b.tri, d: y1 - y0, v0, v1 }; };
    const a = run1('panel_box'), c = run1('fan_biber'); need(!a.tri && a.d > 130 && a.d < 195, '슈가 거리 ' + a.d); need(c.tri && c.v1 > c.v0 * 3, '가속 ' + c.v0 + ' ' + c.v1);
    const dash = id => { const e = G.spawnEnemy(id, { x: p.x - 60, y: p.y - 60 }); e.spawnT = 0; e.alert = true; e.hp = e.maxHp = 1e6; e.state = 'dash'; e.tx = 0; e.ty = 1; e.t = e.def.params.dash_dist / (e.def.params.dash_speed * 0.7); e.y = p.y - 150; const y0 = e.y; for (let i = 0; i < 200 && e.state === 'dash'; i++) G.step(1); e.dead = true; return e.y - y0; };
    const s1 = dash('fan_kimeunhui'), s2 = dash('fan_neogulkim'); need(Math.abs(s1 - 42) < 6 && Math.abs(s2 - 110) < 6, '돌진 ' + s1 + ' ' + s2);
    G.roomState.cleared = false; const e = G.spawnEnemy('fan_biber', { x: p.x, y: p.y - 110 }); e.spawnT = 0; e.alert = true; e.hp = e.maxHp = 1e6; e.fireT = 0; G.step(40); e.fireT = 0; G.step(25);`, 'tri');
  await test('너굴의 덮치기: 예고를 보고 0.2초 뒤 걸어서 피하면 안 맞고, 가만히 있으면 맞는다', `const play = (phase, idx, flee) => { go(6, 'boss', 'up'); G.step(60); const p = G.player, b = G.enemies.find(e => e.isBoss); G.roomState.obs = []; p.x = 0; G.step(1); const cx = p.x + 130, cy = p.y - 130; let hit = 0, last = null, seen = 0, done = 0, dir = 1;
      b.phase = phase; b.hp = b.maxHp = 1e6; for (let i = 0; i < 3000 && done < 12; i++) { for (const q of G.enemies) if (q !== b) q.dead = true; b.patternIdx = idx; b.waitT = Math.min(b.waitT, 0.3); const A = b.act, st = A && A.stage;
        if (st === 'hop' && last !== 'hop') { p.x = cx; p.y = cy; } if (st === 'tele' && last !== 'tele') { seen = 0; dir = Math.random() < 0.5 ? 1 : -1; } if (last === 'go' && st !== 'go') done++; last = st; seen++;
        if (flee && (st === 'tele' || st === 'go') && seen > 12) { p.x -= A.dy * dir * 80 / 60; p.y += A.dx * dir * 80 / 60; } p.hp = p.maxHp || 3; p.invuln = 0; const h = p.hp; G.step(1); if (p.hp < h && st === 'go') hit++; } need(done >= 12, '덮치기 ' + done); return hit; };
    for (const [ph, idx] of [[0, 1], [0, 3], [1, 1], [1, 4]]) { const n = play(ph, idx, true); need(n === 0, ph + '/' + idx + ' 피했는데 맞음 ' + n); } need(play(1, 1, false) > 0, '가만히 있어도 안 맞음');`);
  await test('체력 66%, 네 발 쏘는 마브방은 한 발 쏘는 슈가보다 늦게 다시 쏜다', `go(1, 'normal', 'up'); G.step(60); const p = G.player; for (const q of G.enemies) q.dead = true; p.invuln = 1e9; const t = id => { const e = G.spawnEnemy(id, { x: p.x, y: p.y - 60 }); need(Math.abs(e.maxHp - e.def.hp * 0.66) < 0.06, id + ' 체력 ' + e.maxHp); e.spawnT = 0; e.alert = true; e.fireT = 0; G.step(1); e.dead = true; return e.fireT; }; const a = t('panel_box'), b = t('bucket_turret'); need(b > a + 1, a + ' ' + b);`);
  await test('맞은 적은 순간 빨갛게 물들었다가 돌아온다', `go(1, 'normal', 'up'); G.step(60); const e = G.enemies.filter(x => x.def.behavior !== 'burrower' && !x.hidden)[0], p = G.player, cv = document.getElementById('game'); e.hp = e.maxHp = 1e6; e.stunT = 0; p.x = e.x + 60; p.y = e.y; p.invuln = 9; G.step(1);
    const D = CanvasRenderingContext2D.prototype, o = D.drawImage, seen = () => { let n = 0; D.drawImage = function (im, ...a) { if (im instanceof HTMLCanvasElement && im !== cv && im.width < 600 && a.length === 8) n++; return o.call(this, im, ...a); }; try { G.step(1); } finally { D.drawImage = o; } return n; };
    e.flash = 0; const a = seen(); G.damageEnemy(e, 1, 0, 0); const b = seen(); need(b > a, '안 물듦 ' + a + ' ' + b); G.step(20); need(e.flash <= 0, '계속 빨강'); G.damageEnemy(e, 1, 0, 0); G.step(1);`, 'hit');
  await test('퀵마스크에 닿은 적은 3초 동안 제자리, 그 뒤에는 움직인다', `go(1, 'normal', 'up'); G.step(60); const e = G.enemies.find(x => x.def.behavior !== 'burrower'), p = G.player; e.hp = e.maxHp = 1e6; e.alert = true;
    const st = { kind: 'hold', pts: [], len: 0, life: 3 }; for (let x = -10; x <= 10; x += 2) st.pts.push({ x: e.x + x, y: e.y - 10 }); G.strokes.push(st); G.step(1); const x0 = e.x, y0 = e.y;
    for (let i = 0; i < 160; i++) { p.invuln = 9; G.step(1); } need(Math.hypot(e.x - x0, e.y - y0) < 1, '움직임 ' + Math.hypot(e.x - x0, e.y - y0)); for (let i = 0; i < 200; i++) { p.invuln = 9; G.step(1); } need(!G.strokes.length && Math.hypot(e.x - x0, e.y - y0) > 2, '계속 굳음');`);
  await test('Shift 클리핑 마스크: 게이지 동안 탄 · 몸을 통과, 다 닳으면 고칠 때까지 못 쓴다', `go(1, 'normal', 'up'); G.step(60); const p = G.player, e = G.enemies[0], hp = p.hp, B = () => { const b = G.bullets[0]; Object.assign(b, { active: true, friendly: false, x: p.x, y: p.y, vx: 0, vy: 0, life: 9, range: 1e9, acc: 0, tri: false, r: 3, dmg: 1, hits: [], bounces: 0 }); return b; };
    key('keydown', 'ShiftLeft'); G.step(2); p.invuln = 0; const b = B(); for (let i = 0; i < 100; i++) { e.x = p.x; e.y = p.y; b.x = p.x; b.y = p.y; G.step(1); } need(p.guarding && p.hp === hp && b.active, '맞음 ' + p.hp); b.active = false;
    p.invuln = 99; G.step(70); need(!p.guarding && p.guardBreak, '안 닳음 ' + p.guardHp); G.step(100); need(!p.guarding, '고치기 전에 켜짐'); G.step(160); need(p.guarding, '안 고쳐짐'); key('keyup', 'ShiftLeft'); G.step(2);`);
  await test('E 지우개: 적은 조금 다치고 밀려나며, 날아오는 탄을 지운다 · Q 마스크 · 다시 누르면 펜', `go(1, 'normal', 'up'); G.step(60); const p = G.player, e = G.enemies[0]; tap('KeyE'); need(p.tool === 1, '지우개 아님'); for (const q of G.enemies) q.stunT = 99, q.stunColor = '#ef4444'; for (const q of G.bullets) q.active = false;
    e.hidden = false; e.hp = e.maxHp = 50; e.x = p.x; e.y = p.y - 30; const hp = e.hp, o = G.bullets[G.bullets.length - 1]; Object.assign(o, { active: true, friendly: false, x: p.x, y: p.y - 24, vx: 0, vy: 0, life: 9, range: 1e9, acc: 0, tri: false, r: 3, dmg: 1, hits: [], bounces: 0 });
    fire(true); G.step(50); fire(false); need(!o.active, '탄이 남음'); for (const q of G.enemies) { q.x = p.x + 100; q.y = p.y; } e.stunT = 0; e.x = p.x; e.y = p.y - 30; e.kx = e.ky = 0; for (const q of G.bullets) q.active = false; p.fireCd = 0; fire(true); let ky = 0; for (let i = 0; i < 30; i++) { G.step(1); ky = Math.min(ky, e.ky); } fire(false); need(e.hp < hp && e.hp > hp - 3 && ky < -50, '안 밀림 ' + ky); tap('KeyE'); need(p.tool === 0, '펜 아님'); tap('KeyQ'); need(p.tool === 2, '마스크 아님'); tap('KeyQ'); need(p.tool === 0, '펜 아님 2');`);
  await test('룰렛 방: 5골드에 한 판, 약 30%는 소재, 약 20%는 잭팟 20골드', `go(0, 'roulette'); const p = G.player, x = p.x + 46; p.y += 24; p.x = x; G.step(3); need(!G.run.items.length, '공짜'); let win = 0, jack = 0;
    for (let i = 0; i < 300; i++) { G.run.bits = 5; p.x = x - 30; G.step(1); p.x = x; const n = G.run.items.length; G.step(1); need(G.run.bits === 0, '골드 ' + G.run.bits); G.roomState.slot.t = 0.001; G.step(2); if (G.run.items.length > n) win++; else if (G.run.bits) { need(G.run.bits === 20, '잭팟 ' + G.run.bits); jack++; } p.hp = 3; }
    need(win > 60 && win < 125, '당첨 ' + win); need(jack > 35 && jack < 88, '잭팟 ' + jack); G.run.bits = 5; p.x = x - 30; G.step(40);`, 'spin');
  for (const n of [2, 3, 4, 5, 6, 7]) await test('바닥 그림: 스테이지 ' + n, `go(${n - 1}, 'normal', 'up'); return new Promise(r => setTimeout(() => { G.step(50); r(); }, 300));`, 'art' + n);
  await test('클리피 10개를 모으면 R 필살기', `go(1, 'normal', 'up'); G.step(40); const p = G.player; tap('KeyR'); need(!(p.vapeT > 0), '클리피 없이 나감');
    for (let i = 0; i < 10; i++) G.roomState.pickups.push({ x: p.x, y: p.y, kind: 'clippy', amount: 1 }); G.step(2); need(G.run.clippy === 10, '클리피 ' + G.run.clippy);
    tap('KeyR'); need(p.vapeT > 9 && G.run.clippy === 0, '안 나감 ' + G.run.clippy); tap('KeyR'); need(G.run.clippy === 0, '음수');
    G.roomState.pickups.push({ x: p.x + 40, y: p.y, kind: 'clippy', amount: 1 }, { x: p.x + 60, y: p.y, kind: 'bits', amount: 1 }); G.step(60);`, 'clippy');
  for (let f = 0; f < 7; f++) await test('스테이지 ' + (f + 1) + ': 보스전이 돌고, 잡으면 다음으로 간다', `go(${f}, 'boss', 'up'); G.step(900); const b = G.enemies.find(e => e.isBoss); need(b, '보스 없음');
    b.act = null; wipe(); G.step(5); need(G.roomState.cleared, '안 끝남'); for (let i = 0; i < 5 && G.evoMenu; i++) { tap('Enter'); } need(!G.evoMenu && G.roomState.trapdoor, '다음 구멍 없음'); G.goNextFloor(); need(${f} < 6 ? G.floor.index === ${f + 1} : G.result.how === 'clear', '다음으로 못 감');`, f === 1 ? 'next' : null);
  await test('모든 방을 돌아도 멈추지 않는다', `for (let f = 0; f < 7; f++) { G.newRun(11); G.startFloor(f); skip(); for (const r of G.floor.map.rooms) { G.enterRoom(r.id, 'up'); skip(); G.player.invuln = 99; G.step(60); } }`);
  await test('쓰러지면 방이 정리된 것으로 치지 않는다', `go(0, 'normal', 'up'); G.player.invuln = 0; G.player.hp = 0.1; G.player.guarding = false; const e = G.enemies[0]; G.step(50); e.hidden = false; G.player.invuln = 0; e.x = G.player.x; e.y = G.player.y; e.spawnT = 0; G.step(1);
    need(G.player.dead, '안 쓰러짐'); G.enemies.length = 0; G.step(3); need(!G.roomState.cleared, '정리됨'); G.step(400); need(G.mode === 'result' && G.result.how === 'dead', G.mode);`, 'dead');
  await test('중간 저장 → 쓰러짐 → 이어하기: 보상은 한 번만', `G.newRun(7); skip(); G.goNextFloor(); skip(); G.saveCheckpoint(); G.run.clippy = 0; const f0 = G.save.fragments; G.endRun('dead'); const f1 = G.save.fragments; need(f1 > f0, '첫 보상 없음');
    G.resumeCheckpoint(); skip(); need(G.floor.index === 1, '층 ' + G.floor.index); G.endRun('dead'); need(G.save.fragments === f1, '두 번 받음 ' + (G.save.fragments - f1));
    need(localStorage.getItem('ttaekku.save.v1') && !localStorage.getItem('digitalworld.save.v1'), '저장 이름');`);
  await test('일시정지에서 R = 원정 포기, 시험용 키는 꺼져 있다', `go(0, 'normal', 'up'); G.step(60); const n = G.enemies.length; tap('KeyK'); need(G.enemies.length === n, 'K가 먹힘'); tap('KeyP'); tap('KeyR'); need(G.mode === 'result' && G.result.how === 'quit', G.mode);`);
  await test('쓰러지면 교도소 사진이 떠오르고, Enter로 결과 표', `const scr = document.getElementById('screen'); go(0, 'normal', 'up'); G.endRun('dead'); need(scr.style.display === 'none', '결과 표가 먼저 뜸');
    G.step(60); tap('Enter'); need(G.result.overT >= 3 && scr.style.display === 'none', '다 보이지 않음'); tap('Enter'); need(G.result.overT == null && scr.style.display === 'block', '결과 표 없음');`);
  await test('끝까지 깨면 업로드 완료 장면이 떠오르고, Enter로 결과 표', `const scr = document.getElementById('screen'); go(0, 'normal', 'up'); G.endRun('clear'); need(scr.style.display === 'none' && G.result.overT === 0, '결과 표가 먼저 뜸'); G.step(200);`, 'upload');
  await test('업로드 완료 → 결과 표', `tap('Enter'); const scr = document.getElementById('screen'); need(G.result.overT == null && scr.style.display === 'block' && scr.textContent.includes('업로드 완료'), '결과 표 없음');`);
  await test('플레이 시간: 1초에 1초씩 흐르고, 일시정지 · ESC 창에서는 멈추고, 이어하기로 이어진다', `go(1, 'normal', 'up'); G.roomState.obs = []; for (const e of G.enemies) e.dead = true; const t = () => G.run.playT, same = (a, b) => Math.abs(a - b) < 0.05; let a = t(); G.step(60); need(same(t(), a + 1), '안 흐름 ' + (t() - a));
    tap('KeyP'); a = t(); G.step(60); need(same(t(), a), '일시정지 중에 흐름'); tap('KeyP'); tap('Escape'); a = t(); G.step(60); need(same(t(), a), 'ESC 창에서 흐름'); tap('Escape');
    G.run.playT = 754; G.run.savedFloor = null; G.saveCheckpoint(); G.run.playT = 900; G.resumeCheckpoint(); need(Math.floor(t()) === 754, '이어하기 ' + t()); G.step(30);`, 'playtime');
  await test('자석: 골드 · 클리피만 끌려오고 체력 · 열쇠와 먼 것은 그대로', `go(1, 'normal', 'up'); G.step(40); const p = G.player, L = G.roomState.pickups; for (const e of G.enemies) e.dead = true; G.roomState.obs = []; G.step(3); L.length = 0; p.hp = 1; const b0 = G.run.bits, c0 = G.run.clippy;
    for (const [kind, dx] of [['bits', 50], ['clippy', -50], ['heart', 40], ['key', -40], ['bits', 80]]) L.push({ x: p.x + dx, y: p.y, kind, amount: 1 }); G.step(40); need(G.run.bits === b0 + 1 && G.run.clippy === c0 + 1, '안 끌려옴'); need(L.length === 3 && p.hp === 1, '남은 것 ' + L.map(x => x.kind));`);
  await test('C 말풍선: 커서 쪽으로 적 다섯과 장애물을 뚫고 벽까지 간다', `go(1, 'normal', 'up'); G.step(40); const p = G.player; for (const e of G.enemies) e.dead = true; G.step(1); G.roomState.obs = [{ kind: 'scribble', x: p.x, y: p.y - 60, w: 40, h: 20, hp: 99, vx: 0, vy: 0, flash: 0, seed: 1 }];
    const es = [40, 70, 100, 130, 160].map(d => { const e = G.spawnEnemy('doodle_bug', { x: p.x, y: p.y - d }); e.spawnT = 0; e.hp = e.maxHp = 500; return e; }); fire(true); fire(false); key('keydown', 'KeyC'); G.step(1); key('keyup', 'KeyC'); const at = es.map(e => [e.x, e.y]); for (let i = 0; i < 120; i++) { es.forEach((e, k) => { e.x = at[k][0]; e.y = at[k][1]; e.kx = e.ky = 0; }); G.step(1); }
    need(es.every(e => e.hp < 500), '안 맞음 ' + es.map(e => e.hp)); need(new Set(es.map(e => Math.round(e.hp))).size === 1, '두 번 맞음');`);
  await test('클릭하지 않으면 탄이 안 나가고, Q 마스크를 들면 눌러도 탄이 없다', `G.save.options.auto_fire = true; go(1, 'normal', 'up'); G.roomState.obs = []; const p = G.player, n = () => G.bullets.filter(b => b.active && b.friendly).length; const e = G.spawnEnemy('doodle_bug', { x: p.x, y: p.y - 60 }); e.hp = e.maxHp = 1e6; for (const q of G.enemies) q.maskT = 1e9;
    for (let i = 0; i < 90; i++) { G.step(1); need(!n(), '클릭 없이 나감'); } fire(true); G.step(5); need(n() > 0, '눌렀는데 안 나감'); fire(false); G.step(200); need(!n(), '떼도 나감');
    tap('KeyQ'); for (let i = 0; i < 60; i++) { G.step(1); need(!n(), 'Q를 들자 나감'); } fire(true); for (let i = 0; i < 60; i++) { G.step(1); need(!n(), '칠하는 중 나감'); } fire(false); for (let i = 0; i < 60; i++) { G.step(1); need(!n(), '칠한 뒤 나감'); } tap('KeyQ'); delete G.save.options.auto_fire;
    fire(true); G.step(2); dispatchEvent(new MouseEvent('mousemove', { bubbles: true, buttons: 0, clientX: 600, clientY: 300 })); G.step(200); need(!n(), '창 밖에서 뗀 뒤에도 나감');`);
  await test('작업실 설정: 스위치와 소리 크기', `G.goHub(); G.hub.page = 'options'; G.hub.sel = 3; tap('ArrowLeft'); tap('ArrowLeft'); need(G.save.sound.bgm.vol === 8, '크기 ' + G.save.sound.bgm.vol); G.hub.sel = 2; tap('Enter'); need(!G.save.sound.sfx.on, '안 꺼짐');`, 'hub_sound');
  await test('너굴: 영상 후원이 네 모서리를 차례로 돈다', `G.save.sound.sfx.on = true; G.save.sound.bgm.vol = 10; go(6, 'boss', 'up'); const seen = []; for (let i = 0; i < 1100; i++) { G.step(1); G.player.hp = 5; const v = G.dono.video; if (v && v !== seen.last) { seen.last = v; seen.push(+v.cx + '' + +v.cy); } } need(seen.slice(0, 5).join() === '00,10,11,01,00', seen.join());`, 'neogul_video');
  await test('통통 튀는 적: 뛰었다 앉으며 다가오고, 평균 속도는 그대로', `go(1, 'normal', 'up'); const p = G.player; for (const e of G.enemies) e.dead = true; G.step(2); G.roomState.obs = []; p.y = p.y; const e = G.spawnEnemy('slime_water', { x: p.x, y: p.y - 150 }); e.spawnT = 0; e.alert = true; e.hp = e.maxHp = 1e6; const y0 = e.y; let top = 0, land = 0, stay = 0;
    for (let i = 0; i < 112; i++) { const y = e.y; G.step(1); top = Math.max(top, e.h); if (e.h === 0) { land++; if (e.y === y) stay++; } } const v = (e.y - y0) / (112 / 60); need(top > 9 && land > 20 && stay === land, '튐 ' + [top, land, stay]); need(Math.abs(v - e.def.speed) < 5, '속도 ' + v);`);
  await test('일시정지: 어두운 화면 가운데에 글자, 다시 누르면 계속', `go(1, 'normal', 'up'); G.step(60); const e = G.enemies[0]; tap('KeyP'); const x = e.x, y = e.y; G.step(20); need(e.x === x && e.y === y, '안 멈춤');`, 'pause');
  await test('일시정지 풀기', `tap('KeyP'); const e = G.enemies.map(q => [q.x, q.y].join()); G.step(90); need(G.enemies.some((q, i) => [q.x, q.y].join() !== e[i]), '안 풀림');`);
  await test('큰 탄: 2배 크고 절반 속도', `go(1, 'normal', 'up'); const p = G.player; for (const q of G.enemies) q.dead = true; G.step(2); G.roomState.obs = []; const shot = id => { const e = G.spawnEnemy(id, { x: p.x, y: p.y - 120 }); e.spawnT = 0; e.alert = true; e.fireT = 0; for (const b of G.bullets) b.active = false; G.step(1); e.dead = true; const b = G.bullets.find(b => b.active && !b.friendly); return [b.r, Math.hypot(b.vx, b.vy)]; }; const a = shot('panel_box'), b = shot('fan_quokka'); need(Math.abs(b[0] / a[0] - 2) < 0.01 && Math.abs(b[1] / a[1] - 0.5) < 0.01, a + ' ' + b);`);
  await test('차세인 유도탄: 둘레에 쌓고 하나씩 날아오며 따라온다', `go(2, 'boss', 'up'); const p = G.player, b = G.enemies.find(e => e.isBoss); for (let i = 0; i < 600 && !(b.act && b.act.pat.type === 'seek'); i++) { b.patternIdx = 1; G.step(1); } G.roomState.obs = []; need(b.act && b.act.pat.type === 'seek', '패턴 없음'); const mine = () => G.bullets.filter(q => q.active && q.seekT !== undefined && !q.friendly), fly = []; let top = 0;
    for (let i = 0; i < 260; i++) { p.invuln = 9; G.step(1); top = Math.max(top, mine().filter(q => q.stay).length); for (const q of mine()) if (!q.stay && q.homing && !fly.includes(q)) { fly.push(q); q.at = i; } } need(top === 4, '쌓은 수 ' + top); need(fly.length === 4 && fly.every((q, i) => !i || q.at - fly[i - 1].at >= 30), '시간차 ' + fly.map(q => q.at));`);
  await test('차세인 유도탄: 화면', `const b = G.enemies.find(e => e.isBoss); b.act = null; b.waitT = 0; b.patternIdx = 1; G.step(95);`, 'seek');
  for (const [nm, id, gap] of [['저격', 'nib_bird', 110], ['회전', 'slime_sprout', 30], ['휘두르기', 'messy_line', 40]]) {
    await test('예고 공격 ' + nm + ': 1초 보여 준 뒤 치고, 벗어나면 안 맞는다', `const play = flee => { go(1, 'normal', 'up'); G.step(60); const p = G.player; for (const q of G.enemies) q.dead = true; G.step(2); G.roomState.obs = []; G.roomState.cleared = false; const e = (p.y -= 130, G.spawnEnemy('${id}', { x: p.x - ${gap}, y: p.y })); e.spawnT = 0; e.alert = true; e.hp = e.maxHp = 1e6; p.invuln = 0; let tele = 0, hurt = -1, i = 0; const h = p.hp;
      for (; i < 110 && hurt < 0; i++) { if (e.state === 'windup') { tele++; if (flee) { if ('${id}' === 'nib_bird') { if (e.t < 0.3) p.y -= 80 / 60; } else p.x += 80 / 60; } } G.step(1); if (p.hp < h) hurt = i; } for (const b of G.bullets) b.active = false; return { tele, hurt }; };
      const a = play(false), b = play(true); need(a.hurt >= 59 && a.tele >= 59 && a.tele <= 61, '가만히 ' + JSON.stringify(a)); need(b.hurt < 0, '피해도 맞음 ' + JSON.stringify(b));`);
    await test('예고 공격 ' + nm + ': 예고 화면', `go(1, 'normal', 'up'); G.step(60); const p = G.player; for (const q of G.enemies) q.dead = true; G.step(2); G.roomState.obs = []; G.roomState.cleared = false; const e = (p.y -= 130, G.spawnEnemy('${id}', { x: p.x - ${gap}, y: p.y })); e.spawnT = 0; e.alert = true; e.hp = e.maxHp = 1e6; G.step(45);`, 'strike_' + id);
    await test('예고 공격 ' + nm + ': 치는 화면', `G.player.invuln = 9; const e = G.enemies.find(q => q.def.strike && q.maxHp === 1e6); for (let i = 0; i < 60 && e.state !== 'hit' && e.state !== 'rest'; i++) G.step(1); G.step((e.def.strike.type === 'snipe' ? 6 : Math.round(e.def.strike.time * 35)));`, 'hit_' + id);
  }
  await test('도감: 모든 항목이 빈 말 없이 창 안에 다 들어간다', `for (const e of GAME_DATA.enemies.concat(GAME_DATA.bosses)) G.save.dex.enemies[e.id] = 1; for (const m of GAME_DATA.monsters) G.save.dex.forms[m.id] = true; G.goHub(); G.hub.page = 'dex'; const L = G.dexEntries(), bad = []; need(L.length > 40, '항목 ' + L.length); const nm = L.map(x => x.kind === 'boss' ? '매니저 ' + GAME_DATA.bosses.find(b => b.id === x.id).name : GAME_DATA[x.kind === 'form' ? 'monsters' : 'enemies'].find(b => b.id === x.id).name); need(nm.every((n, i) => !i || nm[i - 1].localeCompare(n, 'ko', { numeric: true }) <= 0), '가나다 순 아님 ' + nm);
    for (let i = 0; i < L.length; i++) { G.hub.sel = i; G.step(1); const d = G.pxDocState; if (/undefined|NaN|null/.test(d.html)) bad.push(L[i].id + ' 빈 말'); if (d.y > d.max) bad.push(L[i].id + ' 넘침 ' + d.y + '/' + d.max); if (L[i].kind !== 'form' && /나오는 곳 -/.test(d.html)) bad.push(L[i].id + ' 나오는 곳 없음'); } need(!bad.length, bad.join(', '));
    G.hub.sel = L.findIndex(x => x.id === 'shaky_hand'); return new Promise(r => setTimeout(() => { G.step(2); r(); }, 300));`, 'dex_boss');
  await test('도감 그림: 적', `G.hub.sel = G.dexEntries().findIndex(x => x.id === 'fan_biber'); return new Promise(r => setTimeout(() => { G.step(2); r(); }, 300));`, 'dex_enemy');
  await test('도감 그림: 땍꾸', `G.hub.sel = G.dexEntries().findIndex(x => x.kind === 'form'); return new Promise(r => setTimeout(() => { G.step(2); r(); }, 300));`, 'dex_form');
  await test('교도소 사진: 중간', `go(0, 'normal', 'up'); G.endRun('dead'); G.step(100);`, 'over1');
  await test('교도소 사진: 끝', `G.step(200);`, 'over2');
  await test('원정 준비: 스테이지 4 · 연습으로 출발', `G.save.last.floor = 0; G.save.last.difficulty = 'normal'; G.goHub(); G.step(2); while (G.hub.page !== 'setup') { G.hub.sel = G.save.checkpoint ? 1 : 0; tap('Enter'); }
    tap('ArrowUp'); tap('ArrowLeft'); tap('ArrowUp'); for (let i = 0; i < 3; i++) tap('ArrowRight');`, 'setup');
  await test('연습: 이야기 없이 고른 스테이지에서, 맞아도 체력 그대로, 기록 안 남음', `const f0 = G.save.fragments, n0 = G.save.runs; tap('ArrowDown'); tap('ArrowDown'); tap('Enter');
    need(G.mode === 'run' && G.floor.index === 3 && G.run.difficulty === 'practice', G.mode + G.floor.index + G.run.difficulty); need(!G.talk, '대사가 나옴');
    G.enterRoom(G.floor.map.rooms.find(r => r.type === 'boss').id, 'up'); need(!G.talk, '보스 대사가 나옴'); const hp = G.player.hp;
    for (let i = 0; i < 30; i++) { G.player.invuln = 0; G.hurtPlayer(1); } need(G.player.hp === hp && !G.player.dead, '체력 ' + G.player.hp);
    G.step(600); G.run.floorsCleared = 3; G.endRun('quit'); need(G.save.fragments === f0 && G.save.runs === n0, '기록이 남음'); G.save.last.floor = 0; G.save.last.difficulty = 'normal';`);
  await test('작업실: 마우스만으로 설정을 바꾸고, 돌아가고, 도감 · 원정 준비를 고른다', `const cv = document.getElementById('game'), D = () => document.querySelector('canvas') && G.pxHits, click = f => { G.step(1); const o = G.pxHits.find(f); need(o, '누를 자리 없음 ' + f); const r = cv.getBoundingClientRect(), [x, y, w, h] = o.hit, fx = f.at || 0.5; cv.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, buttons: 1, clientX: r.left + (x + w * fx) * r.width / cv.width, clientY: r.top + (y + h / 2) * r.height / cv.height })); G.step(1); }, row = i => click(Object.assign(o => o.i === i, { at: 0.95 })), btn = d => click(o => o.d === d);
    G.goHub(); G.step(1); const M = [...new DOMParser().parseFromString(G.pxDocState.html, 'text/html').querySelectorAll('.opt')].map(e => e.textContent), at = t => M.findIndex(x => x.includes(t)); row(at('설정')); need(G.hub.page === 'options', '설정 안 열림 ' + G.hub.page);
    const a = !!G.save.options.slow_bullets; row(0); need(!!G.save.options.slow_bullets === !a, '스위치'); row(0); need(!!G.save.options.slow_bullets === a, '다시'); click(Object.assign(o => o.vol, { at: 0.46 })); need(G.save.sound.sfx.vol === 5, '소리 ' + G.save.sound.sfx.vol); click(Object.assign(o => o.vol, { at: 0.97 })); need(G.save.sound.sfx.vol === 10 && G.save.sound.sfx.on, '끝 칸 ' + G.save.sound.sfx.vol);
    btn('back'); need(G.hub.page === 'main', '안 돌아감'); row(at('도감')); row(3); need(G.hub.page === 'dex' && G.hub.sel === 3, '도감 ' + G.hub.sel); btn('back'); row(0); need(G.hub.page === 'setup' || G.mode === 'run', '원정 준비'); if (G.hub.page === 'setup') { const t = () => G.pxDocState.html, b = t(); btn('1'); G.step(1); need(t() !== b, '오른쪽 화살표'); btn('-1'); G.step(1); btn('back'); }`);
  for (const [nm, up] of [['위', true], ['아래', false]]) await test('아이템 말풍선: ' + nm, `const cv = document.getElementById('game'); go(1, 'treasure', 'up'); G.step(30); const { VIEW, cam } = G.view, r = cv.getBoundingClientRect(), p = G.player; G.roomState.pedestal = null; G.roomState.pickups.length = 0; const id = GAME_DATA.items.slice().sort((a, b) => b.desc.length - a.desc.length)[0].id; G.roomState.pickups.push({ kind: 'item', item: id, x: p.x + ${up ? 30 : -30}, y: p.y - ${up ? 10 : 120}, t: 0 }); p.invuln = 9; const it = G.roomState.pickups[0];
    dispatchEvent(new MouseEvent('mousemove', { clientX: r.left + (VIEW.cx + (it.x - cam.x) * VIEW.z) * r.width / cv.width, clientY: r.top + (VIEW.cy + (it.y - 2 - cam.y) * VIEW.z) * r.height / cv.height })); G.step(1); const b = document.querySelector('#info .bubble'); need(b, '말풍선 없음'); const q = b.getBoundingClientRect(); need(b.textContent.includes(GAME_DATA.items.find(x => x.id === id).desc), '설명 없음'); need(q.left >= r.left && q.right <= r.right && q.top >= r.top && q.bottom <= r.bottom, '화면 밖'); need(parseFloat(getComputedStyle(b).borderRadius) > 4, '안 둥긂');`, 'bubble_' + up);
  await test('아이템 말풍선: 아이템 줄에 올리면 가진 것 모두(16개도 화면 안)', `const cv = document.getElementById('game'); go(1, 'treasure', 'up'); G.step(10); const r = cv.getBoundingClientRect(); G.run.items = GAME_DATA.items.slice(0, 16).map(i => i.id); let b; for (let y = 20; y < 200 && !b; y += 6) { dispatchEvent(new MouseEvent('mousemove', { clientX: r.right - 60, clientY: r.top + y })); G.step(1); const q = document.querySelector('#info .bubble'); if (q && q.querySelector('.it')) b = q; }
    need(b, '말풍선 없음'); const q = b.getBoundingClientRect(); need(b.querySelectorAll('.it').length === 16, '개수'); need(q.left >= r.left && q.bottom <= r.bottom, '화면 밖 ' + q.bottom + ' ' + r.bottom);`, 'bubble_many');
  await test('작업실 · 도감 · 설정 화면', `G.goHub(); G.step(2); for (const c of ['ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'Escape', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowDown', 'Escape', 'ArrowDown', 'Enter', 'Escape']) tap(c);`, 'hub');
  for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'v', code: 'KeyV', text: type === 'keyDown' ? 'v' : undefined }); // 진짜 키를 눌러야 브라우저가 소리를 허락한다
  await test('배경 음악이 화면마다 바뀐다', `return (async () => {
    const on = () => Object.keys(G.bgm).filter(k => !G.bgm[k].paused).join(), see = async (k, what) => { G.step(90); await new Promise(r => setTimeout(r, 400)); const a = G.bgm[k]; need(on() === k, what + ': ' + on()); need(a.currentTime > 0 && a.duration > 60, what + ' 안 나옴 ' + a.currentTime); };
    G.goHub(); await see('logon', '작업실'); go(0, 'normal', 'up'); await see('goblin', '스테이지 1'); go(2, 'normal', 'up'); await see('ctrlz', '펜선'); go(4, 'normal', 'up'); await see('next_episode', '채색');
    G.dono.wheel = { t: -60, pick: 0, who: '', amt: '', done: true }; await see('casino', '룰렛'); G.dono.wheel = null; await see('next_episode', '룰렛 뒤');
    go(4, 'boss', 'up'); await see('managers', '보스'); go(2, 'boss', 'up'); await see('managers', '다른 보스'); go(2, 'roulette'); await see('casino', '룰렛 방'); tap('KeyM'); G.step(90); need(!on(), 'M인데 나옴 ' + on()); tap('KeyM'); G.endRun('dead'); await see('manja_cafe', '패배'); go(6, 'normal', 'up'); G.endRun('clear'); await see('logoff', '마감 성공'); })()`);
  await test('큰 지도(Tab)', `go(2, 'normal', 'up'); key('keydown', 'Tab'); G.step(3);`, 'map');
  await send('Browser.close').catch(() => {});
} catch (e) { fail++; console.log('  FAIL ' + e.message); }
finally {
  ch.kill();
  await new Promise(r => setTimeout(r, 500));
  try { fs.rmSync(prof, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch (e) { console.log('임시 폴더를 지우지 못했습니다: ' + prof); }
}
console.log(`\n${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
