// 땍꾸의 형태(작업 스타일) 8가지: 신인 → 연재 · 굵은 펜선 → 깔끔 펜선 → 펜선 장인 · 한 줄 장인 / 디지털 브러시 / 거친 붓.
// attacks: 펜 · 외침 · 페인트통의 기술 이름(도감 · HUD에 보임). shot: config.shot_patterns의 탄 모양.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.monsters = [
  {
    "id": "zik", "name": "신인 땍꾸", "stage": 1, 
    "attacks": { "shot": "펜촉 콕", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "stats": { "hp": 5, "speed": 100, "attack": 100, "fire_rate": 100, "range": 100 },
    "shot": "single",
    "sprite": "assets/sprites/ttaekku.png", "size": 32, "color": "#b4532a"
  },
  {
    "id": "flareback", "name": "연재 땍꾸", "stage": 2, 
    "attacks": { "shot": "펜촉 두 줄", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "펜촉 두 발이 살짝 갈라져 나간다(2줄)",
    "stats": { "hp": 5, "speed": 105, "attack": 140, "fire_rate": 110, "range": 110 },
    "shot": "double",
    "sprite": "assets/sprites/ttaekku.png", "size": 32, "color": "#c2410c"
  },
  {
    "id": "bold_line", "name": "굵은 펜선", "stage": 2, 
    "attacks": { "shot": "굵은 한 줄", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "크고 굵은 한 줄이 세게 나간다(탄 크기 1.6배)",
    "stats": { "hp": 5, "speed": 105, "attack": 215, "fire_rate": 100, "range": 120 },
    "shot": "bold",
    "sprite": "assets/sprites/ttaekku.png", "size": 32, "color": "#7c2d12"
  },
  {
    "id": "volcano", "name": "깔끔 펜선", "stage": 3, 
    "attacks": { "shot": "깔끔한 펜선", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "펜선이 적을 꿰뚫는다(관통 2)",
    "stats": { "hp": 5, "speed": 100, "attack": 180, "fire_rate": 105, "range": 120 },
    "shot": "pierce2",
    "sprite": "assets/sprites/ttaekku.png", "size": 48, "color": "#9a3412"
  },
  {
    "id": "corona_drake", "name": "펜선 장인", "stage": 4, 
    "attacks": { "shot": "장인의 펜선", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "세 갈래 펜선이 적을 꿰뚫는다(관통 · 3줄)",
    "stats": { "hp": 5, "speed": 110, "attack": 230, "fire_rate": 115, "range": 130 },
    "shot": "pierce_spread3",
    "sprite": "assets/sprites/ttaekku.png", "size": 48, "color": "#ea580c"
  },
  {
    "id": "one_stroke", "name": "한 줄 장인", "stage": 4, 
    "attacks": { "shot": "장인의 한 줄", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "아주 센 한 줄이 여러 적을 꿰뚫는다(관통 4)",
    "stats": { "hp": 5, "speed": 105, "attack": 440, "fire_rate": 100, "range": 150 },
    "shot": "pierce4",
    "sprite": "assets/sprites/ttaekku.png", "size": 48, "color": "#7f1d1d"
  },
  {
    "id": "bluefuse", "name": "디지털 브러시", "stage": 3, 
    "attacks": { "shot": "브러시 탄", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "브러시 탄이 적을 따라간다(유도 2발)",
    "stats": { "hp": 5, "speed": 110, "attack": 170, "fire_rate": 100, "range": 140 },
    "shot": "homing_double",
    "sprite": "assets/sprites/ttaekku.png", "size": 48, "color": "#1e3a8a"
  },
  {
    "id": "thermal_run", "name": "거친 붓 · 각성 작가", "stage": 3, 
    "attacks": { "shot": "거친 붓질", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "커피 각성! 붓질이 넓게 퍼진다(범위 5줄)",
    "stats": { "hp": 5, "speed": 105, "attack": 200, "fire_rate": 120, "range": 110 },
    "shot": "spread5",
    "sprite": "assets/sprites/ttaekku.png", "size": 48, "color": "#3f1d1d"
  }
];
