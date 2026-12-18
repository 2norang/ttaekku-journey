// 순수 함수와 데이터 형식 테스트. 실행: node tests/run.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Core = require('../src/core.js');

const ctx = {};
vm.createContext(ctx);
for (const f of ['config', 'attribute_chart', 'element_chart', 'monsters', 'partners', 'avatar_head', 'enemies', 'items', 'bosses', 'worlds', 'events', 'hub']) {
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

const chart = D.attribute_chart;
const { DamageCalc, normalizeMove, snap8, Evolution, validateData } = Core;

console.log('DamageCalc');
test('유리: 수호 → 침식 ×1.5', () => eq(DamageCalc.compute('guard', 'corrupt', 2, chart), 3));
test('유리: 침식 → 연산 ×1.5', () => eq(DamageCalc.compute('corrupt', 'logic', 2, chart), 3));
test('유리: 연산 → 수호 ×1.5', () => eq(DamageCalc.compute('logic', 'guard', 2, chart), 3));
test('불리: 침식 → 수호 ×0.75', () => eq(DamageCalc.compute('corrupt', 'guard', 4, chart), 3));
test('불리: 연산 → 침식 ×0.75', () => eq(DamageCalc.compute('logic', 'corrupt', 4, chart), 3));
test('불리: 수호 → 연산 ×0.75', () => eq(DamageCalc.compute('guard', 'logic', 4, chart), 3));
test('같은 속성 ×1.0', () => ['guard', 'logic', 'corrupt', 'mixed'].forEach(a => eq(DamageCalc.compute(a, a, 5, chart), 5, a)));
test('섞임은 공격·방어 모두 ×1.0', () => ['guard', 'logic', 'corrupt'].forEach(a => {
  eq(DamageCalc.compute('mixed', a, 5, chart), 5); eq(DamageCalc.compute(a, 'mixed', 5, chart), 5);
}));
test('모르는 속성은 ×1.0', () => eq(DamageCalc.compute('nope', 'guard', 5, chart), 5));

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
test('스프라이트 시트: 형태마다 가로 5칸 PNG', () => {
  const fs = require('fs'), path = require('path');
  Object.values(D.monsters).forEach(m => {
    const buf = fs.readFileSync(path.join(__dirname, '..', m.sprite));
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    eq(w, h * 5, m.sprite); eq(h, m.size, m.sprite);
  });
});
test('8방향 스냅: 데드존 안이면 null', () => eq(snap8(0.1, 0.1, 0.35), null));
test('8방향 스냅: 8방향 모두 단위 벡터', () => {
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; const v = snap8(Math.cos(a), Math.sin(a)); near(Math.hypot(v.x, v.y), 1); }
});

console.log('4방향 공격 · 관성');
const { snap4, lastPressedDir, approachVelocity } = Core;
test('4방향 스냅: 큰 축 쪽', () => { const v = snap4(0.9, 0.4); eq(v.x, 1); eq(v.y, 0); });
test('4방향 스냅: 세로', () => { const v = snap4(-0.3, -0.8); eq(v.x, 0); eq(v.y, -1); });
test('4방향 스냅: 데드존', () => eq(snap4(0.1, 0.1, 0.35), null));
test('두 키를 누르면 나중에 누른 쪽', () => { const v = lastPressedDir(['up', 'right']); eq(v.x, 1); eq(v.y, 0); });
test('아무것도 안 누르면 null', () => eq(lastPressedDir([]), null));
test('관성: 한 프레임에 최고 속도까지 가지 않음', () => { const v = approachVelocity(0, 0, 80, 0, 14, 9, 1 / 60); if (!(v.x > 0 && v.x < 80)) throw new Error(v.x); });
test('관성: 떼면 서서히 멈춤', () => { const v = approachVelocity(80, 0, 0, 0, 14, 9, 1 / 60); if (!(v.x > 0 && v.x < 80)) throw new Error(v.x); });
test('관성: 충분히 지나면 최고 속도', () => { let v = { x: 0, y: 0 }; for (let i = 0; i < 120; i++) v = approachVelocity(v.x, v.y, 80, 0, 14, 9, 1 / 60); near(Math.round(v.x), 80); });
test('목소리: config voice에 적힌 파일이 assets/voice에 모두 있고, 스테이지 1~3 · 후원 · 룰렛 · 혼잣말이 있음', () => {
  const V = D.config.voice.clips;
  for (const [k, v] of Object.entries(V)) for (const f of v.files) ok(fs.existsSync(path.join(__dirname, '..', 'assets', 'voice', f + '.wav')), k + ': ' + f);
  ['stage_1', 'stage_2', 'stage_3', 'dono', 'roulette_spin', 'roulette_bad', 'idle_rest', 'idle_busy', 'low_hp', 'vape'].forEach(k => ok(V[k], k));
});
test('설정: 공격 8방향 (사용자 결정)', () => eq(D.config.player.shoot_directions, 8));
test('간접 공격 설정과 형태마다 기술 이름 3개', () => {
  eq(D.config.lob.cooldown > 0, true);
  eq(D.config.lob.stun, 3, '페인트통에 맞으면 3초 정지'); ok(D.config.lob.boss_immune > 0 && D.config.lob.boss_stun < 3, '보스는 짧게, 연달아 못 멈춤');
  D.monsters.forEach(m => ['shot', 'melee', 'lob'].forEach(k => { if (!m.attacks || !m.attacks[k]) throw new Error(m.id + ' ' + k); }));
});
test('메타: 월드 0을 깨면 프로스 · 패킷 사막 · 하드가 열림', () => {
  let s = Core.Meta.newSave();
  eq(Core.Meta.isUnlocked(s, D.partners[1].unlock), false);
  s = Core.Meta.commitRun(s, { clear: true, world: 0, difficulty: 'normal' }, D.config.meta.fragments).save;
  eq(Core.Meta.isUnlocked(s, D.partners[1].unlock), true);
  eq(Core.Meta.isUnlocked(s, D.worlds[1].unlock), true);
  eq(Core.Meta.difficultyUnlocked(s, D.config.difficulty.hard), true);
  eq(Core.Meta.difficultyUnlocked(s, D.config.difficulty.collapse), false);
});
test('메타: 난이도 배율로 기록 조각이 늘어남', () => eq(Core.Meta.fragmentsFor({ floorsCleared: 2, fragmentMult: 1.5 }, D.config.meta.fragments), Math.round(2 * D.config.meta.fragments.per_floor * 1.5)));
test('메타: 3단계 저장의 클리어 수를 월드 0 기본으로 옮김', () => eq(Core.Meta.normalize({ clears: 2 }).clearsBy['0:normal'], 2));
test('메타: 코드로 열린 루트 목록', () => eq(Core.Meta.codeRoutes(D.partners, { machine: 40, noise: 40 }).join(','), 'daon:variant'));
test('메타: 오늘의 시드는 같은 날 같음', () => eq(Core.Meta.dailySeed(new Date(2026, 11, 11)), Core.Meta.dailySeed(new Date(2026, 11, 11, 23))));

console.log('근접 판정');
const { inArc } = Core;
test('앞쪽 가까운 적은 맞음', () => eq(inArc(0, 0, 1, 0, 110, 30, 20, 5, 0), true));
test('뒤쪽 적은 안 맞음', () => eq(inArc(0, 0, 1, 0, 110, 30, -20, 0, 0), false));
test('부채꼴 밖 옆쪽은 안 맞음', () => eq(inArc(0, 0, 1, 0, 110, 30, 0, 20, 0), false));
test('사거리 밖은 안 맞음', () => eq(inArc(0, 0, 1, 0, 110, 30, 40, 0, 0), false));
test('적 반지름만큼 사거리 여유', () => eq(inArc(0, 0, 1, 0, 110, 30, 38, 0, 10), true));
test('대각선 방향 베기', () => eq(inArc(0, 0, Math.SQRT1_2, Math.SQRT1_2, 110, 30, 15, 15, 0), true));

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
test('적 행동 6종: charge · shooter · flyer · splitter · burrower · summoner', () => {
  const b = [...new Set(D.enemies.map(e => e.behavior))].sort().join(',');
  eq(b, 'burrower,charge,flyer,shooter,splitter,summoner');
});
test('파트너 8명, 정규 루트는 모두 정점형(4단계)에서 끝남', () => {
  eq(D.partners.length, 8);
  const M = Object.fromEntries(D.monsters.map(m => [m.id, m]));
  D.partners.forEach(p => { const f = p.routes.normal.forms; eq(M[f[f.length - 1]].stage, 4, p.id); });
});
test('중간 저장(checkpoint)은 저장을 다시 읽어도 남고, 깨진 값은 버린다', () => {
  const M = Core.Meta;
  const s = M.normalize({ checkpoint: { world: 0, floorIndex: 2, form: 'x', items: ['a'], hp: 3 } });
  eq(s.checkpoint.floorIndex, 2); eq(s.checkpoint.items[0], 'a');
  ok(!M.normalize({ checkpoint: { world: 0 } }).checkpoint, '층 번호 없는 저장은 버림');
  ok(!M.newSave().checkpoint, '새 저장에는 없음');
});
test('덕목 8가지가 모두 다름', () => eq(new Set(D.partners.map(p => p.virtue_passive.id)).size, 8));
test('파트너 해금: 월드 진입 · 이벤트 표시', () => {
  const Meta = Core.Meta, s = Meta.newSave();
  ok(!Meta.isUnlocked(s, { world_enter: 1 })); ok(!Meta.isUnlocked(s, { flag: 'oasis' }));
  const r = Meta.commitRun(s, { codes: {}, kills: {}, forms: [], flags: ['enter:1', 'oasis'] }, D.config.meta.fragments).save;
  ok(Meta.isUnlocked(r, { world_enter: 1 })); ok(Meta.isUnlocked(r, { flag: 'oasis' })); ok(!Meta.isUnlocked(r, { world_enter: 2 }));
  ok(Meta.normalize(JSON.parse(JSON.stringify(r))).flags.oasis);
});
test('이벤트 해금 표시를 쓰는 파트너마다 그 표시를 주는 이벤트가 있음', () => {
  D.partners.filter(p => p.unlock && p.unlock.flag).forEach(p =>
    ok(D.events.some(ev => ev.once_flag === p.unlock.flag && ev.options.some(o => o.outcomes.some(oc => oc.give.flag === p.unlock.flag))), p.id));
});
test('정직: 손상 아이템 단점이 절반 (글리치 눈 체력 -0.5 → -0.25, 멈춘 시계 사거리 ×0.85 → ×0.925)', () => {
  const I = Object.fromEntries(D.items.map(i => [i.id, i]));
  const m = Core.itemMods(['glitch_eye', 'broken_clock'], I, { honest: 0.5 });
  near(m.max_hp, -0.25); near(m.range, 0.925); near(m.attack, 1.4); near(m.fire_rate, 1.35);
  near(Core.itemMods(['glitch_eye'], I).max_hp, -0.5);
});
test('월드 0~3, 스택 탑을 깨면 노멀 엔딩', () => {
  eq(D.worlds.slice(0, 4).map(w => w.name).join(','), '원고 1화,패킷 사막,미러 성,스택 탑');
  eq(D.worlds[3].ending, 'normal'); ok(D.hub.endings.normal.pages.length > 0);
  D.worlds.forEach(w => eq(w.floors.length, w.deadline ? 7 : 4, w.name));
});
test('미러 성 · 스택 탑 보스는 3페이즈', () => {
  const B = Object.fromEntries(D.bosses.map(b => [b.id, b]));
  ['reflex_queen', 'stack_admins', 'overflow'].forEach(id => eq(B[id].phases.length, 3, id));
  eq(B.reflex_queen.phases[2].name, '리플렉스 퀸·뒷면');
});
test('분열 적의 child가 있는 적', () => D.enemies.filter(e => e.behavior === 'splitter' && e.params.child)
  .forEach(e => { if (!D.enemies.find(x => x.id === e.params.child)) throw new Error(e.id); }));
test('이동 기술 돌진·날기가 모두 쓰임', () => {
  const mv = new Set(D.monsters.map(m => m.move_skill));
  eq([...mv].sort().join(','), 'dash,fly');
});
test('잘못된 이동 기술을 잡음', () => {
  const bad = JSON.parse(JSON.stringify(D)); bad.monsters[0].move_skill = 'teleport';
  if (validateData(bad).length === 0) throw new Error('오류를 못 잡음');
});
test('키 배치: Q 외침 말풍선 · Shift 컷 칸 막기 · Space 지우개 대시 · E 전자담배의 호흡 · 1 · 2 · 3 아이템', () => {
  const I = D.config.input;
  eq(I.move_skill[0], 'Space'); eq(I.melee[0], 'KeyQ'); eq(I.guard[0], 'ShiftLeft');
  eq(I.special[0], 'KeyE'); eq(I.shoot_up[0], 'ArrowUp');
  eq(I.item_1[0], 'Digit1'); eq(I.item_2[0], 'Digit2'); eq(I.item_3[0], 'Digit3'); ok(!I.use_item, 'C 키는 뺌');
  const cup = D.items.find(i => i.id === 'iced_americano');
  eq(cup.type, 'consumable'); eq(cup.effects[0].type, 'buff');
  ok(D.config.drops.room_clear_table.some(d => d.kind === 'item' && d.item === 'iced_americano'));
  const used = Object.values(I).flat(); eq(used.length, new Set(used).size, '키 중복');
});
test('형태 점검이 잘못된 데이터를 잡음', () => {
  const bad = JSON.parse(JSON.stringify(D));
  bad.monsters[0].attribute = 'fire';
  if (validateData(bad).length === 0) throw new Error('오류를 못 잡음');
});

console.log('던전 생성');
const { DungeonGenerator, EvolutionResolver, itemMods, itemTags } = Core;
const DG = D.config.dungeon;
function reachable(map) {
  const seen = new Set([map.start]), q = [map.start];
  while (q.length) for (const to of Object.values(map.rooms[q.shift()].doors)) if (!seen.has(to)) { seen.add(to); q.push(to); }
  return seen;
}
const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 13);
const maps = SEEDS.map(s => DungeonGenerator.generate(s, DG));
test('같은 시드면 같은 지도', () => {
  const a = JSON.stringify(DungeonGenerator.generate(12345, DG)), b = JSON.stringify(DungeonGenerator.generate(12345, DG));
  eq(a, b);
});
test('다른 시드면 다른 지도', () => {
  if (JSON.stringify(DungeonGenerator.generate(1, DG)) === JSON.stringify(DungeonGenerator.generate(2, DG))) throw new Error('같음');
});
test('300개 시드: 모든 방이 연결됨', () => maps.forEach(m => eq(reachable(m).size, m.rooms.length, 'seed ' + m.seed)));
test('300개 시드: 보스 방은 1개', () => maps.forEach(m => eq(m.rooms.filter(r => r.type === 'boss').length, 1, 'seed ' + m.seed)));
test('300개 시드: 보스 방은 가장 먼 막다른 방', () => maps.forEach(m => {
  const boss = m.rooms.find(r => r.type === 'boss');
  eq(Object.keys(boss.doors).length, 1, 'boss 막다른 방');
  const maxDist = Math.max(...m.rooms.filter(r => r.type !== 'secret').map(r => r.dist));
  eq(boss.dist, maxDist, 'seed ' + m.seed);
}));
test('300개 시드: 일반 방 8~12개', () => maps.forEach(m => {
  const n = m.rooms.filter(r => r.type === 'normal').length;
  if (n < DG.normal_min || n > DG.normal_max) throw new Error(`seed ${m.seed}: ${n}개`);
}));
test('300개 시드: 특수 방 개수 (보물 1, 상점 1, 이벤트 1~2, 저주 0~1, 비밀 0~1)', () => maps.forEach(m => {
  const c = t => m.rooms.filter(r => r.type === t).length;
  eq(c('treasure'), 1); eq(c('shop'), 1); eq(c('start'), 1);
  if (c('event') < 1 || c('event') > 2) throw new Error('event ' + c('event'));
  if (c('curse') > 1 || c('secret') > 1) throw new Error('curse/secret');
}));
test('300개 시드: 문은 양쪽이 서로 이어짐', () => maps.forEach(m => m.rooms.forEach(r =>
  Object.entries(r.doors).forEach(([d, to]) => eq(m.rooms[to].doors[Core.OPPOSITE[d]], r.id, 'seed ' + m.seed)))));
test('300개 시드: 방이 격자 안에서 겹치지 않음', () => maps.forEach(m => {
  const s = new Set(m.rooms.map(r => r.x + ',' + r.y)); eq(s.size, m.rooms.length);
  m.rooms.forEach(r => { if (r.x < 0 || r.y < 0 || r.x >= DG.grid_w || r.y >= DG.grid_h) throw new Error('격자 밖'); });
}));
test('비밀 방은 보스 방과 붙지 않음', () => maps.forEach(m => {
  const s = m.rooms.find(r => r.type === 'secret'); if (!s) return;
  Object.values(s.doors).forEach(to => { if (m.rooms[to].type === 'boss') throw new Error('seed ' + m.seed); });
}));

console.log('런 진화 판정');
const partner = D.partners[0];
test('지크, 태그 없음: 정규 루트로 플레어백이 열림', () => {
  const c = EvolutionResolver.resolve(partner, 'zik', {}, {});
  eq(c.length, 1); eq(c[0].formId, 'flareback'); eq(c[0].available, true); eq(c[0].route, 'normal');
});
test('플레어백: 후보 3개 (볼카노 · 블루퓨즈 · 써멀런)', () => {
  const c = EvolutionResolver.resolve(partner, 'flareback', {}, {});
  eq(c.map(x => x.formId).sort().join(','), 'bluefuse,thermal_run,volcano');
});
test('연재 땍꾸: 태그가 모자라면 디지털 브러시 · 각성 작가는 잠김', () => {
  const c = EvolutionResolver.resolve(partner, 'flareback', { machine: 3, damaged: 3 }, {});
  eq(c.find(x => x.formId === 'bluefuse').available, false);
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
    for (const cur of ['zik', 'flareback', 'volcano']) {
      const c = EvolutionResolver.resolve(partner, cur, tags, { machine: 99, damaged: 99 });
      const n = c.find(x => x.reasons.some(r => r.route === 'normal'));
      eq(n.available, true, cur);
    }
  }
});
test('정점형에서는 후보 없음', () => eq(EvolutionResolver.resolve(partner, 'corona_drake', {}, {}).length, 0));

console.log('아이템');
const IT = Object.fromEntries(D.items.map(i => [i.id, i]));
test('아이템 86종 (모듈 4 · 카트리지 8 · 유대 8 · 방송 · 원고 장비 21 포함)', () => eq(D.items.length, 86));
test('원고 1화 아이템은 모두 도트 아이콘이 있고, 아이콘 목록에 없는 id는 없다', () => {
  const order = D.item_icons.order;
  for (const it of D.items.filter(i => i.set === 'ttaekku')) ok(order.includes(it.id), it.id + ' 아이콘');
  for (const id of order) ok(id === 'coin' || D.items.some(i => i.id === id), id + ' 아이템 없음');
  eq(new Set(order).size, order.length);
});
test('머리띠 기믹: 나중에 주운 머리띠가 이긴다', () => {
  const I = Object.fromEntries(D.items.map(i => [i.id, i]));
  eq(Core.itemMods(['fox_headband'], I).headband, 'fox');
  eq(Core.itemMods(['fox_headband', 'rabbit_headband'], I).headband, 'rabbit');
  eq(Core.itemMods(['cat_headband', 'pen_tablet', 'bolt_ear_headband'], I).headband, 'bolt');
  eq(Core.itemMods([], I).headband, null);
});
test('원소 10종: 설정 · 상성표가 같은 목록', () => {
  const a = Object.keys(D.config.elements).sort().join(), b = Object.keys(D.element_chart.strong).sort().join();
  eq(Object.keys(D.config.elements).length, 10); eq(a, b);
});
test('원소 상성: 불 → 나무 강함, 불 → 물 약함, 빛 ↔ 어둠 서로 강함, 무관하면 1', () => {
  const E = Core.ElementCalc, ch = D.element_chart;
  eq(E.multiplier('fire', 'wood', ch), 1.3); eq(E.multiplier('fire', 'water', ch), 0.75);
  eq(E.multiplier('light', 'dark', ch), 1.3); eq(E.multiplier('dark', 'light', ch), 1.3);
  eq(E.multiplier('fire', 'light', ch), 1); eq(E.multiplier(undefined, 'fire', ch), 1);
});
test('원소 상성: 빛 · 어둠 말고는 서로 강한 짝이 없음', () => {
  const st = D.element_chart.strong;
  for (const [a, list] of Object.entries(st)) for (const b of list)
    if (!(a === 'light' && b === 'dark') && !(a === 'dark' && b === 'light')) ok(!(st[b] || []).includes(a), `${a} ↔ ${b}`);
});
test('최종 배율 = 속성 × 원소 (수호 불 → 침식 나무 = 1.5 × 1.3)', () =>
  eq(Core.ElementCalc.total('guard', 'corrupt', 'fire', 'wood', D), 1.95));
test('원소 칩: 나중에 주운 칩의 원소', () => {
  const I = Object.fromEntries(D.items.map(i => [i.id, i]));
  eq(Core.itemMods(['spark_coil', 'prism_lens'], I).element, 'light'); eq(Core.itemMods([], I).element, null);
});
test('형태 · 적 · 보스 페이즈 모두 원소가 있음', () => {
  Object.values(D.monsters).forEach(m => ok(D.config.elements[m.element], m.id));
  Object.values(D.enemies).forEach(e => ok(D.config.elements[e.element], e.id));
  Object.values(D.bosses).forEach(b => b.phases.forEach((ph, i) => ok(D.config.elements[ph.element], b.id + i)));
});
test('아이템 새 효과: 관통 · 유대 · 근접 · 보스 배율', () => {
  const m = Core.itemMods(['rail_coil', 'echo_shell', 'wild_heart', 'wolf_fang', 'boss_tracker', 'heat_sink'], Object.fromEntries(D.items.map(i => [i.id, i])));
  eq(m.pierce, 2); near(m.bond, 1.5); near(m.melee, 1.5); near(m.boss, 1.4); near(m.special_cd, 0.75);
});
test('공격력 배율은 곱해짐', () => near(itemMods(['sharp_claw', 'grit_band'], IT).attack, 1.25 * 1.1));
test('최대 체력 합산', () => near(itemMods(['roast_meat', 'cracked_core'], IT).max_hp, 0.5));
test('태그 개수', () => { const t = itemTags(['roast_meat', 'sharp_claw', 'scope_lens'], IT); eq(t.wild, 2); eq(t.machine, 1); });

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
  const m = itemMods(['sharp_claw'], IT);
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
test('지불: 비트 · 열쇠 모자라면 못 냄', () => {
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
test('영구 강화 효과가 런 보너스로', () => {
  const s = Meta.normalize({ upgrades: { start_hp: 1, shop_discount: 2, start_bits: 1 } });
  const b = Meta.bonuses(s, D.hub.upgrades);
  eq(b.start_hp, 1); near(b.shop_discount, 0.2); eq(b.start_bits, 5);
});
test('진화 조건 코드 = 저장 + 이번 런', () => { const t = Meta.totalCodes({ machine: 30 }, { machine: 10, noise: 1 }); eq(t.machine, 40); eq(t.noise, 1); });
test('저장 코드로 변이 루트가 열림', () => {
  const P = D.partners.find(x => x.id === 'daon');
  const codes = Meta.totalCodes({ noise: 40 }, {});
  const c = Core.EvolutionResolver.resolve(P, 'crispine', { purify: 1, light: 1 }, codes).find(x => x.formId === 'prismatic');
  eq(c.available, true);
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
    if (!f.lecture.length || !f.story.intro.length || !f.story.boss.length) throw new Error(f.name + ': 강좌 · 이야기 없음');
  }
});
test('콘티 컷 나누기: 크기가 다른 네모칸, 모두 이어져 있고 문 · 방 가운데 · 다른 칸을 막지 않음', () => {
  const O = D.config.obstacles.conti_wall, R = { x0: 10, y0: 20, x1: 10 + (D.config.room_tiles.w - 2) * 24, y1: 20 + (D.config.room_tiles.h - 2) * 24 };
  const cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2, sizes = new Set();
  for (let seed = 0; seed < 300; seed++) {
    const n = O.count[0] + seed % (O.count[1] - O.count[0] + 1), pg = Core.comicPage(Core.mulberry32(seed), R, O, n);
    eq(pg.panels.length, n, 'seed ' + seed);
    pg.panels.forEach((P, i) => { ok(P.x1 - P.x0 >= O.min_w && P.y1 - P.y0 >= O.min_h, '너무 작은 칸'); sizes.add(Math.round(P.x1 - P.x0) + 'x' + Math.round(P.y1 - P.y0)); if (i) ok(Core.comicStep(pg, 0, i), '끊긴 칸'); });
    for (const [x, y] of [[cx, R.y0], [cx, R.y1], [R.x0, cy], [R.x1, cy], [cx, cy]]) for (const w of pg.walls) ok(Math.abs(x - w.x) > w.w / 2 + 14 || Math.abs(y - w.y) > w.h / 2 + 14, 'seed ' + seed + ' 문 · 가운데가 막힘');
    for (const g of pg.gaps) for (const w of pg.walls) ok(Math.abs(g.x - w.x) >= (g.w + w.w) / 2 || Math.abs(g.y - w.y) >= (g.h + w.h) / 2, '틈이 벽에 막힘');
  }
  ok(sizes.size > 100, '칸 크기가 다양함');
});
test('원고 1화: 스테이지 7개, 층마다 다른 보스 · 장치, 마지막은 매니저 너굴', () => {
  const f = D.worlds[0].floors, E0 = Object.fromEntries(D.enemies.map(e => [e.id, e]));
  eq(f.map(x => x.name).join(','), '콘티,스케치,펜선,밑색,채색,후보정,식자 · 마감');
  eq(f.map(x => x.gimmick).join(','), 'conti,eraser,ink,basecoat,layer,blank,deadline');
  // 공정마다 장애물: 7층 모두 다르고, config obstacles에 있고, 장치 이름표가 있다
  eq(f.map(x => x.obstacle).join(','), 'conti_wall,scribble,ink_bottle,paint_bucket,clip_plate,light_beam,speech_bubble');
  f.forEach(x => { ok(D.config.obstacles[x.obstacle], x.obstacle); ok(D.config.gimmick_labels[x.gimmick], x.gimmick); });
  eq(f.map(x => x.boss).join(','), 'blank_terror,deadline_demon,tangle_lump,mokbird,layer_knot,garyang,shaky_hand');
  const B = Object.fromEntries(D.bosses.map(b => [b.id, b])), adds = id => B[id].phases.flatMap(p => p.patterns).filter(p => p.type === 'summon').map(p => p.enemy);
  ok(adds('layer_knot').includes('typo_bug'), '주황문어 판에 오가'); ok(adds('shaky_hand').includes('notif_popup'), '너굴 판에 나체');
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
  // 미는 장애물: 컷 칸 선과 빛줄기만 빼고 모두 밀린다
  f.forEach(x => { if (!['conti_wall', 'light_beam'].includes(x.obstacle)) ok(D.config.obstacles[x.obstacle].push > 0, x.obstacle + ' 밀기'); });
  // 보스로 나오는 캐릭터(이름이 같은 적)는 일반 방 · 웨이브에 다시 나오지 않는다
  const bossNames = new Set(f.map(x => B[x.boss].name)), E = Object.fromEntries(D.enemies.map(e => [e.id, e]));
  for (const x of f) for (const id of x.enemies.concat(...x.waves)) ok(!bossNames.has(E[id].name), x.name + ': 보스와 같은 적 ' + E[id].name);
  // 보스 판의 부하 캐릭터(주황문어의 오가 · 너굴의 나체)는 그 보스전에서 소환될 때만 나온다
  for (const x of f) for (const id of x.enemies.concat(...x.waves)) ok(!['typo_bug', 'notif_popup'].includes(id), x.name + ': 부하 캐릭터가 일반 몹으로 ' + E[id].name);
});

console.log('보스');
test('크래시 크로우: 페이즈마다 속성이 다름', () => {
  const b = D.bosses[0]; eq(b.phases.length, 2);
  if (b.phases[0].attribute === b.phases[1].attribute) throw new Error('같은 속성');
});

// ---------- 6단계 ----------
test('월드 4~6은 스택 탑 클리어로, 휴지통 바다는 4·5·6 모두 클리어로 열림', () => {
  const M = Core.Meta;
  let s = M.newSave();
  for (const w of [0, 1, 2, 3]) s = M.commitRun(s, { clear: true, world: w, difficulty: 'normal' }, D.config.meta.fragments).save;
  for (const n of [4, 5, 6]) ok(M.isUnlocked(s, D.worlds[n].unlock), `${n} 열림`);
  ok(!M.isUnlocked(s, D.worlds[7].unlock), '7 아직');
  for (const w of [4, 5]) s = M.commitRun(s, { clear: true, world: w, difficulty: 'normal' }, D.config.meta.fragments).save;
  ok(!M.isUnlocked(s, D.worlds[7].unlock), '6 빠지면 닫힘');
  s = M.commitRun(s, { clear: true, world: 6, difficulty: 'normal' }, D.config.meta.fragments).save;
  ok(M.isUnlocked(s, D.worlds[7].unlock), '7 열림');
});
test('월드 4~7: 층마다 보스가 있고 휴지통 바다는 층마다 장치', () => {
  const B = new Set(D.bosses.map(b => b.id));
  for (const w of D.worlds.slice(4)) for (const f of w.floors) ok(B.has(f.boss), `${w.name} ${f.name}`);
  eq(D.worlds[7].floors.map(f => f.gimmick).join(','), 'bug_chip,sandstorm,mirror,collapse');
  eq(D.worlds[7].ending, 'final');
});
test('덕목 조각: 클리어마다 +1, 휴지통 바다는 +2, 3개로 각성', () => {
  const M = Core.Meta, cfg = Object.assign({}, D.config.meta.fragments, { virtue: D.config.virtue });
  let s = M.newSave();
  s = M.commitRun(s, { clear: true, world: 1, difficulty: 'normal', partner: 'daon' }, cfg).save;
  eq(s.virtue.daon, 1);
  s = M.commitRun(s, { clear: true, world: 7, difficulty: 'normal', partner: 'daon', final: true }, cfg).save;
  eq(s.virtue.daon, 3); ok(s.finalClears.daon);
  ok(!M.awaken(s, 'ian', 3).ok, '조각 없음');
  const r = M.awaken(s, 'daon', 3); ok(r.ok); ok(r.save.awakened.daon); eq(r.save.virtue.daon, 0);
  ok(!M.awaken(r.save, 'daon', 3).ok, '두 번은 안 됨');
  ok(M.normalize(JSON.parse(JSON.stringify(r.save))).awakened.daon, '저장 유지');
});
test('트루 엔딩 조건: 8명 모두 휴지통 바다 클리어 + 각성', () => {
  const M = Core.Meta; const s = M.newSave();
  ok(!M.trueReady(s, D.partners));
  for (const p of D.partners) { s.finalClears[p.id] = true; s.awakened[p.id] = true; }
  ok(M.trueReady(s, D.partners));
  delete s.awakened.ria; ok(!M.trueReady(s, D.partners));
  ok(D.hub.endings.true && D.hub.endings.final, '엔딩 글');
});
test('동기화 합체: 짝이 서로 맞고 합체 형태는 정점형 sync', () => {
  const P = Object.fromEntries(D.partners.map(p => [p.id, p]));
  for (const p of D.partners) {
    eq(P[p.sync.with].sync.with, p.id); eq(P[p.sync.with].sync.form, p.sync.form);
    const m = D.monsters.find(x => x.id === p.sync.form); ok(m.sync && m.stage === 4, p.sync.form);
    ok(D.items.some(it => it.partner === p.id && it.tags.includes('bond')), p.id + ' 유대 물건');
  }
});
test('패치 모듈은 탄 모양을 바꾸고, 모듈 · 카트리지는 그 월드 전용', () => {
  const m = itemMods(['mod_rail'], IT); eq(m.shot, 'pierce2');
  ok(D.config.shot_patterns[m.shot], '탄 모양 있음');
  for (const it of D.items.filter(i => i.type === 'module')) eq(it.worlds.join(), '4');
  for (const it of D.items.filter(i => i.type === 'cartridge')) { eq(it.worlds.join(), '5'); ok(D.partners.some(p => p.id === it.effects[0].partner)); }
});
test('새 보스 패턴: 마더보드 감전 · 롤백 되감기 · 디프래그 흉내, 레거시는 지난 보스 페이즈', () => {
  const B = Object.fromEntries(D.bosses.map(b => [b.id, b]));
  const types = id => B[id].phases.flatMap(p => p.patterns.map(x => x.type));
  ok(types('motherboard').includes('shock')); ok(types('rollback').includes('rewind')); ok(types('defrag').includes('mimic'));
  eq(B.defrag.phases.length, 4);
  eq(JSON.stringify(B.legacy.phases[2].patterns), JSON.stringify(B.overflow.phases[2].patterns));
});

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

console.log(`\n${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
