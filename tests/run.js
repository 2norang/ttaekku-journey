// 순수 함수와 데이터 형식 테스트. 실행: node tests/run.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Core = require('../src/core.js');

const ctx = {};
vm.createContext(ctx);
for (const f of ['config', 'attribute_chart', 'monsters', 'partners', 'enemies']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'data', f + '.js'), 'utf8'), ctx);
}
const D = vm.runInContext('GAME_DATA', ctx);

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); }
}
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
test('설정: 공격 4방향', () => eq(D.config.player.shoot_directions, 4));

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
test('적 3종 행동: charge · shooter · flyer', () => {
  const b = D.enemies.map(e => e.behavior).sort().join(',');
  eq(b, 'charge,flyer,shooter');
});
test('이동 기술 돌진·날기가 모두 쓰임', () => {
  const mv = new Set(D.monsters.map(m => m.move_skill));
  eq([...mv].sort().join(','), 'dash,fly');
});
test('잘못된 이동 기술을 잡음', () => {
  const bad = JSON.parse(JSON.stringify(D)); bad.monsters[0].move_skill = 'teleport';
  if (validateData(bad).length === 0) throw new Error('오류를 못 잡음');
});
test('키 배치: Space 이동 기술 · Shift 근접 · Q 일시 진화 · E 궁극기 · 방향키 원거리', () => {
  const I = D.config.input;
  eq(I.move_skill[0], 'Space'); eq(I.melee[0], 'ShiftLeft'); eq(I.temp_evolve[0], 'KeyQ');
  eq(I.special[0], 'KeyE'); eq(I.shoot_up[0], 'ArrowUp');
  const used = Object.values(I).flat(); eq(used.length, new Set(used).size, '키 중복');
});
test('형태 점검이 잘못된 데이터를 잡음', () => {
  const bad = JSON.parse(JSON.stringify(D));
  bad.monsters[0].attribute = 'fire';
  if (validateData(bad).length === 0) throw new Error('오류를 못 잡음');
});

console.log(`\n${pass} 통과, ${fail} 실패`);
process.exit(fail ? 1 : 0);
