// 파트너 몬스터의 형태(진화형). 1단계에서는 지크 계열만 채운다.
// attack_type: ranged(탄) / melee(앞쪽 부채꼴 베기). move_skill: dash(돌진, 닿은 적에게 피해) / fly(날기, 지상 적과 탄을 넘어감).
// sprite 파일이 없으면 플레이스홀더(속성 색 테두리 원 + 단계 숫자)를 그린다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.monsters = [
  {
    "id": "zik", "name": "지크", "stage": 1, "attribute": "guard",
    "attack_type": "ranged", "move_skill": "dash",
    "stats": { "hp": 3, "speed": 100, "attack": 100, "fire_rate": 100, "range": 100 },
    "shot": "single",
    "special": { "name": "big_flame", "cooldown": 8 },
    "sprite": "assets/sprites/zik.png", "size": 32, "color": "#b4532a"
  },
  {
    "id": "flareback", "name": "플레어백", "stage": 2, "attribute": "guard",
    "attack_type": "melee", "move_skill": "fly",
    "stats": { "hp": 3, "speed": 105, "attack": 140, "fire_rate": 110, "range": 110 },
    "shot": "double",
    "special": { "name": "flame_ring", "cooldown": 12 },
    "sprite": "assets/sprites/flareback.png", "size": 32, "color": "#c2410c"
  },
  {
    "id": "volcano", "name": "볼카노", "stage": 3, "attribute": "guard",
    "attack_type": "ranged", "move_skill": "dash",
    "stats": { "hp": 3, "speed": 100, "attack": 180, "fire_rate": 105, "range": 120 },
    "shot": "spread3",
    "special": { "name": "meteor", "cooldown": 14 },
    "sprite": "assets/sprites/volcano.png", "size": 48, "color": "#9a3412"
  },
  {
    "id": "corona_drake", "name": "코로나드레이크", "stage": 4, "attribute": "guard",
    "attack_type": "ranged", "move_skill": "fly",
    "stats": { "hp": 3, "speed": 110, "attack": 230, "fire_rate": 115, "range": 130 },
    "shot": "spread5",
    "special": { "name": "solar_burst", "cooldown": 15 },
    "sprite": "assets/sprites/corona_drake.png", "size": 48, "color": "#ea580c"
  },
  {
    "id": "bluefuse", "name": "블루퓨즈", "stage": 3, "attribute": "logic",
    "attack_type": "ranged", "move_skill": "dash",
    "stats": { "hp": 3, "speed": 110, "attack": 170, "fire_rate": 100, "range": 140 },
    "shot": "pierce",
    "special": { "name": "blue_cannon", "cooldown": 12 },
    "sprite": "assets/sprites/bluefuse.png", "size": 48, "color": "#1e3a8a"
  },
  {
    "id": "thermal_run", "name": "써멀런", "stage": 3, "attribute": "corrupt",
    "attack_type": "melee", "move_skill": "dash",
    "stats": { "hp": 3, "speed": 105, "attack": 200, "fire_rate": 120, "range": 110 },
    "shot": "spread3",
    "special": { "name": "meltdown", "cooldown": 12 },
    "sprite": "assets/sprites/thermal_run.png", "size": 48, "color": "#3f1d1d"
  }
];
