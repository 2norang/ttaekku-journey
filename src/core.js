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
      need(['ranged', 'melee'].includes(m.attack_type), `${m.id}: attack_type은 ranged 또는 melee`);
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
    (data.config.waves.list || []).forEach((w, i) =>
      Object.keys(w).forEach(id => need(enemyIds.has(id), `웨이브 ${i}: 적 ${id} 없음`)));

    return errors;
  }

  const Core = { DamageCalc, normalizeMove, snap8, snap4, lastPressedDir, approachVelocity, inArc, Evolution, validateData };
  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  else root.Core = Core;
})(this);
