// 보스. 공용 보스 컨트롤러 하나가 phases를 읽어 움직인다.
// hp_from: 이 페이즈가 시작되는 체력 비율. 페이즈가 넘어갈 때 1.5초 무적(config.boss.phase_invuln)과 속성 변경.
// 패턴: aimed_spread(조준 부채꼴) / ring(원형) / charge(돌진) / summon(소환) / slam(내려찍기 장판)
//       burrow(모래 속으로 숨어 플레이어 쪽으로 간 뒤 튀어나오며 원형탄. 숨은 동안 무적)
//       bounce_ring(벽에 bounces번 튕기는 원형탄) / stack(둘레에 멈춘 탄을 count개 쌓았다가 hold초 뒤 바깥으로 터뜨림)
// 페이즈의 name: 있으면 그 페이즈 동안 보스 이름이 바뀐다(리플렉스 퀸·뒷면, 3인 관리자 · 푸시/팝/피크).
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
  }
];
