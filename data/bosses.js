// 보스. 공용 보스 컨트롤러 하나가 phases를 읽어 움직인다.
// hp_from: 이 페이즈가 시작되는 체력 비율. 페이즈가 넘어갈 때 1.5초 무적(config.boss.phase_invuln).
// 패턴: aimed_spread(조준 부채꼴) / ring(원형) / charge(돌진) / summon(소환) / slam(내려찍기 장판)
//       rush(가량: 큰 톱니바퀴로 바뀌어 무적인 채 땍꾸 쪽으로 구른다. lock초 전까지 땍꾸를 겨누고, speed에서 top까지 ramp초 동안 천천히 구르다 확 빨라지며 벽에 닿아야 멈춘다.
//            차례와 상관없이 평균 every초마다 쓴다)
//       pounce(근접: 플레이어 왼쪽 · 오른쪽 옆자리로 번갈아 뛰어가 짧게 덮치고 할퀸다, count번. hop: 옆자리까지 가는 초, ease: 그때의 관성 0~1)
//       burrow(모래 속으로 숨어 플레이어 쪽으로 간 뒤 튀어나오며 원형탄. 숨은 동안 무적)
//       seek(stack처럼 둘레에 쌓은 탄을 shot_gap초마다 하나씩 그 순간의 플레이어 자리로 날린다. seek_time초 동안 turn만큼 꺾어 따라온다.
//            탄은 좌우로 흔들리는 단풍잎. fast가 있으면 하나 걸러 하나는 곧게 나는 빠른 유도탄)
//       bounce_ring(벽에 bounces번 튕기는 원형탄) / stack(둘레에 멈춘 탄을 count개 쌓았다가 hold초 뒤 바깥으로 터뜨림)
// 주황문어: ink_stream(예고 뒤 플레이어 쪽으로 검은 탄을 gap초 간격으로 count발 한 줄로 뿜는다, 줄기가 wobble_deg만큼 출렁, repeat번)
//          ink_lob(먹물 덩이 count개를 플레이어 주변 spread 안에 던진다. 떨어질 자리에 그림자 예고, 맞으면 피해,
//                  떨어진 곳에 pool_time초 웅덩이: 밟으면 이동 속도 × slow) / ink_cloud(time초 동안 플레이어 주변 clear만 빼고
//                  먹물로 어두워지고 그 사이 원형탄 rings번) / ring의 "ink": 검은 먹물 탄 / slam의 "self": 플레이어 대신 자기 자리를 내려친다
// move: {"type": "scamper"} 패턴 사이에 8방향으로 짧고 빠르게 뛰었다 멈췄다 한다(좌우를 가장 자주). 없으면 천천히 다가간다
//       {"type": "keep_away"} near보다 가까우면 물러나고 far보다 멀면 다가가고, 그 사이에서는 옆으로 천천히 돈다
// snipe(비디피아): telegraph초 동안 연두색 조준선으로 땍꾸를 겨누고(마지막 lock초는 방향이 굳는다) 아주 빠른 탄 한 발. shot "letter"는 연두색 N 탄
// beat(이노랑의 aimed_spread · ring): 엇박자. 탄을 박자 수만큼 나눠 쏘고, 숫자는 앞 박자에서 쉬는 초. shot "gold"는 노란 탄
// shot "maple"(차세인): 다홍색 단풍잎. 작은 것 · 중간 · 큰 것의 맞는 크기 radius, 흔들리는 폭 sway, 한 번 오가는 초 time은 config.enemy_bullet.maple
// 목버드: shot "twig"는 갈색 나무 가지 탄. log(길을 보여 준 뒤 나는 방향과 직각으로 누운 통나무를 던진다. half: 길이의 반, count번)
//         gust(날개를 치는 순간부터 time초 동안 땍꾸의 탄을 모두 지우고 push의 빠르기로 떠민다. 피는 안 닳는다)
// wind(목버드): every초마다 상하좌우 가운데 한쪽으로 time초 동안 바람이 불어 땍꾸를 초당 push만큼 민다(warn초 예고)
// door(너굴): 내려찍기(slam) 때 하트 문으로 들어가 붉은 원 자리에 생긴 문에서 나온다. 나오면서 say를 time초 동안 말풍선으로 띄운다
// rest(너굴): every초마다(쓰던 기술은 마치고) time초 동안 멈춰 서서 숨을 고른다. 그동안 움직이지도 공격하지도 않고 닿아도 안 아프다
// aura(비디피아): every초마다 연두색 오라가 time초 동안 켜진다(warn초 예고). 그동안 땍꾸가 보스 쪽으로 걸으면 속도 × toward, 반대쪽은 × away
// 페이즈의 name: 있으면 그 페이즈 동안 보스 이름이 바뀐다(리플렉스 퀸·뒷면, 3인 관리자 · 푸시/팝/피크).
// 6단계: shock(방 전체 감전 예고, safe개의 안전 지대 밖이면 피해) / rewind(예고 뒤 적 탄을 거꾸로 돌리고, back초 전 체력으로 최대 heal_max까지 회복)
//        mimic(지난 런에서 쓴 형태의 궁극기 모양을 적 탄으로 흉내). 레거시 · 잔상은 지난 월드 보스의 페이즈를 그대로 빌린다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.bosses = [
  {
    "id": "blank_terror", "hurt": {"who": "low", "pitch": 1.08}, "name": "비디피아", "world": 0, "role": "mid",
    "hp": 63.13, "size": 48, "speed": 26, "contact_damage": 0.5, "shot": "letter", "shot_range": 200, "capacity": 20,
    "code_family": "noise", "sprite": "assets/sprites/boss_bdpia.png", "color": "#f1f5f9",
    "aura": {"every": 9, "warn": 0.8, "time": 4, "toward": 1.3, "away": 0.5},
    "phases": [
      {
        "hp_from": 1.0, 
        "patterns": [
          {"type": "aimed_spread", "count": 3, "spread_deg": 16, "speed": 90, "wait": 1.4},
          {"type": "ring", "count": 8, "speed": 75, "repeat": 1, "gap": 0.3, "wait": 1.9},
          {"type": "snipe", "telegraph": 1.1, "lock": 0.35, "speed": 630, "wait": 1.4}
        ]
      },
      {
        "hp_from": 0.5, "name": "비디피아 · 텅 빈 콘티 칸", "size_mult": 1.15,
        "patterns": [
          {"type": "ring", "count": 10, "speed": 80, "repeat": 2, "gap": 0.3, "wait": 1.8},
          {"type": "charge", "telegraph": 0.5, "speed": 160, "time": 0.5, "wait": 0.9},
          {"type": "snipe", "telegraph": 1.1, "lock": 0.35, "speed": 630, "wait": 1.2}
        ]
      }
    ]
  },
  {
    "id": "tangle_lump", "hurt": {"who": "girl", "pitch": 1}, "name": "차세인", "world": 0, "role": "mid",
    "hp": 55.05, "size": 48, "speed": 30, "contact_damage": 0.5, "shot": "maple", "shot_range": 220, "capacity": 36,
    "code_family": "damaged", "sprite": "assets/sprites/boss_chasein.png", "color": "#6b7280",
    "phases": [
      {
        "hp_from": 1.0, 
        "patterns": [
          {"type": "charge", "telegraph": 0.5, "speed": 180, "time": 0.5, "wait": 0.8},
          {"type": "seek", "count": 4, "radius": 40, "gap": 0.15, "hold": 0.5, "shot_gap": 0.6, "speed": 82, "turn": 1.2, "seek_time": 2, "wait": 1.2},
          {"type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 95, "wait": 1.5}
        ]
      },
      {
        "hp_from": 0.5, "name": "차세인 · 지우다 만 스케치", "size_mult": 1.15, "sprite": "assets/sprites/boss_chasein2.png", "side_view": true,
        "patterns": [
          {"type": "stack", "count": 6, "radius": 40, "gap": 0.12, "hold": 0.6, "speed": 90, "wait": 1.1},
          {"type": "charge", "telegraph": 0.5, "speed": 200, "time": 0.5, "wait": 0.7},
          {"type": "leaf_shot", "count": 3, "telegraph": 0.45, "gap": 0.45, "speed": 135, "radius": 7, "range": 340, "wait": 1.1},
          {"type": "seek", "count": 6, "radius": 44, "gap": 0.12, "hold": 0.5, "shot_gap": 0.45, "speed": 82, "turn": 1.4, "seek_time": 2, "fast": {"speed": 150, "turn": 1.0, "seek_time": 1.2}, "wait": 1.2},
          {"type": "ring", "count": 12, "speed": 85, "repeat": 1, "gap": 0.3, "wait": 2.0}
        ]
      }
    ]
  },
  {
    "id": "shaky_hand", "hurt": {"who": "girl", "pitch": 1.18}, "name": "너굴", "world": 0, "role": "world", "reward": "clippy",
    "hp": 48.61, "size": 48, "speed": 28, "contact_damage": 0.5, "shot_range": 220, "capacity": 60,
    "code_family": "damaged", "sprite": "assets/sprites/boss_neogul.png", "color": "#1f2937",
    "move": {"type": "scamper", "speed": 105, "dash": 0.35, "pause": 0.55, "near": 80, "far": 140},
    "door": {"say": "사랑은 열린 문~ ♪", "time": 1.8},
    "rest": {"every": 20, "time": 1.5, "say": "후우… 후우…"},
    "video_loop": {"time": 3, "w": 0.36, "h": 0.34},
    "spawn_every": {"enemy": "notif_popup", "every": 10},
    "phases": [
      {
        "hp_from": 1.0, 
        "patterns": [
          {"type": "pounce", "count": 1, "side": 60, "jitter": 14, "hop": 1, "ease": 0.6, "telegraph": 0.6, "speed": 240, "time": 0.2, "radius": 18, "damage": 0.5, "wait": 1.6},
          {"type": "slam", "telegraph": 0.9, "radius": 28, "damage": 0.5, "wait": 1.5},
          {"type": "pounce", "count": 2, "side": 60, "jitter": 18, "hop": 1, "ease": 0.6, "telegraph": 0.55, "speed": 250, "time": 0.2, "radius": 18, "damage": 0.5, "wait": 1.8},
          {"type": "charge", "telegraph": 0.35, "speed": 420, "time": 0.45, "wait": 1.5}
        ]
      },
      {
        "hp_from": 0.5, "name": "너굴 · 번진 펜선", "size_mult": 1.15,
        "patterns": [
          {"type": "pounce", "count": 2, "side": 60, "jitter": 18, "hop": 0.9, "ease": 0.6, "telegraph": 0.5, "speed": 260, "time": 0.2, "radius": 20, "damage": 0.5, "wait": 1.5},
          {"type": "slam", "telegraph": 0.8, "radius": 32, "damage": 0.5, "wait": 1.3},
          {"type": "charge", "telegraph": 0.3, "speed": 480, "time": 0.45, "wait": 1.3},
          {"type": "pounce", "count": 3, "side": 60, "jitter": 20, "hop": 0.9, "ease": 0.6, "telegraph": 0.5, "speed": 260, "time": 0.2, "radius": 20, "damage": 0.5, "wait": 1.8}
        ]
      }
    ]
  },
  {
    "id": "mokbird", "hurt": {"who": "girl", "pitch": 1.32}, "name": "목버드", "world": 0, "role": "mid",
    "hp": 52.78, "size": 48, "speed": 32, "contact_damage": 0.5, "shot": "twig", "shot_range": 150, "capacity": 40,
    "code_family": "noise", "sprite": "assets/sprites/boss_mokbird.png", "color": "#e884cc",
    "move": {"type": "flap", "speed": 75, "height": 16, "bob": 2.5, "near": 60, "far": 130, "leg": 0.9},
    "wind": {"every": 10, "warn": 1, "time": 3.5, "push": 42},
    "phases": [
      {
        "hp_from": 1.0, 
        "patterns": [
          {"type": "ring", "count": 8, "speed": 130, "repeat": 1, "gap": 0.3, "wait": 1.5},
          {"type": "pounce", "count": 1, "side": 52, "jitter": 14, "hop": 0.3, "telegraph": 0.5, "speed": 230, "time": 0.2, "radius": 18, "damage": 0.5, "wait": 1.3},
          {"type": "log", "count": 1, "telegraph": 0.8, "lock": 0.3, "speed": 150, "half": 22, "radius": 5, "damage": 0.5, "wait": 1.3},
          {"type": "aimed_spread", "count": 3, "spread_deg": 20, "speed": 170, "wait": 1.4},
          {"type": "bounce_ring", "count": 6, "speed": 125, "bounces": 1, "wait": 1.5}
        ]
      },
      {
        "hp_from": 0.5, "name": "목버드 · 망점 눈보라", "size_mult": 1.15,
        "patterns": [
          {"type": "ring", "count": 10, "speed": 165, "repeat": 2, "gap": 0.4, "wait": 1.3},
          {"type": "gust", "telegraph": 0.6, "time": 0.35, "push": 430, "wait": 1.0},
          {"type": "pounce", "count": 2, "side": 48, "jitter": 18, "hop": 0.26, "telegraph": 0.42, "speed": 250, "time": 0.2, "radius": 18, "damage": 0.5, "wait": 1.2},
          {"type": "log", "count": 2, "telegraph": 0.8, "lock": 0.3, "speed": 150, "half": 22, "radius": 5, "damage": 0.5, "wait": 1.3},
          {"type": "bounce_ring", "count": 8, "speed": 160, "bounces": 1, "wait": 1.3},
          {"type": "gust", "telegraph": 0.6, "time": 0.35, "push": 430, "wait": 1.0},
          {"type": "aimed_spread", "count": 5, "spread_deg": 22, "speed": 220, "wait": 1.2}
        ]
      }
    ]
  },
  {
    "id": "layer_knot", "hurt": {"wet": true}, "name": "주황문어", "world": 0, "role": "mid",
    "hp": 51.01, "size": 48, "speed": 30, "contact_damage": 0.5, "shot_range": 200, "capacity": 44,
    "code_family": "noise", "sprite": "assets/sprites/boss_jumun.png", "color": "#f97316",
    "move": {"type": "keep_away", "near": 70, "far": 130},
    "phases": [
      {
        "hp_from": 1.0, 
        "patterns": [
          {"type": "summon", "enemy": "typo_bug", "count": 1, "max_adds": 2, "wait": 0.8},
          {"type": "ink_stream", "telegraph": 0.5, "count": 7, "speed": 120, "gap": 0.07, "wobble_deg": 9, "repeat": 1, "wait": 1.0},
          {"type": "ink_lob", "count": 3, "spread": 36, "flight": 0.9, "radius": 16, "pool_time": 3, "slow": 0.55, "damage": 0.5, "wait": 1.1},
          {"type": "slam", "telegraph": 0.7, "radius": 30, "damage": 0.5, "wait": 1.0, "self": true},
          {"type": "ink_stream", "telegraph": 0.45, "count": 8, "speed": 125, "gap": 0.07, "wobble_deg": 11, "repeat": 1, "wait": 1.0}
        ]
      },
      {
        "hp_from": 0.5, "name": "주황문어 · 먹물 대폭발", "size_mult": 1.15,
        "patterns": [
          {"type": "summon", "enemy": "typo_bug", "count": 2, "max_adds": 3, "wait": 0.8},
          {"type": "ink_stream", "telegraph": 0.4, "count": 8, "speed": 130, "gap": 0.06, "wobble_deg": 12, "repeat": 2, "wait": 0.9},
          {"type": "ink_lob", "count": 4, "spread": 44, "flight": 0.85, "radius": 16, "pool_time": 4.5, "slow": 0.5, "damage": 0.5, "wait": 0.9},
          {"type": "ring", "count": 6, "speed": 80, "repeat": 7, "gap": 0.2, "ink": true, "wait": 1.4},
          {"type": "ink_cloud", "telegraph": 0.8, "time": 3, "clear": 64, "rings": 3, "ring_count": 10, "ring_speed": 75, "wait": 1.2},
          {"type": "slam", "telegraph": 0.6, "radius": 32, "damage": 0.5, "wait": 0.9, "self": true}
        ]
      }
    ]
  },
  {
    "id": "garyang", "hurt": {"who": "girl", "pitch": 0.87}, "name": "가량", "world": 0, "role": "mid",
    "hp": 49.62, "size": 52, "speed": 30, "contact_damage": 0.5, "shot": "gear", "shot_range": 240, "capacity": 46,
    "code_family": "noise", "sprite": "assets/sprites/boss_garyang.png", "color": "#74848e",
    "move": {"type": "keep_away", "near": 60, "far": 120},
    "phases": [
      {
        "hp_from": 1.0, 
        "patterns": [
          {"type": "aimed_spread", "count": 5, "spread_deg": 16, "speed": 52.5, "wait": 2.8},
          {"type": "ring", "count": 12, "speed": 42.5, "repeat": 2, "gap": 0.6, "wait": 4},
          {"type": "rush", "every": 10, "telegraph": 1, "lock": 0.45, "speed": 20, "top": 420, "ramp": 0.9, "wait": 1.8}
        ]
      },
      {
        "hp_from": 0.5, "name": "가량 · 집중선 폭주", "size_mult": 1.15,
        "patterns": [
          {"type": "ring", "count": 14, "speed": 45, "repeat": 3, "gap": 0.5, "wait": 3.8},
          {"type": "bounce_ring", "count": 10, "speed": 42.5, "bounces": 1, "wait": 3.4},
          {"type": "aimed_spread", "count": 7, "spread_deg": 20, "speed": 57.5, "wait": 2.6},
          {"type": "rush", "every": 10.6, "telegraph": 0.8, "lock": 0.4, "speed": 25, "top": 480, "ramp": 0.8, "wait": 1.6}
        ]
      }
    ]
  },
  {
    "id": "deadline_demon", "hurt": {"who": "low", "pitch": 0.9}, "name": "이노랑", "world": 0, "role": "mid",
    "hp": 58.33, "size": 48, "speed": 24, "contact_damage": 0.5, "shot": "gold", "shot_range": 190, "capacity": 28,
    "code_family": "noise", "sprite": "assets/sprites/boss_inorang.png", "color": "#dc2626",
    "phases": [
      {
        "hp_from": 1.0, "name": "이노랑 · D-1", 
        "patterns": [
          {"type": "aimed_spread", "count": 5, "spread_deg": 14, "speed": 110, "beat": [0, 0.45, 0.17], "wait": 1.3},
          {"type": "ring", "count": 14, "speed": 90, "repeat": 1, "gap": 0.3, "beat": [0, 0.45, 0.17], "wait": 2.0}
        ]
      },
      {
        "hp_from": 0.66, "name": "이노랑 · 마감 3시간 전", 
        "patterns": [
          {"type": "shock", "telegraph": 2, "roar": 0.8, "wave_speed": 600, "safe_radius": 48, "damage": 0.5, "wait": 1.1},
          {"type": "aimed_spread", "count": 7, "spread_deg": 12, "speed": 120, "beat": [0, 0.42, 0.16, 0.42], "wait": 1.3}
        ]
      },
      {
        "hp_from": 0.33, "name": "이노랑 · 업로드 10분 전", "size_mult": 1.25,
        "patterns": [
          {"type": "rewind", "telegraph": 0.8, "back": 3, "heal_max": 0.06, "wait": 1.0},
          {"type": "ring", "count": 18, "speed": 100, "repeat": 2, "gap": 0.3, "beat": [0, 0.45, 0.17], "wait": 2.2},
          {"type": "shock", "telegraph": 2, "roar": 0.8, "wave_speed": 600, "safe_radius": 48, "damage": 0.5, "wait": 0.9},
          {"type": "aimed_spread", "count": 7, "spread_deg": 10, "speed": 130, "beat": [0, 0.42, 0.16, 0.42], "wait": 1.2}
        ]
      }
    ]
  }
];
