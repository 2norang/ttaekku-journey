// 파트너 몬스터의 형태(진화형). 4단계: 지크 계열 6형태 + 프로스 계열 6형태.
// 모든 형태가 원거리(방향키) · 근접(Shift) · 간접(F, 곡사)을 함께 쓴다. attacks: 세 공격의 기술 이름(도감 · HUD에 보임). move_skill(Space): dash(돌진, 닿은 적에게 피해) / fly(날기, 지상 적과 탄을 넘어감).
// sprite 파일이 없으면 플레이스홀더(속성 색 테두리 원 + 단계 숫자)를 그린다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.monsters = [
  {
    "id": "zik", "name": "지크", "stage": 1, "attribute": "guard", "element": "fire",
    "attacks": { "shot": "작은 불꽃탄", "melee": "꼬리 후려치기", "lob": "불씨 던지기" },
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 100, "attack": 100, "fire_rate": 100, "range": 100 },
    "shot": "single",
    "special": { "name": "big_flame", "cooldown": 8 },
    "sprite": "assets/sprites/zik.png", "size": 32, "color": "#b4532a"
  },
  {
    "id": "flareback", "name": "플레어백", "stage": 2, "attribute": "guard", "element": "fire",
    "attacks": { "shot": "쌍불꽃탄", "melee": "날개 베기", "lob": "화염 구슬" },
    "move_skill": "fly",
    "stats": { "hp": 3, "speed": 105, "attack": 140, "fire_rate": 110, "range": 110 },
    "shot": "double",
    "special": { "name": "flame_ring", "cooldown": 12 },
    "sprite": "assets/sprites/flareback.png", "size": 32, "color": "#c2410c"
  },
  {
    "id": "volcano", "name": "볼카노", "stage": 3, "attribute": "guard", "element": "earth",
    "attacks": { "shot": "용암탄", "melee": "바위 주먹", "lob": "분화 덩어리" },
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 100, "attack": 180, "fire_rate": 105, "range": 120 },
    "shot": "spread3",
    "special": { "name": "meteor", "cooldown": 14 },
    "sprite": "assets/sprites/volcano.png", "size": 48, "color": "#9a3412"
  },
  {
    "id": "corona_drake", "name": "코로나드레이크", "stage": 4, "attribute": "guard", "element": "light",
    "attacks": { "shot": "코로나탄", "melee": "태양 발톱", "lob": "플레어 낙하" },
    "move_skill": "fly",
    "stats": { "hp": 3, "speed": 110, "attack": 230, "fire_rate": 115, "range": 130 },
    "shot": "spread5",
    "special": { "name": "solar_burst", "cooldown": 15 },
    "sprite": "assets/sprites/corona_drake.png", "size": 48, "color": "#ea580c"
  },
  {
    "id": "bluefuse", "name": "블루퓨즈", "stage": 3, "attribute": "logic", "element": "thunder",
    "attacks": { "shot": "푸른 불꽃 사격", "melee": "퓨즈 펀치", "lob": "점화 캡슐" },
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 110, "attack": 170, "fire_rate": 100, "range": 140 },
    "shot": "pierce",
    "special": { "name": "blue_cannon", "cooldown": 12 },
    "sprite": "assets/sprites/bluefuse.png", "size": 48, "color": "#1e3a8a"
  },
  {
    "id": "thermal_run", "name": "써멀런", "stage": 3, "attribute": "corrupt", "element": "fire",
    "attacks": { "shot": "과열탄", "melee": "녹은 발톱", "lob": "열폭 덩이" },
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 105, "attack": 200, "fire_rate": 120, "range": 110 },
    "shot": "spread3",
    "special": { "name": "meltdown", "cooldown": 12 },
    "sprite": "assets/sprites/thermal_run.png", "size": 48, "color": "#3f1d1d"
  },
  {
    "id": "fros", "name": "프로스", "stage": 1, "attribute": "logic", "element": "ice",
    "attacks": { "shot": "얼음 바늘", "melee": "가시 구르기", "lob": "눈덩이" },
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 105, "attack": 90, "fire_rate": 110, "range": 110 },
    "shot": "pierce",
    "special": { "name": "ice_burst", "cooldown": 8 },
    "sprite": "assets/sprites/fros.png", "size": 32, "color": "#7dd3fc"
  },
  {
    "id": "crispine", "name": "크리스파인", "stage": 2, "attribute": "logic", "element": "ice",
    "attacks": { "shot": "결정 바늘", "melee": "가시 회오리", "lob": "얼음 덩이" },
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 110, "attack": 120, "fire_rate": 125, "range": 120 },
    "shot": "pierce2",
    "special": { "name": "needle_rain", "cooldown": 12 },
    "sprite": "assets/sprites/crispine.png", "size": 32, "color": "#38bdf8"
  },
  {
    "id": "glacia", "name": "글래시아", "stage": 3, "attribute": "logic", "element": "water",
    "attacks": { "shot": "빙하 바늘", "melee": "빙벽 박치기", "lob": "빙산 조각" },
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 105, "attack": 155, "fire_rate": 130, "range": 130 },
    "shot": "pierce_double",
    "special": { "name": "frost_lance", "cooldown": 13 },
    "sprite": "assets/sprites/glacia.png", "size": 48, "color": "#0ea5e9"
  },
  {
    "id": "aurora_spine", "name": "오로라스파인", "stage": 4, "attribute": "logic", "element": "wind",
    "attacks": { "shot": "오로라 바늘", "melee": "극광 가시", "lob": "별빛 얼음" },
    "move_skill": "fly",
    "stats": { "hp": 3, "speed": 115, "attack": 195, "fire_rate": 140, "range": 140 },
    "shot": "pierce_spread3",
    "special": { "name": "aurora_storm", "cooldown": 14 },
    "sprite": "assets/sprites/aurora_spine.png", "size": 48, "color": "#a5f3fc"
  },
  {
    "id": "prismatic", "name": "프리즈매틱", "stage": 3, "attribute": "guard", "element": "light",
    "attacks": { "shot": "프리즘 조각", "melee": "굴절 베기", "lob": "빛 결정" },
    "move_skill": "fly",
    "stats": { "hp": 3, "speed": 110, "attack": 140, "fire_rate": 120, "range": 150 },
    "shot": "spread5",
    "special": { "name": "prism_beam", "cooldown": 12 },
    "sprite": "assets/sprites/prismatic.png", "size": 48, "color": "#e0e7ff"
  },
  {
    "id": "black_ice", "name": "블랙아이스", "stage": 3, "attribute": "corrupt", "element": "dark",
    "attacks": { "shot": "검은 바늘", "melee": "검은 가시", "lob": "검은 얼음덩이" },
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 105, "attack": 185, "fire_rate": 125, "range": 115 },
    "shot": "pierce_double",
    "special": { "name": "black_shatter", "cooldown": 13 },
    "sprite": "assets/sprites/black_ice.png", "size": 48, "color": "#334155"
  }
];
