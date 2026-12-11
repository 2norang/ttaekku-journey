# 디지털 월드 — 브라우저 프로토타입 (1단계)

기획서: `C:\Users\whehd\OneDrive\Documents\Obsidian Vault\개발\패치워크\DESIGN.md`
계획과 남은 질문: 같은 폴더의 `PLAN.md`, `OPEN_QUESTIONS.md`

## 실행

- 바탕화면의 `디지털 월드` 바로가기를 누릅니다.
- 또는 `index.html`을 브라우저로 엽니다. 설치할 것은 없습니다.
- 데이터 파일은 파일로 바로 열려야 해서 `data/*.js`에 JSON 모양 그대로 담았습니다.

## 조작

| 행동 | 키보드 | 게임패드 |
| --- | --- | --- |
| 이동 (8방향) | WASD | 왼쪽 스틱 / 십자키 |
| 이동 기술 (대시 또는 날기) | Space | A |
| 근접 공격 (누르고 있으면 반복) | Shift | X |
| 일시 진화 (유대 100%) | Q | LB |
| 궁극기 | E | RB |
| 원거리 공격 (4방향, 누르고 있으면 연사, 두 키면 나중에 누른 쪽) | 방향키 | 오른쪽 스틱 |
| 일시정지 | P / Esc | Start |
| 다시 시작 | R | |
| 소리 켜고 끄기 | M | |
| 피격 판정 표시 | V | |
| (테스트) 유대 게이지 채우기 | B | |

## 조작감 (아이작 기준)

- 이동은 8방향, 공격은 4방향입니다. `config.player.shoot_directions`를 8로 바꾸면 8방향 공격이 됩니다.
- 이동에 관성이 있습니다. 붙을 때 살짝 늦고, 키를 떼면 미끄러지듯 멈춥니다(`accel`, `decel`).
- 걸으면서 쏘면 이동 속도의 45%가 탄에 더해져 탄이 휩니다(`shot_inherit`).
- 탄은 사거리 끝에서 바닥으로 떨어지며 자국을 남깁니다(`shot_drop_time`, `shot_lift`).

## 공격과 이동 기술

모든 형태가 원거리와 근접을 함께 씁니다. 이동 기술은 `data/monsters.js`의 `move_skill`로 형태마다 정합니다.

| 형태 | 이동 기술 |
| --- | --- |
| 지크 | 돌진 |
| 플레어백 | 날기 |
| 볼카노 | 돌진 |
| 코로나드레이크 | 날기 |
| 블루퓨즈 | 돌진 |
| 써멀런 | 돌진 |

- 원거리 (방향키): 탄을 쏩니다.
- 근접 (Shift): 마지막으로 누른 방향키 쪽 110° 부채꼴을 벱니다. 0.45초마다 한 번, 탄보다 셉니다.
- 돌진: 0.2초 동안 빠르게 달려 닿은 적에게 피해를 줍니다. 돌진 중에는 맞지 않습니다.
- 날기: 1.2초 동안 떠올라 지상 적과 적 탄을 넘어갑니다. 비행 적에게는 맞습니다.
- 수치는 `data/config.js`의 `move_skills`, `melee`에 있습니다.

## 테스트

```
node tests/run.js
```

## 폴더

```
index.html
data/        config · attribute_chart · monsters · partners · enemies (수치는 모두 여기)
src/core.js  순수 함수: DamageCalc, normalizeMove, snap8, Evolution, validateData
src/game.js  화면 · 입력 · 플레이어 · 적 AI · 탄 오브젝트 풀
assets/sprites/  직접 그린 도트를 넣는 자리. 데이터의 sprite 경로에 파일이 있으면 그 그림을 씁니다.
tests/run.js
```
