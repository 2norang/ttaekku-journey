// 일반 적. 종류는 behavior 6종(charge/shooter/flyer/splitter/burrower/summoner)과 수치 조합으로만 늘린다.
// 4단계: splitter(쓰러지면 child로 나뉨) · burrower(모래 속을 다니다 튀어나와 원형탄)를 더했다.
// 5단계: summoner(제자리에서 child를 interval마다 소환, 최대 max_children)를 더했다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.enemies = [
  {
    "id": "rusty_guard", "name": "녹슨 경비병", "behavior": "charge", "attribute": "logic", "element": "steel",
    "hp": 6, "speed": 40, "contact_damage": 0.5, "size": 32, "code_family": "machine",
    "sprite": "assets/sprites/rusty_guard.png", "color": "#57534e",
    "params": { "trigger_range": 80, "windup": 0.45, "dash_speed": 170, "dash_time": 0.35, "rest": 0.7 }
  },
  {
    "id": "lag_lizard", "name": "지연 도마뱀", "behavior": "shooter", "attribute": "corrupt", "element": "earth",
    "hp": 5, "speed": 35, "contact_damage": 0.5, "size": 32, "code_family": "damaged",
    "sprite": "assets/sprites/lag_lizard.png", "color": "#4d7c0f",
    "params": { "keep_distance": 110, "fire_interval": 1.8, "count": 3, "spread_deg": 20 }
  },
  {
    "id": "noise_bat", "name": "노이즈 박쥐", "behavior": "flyer", "attribute": "guard", "element": "wind",
    "hp": 4, "speed": 55, "contact_damage": 0.5, "size": 32, "code_family": "noise",
    "sprite": "assets/sprites/noise_bat.png", "color": "#6d28d9",
    "params": { "hover_height": 14, "dive_interval": 3.0, "telegraph": 0.4, "dive_speed": 150, "dive_time": 0.55 }
    },
  {
    "id": "dup_jelly", "name": "중복 젤리", "behavior": "splitter", "attribute": "corrupt", "element": "water",
    "hp": 8, "speed": 22, "contact_damage": 0.5, "size": 32, "code_family": "noise",
    "sprite": "assets/sprites/dup_jelly.png", "color": "#be185d",
    "params": { "child": "dup_jelly_small", "split_count": 2 }
  },
  {
    "id": "dup_jelly_small", "name": "작은 중복 젤리", "behavior": "splitter", "attribute": "corrupt", "element": "water",
    "hp": 3, "speed": 38, "contact_damage": 0.5, "size": 32, "code_family": "noise", "size_mult": 0.6,
    "sprite": "assets/sprites/dup_jelly.png", "color": "#db2777",
    "params": { "child": null, "split_count": 0 }
  },
  {
    "id": "sand_eel", "name": "모래 장어", "behavior": "burrower", "attribute": "corrupt", "element": "earth",
    "hp": 6, "speed": 60, "contact_damage": 0.5, "size": 32, "code_family": "damaged",
    "sprite": "assets/sprites/sand_eel.png", "color": "#a16207",
    "params": { "hide_time": 2.2, "telegraph": 0.6, "up_time": 1.4, "ring_count": 6, "ring_speed": 70 }
  },
  {
    "id": "mirror_sentry", "name": "반사 보초", "behavior": "shooter", "attribute": "logic", "element": "light",
    "hp": 7, "speed": 30, "contact_damage": 0.5, "size": 32, "code_family": "noise",
    "sprite": "assets/sprites/mirror_sentry.png", "color": "#c7d2fe",
    "params": { "keep_distance": 120, "fire_interval": 2.0, "count": 2, "spread_deg": 30 }
  },
  {
    "id": "shade_moth", "name": "그림자 나방", "behavior": "flyer", "attribute": "corrupt", "element": "dark",
    "hp": 5, "speed": 60, "contact_damage": 0.5, "size": 32, "code_family": "noise",
    "sprite": "assets/sprites/shade_moth.png", "color": "#4c1d95",
    "params": { "hover_height": 16, "dive_interval": 2.6, "telegraph": 0.4, "dive_speed": 160, "dive_time": 0.5 }
  },
  {
    "id": "glass_soldier", "name": "유리 병정", "behavior": "charge", "attribute": "logic", "element": "steel",
    "hp": 8, "speed": 42, "contact_damage": 0.5, "size": 32, "code_family": "machine",
    "sprite": "assets/sprites/glass_soldier.png", "color": "#a5f3fc",
    "params": { "trigger_range": 90, "windup": 0.4, "dash_speed": 185, "dash_time": 0.35, "rest": 0.6 }
  },
  {
    "id": "queen_mirror", "name": "거울 분신", "behavior": "shooter", "attribute": "logic", "element": "light",
    "hp": 6, "speed": 40, "contact_damage": 0.5, "size": 48, "code_family": "noise",
    "sprite": "assets/sprites/queen_mirror.png", "color": "#e0e7ff",
    "params": { "keep_distance": 100, "fire_interval": 1.6, "count": 3, "spread_deg": 16 }
  },
  {
    "id": "stack_block", "name": "쌓인 블록", "behavior": "charge", "attribute": "guard", "element": "earth",
    "hp": 10, "speed": 32, "contact_damage": 0.5, "size": 32, "code_family": "machine",
    "sprite": "assets/sprites/stack_block.png", "color": "#a8a29e",
    "params": { "trigger_range": 70, "windup": 0.55, "dash_speed": 160, "dash_time": 0.4, "rest": 0.9 }
  },
  {
    "id": "spawner_tower", "name": "스포너 탑", "behavior": "summoner", "attribute": "guard", "element": "steel",
    "hp": 12, "speed": 0, "contact_damage": 0.5, "size": 32, "code_family": "machine",
    "sprite": "assets/sprites/spawner_tower.png", "color": "#64748b",
    "params": { "child": "byte_mite", "interval": 3.2, "max_children": 3, "telegraph": 0.5 }
  },
  {
    "id": "byte_mite", "name": "바이트 진드기", "behavior": "splitter", "attribute": "corrupt", "element": "earth",
    "hp": 2, "speed": 55, "contact_damage": 0.5, "size": 32, "code_family": "noise", "size_mult": 0.5,
    "sprite": "assets/sprites/byte_mite.png", "color": "#84cc16",
    "params": { "child": null, "split_count": 0 }
  },
  {
    "id": "turret_shroom", "name": "포탑 버섯", "behavior": "shooter", "attribute": "guard", "element": "wood",
    "hp": 7, "speed": 12, "contact_damage": 0.5, "size": 32, "code_family": "damaged",
    "sprite": "assets/sprites/turret_shroom.png", "color": "#b91c1c",
    "params": { "keep_distance": 140, "fire_interval": 1.7, "count": 3, "spread_deg": 18 }
  },
  {
    "id": "drill_mole", "name": "드릴 두더지", "behavior": "burrower", "attribute": "guard", "element": "earth",
    "hp": 8, "speed": 55, "contact_damage": 0.5, "size": 32, "code_family": "machine",
    "sprite": "assets/sprites/drill_mole.png", "color": "#78350f",
    "params": { "hide_time": 2.0, "telegraph": 0.6, "up_time": 1.3, "ring_count": 8, "ring_speed": 75 }
  }
];
