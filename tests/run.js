// 순수 함수와 데이터 형식 테스트. 실행: node tests/run.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Core = require('../src/core.js');

const ctx = {};
vm.createContext(ctx);
for (const f of ['config', 'monsters', 'partners', 'avatar_head', 'masks', 'enemies', 'items', 'bosses', 'worlds', 'tutorial', 'events', 'hub', 'finale']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'data', f + '.js'), 'utf8'), ctx);
}
const D = vm.runInContext('GAME_DATA', ctx);

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}
function ok(c, msg) { if (!c) throw new Error(msg || '조건 실패'); }
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg || ''} 기대 ${b}, 실제 ${a}`); }
function near(a, b, msg) { if (Math.abs(a - b) > 1e-9) throw new Error(`${msg || ''} 기대 ${b}, 실제 ${a}`); }

const { normalizeMove, snap8, Evolution, validateData } = Core;

console.log('입력');
test('대각선 이동 속도 = 직선', () => { const v = normalizeMove(1, 1); near(Math.hypot(v.x, v.y), 1); });
test('직선 이동은 그대로', () => { const v = normalizeMove(0, -1); eq(v.x, 0); eq(v.y, -1); });
test('멈춤', () => { const v = normalizeMove(0, 0); eq(v.x, 0); eq(v.y, 0); });
test('스틱 절반 입력은 줄이지 않음', () => { const v = normalizeMove(0.5, 0); eq(v.x, 0.5); });
test('8방향 스냅: 약간 비튼 오른쪽 → 오른쪽', () => { const v = snap8(1, 0.2); eq(v.x, 1); eq(v.y, 0); });
test('8방향 스냅: 왼쪽 위 대각선', () => { const v = snap8(-0.7, -0.6); near(v.x, -Math.SQRT1_2); near(v.y, -Math.SQRT1_2); });
test('스프라이트 8방향: 5칸 + 왼쪽 뒤집기', () => {
  const f = (x, y) => { const r = Core.spriteFrame(x, y); return r.frame + (r.flip ? 'L' : ''); };
  eq([f(0, 1), f(1, 1), f(1, 0), f(1, -1), f(0, -1), f(-1, -1), f(-1, 0), f(-1, 1)].join(' '), '0 1 2 3 4 3L 2L 1L');
});
test('형태 그림: 파일이 있음(크기는 아래 땍꾸 시트 테스트가 봄)', () => {
  const fs = require('fs'), path = require('path');
  Object.values(D.monsters).forEach(m => eq(fs.existsSync(path.join(__dirname, '..', m.sprite)), true, m.sprite));
});
test('8방향 스냅: 데드존 안이면 null', () => eq(snap8(0.1, 0.1, 0.35), null));
test('8방향 스냅: 8방향 모두 단위 벡터', () => {
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const v = snap8(Math.cos(a), Math.sin(a)); near(Math.hypot(v.x, v.y), 1); }
});

console.log('4방향 공격 · 관성');
const { snap4, approachVelocity } = Core;
test('4방향 스냅: 큰 축 쪽', () => { const v = snap4(0.9, 0.4); eq(v.x, 1); eq(v.y, 0); });
test('4방향 스냅: 세로', () => { const v = snap4(-0.3, -0.8); eq(v.x, 0); eq(v.y, -1); });
test('4방향 스냅: 데드존', () => eq(snap4(0.1, 0.1, 0.35), null));
test('관성: 한 프레임에 최고 속도까지 가지 않음', () => { const v = approachVelocity(0, 0, 80, 0, 14, 9, 1 / 60); if (!(v.x > 0 && v.x < 80)) throw new Error(v.x); });
test('관성: 떼면 서서히 멈춤', () => { const v = approachVelocity(80, 0, 0, 0, 14, 9, 1 / 60); if (!(v.x > 0 && v.x < 80)) throw new Error(v.x); });
test('관성: 충분히 지나면 최고 속도', () => { let v = { x: 0, y: 0 }; for (let i = 0; i < 120; i++) v = approachVelocity(v.x, v.y, 80, 0, 14, 9, 1 / 60); near(Math.round(v.x), 80); });
test('목소리: config voice에 적힌 파일이 assets/voice에 모두 있고, 스테이지 1~3 · 후원 · 룰렛 · 혼잣말이 있음', () => {
  const V = D.config.voice.clips;
  for (const [k, v] of Object.entries(V)) for (const f of v.files) ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'voice', f + '.wav')), k + ': ' + f);
  ['stage_1', 'stage_2', 'stage_3', 'dono', 'roulette_spin', 'roulette_bad', 'idle_rest', 'idle_busy', 'low_hp', 'vape'].forEach(k => ok(V[k], k));
});
test('곁방 흩기: 원정마다 자리가 다르고, 세 줄 넘게 몰리지 않으며, 방 종류 · 좌우 · 상점 자리는 그대로', () => {
  for (const f of D.worlds[0].floors) {
    const seen = new Set(), kinds = l => [...l.join('').replace(/\./g, '')].sort().join('');
    for (let s = 0; s < 200; s++) {
      const l = Core.DungeonGenerator.spreadSides(f.layout, Core.mulberry32(s)), has = l.map(r => r[0] !== '.' || r[2] !== '.');
      seen.add(l.join()); eq(kinds(l), kinds(f.layout), f.name); eq(l.map(r => r[1]).join(''), f.layout.map(r => r[1]).join(''), f.name);
      ok(l.every(r => '.TEC'.includes(r[0]) && '.R?$'.includes(r[2]) && (r[0] === '.' || r[2] === '.')), f.name + ' ' + l);
      eq(l[l.length - 2][2], '$', f.name + ' 상점'); const mid = (l.length - 1) / 2; ok(l.findIndex(r => r[0] === 'T') < mid && l.findIndex(r => r[0] === 'E') > mid, f.name + ' 보물은 앞쪽 · 이벤트는 뒤쪽 ' + l); ok(!has[0] && !has[l.length - 1], f.name + ' 시작 · 보스');
      ok(!/111|00/.test(has.slice(1, -1).map(Number).join('')), f.name + ' 간격 ' + l);
    }
    ok(seen.size >= 12, f.name + ' 가짓수 ' + seen.size);
    eq(Core.DungeonGenerator.spreadSides(f.layout, Core.mulberry32(5)).join(), Core.DungeonGenerator.spreadSides(f.layout, Core.mulberry32(5)).join());
  }
});
test('배경 음악 음량: 모든 곡에 평균에 맞추는 배수가 있음', () => {
  const g = D.config.bgm.gain, files = fs.readdirSync(path.join(__dirname, '..', 'assets', 'bgm')).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4));
  for (const f of files) ok(g[f] > 0.7 && g[f] < 1.4, f + ' ' + g[f]);
});
test('배경 음악: 스테이지마다 한 곡씩 있고, 적힌 파일이 assets/bgm에 모두 있음', () => {
  const B = D.config.bgm, n = D.worlds[0].floors.length;
  eq(B.stages.length, n);
  for (const f of [B.intro, B.lesson, B.practice, B.roulette, B.over, B.clear, B.boss, ...B.stages]) ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'bgm', f + '.mp3')), f);
});
test('마지막 이야기(data/finale.js): 택청자 · 보스 · 음악이 모두 있고, 소환을 빼도 페이즈마다 패턴이 남음', () => {
  const F = D.finale, E = Object.fromEntries(D.enemies.map(e => [e.id, e])), B = Object.fromEntries(D.bosses.map(b => [b.id, b]));
  ok(F.crowd.every(id => E[id] && !/택사단|작은/.test(E[id].name)), '명단');
  const all = new Set(D.enemies.filter(e => !/택사단|작은/.test(e.name)).map(e => e.id)); eq(F.crowd.length, all.size); ok(F.crowd.every(id => all.delete(id)), '겹침'); eq(F.cheers.map(c => c[0]).sort().join(), F.crowd.slice().sort().join()); // 응원도 전원이 한 번씩
  ok(F.revive_time > Math.floor(F.cheers.length / 2) * F.cheer_gap + 0.8, '응원이 다 뜨기 전에 부활이 끝남');
  eq(F.bosses.slice().sort().join(), D.worlds[0].floors.map(f => f.boss).sort().join()); eq(F.boss_hp, 42);
  for (const id of F.bosses) ok(B[id].phases.every(p => p.patterns.some(q => q.type !== 'summon')), id);
  for (const f of Object.values(F.bgm)) ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'bgm', f + '.mp3')), f);
});
test('지도: 왼쪽은 아이템 방, 오른쪽은 룰렛(스테이지마다 하나) · 비밀 방, 상점은 보스 직전 방의 오른쪽', () => {
  for (const f of D.worlds[0].floors) {
    eq(f.layout.filter(r => r[2] === 'R').length, 1, f.name);
    ok(f.layout.every(r => '.R?$'.includes(r[2]) && '.TEC'.includes(r[0])), f.name);
    ok(f.layout.some(r => r[0] === 'T'), f.name + ' T');
    for (const r of f.layout) ok(r[0] === '.' || r[2] === '.', f.name + ' 한 맵에 곁방이 둘: ' + r);
    for (const k of 'TER') ok(f.layout.join('').split(k).length <= 2, f.name + ' ' + k + ' 하나만');
    eq(f.layout.map((r, i) => r[2] === '$' ? i : -1).filter(i => i >= 0).join(), String(f.layout.length - 2), f.name + ' 상점');
    const { rooms } = Core.DungeonGenerator.fromLayout(f.layout, 1), main = r => ['start', 'normal', 'boss'].includes(r.type);
    eq(rooms.filter(main).length, 9, f.name + ' 큰 방'); eq(rooms.filter(r => !main(r)).length, 5, f.name + ' 작은 방'); eq(f.waves.length, 7, f.name + ' 웨이브');
    for (const r of rooms) if (!main(r)) { const to = Object.values(r.doors); eq(to.length, 1, f.name + ' ' + r.type + ' 문'); ok(main(rooms[to[0]]), f.name + ' 작은 방끼리 이어짐'); }
  }
});
test('스테이지 원고 그림: 2~7스테이지에 큰 방 수만큼(한 방에 한 쪽)', () => { for (let n = 2; n <= 7; n++) for (let i = 1; i <= 9; i++) ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'stage', `${n}_p${i}.webp`)), n + 'p' + i); });
test('설정: 공격 8방향 (사용자 결정)', () => eq(D.config.player.shoot_directions, 8));
test('간접 공격 설정과 형태마다 기술 이름 3개', () => {
  eq(D.config.lob.cooldown > 0, true);
  eq(D.config.lob.stun, 2, '페인트통에 맞으면 2초 멈춤'); eq(D.config.lob.cooldown, 3, '페인트통 쿨타임 3초'); eq(D.config.lob.radius, 44, '멈추는 범위 2배'); ok(D.config.lob.boss_immune > 0 && D.config.lob.boss_stun < 3, '보스는 짧게, 연달아 못 멈춤');
  D.monsters.forEach(m => ['shot', 'melee', 'lob'].forEach(k => { if (!m.attacks || !m.attacks[k]) throw new Error(m.id + ' ' + k); }));
});
test('메타: 난이도 배율로 기록 조각이 늘어남', () => eq(Core.Meta.fragmentsFor({ floorsCleared: 2, fragmentMult: 1.5 }, D.config.meta.fragments), Math.round(2 * D.config.meta.fragments.per_floor * 1.5)));
test('메타: 3단계 저장의 클리어 수를 월드 0 기본으로 옮김', () => eq(Core.Meta.normalize({ clears: 2 }).clearsBy['0:normal'], 2));
test('메타: 오늘의 시드는 같은 날 같음', () => eq(Core.Meta.dailySeed(new Date(2026, 11, 11)), Core.Meta.dailySeed(new Date(2026, 11, 11, 23))));

console.log('진화');
const p = D.partners[0];
test('정규 루트: 지크 → 플레어백', () => eq(Evolution.nextForm(p, 'normal', 'zik'), 'flareback'));
test('정규 루트: 볼카노 → 코로나드레이크', () => eq(Evolution.nextForm(p, 'normal', 'volcano'), 'corona_drake'));
test('정점형 다음은 없음', () => eq(Evolution.nextForm(p, 'normal', 'corona_drake'), null));
test('변이 루트: 플레어백 → 블루퓨즈', () => eq(Evolution.nextForm(p, 'variant', 'flareback'), 'bluefuse'));
test('폭주 루트: 플레어백 → 써멀런', () => eq(Evolution.nextForm(p, 'overload', 'flareback'), 'thermal_run'));
test('루트에 없는 형태는 null', () => eq(Evolution.nextForm(p, 'variant', 'volcano'), null));

console.log('데이터');
test('데이터 형식 점검 통과', () => { const errs = validateData(D); if (errs.length) throw new Error(errs.join('\n       ')); });
test('형태 크기: 1·2단계 32, 3·4단계 48', () => D.monsters.forEach(m => eq(m.size, m.stage <= 2 ? 32 : 48, m.id)));
test('적 행동 5종: charge · shooter · flyer · splitter · burrower (summoner 기능은 남겨 둠)', () => {
  const b = [...new Set(D.enemies.map(e => e.behavior))].sort().join(',');
  eq(b, 'burrower,charge,flyer,shooter,splitter');
});
test('모드 잠금: 처음에는 스토리만, 스토리 1스테이지를 깨면 모두, 끝까지 깨야 스페셜', () => {
  const M = Core.Meta, open = s => Object.keys(D.config.difficulty).filter(k => M.difficultyUnlocked(s, D.config.difficulty[k])).join();
  eq(open(M.newSave()), 'story'); eq(open(M.normalize({ clearsBy: { '0:normal': 3 } })), 'story');
  const one = M.normalize({ story: 1 }); eq(open(one), Object.keys(D.config.difficulty).join()); ok(!M.storyDone(one) && !M.storyCleared(one, 2));
  ok(M.storyDone(M.normalize({ clearsBy: { '0:story': 1 } })));
});
test('중간 저장(checkpoint)은 저장을 다시 읽어도 남고, 깨진 값은 버린다', () => {
  const M = Core.Meta;
  const s = M.normalize({ checkpoint: { world: 0, floorIndex: 2, form: 'x', items: ['a'], hp: 3 } });
  eq(s.checkpoint.floorIndex, 2); eq(s.checkpoint.items[0], 'a');
  ok(!M.normalize({ checkpoint: { world: 0 } }).checkpoint, '층 번호 없는 저장은 버림');
  ok(!M.newSave().checkpoint, '새 저장에는 없음');
});
test('월드는 원고 1화 하나, 층마다 보스가 있음', () => {
  eq(D.worlds.map(w => w.name).join(','), '원고 1화');
  const B = new Set(D.bosses.map(b => b.id));
  D.worlds[0].floors.forEach(f => ok(B.has(f.boss), f.name));
  D.worlds.forEach(w => eq(w.floors.length, w.deadline ? 7 : 4, w.name));
});
test('분열 적의 child가 있는 적', () => D.enemies.filter(e => e.behavior === 'splitter' && e.params.child)
  .forEach(e => { if (!D.enemies.find(x => x.id === e.params.child)) throw new Error(e.id); }));
test('키 배치: Q 마스크 · E 외침 · R 필살기 · Shift 퀵마스크 · Space 대시', () => {
  const I = D.config.input;
  eq(I.move_skill[0], 'Space'); eq(I.melee[0], 'KeyE'); eq(I.tool_brush[0], 'KeyQ'); ok(!I.tool_eraser, '지우개는 마우스 길게 누르기'); eq(I.guard[0], 'ShiftLeft');
  eq(I.special[0], 'KeyR'); ok(!I.shoot_up, '방향키 쏘기는 없앴다');
  eq(I.item_1[0], 'Digit1'); eq(I.item_2[0], 'Digit2'); eq(I.item_3[0], 'Digit3'); ok(!I.use_item);
  const cup = D.items.find(i => i.id === 'iced_americano');
  eq(cup.type, 'consumable'); eq(cup.effects[0].type, 'buff');
  ok(D.config.drops.room_clear_table.some(d => d.kind === 'item' && d.item === 'iced_americano'));
  const used = Object.entries(I).filter(([k]) => k !== 'restart').flatMap(([, v]) => v); // 다시 하기(R)는 필살기와 같은 키: 일시정지 · 결과 화면에서만 본다
  eq(used.length, new Set(used).size, '키 중복');
});
test('형태 점검이 잘못된 데이터를 잡음', () => {
  const bad = JSON.parse(JSON.stringify(D));
  bad.monsters[0].stats.hp = 'x';
  if (validateData(bad).length === 0) throw new Error('오류를 못 잡음');
});

const { DungeonGenerator, EvolutionResolver, itemMods, itemTags } = Core;

console.log('런 진화 판정');
const partner = D.partners[0];
test('지크, 태그 없음: 플레어백과 짝 형태 2개가 열림', () => {
  const c = EvolutionResolver.resolve(partner, 'zik', {}, {});
  eq(c.map(x => x.formId).join(), 'flareback,bold_line'); eq(c[1].available, true); eq(c[1].route, 'normal'); eq(c[0].formId, 'flareback'); eq(c[0].available, true); eq(c[0].route, 'normal');
});
test('플레어백: 후보 3개 (볼카노 · 블루퓨즈 · 써멀런)', () => {
  const c = EvolutionResolver.resolve(partner, 'flareback', {}, {});
  eq(c.map(x => x.formId).sort().join(','), 'bluefuse,thermal_run,volcano');
});
test('연재 땍꾸: 태그가 모자라면 조건에 가까운 하나만 더 열림', () => {
  const near1 = EvolutionResolver.resolve(partner, 'bold_line', { caffeine: 1 }, {}); eq(near1.find(x => x.formId === 'thermal_run').free, true); eq(near1.find(x => x.formId === 'bluefuse').available, false);
  const c = EvolutionResolver.resolve(partner, 'flareback', { machine: 3, damaged: 3 }, {});
  eq(c.find(x => x.formId === 'bluefuse').free, true);
  eq(c.find(x => x.formId === 'thermal_run').available, false);
  eq(c.find(x => x.formId === 'volcano').available, true);
});
test('연재 땍꾸: 장비 태그 2면 디지털 브러시, 카페인 2면 각성 작가가 열림(코드 없이), 깔끔 펜선도 그대로', () => {
  const c = EvolutionResolver.resolve(partner, 'flareback', { gear: 2, caffeine: 2 }, {});
  const b = c.find(x => x.formId === 'bluefuse');
  eq(b.available, true); eq(b.route, 'variant');
  eq(c.find(x => x.formId === 'thermal_run').available, true);
  eq(c.find(x => x.formId === 'volcano').available, true);
});
test('정규 루트는 어떤 태그·코드에서도 늘 열림', () => {
  for (const tags of [{}, { machine: 5 }, { damaged: 9, wild: 2 }]) {
    for (const cur of ['zik', 'flareback', 'bold_line', 'volcano']) {
      const c = EvolutionResolver.resolve(partner, cur, tags, { machine: 99, damaged: 99 });
      ok(c.filter(x => x.available).length >= 2, cur + ' 선택지');
      const n = c.find(x => x.reasons.some(r => r.route === 'normal'));
      eq(n.available, true, cur);
    }
  }
});
test('정점형에서는 후보 없음', () => eq(EvolutionResolver.resolve(partner, 'corona_drake', {}, {}).length, 0));

console.log('아이템');
const IT = Object.fromEntries(D.items.map(i => [i.id, i]));
test('아이템 21종', () => eq(D.items.length, 21));
test('원고 1화 아이템은 모두 도트 아이콘이 있고, 아이콘 목록에 없는 id는 없다', () => {
  const order = D.item_icons.order;
  for (const it of D.items) ok(order.includes(it.id), it.id + ' 아이콘');
  for (const id of order) ok(['coin', 'clippy', 'mouse', 'dinner'].includes(id) || D.items.some(i => i.id === id), id + ' 아이템 없음');
  eq(new Set(order).size, order.length);
});
test('머리띠 기믹: 나중에 주운 머리띠가 이긴다', () => {
  const I = Object.fromEntries(D.items.map(i => [i.id, i]));
  eq(Core.itemMods(['fox_headband'], I).headband, 'fox');
  eq(Core.itemMods(['fox_headband', 'rabbit_headband'], I).headband, 'rabbit');
  eq(Core.itemMods(['cat_headband', 'pen_tablet', 'bolt_ear_headband'], I).headband, 'bolt');
  eq(Core.itemMods([], I).headband, null);
});
test('속성 · 원소는 없앴다', () => ok(!/"(attribute|element|elements|attributes|main_attribute)":/.test(JSON.stringify(D))));
test('아이템 효과: 겹치면 절반씩 · 최대 하트는 안 늘어남 · 관통 · 몰입 · 외침 · 클리피', () => {
  const m = itemMods(['pen_tablet', 'reference_book', 'herman_miller', 'wrist_guard', 'ring_light', 'nc_headphones', 'stream_mic', 'left_hand_device', 'stream_deck'], IT);
  near(m.attack, 1 + 0.1 + 0.05 / 2); ok(!Object.values(IT).some(it => it.effects.some(ef => ef.type === 'max_hp'))); D.monsters.forEach(f => eq(f.stats.hp, 5)); eq(m.pierce, 1); near(m.bond, 1.15); near(m.melee, 1.2); near(m.clippy_need, 1 - 0.125 - 0.1 / 2); const all = itemMods(Object.keys(IT), IT); near(all.attack, 1 + 0.1 + 0.075 / 2 + 0.05 / 4); near(all.speed, (1 + 0.5 + 0.05 / 2) * 0.9);
});
test('적 탄 사거리와 돌진 거리: 쏘는 적 · 보스마다 있고, 쏘는 적은 제자리에서 닿는다', () => {
  for (const e of D.enemies) {
    if (e.behavior === 'shooter') ok(e.shot_range >= e.params.keep_distance + 15, e.id + ' 사거리');
    if (e.behavior === 'burrower') ok(e.shot_range > 0, e.id + ' 사거리');
    if (e.behavior === 'charge' && !e.strike && e.speed > 0) ok(e.params.dash_dist > 0, e.id + ' 돌진 거리');
    if (e.behavior === 'flyer' && !e.strike) ok(e.params.dive_dist > 0, e.id + ' 급강하 거리');
  }
  for (const b of D.bosses) ok(b.shot_range > 0, b.id + ' 사거리');
});
test('난이도: 모든 적 체력 95.04% · 여러 발 쏘면 재장전이 길다', () => { eq(D.config.enemy.hp_mult, 0.9504); ok(D.config.enemy_bullet.reload_per_extra > 0); });
test('도감: 보스 패턴마다 이름이 있다', () => { for (const b of D.bosses) for (const ph of b.phases) for (const p of ph.patterns) ok(D.config.pattern_labels[p.type], b.id + ' ' + p.type); ok(!D.config.options.auto_fire, '자동 사격은 뺐다'); });
test('적 늘리기: 종류마다 1.5배, 전체도 1.5배', () => {
  for (let seed = 0; seed < 60; seed++) for (const ids of [['a', 'b'], ['a', 'a', 'b', 'b'], ['a', 'b', 'b', 'b', 'c', 'a'], ['a', 'a', 'a', 'b', 'c', 'c', 'd', 'b']]) {
    const m = Core.extraByType(Core.mulberry32(seed), ids, 1.5); eq(m.length, ids.length / 2, ids.join());
    for (const id of new Set(ids)) { const n = ids.filter(x => x === id).length, k = m.filter(x => x === id).length; ok(Math.abs(k - n / 2) <= 0.5, id + ' ' + k); }
  }
});
test('룰렛 후원에는 하트가 없다', () => { ok(!D.config.donations.roulette.some(r => r.heal || /체력|하트/.test(r.label))); });
test('룰렛 확률의 합이 1을 넘지 않고, 업로드 완료 그림이 있다', () => { const R = D.config.roulette_room; eq(R.item_chance, 0.15); eq(R.jackpot_chance, 0.12); eq(R.heal_chance, 0.06); eq(R.heal, 0.5); eq(R.jackpot_bits, 13); near(1 - R.item_chance - R.jackpot_chance - R.heal_chance, 0.67); for (const k of ['photo', 'title', 'sub']) ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'ui', `clear_${k}.png`)), k); });
test('에너지 드링크: 이동 속도 +50%', () => eq(itemMods(['energy_drink'], IT).speed, 1.5));
test('아이템 태그 개수', () => { const t = itemTags(['pen_tablet', 'pen_display', 'energy_drink'], IT); eq(t.gear, 2); eq(t.caffeine, 1); });
test('적이 태어나는 자리: 방 전체에 고르고, 땍꾸 곁은 피한다', () => {
  const R = { x0: 0, y0: 0, x1: 272, y1: 304 }, me = { x: 136, y: 290 }, quad = [0, 0, 0, 0];
  for (let seed = 0; seed < 200; seed++) {
    const pts = Core.spreadPoints(Core.mulberry32(seed), R, 8, 14, me, 70), q = [0, 0, 0, 0];
    eq(pts.length, 8);
    for (const p of pts) {
      ok(p.x >= 14 && p.x <= 258 && p.y >= 14 && p.y <= 290, '방 밖'); ok(Math.hypot(p.x - me.x, p.y - me.y) >= 70, '너무 가까움');
      const k = (p.x > 136 ? 1 : 0) + (p.y > 152 ? 2 : 0); q[k]++; quad[k]++;
    }
    ok(q.filter(n => n > 0).length >= 3 && Math.max(...q) <= 5, 'seed ' + seed + ' 한쪽에 몰림 ' + q);
  }
  ok(Math.min(...quad) > 200, '네 구역 고르게 ' + quad);
  eq(Core.spreadPoints(Core.mulberry32(1), { x0: 0, y0: 0, x1: 40, y1: 40 }, 3, 5, { x: 20, y: 20 }, 500).length, 3, '피할 자리가 없어도 끝난다');
});
test('아이템 방은 모두 작고, 필살기는 클리피 10개', () => {
  for (const t of ['treasure', 'shop', 'event', 'curse', 'secret']) { const r = D.config.small_rooms[t]; ok(r && r.w <= 7 && r.h <= 9, t); }
  eq(D.config.clippy.need, 10); ok(D.config.clippy.enemy_chance > 0 && D.config.clippy.boss > 0);
});

console.log('용량');
const { dataCapacity } = Core;
const MONS = Object.fromEntries(D.monsters.map(m => [m.id, m]));
const CAP = D.config.capacity;
test('지크 용량 = 단계 기본값 8MB', () => eq(dataCapacity(MONS.zik, {}, CAP), 8));
test('정규 루트를 따라 용량이 커짐', () => {
  const chain = ['zik', 'flareback', 'volcano', 'corona_drake'].map(id => dataCapacity(MONS[id], {}, CAP));
  for (let i = 1; i < chain.length; i++) if (!(chain[i] > chain[i - 1])) throw new Error(chain.join(' < '));
});
test('아이템 배율이 용량에 반영됨', () => {
  const m = itemMods(['pen_tablet'], IT);
  if (!(dataCapacity(MONS.zik, m, CAP) > dataCapacity(MONS.zik, {}, CAP))) throw new Error('안 커짐');
});
test('보스에 용량 값이 있음', () => D.bosses.forEach(b => { if (!(b.capacity > 0)) throw new Error(b.id); }));

console.log('재화 · 상점');
const { pickWeighted, priceOf, canPay, Meta } = Core;
test('가중치 뽑기: 무게 0은 나오지 않음', () => {
  const rng = Core.mulberry32(7);
  for (let i = 0; i < 500; i++) if (pickWeighted(rng, [{ id: 'a', w: 1 }, { id: 'b', w: 0 }]).id !== 'a') throw new Error('b가 나옴');
});
test('가중치 뽑기: 비율이 대략 맞음', () => {
  const rng = Core.mulberry32(9); let a = 0;
  for (let i = 0; i < 4000; i++) if (pickWeighted(rng, [{ id: 'a', w: 3 }, { id: 'b', w: 1 }]).id === 'a') a++;
  if (a < 2800 || a > 3200) throw new Error(a);
});
test('가격 할인 10% (반올림, 최소 1)', () => { eq(priceOf(15, 0.1), 14); eq(priceOf(1, 0.9), 1); eq(priceOf(15, 0), 15); });
test('지불: 골드 · 열쇠 모자라면 못 냄', () => {
  eq(canPay({ bits: 4, keys: 0, hp: 3 }, { bits: 5 }), false);
  eq(canPay({ bits: 5, keys: 0, hp: 3 }, { bits: 5 }), true);
  eq(canPay({ bits: 0, keys: 0, hp: 3 }, { keys: 1 }), false);
});
test('지불: 체력은 0이 되게 낼 수 없음', () => { eq(canPay({ hp: 1 }, { hp: 1 }), false); eq(canPay({ hp: 1.5 }, { hp: 1 }), true); });

console.log('메타 저장');
const MCFG = D.config.meta.fragments;
test('새 저장은 모두 0', () => { const s = Meta.newSave(); eq(s.fragments, 0); eq(Object.keys(s.codes).length, 0); });
test('깨진 저장도 읽힘', () => { const s = Meta.normalize({ fragments: -5, codes: { machine: 'x', noise: 3 } }); eq(s.fragments, 0); eq(s.codes.machine, 0); eq(s.codes.noise, 3); });
test('null 저장 → 새 저장', () => eq(Meta.normalize(null).runs, 0));
test('쓰러져도 소스 코드는 남음', () => {
  const out = Meta.commitRun(Meta.newSave(), { floorsCleared: 0, bossesKilled: 0, clear: false, codes: { machine: 5 }, kills: { rusty_guard: 5 }, forms: ['zik'] }, MCFG);
  eq(out.save.codes.machine, 5); eq(out.save.dex.enemies.rusty_guard, 5); eq(out.save.runs, 1); eq(out.save.clears, 0);
});
test('코드는 런마다 더해짐', () => {
  let s = Meta.newSave();
  s = Meta.commitRun(s, { codes: { damaged: 10 } }, MCFG).save;
  s = Meta.commitRun(s, { codes: { damaged: 7 } }, MCFG).save;
  eq(s.codes.damaged, 17);
});
test('이어하기: 먼저 끝난 판에서 받은 보상은 다시 주지 않는다', () => {
  const first = { floorsCleared: 3, bossesKilled: 3, fragmentsBonus: 4, gold: 6, codes: { noise: 10 } }, paid = Meta.paidMax(null, first);
  eq(JSON.stringify(Meta.unpaid(first, null)), JSON.stringify(first), '처음에는 모두');
  const again = Meta.unpaid({ floorsCleared: 5, bossesKilled: 4, fragmentsBonus: 0, codes: { noise: 7, damaged: 2 } }, paid);
  eq(again.floorsCleared, 2); eq(again.bossesKilled, 1); eq(again.fragmentsBonus, 0); eq(JSON.stringify(again.codes), '{"damaged":2}');
  eq(Meta.paidMax(paid, { floorsCleared: 1, codes: {} }).floorsCleared, 3, '줄지 않음');
});
test('저장 이름은 이 게임 것, 예전 이름은 읽기만', () => { eq(D.config.meta.save_key, 'ttaekku.save.v1'); eq(D.config.meta.old_save_key, 'digitalworld.save.v1'); });
test('원본 저장은 바뀌지 않음', () => { const s = Meta.newSave(); Meta.commitRun(s, { codes: { noise: 1 } }, MCFG); eq(s.codes.noise, undefined); });
test('기록 조각 = 층 · 보스 · 클리어 보너스', () => {
  const r = { floorsCleared: 4, bossesKilled: 4, clear: true, fragmentsBonus: 2 };
  eq(Meta.fragmentsFor(r, MCFG), 4 * MCFG.per_floor + 4 * MCFG.per_boss + MCFG.clear_bonus + 2);
});
test('영구 강화: 조각이 모자라면 못 삼', () => {
  const up = D.hub.upgrades[0];
  const out = Meta.buy(Meta.newSave(), up); eq(out.ok, false);
});
test('영구 강화: 사면 조각이 줄고 레벨이 오름, 최대에서 멈춤', () => {
  const up = D.hub.upgrades[0];
  let s = Meta.normalize({ fragments: 1000 });
  for (let i = 0; i < up.costs.length; i++) { const o = Meta.buy(s, up); eq(o.ok, true); s = o.save; }
  eq(Meta.level(s, up.id), up.costs.length);
  eq(s.fragments, 1000 - up.costs.reduce((a, b) => a + b, 0));
  eq(Meta.buy(s, up).ok, false);
});
test('소리 설정: 배경 음악은 50%로 시작, 깨진 값은 고친다', () => { eq(JSON.stringify(Meta.normalize({}).sound.bgm), '{"on":true,"vol":5}'); eq(Meta.newSave().sound.sfx.vol, 10); eq(Meta.normalize({ sound: { bgm: { on: true, vol: 10 } } }).sound.bgm.vol, 10); const s = Meta.normalize({ sound: { sfx: { on: false, vol: 99 }, bgm: { vol: 'x' } } }).sound; eq(s.sfx.on, false); eq(s.sfx.vol, 10); eq(s.bgm.vol, 5); eq(s.voice.on, false); eq(Meta.normalize({ sound: { sfx: { on: false }, voice: { on: true, vol: 3 } } }).sound.voice.vol, 3); });
test('예고 공격: 1초(리곰은 0.5초) 보여 준다, 저격 · 회전 · 휘두르기가 다 있다', () => { const S = D.enemies.filter(e => e.strike); S.forEach(e => eq(e.strike.aim, e.name === '리곰' ? 0.5 : 1, e.id)); eq([...new Set(S.map(e => e.strike.type))].sort().join(), 'paint,snipe,spin,swing'); eq(D.enemies.find(e => e.name === '다시마').strike.type, 'snipe'); });
test('감자깡은 숨은 시간의 2배를 밖에 나와 있다', () => { const P = D.enemies.find(e => e.id === 'ink_blot').params; near(P.up_time, 2 * (P.hide_time + P.telegraph)); });
test('영구 강화 효과가 런 보너스로', () => {
  const s = Meta.normalize({ fragments: 3, upgrades: { start_hp: 2, shop_discount: 2, start_bits: 1 } });
  const b = Meta.bonuses(s, D.hub.upgrades);
  eq(s.fragments, 38, '없어진 강화 환불'); eq(Meta.normalize(s).fragments, 38, '환불은 한 번'); near(b.shop_discount, 0.2); eq(b.start_bits, 5);
});
test('상점 강화: 셋 다 3단계, 할인은 최대 30%', () => { eq(D.hub.upgrades.length, 3); D.hub.upgrades.forEach(u => eq(u.costs.length, 3, u.id)); const b = Meta.bonuses(Meta.normalize({ upgrades: { shop_discount: 3, start_bits: 3, steady: 3 } }), D.hub.upgrades); near(b.shop_discount, 0.3); eq(b.start_bits, 15); ok(b.steady > 0); });
test('남은 골드: 모이고, 기록 조각으로 바꾸고, 이어하기로 두 번 받지 않는다', () => {
  let s = Meta.commitRun(Meta.normalize({ gold: 3 }), { gold: 14 }, MCFG).save; eq(s.gold, 17); const o = Meta.exchange(s, 3, 5); eq(o.ok, true); eq(o.save.gold, 2); eq(o.save.fragments, 3); eq(Meta.exchange(o.save, 1, 5).ok, false); eq(Meta.exchange(s, 0, 5).ok, false);
  eq(Meta.unpaid({ gold: 20 }, Meta.paidMax(null, { gold: 14 })).gold, 6); eq(Meta.unpaid({ gold: 9 }, { gold: 14 }).gold, 0);
});
test('이벤트 · 거점 데이터 형식', () => eq(validateData(D).length, 0, validateData(D).join(', ')));
test('원고 1화: 정해진 지도 · 웨이브 · 강좌 · 이야기', () => {
  const w = D.worlds[0];
  for (const f of w.floors) {
    const m = DungeonGenerator.fromLayout(f.layout, 1);
    const again = DungeonGenerator.fromLayout(f.layout, 2);
    if (JSON.stringify(m.rooms) !== JSON.stringify(again.rooms)) throw new Error(f.name + ': 지도가 매번 다름');
    for (const r of m.rooms) {
      if (r.type !== 'secret' && r.dist == null) throw new Error(f.name + ': 닿지 않는 방 ' + r.id);
      if (r.type === 'normal' && !f.waves[r.wave]) throw new Error(f.name + ': 웨이브 없음 ' + (r.wave + 1));
      for (const [d, to] of Object.entries(r.doors)) if (m.rooms[to].doors[Core.OPPOSITE[d]] !== r.id) throw new Error(f.name + ': 문이 한쪽만');
    }
    for (const wv of f.waves) for (const id of wv) if (!D.enemies.some(e => e.id === id)) throw new Error('없는 적 ' + id);
    if (!f.lecture.length || !f.story.intro.length || !f.story.boss.length || !f.story.outro.length) throw new Error(f.name + ': 강좌 · 이야기 없음');
  }
});
test('보스의 화난 눈 시트: 보스마다 있고 보스 그림과 크기가 같음', () => {
  const size = p => { const b = fs.readFileSync(path.join(__dirname, '..', p)); return [b.readUInt32BE(16), b.readUInt32BE(20)].join('x'); };
  for (const b of D.bosses) { eq(size(b.sprite.replace('.png', '_eyes.png')), size(b.sprite), b.name); for (const ph of b.phases) if (ph.sprite) { const [w, h] = size(ph.sprite).split('x').map(Number); eq(h, +size(b.sprite).split('x')[1], b.name + ' 변신'); eq(w, h * (ph.side_view ? 8 : 4), b.name + ' 변신 칸'); ok(D.masks[ph.sprite], b.name + ' 변신 마스크'); } }
});
test('콘티 컷 벽: 그림의 컷 테두리 위에만 서고, 문 · 방 가운데를 막지 않고, 모두 막아도 길이 이어진다', () => {
  const O = D.config.obstacles.conti_wall, T = D.config.tile, hw = (D.config.room_tiles.w - 2) * T / 2, hh = (D.config.room_tiles.h - 2) * T / 2;
  eq(O.cuts.length, D.worlds[0].floors[0].layout.length, '줄마다 한 쪽');
  O.cuts.forEach((cuts, i) => {
    const W = Core.cutWalls(cuts, O, 480, 800), at = '쪽 ' + (i + 1); ok(W.length >= 6, at + ' 토막 ' + W.length);
    for (const w of W) ok(cuts.some(([a, b, c, d]) => w.w > w.h ? [b, d].includes((w.y + 200) * 2) : [a, c].includes((w.x + 120) * 2)), at + ' 테두리 밖');
    const free = (x, y) => Math.abs(x) <= hw - 5 && Math.abs(y) <= hh - 5 && !W.some(w => Math.abs(x - w.x) < w.w / 2 + 5 && Math.abs(y - w.y) < w.h / 2 + 5);
    for (const [x, y] of [[0, -hh + 6], [0, hh - 6], [-hw + 6, 0], [hw - 6, 0], [0, 0]]) for (const [dx, dy] of [[0, 0], [12, 0], [-12, 0], [0, 12], [0, -12]]) if (Math.abs(x + dx) <= hw - 5 && Math.abs(y + dy) <= hh - 5) ok(free(x + dx, y + dy), at + ' 문 · 가운데가 막힘');
    const seen = new Set(['0,0']), q = [[0, 0]]; let all = 0;
    while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[x + 4, y], [x - 4, y], [x, y + 4], [x, y - 4]]) if (!seen.has(a + ',' + b) && free(a, b)) { seen.add(a + ',' + b); q.push([a, b]); } }
    for (let x = -116; x <= 116; x += 4) for (let y = -196; y <= 196; y += 4) if (free(x, y)) { all++; ok(seen.has(x + ',' + y), at + ' 갇힌 곳 ' + x + ',' + y); }
    ok(all > 1000);
  });
});
test('원고 1화: 스테이지 7개, 층마다 다른 보스 · 장치, 마지막은 매니저 너굴', () => {
  const f = D.worlds[0].floors, E0 = Object.fromEntries(D.enemies.map(e => [e.id, e]));
  eq(f.map(x => x.name).join(','), '콘티,스케치,펜선,밑색,채색,후보정,식자 · 마감');
  eq(f.map(x => x.gimmick).join(','), 'conti,eraser,ink,basecoat,layer,none,deadline');
  // 공정마다 장애물: 7층 모두 다르고, config obstacles에 있고, 장치 이름표가 있다
  eq(f.map(x => x.obstacle).join(','), 'conti_wall,scribble,ink_bottle,paint_bucket,clip_plate,filter_card,speech_bubble');
  f.forEach(x => { ok(D.config.obstacles[x.obstacle], x.obstacle); ok(D.config.gimmick_labels[x.gimmick], x.gimmick); });
  eq(f.map(x => x.boss).join(','), 'blank_terror,deadline_demon,tangle_lump,mokbird,layer_knot,garyang,shaky_hand');
  const B = Object.fromEntries(D.bosses.map(b => [b.id, b])), adds = id => B[id].phases.flatMap(p => p.patterns).filter(p => p.type === 'summon').map(p => p.enemy);
  ok(adds('layer_knot').includes('typo_bug'), '주황문어 판에 오가'); ok(B.shaky_hand.spawn_every && B.shaky_hand.spawn_every.enemy === 'notif_popup' && B.shaky_hand.spawn_every.every === 10, '너굴이 10초마다 나체');
  // 소환은 주황문어 · 너굴만 한다. 부르는 적은 스테이지 목록에 없어서 한 적이 두 곳에 나오지 않는다
  for (const b of D.bosses) { const L = adds(b.id).concat(b.spawn_every ? b.spawn_every.enemy : []); eq(L.length > 0, ['layer_knot', 'shaky_hand'].includes(b.id), b.id + ' 소환'); for (const id of L) ok(!f.some(x => x.enemies.includes(id)), id + ' 스테이지에도 나옴'); }
  ok(D.worlds[0].deadline, '마감 시계');
  // 택사단 1~10 슬라임: 돌진 없이 걷기만(trigger_range 0), 단계가 오를수록 빨라진다. 모두 어느 스테이지엔가 나온다
  const tiers = ['slime_blue', 'slime_water', 'slime_fire', 'slime_leaf', 'slime_spark', 'slime_star', 'slime_pirate', 'slime_spike', 'slime_halo', 'slime_crown'];
  const sl = tiers.map(id => E0[id]);
  sl.forEach((x, i) => { eq(x.params.trigger_range, 0); eq(x.name, '택사단' + (i + 1)); ok(f.some(y => y.enemies.includes(x.id)), x.id + ' 나옴'); });
  for (let i = 1; i < sl.length; i++) ok(sl[i].speed > sl[i - 1].speed, sl[i].id + ' 더 빠름');
  // 택청자도 슬라임도 한 스테이지에만 나온다(한 층 목록에 여러 번 적힌 것은 더 자주 뽑히라는 뜻)
  const where = {};
  for (const x of f) for (const id of new Set(x.enemies)) { ok(!where[id], id + ': ' + where[id] + ' · ' + x.name + '에 겹침'); where[id] = x.name; }
  for (const x of f) for (const id of [].concat(...x.waves)) ok(x.enemies.includes(id), x.name + ' 웨이브의 ' + id + '는 그 층 목록에 있다');
  for (const x of f) for (const id of x.enemies) ok([].concat(...x.waves).includes(id), x.name + ': ' + id + ' 웨이브에 한 번은 나옴');
  // 7스테이지에는 오가가 나오지 않는다(너굴이 부르는 나체도 오가를 부르지 않는다), 1스테이지에는 비옹
  ok(E0.notif_popup.params.child !== 'typo_bug', '나체가 오가를 부름'); ok(f[0].enemies.includes('layer_ghost'), '콘티에 비옹');
  const SC = D.config.obstacles.scribble; ok(SC.icons.every(id => D.item_icons.order.includes(id)) && SC.sizes.length >= 3 && SC.loot.table.every(x => x.kind === 'bits'), '소재 장애물');
  // 미는 장애물: 컷 칸 선만 빼고 모두 밀린다
  f.forEach(x => { if (x.obstacle !== 'conti_wall') ok(D.config.obstacles[x.obstacle].push > 0, x.obstacle + ' 밀기'); });
  // 보스로 나오는 캐릭터(이름이 같은 적)는 일반 방 · 웨이브에 다시 나오지 않는다
  const bossNames = new Set(f.map(x => B[x.boss].name)), E = Object.fromEntries(D.enemies.map(e => [e.id, e]));
  for (const x of f) for (const id of x.enemies.concat(...x.waves)) ok(!bossNames.has(E[id].name), x.name + ': 보스와 같은 적 ' + E[id].name);
  // 보스 판의 부하 캐릭터(주황문어의 오가 · 너굴의 나체)는 그 보스전에서 소환될 때만 나온다
  for (const x of f) for (const id of x.enemies.concat(...x.waves)) ok(!['typo_bug', 'notif_popup'].includes(id), x.name + ': 부하 캐릭터가 일반 몹으로 ' + E[id].name);
});

console.log('보스');
// ---------- 6단계 ----------
test('도트 글자판(data/font.js): 데이터 · 코드에 나오는 글자를 모두 담고, 그림 크기가 칸 수와 맞음', () => {
  const fctx = { GAME_DATA: {} }; vm.createContext(fctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'data', 'font.js'), 'utf8'), fctx);
  const F = fctx.GAME_DATA.font, have = new Set(F.chars);
  eq(F.adv.length, F.chars.length);
  const files = fs.readdirSync(path.join(__dirname, '..', 'data')).filter(f => f !== 'font.js').map(f => path.join(__dirname, '..', 'data', f))
    .concat(['game.js', 'core.js'].map(f => path.join(__dirname, '..', 'src', f)));
  const miss = new Set();
  for (const f of files) for (const ch of fs.readFileSync(f, 'utf8')) if (ch >= ' ' && ch !== '\u3000' && ch !== '\ufeff' && !have.has(ch)) miss.add(ch);
  ok(miss.size === 0, '글자판에 없는 글자: ' + [...miss].join('') + ' (python tools/make_font.py)');
  const png = fs.readFileSync(path.join(__dirname, '..', F.src.split('?')[0]));
  eq(png.readUInt32BE(16), F.cw * F.cols); eq(png.readUInt32BE(20), F.ch * Math.ceil(F.chars.length / F.cols));
});

test('땍꾸 시트: 가로 5방향 × 세로 (표정 × 자세) 칸, 크기가 avatar_sheet와 맞음', () => {
  const pt = D.partners.find(p => p.avatar_sheet), m = pt.avatar_sheet;
  const png = fs.readFileSync(path.join(__dirname, '..', pt.avatar.split('?')[0]));
  eq(png.readUInt32BE(16), m.cell * 5); eq(png.readUInt32BE(20), m.cell * m.poses * m.exprs.length);
  ok(m.rows.crouch < m.poses && m.rows.run + 4 <= m.poses && m.rows.walk + 4 <= m.poses);
});
test('머리띠 자리(data/avatar_head.js): 지금 땍꾸 시트로 잰 값이고 칸 수가 맞음', () => {
  const pt = D.partners.find(p => p.avatar_sheet), m = pt.avatar_sheet, H = D.avatar_head;
  const png = fs.readFileSync(path.join(__dirname, '..', pt.avatar.split('?')[0]));
  eq(H.sha1, require('crypto').createHash('sha1').update(png).digest('hex'), 'python tools/make_avatar_head.py를 다시 돌리세요.');
  eq(H.cells.length, 5 * m.poses * m.exprs.length);
});
test('맞는 범위(data/masks.js): 적 · 보스 · 땍꾸 그림마다 지금 파일로 뽑은 값이 있고 점 수가 맞음', () => {
  const av = D.partners.find(p => p.avatar_sheet), paths = D.enemies.concat(D.bosses).map(e => e.sprite).filter(Boolean).concat(av.avatar, D.item_icons.sheet).map(p => p.split('?')[0]);
  for (const p of new Set(paths)) {
    const file = path.join(__dirname, '..', p), M = D.masks[p];
    if (!fs.existsSync(file)) continue;
    ok(M, p + ': python tools/make_masks.py를 다시 돌리세요.');
    eq(M.sha1, require('crypto').createHash('sha1').update(fs.readFileSync(file)).digest('hex'), p + ': python tools/make_masks.py를 다시 돌리세요.');
    eq(Buffer.from(M.bits, 'base64').length, Math.ceil(M.n * M.cell * M.cell / 8), p);
  }
  eq(D.masks[av.avatar.split('?')[0]].n, 5 * av.avatar_sheet.poses * av.avatar_sheet.exprs.length);
});

console.log(`\n${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
