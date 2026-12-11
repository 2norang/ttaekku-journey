// 일반 적. 종류는 behavior 6종(charge/shooter/flyer/splitter/burrower/summoner)과 수치 조합으로만 늘린다.
// 4단계: splitter(쓰러지면 child로 나뉨) · burrower(모래 속을 다니다 튀어나와 원형탄)를 더했다.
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
  }
];
