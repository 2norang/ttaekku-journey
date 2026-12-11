// 일반 적. 종류는 behavior 6종(charge/shooter/flyer/splitter/burrower/summoner)과 수치 조합으로만 늘린다.
// 1단계에서는 charge · shooter · flyer 3종만 쓴다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.enemies = [
  {
    "id": "rusty_guard", "name": "녹슨 경비병", "behavior": "charge", "attribute": "logic",
    "hp": 6, "speed": 40, "contact_damage": 0.5, "size": 32, "code_family": "machine",
    "sprite": "assets/sprites/rusty_guard.png", "color": "#57534e",
    "params": { "trigger_range": 80, "windup": 0.45, "dash_speed": 170, "dash_time": 0.35, "rest": 0.7 }
  },
  {
    "id": "lag_lizard", "name": "지연 도마뱀", "behavior": "shooter", "attribute": "corrupt",
    "hp": 5, "speed": 35, "contact_damage": 0.5, "size": 32, "code_family": "damaged",
    "sprite": "assets/sprites/lag_lizard.png", "color": "#4d7c0f",
    "params": { "keep_distance": 110, "fire_interval": 1.8, "count": 3, "spread_deg": 20 }
  },
  {
    "id": "noise_bat", "name": "노이즈 박쥐", "behavior": "flyer", "attribute": "guard",
    "hp": 4, "speed": 55, "contact_damage": 0.5, "size": 32, "code_family": "noise",
    "sprite": "assets/sprites/noise_bat.png", "color": "#6d28d9",
    "params": { "hover_height": 14, "dive_interval": 3.0, "telegraph": 0.4, "dive_speed": 150, "dive_time": 0.55 }
  }
];
