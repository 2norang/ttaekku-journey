// 보스. 공용 보스 컨트롤러 하나가 phases를 읽어 움직인다.
// hp_from: 이 페이즈가 시작되는 체력 비율. 페이즈가 넘어갈 때 1.5초 무적(config.boss.phase_invuln)과 속성 변경.
// 패턴: aimed_spread(조준 부채꼴) / ring(원형) / charge(돌진) / summon(소환) / slam(내려찍기 장판)
var GAME_DATA = GAME_DATA || {};
GAME_DATA.bosses = [
  {
    "id": "crash_crow", "name": "크래시 크로우", "world": 0,
    "hp": 60, "size": 64, "speed": 28, "contact_damage": 1, "capacity": 64,
    "code_family": "noise", "sprite": "assets/sprites/crash_crow.png", "color": "#1f2937",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "corrupt",
        "patterns": [
          { "type": "aimed_spread", "count": 5, "spread_deg": 15, "speed": 100, "wait": 1.4 },
          { "type": "ring", "count": 12, "speed": 80, "repeat": 1, "gap": 0.3, "wait": 1.6 },
          { "type": "charge", "telegraph": 0.6, "speed": 160, "time": 0.6, "wait": 1.0 }
        ]
      },
      {
        "hp_from": 0.5, "attribute": "logic", "size_mult": 1.25,
        "patterns": [
          { "type": "summon", "enemy": "noise_bat", "count": 2, "max_adds": 4, "wait": 1.2 },
          { "type": "ring", "count": 16, "speed": 90, "repeat": 2, "gap": 0.35, "wait": 1.2 },
          { "type": "slam", "telegraph": 0.8, "radius": 30, "damage": 1, "wait": 1.4 }
        ]
      }
    ]
  }
];
