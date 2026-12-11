// 게임 전체 수치. 코드에는 수치를 직접 쓰지 않고 여기서 읽는다.
// 브라우저에서 파일로 바로 열리게 JSON 대신 JS 파일에 JSON 모양 그대로 담는다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.config = {
  "screen": { "w": 480, "h": 270 },
  "tile": 16,
  "room_tiles": { "w": 15, "h": 9 },

  "player": {
    "base_move_speed": 80,
    "hit_radius": 5,
    "invuln_time": 1.0,
    "base_bullet_speed": 180,
    "base_fire_rate": 2.7,
    "base_range": 160,
    "base_damage": 1.0,
    "bullet_radius": 3,
    "hp_per_cell": 1,
    "shoot_directions": 4,
    "accel": 14,
    "decel": 9,
    "shot_inherit": 0.45,
    "shot_drop_time": 0.15,
    "shot_lift": 5
  },

  "bond": {
    "max": 100,
    "per_kill": 8,
    "room_clear_no_hit": 25,
    "temp_duration": 12,
    "exhaust_duration": 3,
    "exhaust_speed_mult": 0.8
  },

  "move_skills": {
    "dash": { "label": "돌진", "duration": 0.2, "speed_mult": 3.2, "cooldown": 1.5, "damage_mult": 1.5, "knockback": 120 },
    "fly":  { "label": "날기", "duration": 1.2, "speed_mult": 1.25, "cooldown": 2.5, "height": 12 }
  },

  "melee": {
    "arc_deg": 110,
    "reach_base": 30,
    "damage_mult": 1.8,
    "cooldown": 0.45,
    "swing_time": 0.12,
    "knockback": 90
  },

  "enemy": {
    "hit_radius_ratio": 0.3,
    "spawn_telegraph": 0.6,
    "spawn_min_distance": 70,
    "hit_flash": 0.08,
    "knockback": 40
  },

  "enemy_bullet": { "speed": 90, "radius": 3, "damage": 0.5 },

  "waves": {
    "next_delay": 1.5,
    "list": [
      { "rusty_guard": 2 },
      { "rusty_guard": 2, "lag_lizard": 1 },
      { "noise_bat": 2, "lag_lizard": 1 },
      { "rusty_guard": 2, "noise_bat": 2, "lag_lizard": 2 }
    ],
    "loop_extra": 1
  },

  "attributes": {
    "guard":   { "label": "수호", "color": "#3b82f6" },
    "logic":   { "label": "연산", "color": "#22c55e" },
    "corrupt": { "label": "침식", "color": "#ef4444" },
    "mixed":   { "label": "섞임", "color": "#9ca3af" }
  },

  "stage_labels": { "1": "초기형", "2": "확장형", "3": "완성형", "4": "정점형" },

  "shot_patterns": {
    "single":  { "count": 1, "spread_deg": 0,  "pierce": 0 },
    "double":  { "count": 2, "spread_deg": 8,  "pierce": 0 },
    "pierce":  { "count": 1, "spread_deg": 0,  "pierce": 1 },
    "spread3": { "count": 3, "spread_deg": 14, "pierce": 0 },
    "spread5": { "count": 5, "spread_deg": 12, "pierce": 0 }
  },

  "specials": {
    "big_flame":   { "label": "큰 불꽃",     "kind": "shot", "count": 1,  "spread_deg": 0,  "speed_mult": 0.8, "radius": 7, "damage_mult": 4, "pierce": 99 },
    "flame_ring":  { "label": "불꽃 고리",   "kind": "ring", "count": 8,  "spread_deg": 0,  "speed_mult": 1.0, "radius": 4, "damage_mult": 2, "pierce": 1 },
    "meteor":      { "label": "용암 낙하",   "kind": "shot", "count": 3,  "spread_deg": 20, "speed_mult": 0.8, "radius": 8, "damage_mult": 4, "pierce": 99 },
    "solar_burst": { "label": "태양 폭발",   "kind": "ring", "count": 16, "spread_deg": 0,  "speed_mult": 1.1, "radius": 5, "damage_mult": 3, "pierce": 99 },
    "blue_cannon": { "label": "푸른 포격",   "kind": "shot", "count": 1,  "spread_deg": 0,  "speed_mult": 1.5, "radius": 6, "damage_mult": 5, "pierce": 99 },
    "meltdown":    { "label": "멜트다운",    "kind": "ring", "count": 12, "spread_deg": 0,  "speed_mult": 0.9, "radius": 5, "damage_mult": 3, "pierce": 99 }
  },

  "input": {
    "move_up":     ["KeyW"],
    "move_down":   ["KeyS"],
    "move_left":   ["KeyA"],
    "move_right":  ["KeyD"],
    "shoot_up":    ["ArrowUp"],
    "shoot_down":  ["ArrowDown"],
    "shoot_left":  ["ArrowLeft"],
    "shoot_right": ["ArrowRight"],
    "move_skill":  ["Space"],
    "melee":       ["ShiftLeft", "ShiftRight"],
    "temp_evolve": ["KeyQ"],
    "special":     ["KeyE"],
    "use_item":    [],
    "map":         ["Tab"],
    "pause":       ["Escape", "KeyP"],
    "restart":     ["KeyR"],
    "mute":        ["KeyM"],
    "debug_bond":  ["KeyB"],
    "debug_hitbox":["KeyV"]
  },

  "pad": {
    "deadzone": 0.35,
    "buttons": { "move_skill": 0, "melee": 2, "special": 5, "temp_evolve": 4, "map": 8, "pause": 9 }
  },

  "sound": { "volume": 0.15 }
};
