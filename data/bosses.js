// 보스. 공용 보스 컨트롤러 하나가 phases를 읽어 움직인다.
// hp_from: 이 페이즈가 시작되는 체력 비율. 페이즈가 넘어갈 때 1.5초 무적(config.boss.phase_invuln)과 속성 변경.
// 패턴: aimed_spread(조준 부채꼴) / ring(원형) / charge(돌진) / summon(소환) / slam(내려찍기 장판)
//       pounce(근접: 플레이어 왼쪽 · 오른쪽 옆자리로 번갈아 뛰어가 짧게 덮치고 할퀸다, count번)
//       burrow(모래 속으로 숨어 플레이어 쪽으로 간 뒤 튀어나오며 원형탄. 숨은 동안 무적)
//       bounce_ring(벽에 bounces번 튕기는 원형탄) / stack(둘레에 멈춘 탄을 count개 쌓았다가 hold초 뒤 바깥으로 터뜨림)
// 주황문어: ink_stream(예고 뒤 플레이어 쪽으로 검은 탄을 gap초 간격으로 count발 한 줄로 뿜는다, 줄기가 wobble_deg만큼 출렁, repeat번)
//          ink_lob(먹물 덩이 count개를 플레이어 주변 spread 안에 던진다. 떨어질 자리에 그림자 예고, 맞으면 피해,
//                  떨어진 곳에 pool_time초 웅덩이: 밟으면 이동 속도 × slow) / ink_cloud(time초 동안 플레이어 주변 clear만 빼고
//                  먹물로 어두워지고 그 사이 원형탄 rings번) / ring의 "ink": 검은 먹물 탄 / slam의 "self": 플레이어 대신 자기 자리를 내려친다
// move: {"type": "scamper"} 패턴 사이에 8방향으로 짧고 빠르게 뛰었다 멈췄다 한다(좌우를 가장 자주). 없으면 천천히 다가간다
//       {"type": "keep_away"} near보다 가까우면 물러나고 far보다 멀면 다가가고, 그 사이에서는 옆으로 천천히 돈다
// 페이즈의 name: 있으면 그 페이즈 동안 보스 이름이 바뀐다(리플렉스 퀸·뒷면, 3인 관리자 · 푸시/팝/피크).
// 6단계: shock(방 전체 감전 예고, safe개의 안전 지대 밖이면 피해) / rewind(예고 뒤 적 탄을 거꾸로 돌리고, back초 전 체력으로 최대 heal_max까지 회복)
//        mimic(지난 런에서 쓴 형태의 궁극기 모양을 적 탄으로 흉내). 레거시 · 잔상은 지난 월드 보스의 페이즈를 그대로 빌린다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.bosses = [
  {
    "id": "rusty_chief", "name": "녹슨 경비대장", "world": 0, "role": "mid",
    "hp": 40, "size": 48, "speed": 32, "contact_damage": 1, "capacity": 24,
    "code_family": "machine", "sprite": "assets/sprites/rusty_chief.png", "color": "#78716c",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "logic", "element": "steel",
        "patterns": [
          { "type": "charge", "telegraph": 0.5, "speed": 170, "time": 0.5, "wait": 0.8 },
          { "type": "aimed_spread", "count": 3, "spread_deg": 18, "speed": 95, "wait": 1.2 },
          { "type": "summon", "enemy": "rusty_guard", "count": 1, "max_adds": 2, "wait": 1.0 }
        ]
      },
      {
        "hp_from": 0.5, "attribute": "guard", "element": "steel", "size_mult": 1.15,
        "patterns": [
          { "type": "charge", "telegraph": 0.4, "speed": 200, "time": 0.5, "wait": 0.6 },
          { "type": "ring", "count": 10, "speed": 85, "repeat": 1, "gap": 0.3, "wait": 1.2 },
          { "type": "charge", "telegraph": 0.4, "speed": 200, "time": 0.5, "wait": 0.6 },
          { "type": "summon", "enemy": "rusty_guard", "count": 2, "max_adds": 3, "wait": 1.2 }
        ]
      }
    ]
  },
  {
    "id": "crash_crow", "name": "크래시 크로우", "world": 0, "role": "world",
    "hp": 60, "size": 64, "speed": 28, "contact_damage": 1, "capacity": 64,
    "code_family": "noise", "sprite": "assets/sprites/crash_crow.png", "color": "#1f2937",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "corrupt", "element": "wind",
        "patterns": [
          { "type": "aimed_spread", "count": 5, "spread_deg": 15, "speed": 100, "wait": 1.4 },
          { "type": "ring", "count": 12, "speed": 80, "repeat": 1, "gap": 0.3, "wait": 1.6 },
          { "type": "charge", "telegraph": 0.6, "speed": 160, "time": 0.6, "wait": 1.0 }
        ]
      },
      {
        "hp_from": 0.5, "attribute": "logic", "element": "dark", "size_mult": 1.25,
        "patterns": [
          { "type": "summon", "enemy": "noise_bat", "count": 2, "max_adds": 4, "wait": 1.2 },
          { "type": "ring", "count": 16, "speed": 90, "repeat": 2, "gap": 0.35, "wait": 1.2 },
          { "type": "slam", "telegraph": 0.8, "radius": 30, "damage": 1, "wait": 1.4 }
        ]
      }
    ]
    },
  {
    "id": "lizard_alpha", "name": "지연 도마뱀 우두머리", "world": 1, "role": "mid",
    "hp": 50, "size": 48, "speed": 30, "contact_damage": 1, "capacity": 72,
    "code_family": "damaged", "sprite": "assets/sprites/lizard_alpha.png", "color": "#3f6212",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "corrupt", "element": "earth",
        "patterns": [
          { "type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 100, "wait": 1.0 },
          { "type": "summon", "enemy": "lag_lizard", "count": 2, "max_adds": 3, "wait": 1.2 },
          { "type": "aimed_spread", "count": 3, "spread_deg": 10, "speed": 130, "wait": 0.8 }
        ]
      },
      {
        "hp_from": 0.5, "attribute": "logic", "element": "fire", "size_mult": 1.15,
        "patterns": [
          { "type": "ring", "count": 12, "speed": 85, "repeat": 2, "gap": 0.4, "wait": 1.0 },
          { "type": "summon", "enemy": "lag_lizard", "count": 2, "max_adds": 4, "wait": 1.0 },
          { "type": "charge", "telegraph": 0.5, "speed": 180, "time": 0.5, "wait": 0.8 }
        ]
      }
    ]
  },
  {
    "id": "ping_serpent", "name": "핑 서펀트", "world": 1, "role": "world",
    "hp": 90, "size": 64, "speed": 26, "contact_damage": 1, "capacity": 200,
    "code_family": "noise", "sprite": "assets/sprites/ping_serpent.png", "color": "#854d0e",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "corrupt", "element": "thunder",
        "patterns": [
          { "type": "burrow", "dive": 0.4, "travel": 1.2, "speed": 110, "telegraph": 0.7, "count": 14, "ring_speed": 85, "wait": 1.0 },
          { "type": "aimed_spread", "count": 5, "spread_deg": 16, "speed": 105, "wait": 1.2 },
          { "type": "ring", "count": 16, "speed": 75, "repeat": 1, "gap": 0.3, "wait": 1.2 }
        ]
      },
      {
        "hp_from": 0.5, "attribute": "guard", "element": "earth", "size_mult": 1.2,
        "patterns": [
          { "type": "burrow", "dive": 0.3, "travel": 0.9, "speed": 140, "telegraph": 0.55, "count": 18, "ring_speed": 95, "wait": 0.6 },
          { "type": "ring", "count": 14, "speed": 90, "repeat": 3, "gap": 0.35, "wait": 1.0 },
          { "type": "summon", "enemy": "sand_eel", "count": 2, "max_adds": 3, "wait": 0.8 }
        ]
      }
    ]
  },
  {
    "id": "reflect_knight", "name": "반사 기사", "world": 2, "role": "mid",
    "hp": 60, "size": 48, "speed": 30, "contact_damage": 1, "capacity": 120,
    "code_family": "machine", "sprite": "assets/sprites/reflect_knight.png", "color": "#cbd5e1",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "logic", "element": "light",
        "patterns": [
          { "type": "charge", "telegraph": 0.5, "speed": 180, "time": 0.5, "wait": 0.8 },
          { "type": "bounce_ring", "count": 8, "speed": 85, "bounces": 1, "wait": 1.4 },
          { "type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 100, "wait": 1.2 }
        ]
      },
      {
        "hp_from": 0.5, "attribute": "guard", "element": "steel", "size_mult": 1.15,
        "patterns": [
          { "type": "bounce_ring", "count": 12, "speed": 90, "bounces": 1, "wait": 1.2 },
          { "type": "charge", "telegraph": 0.4, "speed": 210, "time": 0.5, "wait": 0.6 },
          { "type": "summon", "enemy": "glass_soldier", "count": 1, "max_adds": 2, "wait": 1.0 }
        ]
      }
    ]
  },
  {
    "id": "reflex_queen", "name": "리플렉스 퀸", "world": 2, "role": "world",
    "hp": 110, "size": 64, "speed": 26, "contact_damage": 1, "capacity": 220,
    "code_family": "noise", "sprite": "assets/sprites/reflex_queen.png", "color": "#e0e7ff",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "logic", "element": "light",
        "patterns": [
          { "type": "summon", "enemy": "queen_mirror", "count": 2, "max_adds": 2, "wait": 1.2 },
          { "type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 105, "wait": 1.2 },
          { "type": "ring", "count": 12, "speed": 85, "repeat": 1, "gap": 0.3, "wait": 1.4 }
        ]
      },
      {
        "hp_from": 0.66, "attribute": "logic", "element": "light",
        "patterns": [
          { "type": "ring", "count": 14, "speed": 90, "repeat": 2, "gap": 0.35, "wait": 1.2 },
          { "type": "aimed_spread", "count": 7, "spread_deg": 12, "speed": 110, "wait": 1.0 },
          { "type": "summon", "enemy": "queen_mirror", "count": 1, "max_adds": 2, "wait": 1.0 }
        ]
      },
      {
        "hp_from": 0.33, "name": "리플렉스 퀸·뒷면", "attribute": "corrupt", "element": "dark", "size_mult": 1.2,
        "patterns": [
          { "type": "bounce_ring", "count": 14, "speed": 95, "bounces": 2, "wait": 1.3 },
          { "type": "aimed_spread", "count": 7, "spread_deg": 12, "speed": 115, "wait": 1.0 },
          { "type": "bounce_ring", "count": 10, "speed": 110, "bounces": 2, "wait": 1.1 }
        ]
      }
    ]
  },
  {
    "id": "stack_admins", "name": "3인 관리자", "world": 3, "role": "mid",
    "hp": 70, "size": 48, "speed": 34, "contact_damage": 1, "capacity": 180,
    "code_family": "machine", "sprite": "assets/sprites/stack_admins.png", "color": "#a8a29e",
    "phases": [
      {
        "hp_from": 1.0, "name": "3인 관리자 · 푸시", "attribute": "guard", "element": "earth",
        "patterns": [
          { "type": "charge", "telegraph": 0.5, "speed": 190, "time": 0.5, "wait": 0.7 },
          { "type": "summon", "enemy": "stack_block", "count": 1, "max_adds": 2, "wait": 1.0 },
          { "type": "aimed_spread", "count": 3, "spread_deg": 18, "speed": 100, "wait": 1.0 }
        ]
      },
      {
        "hp_from": 0.66, "name": "3인 관리자 · 팝", "attribute": "logic", "element": "steel",
        "patterns": [
          { "type": "ring", "count": 12, "speed": 85, "repeat": 3, "gap": 0.3, "wait": 1.4 },
          { "type": "slam", "telegraph": 0.7, "radius": 28, "damage": 1, "wait": 1.0 }
        ]
      },
      {
        "hp_from": 0.33, "name": "3인 관리자 · 피크", "attribute": "corrupt", "element": "dark",
        "patterns": [
          { "type": "aimed_spread", "count": 3, "spread_deg": 8, "speed": 160, "wait": 0.6 },
          { "type": "aimed_spread", "count": 5, "spread_deg": 12, "speed": 140, "wait": 0.8 },
          { "type": "charge", "telegraph": 0.35, "speed": 220, "time": 0.45, "wait": 0.8 }
        ]
      }
    ]
  },
  {
    "id": "overflow", "name": "오버플로", "world": 3, "role": "world",
    "hp": 130, "size": 64, "speed": 22, "contact_damage": 1, "capacity": 360,
    "code_family": "damaged", "sprite": "assets/sprites/overflow.png", "color": "#7c2d12",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "guard", "element": "steel",
        "patterns": [
          { "type": "stack", "count": 8, "radius": 46, "gap": 0.15, "hold": 0.7, "speed": 90, "wait": 1.2 },
          { "type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 105, "wait": 1.2 }
        ]
      },
      {
        "hp_from": 0.66, "attribute": "logic", "element": "thunder", "size_mult": 1.2,
        "patterns": [
          { "type": "stack", "count": 12, "radius": 54, "gap": 0.12, "hold": 0.6, "speed": 100, "wait": 1.0 },
          { "type": "ring", "count": 14, "speed": 90, "repeat": 2, "gap": 0.35, "wait": 1.2 }
        ]
      },
      {
        "hp_from": 0.33, "attribute": "corrupt", "element": "dark", "size_mult": 1.45,
        "patterns": [
          { "type": "stack", "count": 16, "radius": 62, "gap": 0.1, "hold": 0.5, "speed": 110, "wait": 0.9 },
          { "type": "summon", "enemy": "stack_block", "count": 1, "max_adds": 2, "wait": 0.8 },
          { "type": "slam", "telegraph": 0.8, "radius": 32, "damage": 1, "wait": 1.0 }
        ]
      }
    ]
  },
  {
    "id": "assembly_squad", "name": "조립 로봇 연대", "world": 4, "role": "mid",
    "hp": 80, "size": 48, "speed": 30, "contact_damage": 1, "capacity": 260,
    "code_family": "machine", "sprite": "assets/sprites/assembly_squad.png", "color": "#64748b",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "logic", "element": "steel",
        "patterns": [
          {"type": "summon", "enemy": "assembly_bot", "count": 2, "max_adds": 3, "wait": 1.0},
          {"type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 105, "wait": 1.2},
          {"type": "charge", "telegraph": 0.45, "speed": 190, "time": 0.5, "wait": 0.8}
        ]
      },
      {
        "hp_from": 0.5, "attribute": "guard", "element": "steel", "size_mult": 1.15,
        "patterns": [
          {"type": "ring", "count": 12, "speed": 90, "repeat": 2, "gap": 0.3, "wait": 1.2},
          {"type": "summon", "enemy": "assembly_bot", "count": 1, "max_adds": 3, "wait": 0.8},
          {"type": "charge", "telegraph": 0.45, "speed": 210, "time": 0.5, "wait": 0.7}
        ]
      }
    ]
  },
  {
    "id": "motherboard", "name": "마더보드", "world": 4, "role": "world",
    "hp": 150, "size": 64, "speed": 20, "contact_damage": 1, "capacity": 480,
    "code_family": "machine", "sprite": "assets/sprites/motherboard.png", "color": "#0f766e",
    "phases": [
      {
        "hp_from": 1.0, "name": "마더보드 · 회로 A", "attribute": "logic", "element": "steel",
        "patterns": [
          {"type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 110, "wait": 1.0},
          {"type": "ring", "count": 14, "speed": 90, "repeat": 1, "gap": 0.3, "wait": 1.2},
          {"type": "summon", "enemy": "weld_drone", "count": 1, "max_adds": 2, "wait": 1.0}
        ]
      },
      {
        "hp_from": 0.66, "name": "마더보드 · 회로 B", "attribute": "logic", "element": "thunder",
        "patterns": [
          {"type": "shock", "telegraph": 1.4, "safe": 2, "safe_radius": 20, "damage": 1, "wait": 1.2},
          {"type": "aimed_spread", "count": 7, "spread_deg": 12, "speed": 115, "wait": 1.0},
          {"type": "ring", "count": 16, "speed": 95, "repeat": 2, "gap": 0.3, "wait": 1.2}
        ]
      },
      {
        "hp_from": 0.33, "name": "마더보드 · 폭주", "attribute": "corrupt", "element": "thunder", "size_mult": 1.2,
        "patterns": [
          {"type": "shock", "telegraph": 1.4, "safe": 1, "safe_radius": 20, "damage": 1, "wait": 1.0},
          {"type": "ring", "count": 18, "speed": 100, "repeat": 2, "gap": 0.3, "wait": 1.0},
          {"type": "shock", "telegraph": 1.4, "safe": 2, "safe_radius": 20, "damage": 1, "wait": 0.8},
          {"type": "aimed_spread", "count": 7, "spread_deg": 10, "speed": 125, "wait": 0.8}
        ]
      }
    ]
  },
  {
    "id": "fixers", "name": "해결사 4인", "world": 5, "role": "mid",
    "hp": 100, "size": 48, "speed": 36, "contact_damage": 1, "capacity": 300,
    "code_family": "noise", "sprite": "assets/sprites/fixers.png", "color": "#e879f9",
    "phases": [
      {
        "hp_from": 1.0, "name": "해결사 · 돌격수", "attribute": "mixed", "element": "thunder",
        "patterns": [
          {"type": "charge", "telegraph": 0.45, "speed": 210, "time": 0.5, "wait": 0.6},
          {"type": "aimed_spread", "count": 3, "spread_deg": 10, "speed": 140, "wait": 0.8}
        ]
      },
      {
        "hp_from": 0.75, "name": "해결사 · 저격수", "attribute": "logic", "element": "light",
        "patterns": [
          {"type": "aimed_spread", "count": 1, "spread_deg": 0, "speed": 190, "wait": 0.5},
          {"type": "aimed_spread", "count": 3, "spread_deg": 6, "speed": 170, "wait": 0.8}
        ]
      },
      {
        "hp_from": 0.5, "name": "해결사 · 방패수", "attribute": "guard", "element": "water",
        "patterns": [
          {"type": "bounce_ring", "count": 10, "speed": 85, "bounces": 1, "wait": 1.2},
          {"type": "ring", "count": 12, "speed": 85, "repeat": 1, "gap": 0.3, "wait": 1.0}
        ]
      },
      {
        "hp_from": 0.25, "name": "해결사 · 해커", "attribute": "corrupt", "element": "dark",
        "patterns": [
          {"type": "summon", "enemy": "glitch_cat", "count": 2, "max_adds": 3, "wait": 1.0},
          {"type": "stack", "count": 8, "radius": 46, "gap": 0.12, "hold": 0.6, "speed": 100, "wait": 1.0}
        ]
      }
    ]
  },
  {
    "id": "rollback", "name": "롤백", "world": 5, "role": "world",
    "hp": 160, "size": 64, "speed": 24, "contact_damage": 1, "capacity": 520,
    "code_family": "noise", "sprite": "assets/sprites/rollback.png", "color": "#0891b2",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "mixed", "element": "light",
        "patterns": [
          {"type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 110, "wait": 1.0},
          {"type": "rewind", "telegraph": 0.8, "back": 3, "heal_max": 0.08, "wait": 1.2},
          {"type": "ring", "count": 14, "speed": 90, "repeat": 1, "gap": 0.3, "wait": 1.2}
        ]
      },
      {
        "hp_from": 0.66, "attribute": "logic", "element": "water",
        "patterns": [
          {"type": "ring", "count": 16, "speed": 95, "repeat": 2, "gap": 0.3, "wait": 1.0},
          {"type": "rewind", "telegraph": 0.8, "back": 3, "heal_max": 0.08, "wait": 1.0},
          {"type": "aimed_spread", "count": 7, "spread_deg": 12, "speed": 120, "wait": 0.9}
        ]
      },
      {
        "hp_from": 0.33, "name": "롤백 · 무한 되감기", "attribute": "corrupt", "element": "dark", "size_mult": 1.2,
        "patterns": [
          {"type": "rewind", "telegraph": 0.8, "back": 3, "heal_max": 0.08, "wait": 0.8},
          {"type": "bounce_ring", "count": 14, "speed": 100, "bounces": 1, "wait": 1.0},
          {"type": "aimed_spread", "count": 7, "spread_deg": 10, "speed": 130, "wait": 0.8},
          {"type": "rewind", "telegraph": 0.8, "back": 3, "heal_max": 0.08, "wait": 0.8}
        ]
      }
    ]
  },
  {
    "id": "fossil_guard", "name": "화석 수호자", "world": 6, "role": "mid",
    "hp": 110, "size": 48, "speed": 28, "contact_damage": 1, "capacity": 340,
    "code_family": "damaged", "sprite": "assets/sprites/fossil_guard.png", "color": "#a8a29e",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "guard", "element": "earth",
        "patterns": [
          {"type": "slam", "telegraph": 0.8, "radius": 30, "damage": 1, "wait": 1.0},
          {"type": "charge", "telegraph": 0.45, "speed": 180, "time": 0.5, "wait": 0.8},
          {"type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 105, "wait": 1.0}
        ]
      },
      {
        "hp_from": 0.5, "attribute": "corrupt", "element": "fire", "size_mult": 1.15,
        "patterns": [
          {"type": "summon", "enemy": "ember_mite", "count": 2, "max_adds": 4, "wait": 0.8},
          {"type": "slam", "telegraph": 0.8, "radius": 34, "damage": 1, "wait": 0.8},
          {"type": "ring", "count": 14, "speed": 95, "repeat": 2, "gap": 0.3, "wait": 1.0}
        ]
      }
    ]
  },
  {
    "id": "legacy", "name": "레거시", "world": 6, "role": "world",
    "hp": 170, "size": 64, "speed": 24, "contact_damage": 1, "capacity": 560,
    "code_family": "damaged", "sprite": "assets/sprites/legacy.png", "color": "#7c2d12",
    "phases": [
      {
        "hp_from": 1.0, "name": "레거시 · 크래시 크로우의 기록", "attribute": "logic", "element": "dark", "size_mult": 1.0,
        "patterns": [
          {"type": "summon", "enemy": "noise_bat", "count": 2, "max_adds": 4, "wait": 1.2},
          {"type": "ring", "count": 16, "speed": 90, "repeat": 2, "gap": 0.35, "wait": 1.2},
          {"type": "slam", "telegraph": 0.8, "radius": 30, "damage": 1, "wait": 1.4}
        ]
      },
      {
        "hp_from": 0.66, "name": "레거시 · 핑 서펀트의 기록", "attribute": "guard", "element": "earth", "size_mult": 1.1,
        "patterns": [
          {"type": "burrow", "dive": 0.3, "travel": 0.9, "speed": 140, "telegraph": 0.55, "count": 18, "ring_speed": 95, "wait": 0.6},
          {"type": "ring", "count": 14, "speed": 90, "repeat": 3, "gap": 0.35, "wait": 1},
          {"type": "summon", "enemy": "sand_eel", "count": 2, "max_adds": 3, "wait": 0.8}
        ]
      },
      {
        "hp_from": 0.33, "name": "레거시 · 오버플로의 기록", "attribute": "corrupt", "element": "dark", "size_mult": 1.2,
        "patterns": [
          {"type": "stack", "count": 16, "radius": 62, "gap": 0.1, "hold": 0.5, "speed": 110, "wait": 0.9},
          {"type": "summon", "enemy": "stack_block", "count": 1, "max_adds": 2, "wait": 0.8},
          {"type": "slam", "telegraph": 0.8, "radius": 32, "damage": 1, "wait": 1}
        ]
      }
    ]
  },
  {
    "id": "echo_crash_crow", "name": "크래시 크로우 잔상", "world": 7, "role": "mid",
    "hp": 90, "size": 64, "speed": 28, "contact_damage": 1, "capacity": 400,
    "code_family": "noise", "sprite": "assets/sprites/echo_crash_crow.png", "color": "#6366f1",
    "phases": [
      {
        "hp_from": 1, "attribute": "corrupt", "element": "wind",
        "patterns": [
          {"type": "aimed_spread", "count": 5, "spread_deg": 15, "speed": 100, "wait": 1.4},
          {"type": "ring", "count": 12, "speed": 80, "repeat": 1, "gap": 0.3, "wait": 1.6},
          {"type": "charge", "telegraph": 0.6, "speed": 160, "time": 0.6, "wait": 1}
        ]
      },
      {
        "hp_from": 0.5, "attribute": "logic", "element": "dark", "size_mult": 1.25,
        "patterns": [
          {"type": "summon", "enemy": "noise_bat", "count": 2, "max_adds": 4, "wait": 1.2},
          {"type": "ring", "count": 16, "speed": 90, "repeat": 2, "gap": 0.35, "wait": 1.2},
          {"type": "slam", "telegraph": 0.8, "radius": 30, "damage": 1, "wait": 1.4}
        ]
      }
    ]
  },
  {
    "id": "echo_ping_serpent", "name": "핑 서펀트 잔상", "world": 7, "role": "mid",
    "hp": 100, "size": 64, "speed": 26, "contact_damage": 1, "capacity": 400,
    "code_family": "noise", "sprite": "assets/sprites/echo_ping_serpent.png", "color": "#6366f1",
    "phases": [
      {
        "hp_from": 1, "attribute": "corrupt", "element": "thunder",
        "patterns": [
          {"type": "burrow", "dive": 0.4, "travel": 1.2, "speed": 110, "telegraph": 0.7, "count": 14, "ring_speed": 85, "wait": 1},
          {"type": "aimed_spread", "count": 5, "spread_deg": 16, "speed": 105, "wait": 1.2},
          {"type": "ring", "count": 16, "speed": 75, "repeat": 1, "gap": 0.3, "wait": 1.2}
        ]
      },
      {
        "hp_from": 0.5, "attribute": "guard", "element": "earth", "size_mult": 1.2,
        "patterns": [
          {"type": "burrow", "dive": 0.3, "travel": 0.9, "speed": 140, "telegraph": 0.55, "count": 18, "ring_speed": 95, "wait": 0.6},
          {"type": "ring", "count": 14, "speed": 90, "repeat": 3, "gap": 0.35, "wait": 1},
          {"type": "summon", "enemy": "sand_eel", "count": 2, "max_adds": 3, "wait": 0.8}
        ]
      }
    ]
  },
  {
    "id": "echo_reflex_queen", "name": "리플렉스 퀸 잔상", "world": 7, "role": "mid",
    "hp": 110, "size": 64, "speed": 26, "contact_damage": 1, "capacity": 400,
    "code_family": "noise", "sprite": "assets/sprites/echo_reflex_queen.png", "color": "#6366f1",
    "phases": [
      {
        "hp_from": 1, "attribute": "logic", "element": "light",
        "patterns": [
          {"type": "summon", "enemy": "queen_mirror", "count": 2, "max_adds": 2, "wait": 1.2},
          {"type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 105, "wait": 1.2},
          {"type": "ring", "count": 12, "speed": 85, "repeat": 1, "gap": 0.3, "wait": 1.4}
        ]
      },
      {
        "hp_from": 0.66, "attribute": "logic", "element": "light",
        "patterns": [
          {"type": "ring", "count": 14, "speed": 90, "repeat": 2, "gap": 0.35, "wait": 1.2},
          {"type": "aimed_spread", "count": 7, "spread_deg": 12, "speed": 110, "wait": 1},
          {"type": "summon", "enemy": "queen_mirror", "count": 1, "max_adds": 2, "wait": 1}
        ]
      },
      {
        "hp_from": 0.33, "attribute": "corrupt", "element": "dark", "size_mult": 1.2,
        "patterns": [
          {"type": "bounce_ring", "count": 14, "speed": 95, "bounces": 2, "wait": 1.3},
          {"type": "aimed_spread", "count": 7, "spread_deg": 12, "speed": 115, "wait": 1},
          {"type": "bounce_ring", "count": 10, "speed": 110, "bounces": 2, "wait": 1.1}
        ]
      }
    ]
  },
  {
    "id": "defrag", "name": "디프래그", "world": 7, "role": "world",
    "hp": 240, "size": 64, "speed": 22, "contact_damage": 1, "capacity": 999,
    "code_family": "noise", "sprite": "assets/sprites/defrag.png", "color": "#e2e8f0",
    "phases": [
      {
        "hp_from": 1.0, "name": "디프래그 · 정리", "attribute": "mixed", "element": "steel",
        "patterns": [
          {"type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 110, "wait": 1.0},
          {"type": "ring", "count": 16, "speed": 90, "repeat": 2, "gap": 0.3, "wait": 1.1},
          {"type": "summon", "enemy": "trash_crab", "count": 1, "max_adds": 2, "wait": 1.0}
        ]
      },
      {
        "hp_from": 0.75, "name": "디프래그 · 압축", "attribute": "logic", "element": "thunder",
        "patterns": [
          {"type": "shock", "telegraph": 1.4, "safe": 2, "safe_radius": 20, "damage": 1, "wait": 1.1},
          {"type": "bounce_ring", "count": 12, "speed": 95, "bounces": 1, "wait": 1.0},
          {"type": "stack", "count": 10, "radius": 50, "gap": 0.12, "hold": 0.6, "speed": 100, "wait": 1.0}
        ]
      },
      {
        "hp_from": 0.5, "name": "디프래그 · 재배치", "attribute": "corrupt", "element": "dark", "size_mult": 1.15,
        "patterns": [
          {"type": "burrow", "dive": 0.5, "travel": 1.6, "speed": 90, "telegraph": 0.6, "count": 14, "ring_speed": 85, "wait": 0.8},
          {"type": "rewind", "telegraph": 0.8, "back": 3, "heal_max": 0.08, "wait": 1.0},
          {"type": "aimed_spread", "count": 7, "spread_deg": 10, "speed": 125, "wait": 0.8}
        ]
      },
      {
        "hp_from": 0.25, "name": "디프래그 · 흉내", "attribute": "mixed", "element": "light", "size_mult": 1.3,
        "patterns": [
          {"type": "mimic", "speed": 110, "wait": 0.9},
          {"type": "ring", "count": 18, "speed": 100, "repeat": 2, "gap": 0.3, "wait": 1.0},
          {"type": "mimic", "speed": 110, "wait": 0.9},
          {"type": "shock", "telegraph": 1.4, "safe": 1, "safe_radius": 20, "damage": 1, "wait": 0.9}
        ]
      }
    ]
  },
  {
    "id": "blank_terror", "name": "비디피아", "world": 0, "role": "mid",
    "hp": 36, "size": 48, "speed": 26, "contact_damage": 1, "capacity": 20,
    "code_family": "noise", "sprite": "assets/sprites/boss_bdpia.png", "color": "#f1f5f9",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "guard", "element": "light",
        "patterns": [
          {"type": "aimed_spread", "count": 3, "spread_deg": 16, "speed": 90, "wait": 1.3},
          {"type": "summon", "enemy": "blank_ghost", "count": 1, "max_adds": 2, "wait": 1.2},
          {"type": "ring", "count": 8, "speed": 75, "repeat": 1, "gap": 0.3, "wait": 1.4}
        ]
      },
      {
        "hp_from": 0.5, "name": "비디피아 · 텅 빈 콘티 칸", "attribute": "mixed", "element": "light", "size_mult": 1.15,
        "patterns": [
          {"type": "ring", "count": 10, "speed": 80, "repeat": 2, "gap": 0.3, "wait": 1.2},
          {"type": "charge", "telegraph": 0.5, "speed": 160, "time": 0.5, "wait": 0.9},
          {"type": "summon", "enemy": "doodle_bug", "count": 2, "max_adds": 3, "wait": 1.2}
        ]
      }
    ]
  },
  {
    "id": "tangle_lump", "name": "차세인", "world": 0, "role": "mid",
    "hp": 52, "size": 48, "speed": 30, "contact_damage": 1, "capacity": 36,
    "code_family": "damaged", "sprite": "assets/sprites/boss_chasein.png", "color": "#6b7280",
    "phases": [
      {
        "hp_from": 1.0, "attribute": "corrupt", "element": "wind",
        "patterns": [
          {"type": "charge", "telegraph": 0.5, "speed": 180, "time": 0.5, "wait": 0.8},
          {"type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 95, "wait": 1.2},
          {"type": "summon", "enemy": "eraser_crumb", "count": 1, "max_adds": 2, "wait": 1.0}
        ]
      },
      {
        "hp_from": 0.5, "name": "차세인 · 지우다 만 스케치", "attribute": "corrupt", "element": "earth", "size_mult": 1.15,
        "patterns": [
          {"type": "stack", "count": 6, "radius": 40, "gap": 0.12, "hold": 0.6, "speed": 90, "wait": 1.1},
          {"type": "charge", "telegraph": 0.5, "speed": 200, "time": 0.5, "wait": 0.7},
          {"type": "ring", "count": 12, "speed": 85, "repeat": 1, "gap": 0.3, "wait": 1.2}
        ]
      }
    ]
  },
  {
    "id": "shaky_hand", "name": "너굴", "world": 0, "role": "world",
    "hp": 80, "size": 48, "speed": 28, "contact_damage": 1, "capacity": 60,
    "code_family": "damaged", "sprite": "assets/sprites/boss_neogul.png", "color": "#1f2937",
    "move": {"type": "scamper", "speed": 150, "dash": 0.3, "pause": 0.12, "near": 50, "far": 120, "phase_mult": 1.2},
    "phases": [
      {
        "hp_from": 1.0, "attribute": "logic", "element": "dark",
        "patterns": [
          {"type": "summon", "enemy": "notif_popup", "count": 1, "max_adds": 2, "wait": 0.8},
          {"type": "pounce", "count": 2, "side": 52, "jitter": 14, "hop": 0.24, "telegraph": 0.34, "speed": 240, "time": 0.2, "radius": 20, "damage": 1, "wait": 0.8},
          {"type": "slam", "telegraph": 0.7, "radius": 28, "damage": 1, "wait": 0.8},
          {"type": "pounce", "count": 3, "side": 48, "jitter": 18, "hop": 0.22, "telegraph": 0.3, "speed": 250, "time": 0.2, "radius": 20, "damage": 1, "wait": 1.0},
          {"type": "charge", "telegraph": 0.5, "speed": 210, "time": 0.45, "wait": 0.8}
        ]
      },
      {
        "hp_from": 0.5, "name": "너굴 · 번진 펜선", "attribute": "corrupt", "element": "dark", "size_mult": 1.15,
        "patterns": [
          {"type": "summon", "enemy": "notif_popup", "count": 1, "max_adds": 2, "wait": 0.8},
          {"type": "pounce", "count": 4, "side": 48, "jitter": 18, "hop": 0.2, "telegraph": 0.26, "speed": 270, "time": 0.2, "radius": 22, "damage": 1, "wait": 0.7},
          {"type": "slam", "telegraph": 0.6, "radius": 32, "damage": 1, "wait": 0.6},
          {"type": "charge", "telegraph": 0.4, "speed": 240, "time": 0.45, "wait": 0.5},
          {"type": "pounce", "count": 3, "side": 44, "jitter": 20, "hop": 0.18, "telegraph": 0.24, "speed": 280, "time": 0.2, "radius": 22, "damage": 1, "wait": 0.9}
        ]
      }
    ]
  },
  {
    "id": "mokbird", "name": "목버드", "world": 0, "role": "mid",
    "hp": 56, "size": 48, "speed": 32, "contact_damage": 1, "capacity": 40,
    "code_family": "noise", "sprite": "assets/sprites/boss_mokbird.png", "color": "#e884cc",
    "move": {"type": "flap", "speed": 95, "height": 16, "bob": 2.5, "near": 60, "far": 130, "leg": 0.9, "phase_mult": 1.2},
    "phases": [
      {
        "hp_from": 1.0, "attribute": "guard", "element": "wind",
        "patterns": [
          {"type": "ring", "count": 10, "speed": 80, "repeat": 2, "gap": 0.3, "wait": 1.1},
          {"type": "pounce", "count": 2, "side": 52, "jitter": 14, "hop": 0.24, "telegraph": 0.34, "speed": 230, "time": 0.2, "radius": 20, "damage": 1, "wait": 0.9},
          {"type": "aimed_spread", "count": 5, "spread_deg": 18, "speed": 100, "wait": 1.1},
          {"type": "bounce_ring", "count": 8, "speed": 80, "bounces": 1, "wait": 1.2}
        ]
      },
      {
        "hp_from": 0.5, "name": "목버드 · 망점 눈보라", "attribute": "mixed", "element": "light", "size_mult": 1.15,
        "patterns": [
          {"type": "ring", "count": 14, "speed": 85, "repeat": 3, "gap": 0.25, "wait": 1.0},
          {"type": "pounce", "count": 3, "side": 48, "jitter": 18, "hop": 0.2, "telegraph": 0.28, "speed": 250, "time": 0.2, "radius": 22, "damage": 1, "wait": 0.8},
          {"type": "bounce_ring", "count": 12, "speed": 85, "bounces": 1, "wait": 1.0},
          {"type": "aimed_spread", "count": 7, "spread_deg": 22, "speed": 110, "wait": 0.9}
        ]
      }
    ]
  },
  {
    "id": "layer_knot", "name": "주황문어", "world": 0, "role": "mid",
    "hp": 60, "size": 48, "speed": 30, "contact_damage": 1, "capacity": 44,
    "code_family": "noise", "sprite": "assets/sprites/boss_jumun.png", "color": "#f97316",
    "move": {"type": "keep_away", "near": 70, "far": 130},
    "phases": [
      {
        "hp_from": 1.0, "attribute": "mixed", "element": "water",
        "patterns": [
          {"type": "summon", "enemy": "typo_bug", "count": 1, "max_adds": 2, "wait": 0.8},
          {"type": "ink_stream", "telegraph": 0.5, "count": 7, "speed": 120, "gap": 0.07, "wobble_deg": 9, "repeat": 1, "wait": 1.0},
          {"type": "ink_lob", "count": 3, "spread": 36, "flight": 0.9, "radius": 16, "pool_time": 3, "slow": 0.55, "damage": 1, "wait": 1.1},
          {"type": "slam", "telegraph": 0.7, "radius": 30, "damage": 1, "wait": 1.0, "self": true},
          {"type": "ink_stream", "telegraph": 0.45, "count": 8, "speed": 125, "gap": 0.07, "wobble_deg": 11, "repeat": 1, "wait": 1.0}
        ]
      },
      {
        "hp_from": 0.5, "name": "주황문어 · 먹물 대폭발", "attribute": "guard", "element": "dark", "size_mult": 1.15,
        "patterns": [
          {"type": "summon", "enemy": "typo_bug", "count": 2, "max_adds": 3, "wait": 0.8},
          {"type": "ink_stream", "telegraph": 0.4, "count": 8, "speed": 130, "gap": 0.06, "wobble_deg": 12, "repeat": 2, "wait": 0.9},
          {"type": "ink_lob", "count": 4, "spread": 44, "flight": 0.85, "radius": 16, "pool_time": 4.5, "slow": 0.5, "damage": 1, "wait": 0.9},
          {"type": "ring", "count": 6, "speed": 80, "repeat": 7, "gap": 0.2, "ink": true, "wait": 1.0},
          {"type": "ink_cloud", "telegraph": 0.8, "time": 3, "clear": 64, "rings": 3, "ring_count": 10, "ring_speed": 75, "wait": 1.2},
          {"type": "slam", "telegraph": 0.6, "radius": 32, "damage": 1, "wait": 0.9, "self": true}
        ]
      }
    ]
  },
  {
    "id": "garyang", "name": "가량", "world": 0, "role": "mid",
    "hp": 64, "size": 52, "speed": 30, "contact_damage": 1, "capacity": 46,
    "code_family": "noise", "sprite": "assets/sprites/boss_garyang.png", "color": "#74848e",
    "move": {"type": "keep_away", "near": 60, "far": 120},
    "phases": [
      {
        "hp_from": 1.0, "attribute": "logic", "element": "wind",
        "patterns": [
          {"type": "aimed_spread", "count": 5, "spread_deg": 16, "speed": 105, "wait": 1.1},
          {"type": "ring", "count": 12, "speed": 85, "repeat": 2, "gap": 0.3, "wait": 1.2},
          {"type": "charge", "telegraph": 0.5, "speed": 190, "time": 0.45, "wait": 0.9},
          {"type": "summon", "enemy": "pencil_dart", "count": 1, "max_adds": 2, "wait": 1.1}
        ]
      },
      {
        "hp_from": 0.5, "name": "가량 · 집중선 폭주", "attribute": "mixed", "element": "thunder", "size_mult": 1.15,
        "patterns": [
          {"type": "ring", "count": 14, "speed": 90, "repeat": 3, "gap": 0.25, "wait": 1.0},
          {"type": "bounce_ring", "count": 10, "speed": 85, "bounces": 1, "wait": 1.1},
          {"type": "aimed_spread", "count": 7, "spread_deg": 20, "speed": 115, "wait": 0.9},
          {"type": "charge", "telegraph": 0.4, "speed": 220, "time": 0.45, "wait": 0.8}
        ]
      }
    ]
  },
  {
    "id": "deadline_demon", "name": "이노랑", "world": 0, "role": "mid",
    "hp": 44, "size": 48, "speed": 24, "contact_damage": 1, "capacity": 28,
    "code_family": "noise", "sprite": "assets/sprites/boss_inorang.png", "color": "#dc2626",
    "phases": [
      {
        "hp_from": 1.0, "name": "이노랑 · D-1", "attribute": "mixed", "element": "fire",
        "patterns": [
          {"type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 110, "wait": 1.0},
          {"type": "summon", "enemy": "bubble_mob", "count": 2, "max_adds": 3, "wait": 1.0},
          {"type": "ring", "count": 14, "speed": 90, "repeat": 1, "gap": 0.3, "wait": 1.1}
        ]
      },
      {
        "hp_from": 0.66, "name": "이노랑 · 마감 3시간 전", "attribute": "corrupt", "element": "thunder",
        "patterns": [
          {"type": "shock", "telegraph": 1.4, "safe": 2, "safe_radius": 22, "damage": 1, "wait": 1.1},
          {"type": "aimed_spread", "count": 7, "spread_deg": 12, "speed": 120, "wait": 0.9},
          {"type": "summon", "enemy": "slime_water", "count": 1, "max_adds": 1, "wait": 1.0}
        ]
      },
      {
        "hp_from": 0.33, "name": "이노랑 · 업로드 10분 전", "attribute": "corrupt", "element": "dark", "size_mult": 1.25,
        "patterns": [
          {"type": "rewind", "telegraph": 0.8, "back": 3, "heal_max": 0.06, "wait": 1.0},
          {"type": "ring", "count": 18, "speed": 100, "repeat": 2, "gap": 0.3, "wait": 1.0},
          {"type": "shock", "telegraph": 1.4, "safe": 1, "safe_radius": 22, "damage": 1, "wait": 0.9},
          {"type": "aimed_spread", "count": 7, "spread_deg": 10, "speed": 130, "wait": 0.8}
        ]
      }
    ]
  }
];
