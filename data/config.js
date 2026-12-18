// 게임 전체 수치. 코드에는 수치를 직접 쓰지 않고 여기서 읽는다.
// 브라우저에서 파일로 바로 열리게 JSON 대신 JS 파일에 JSON 모양 그대로 담는다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.config = {
  "screen": { "w": 640, "h": 360 },
  "tile": 16,
  "room_tiles": { "w": 19, "h": 21 },
  "small_room_tiles": { "w": 9, "h": 9 },

  "player": {
    "base_move_speed": 80,
    "hit_radius": 3.5,
    "invuln_time": 1.0,
    "base_bullet_speed": 180,
    "base_fire_rate": 2.7,
    "base_range": 160,
    "base_damage": 1.0,
    "bullet_radius": 3,
    "hp_per_cell": 1,
    "shoot_directions": 8,
    "accel": 14,
    "decel": 9,
    "shot_inherit": 0.45,
    "shot_drop_time": 0.15,
    "shot_lift": 15
  },

  "bond": {
    "max": 100,
    "per_kill": 8,
    "room_clear_no_hit": 25,
    "temp_duration": 12,
    "exhaust_duration": 3,
    "exhaust_speed_mult": 0.8,
    "sync_duration": 8
  },

  "cartridge": { "duration": 10 },
  "virtue": { "per_clear": 1, "final_bonus": 1, "awaken_cost": 3 },

  "move_skills": {
    "dash": { "label": "지우개 대시", "erase_radius": 14, "duration": 0.2, "speed_mult": 3.2, "cooldown": 1.5, "damage_mult": 1.5, "knockback": 120 },
    "fly":  { "label": "날기", "duration": 1.2, "speed_mult": 1.25, "cooldown": 2.5, "height": 12 }
  },

  "lob": { "cooldown": 1.1, "damage_mult": 2.2, "radius": 22, "flight_time": 0.55, "range_mult": 0.85, "arc_height": 46, "min_range": 20,
           "stun": 3, "boss_stun": 1, "boss_immune": 5, "colors": ["#ef4444", "#3b82f6", "#f59e0b", "#22c55e", "#a855f7"] },

  "melee": {
    "arc_deg": 110,
    "reach_base": 30,
    "damage_mult": 1.8,
    "cooldown": 0.45,
    "swing_time": 0.12,
    "knockback": 90
  },
  "guard": { "max": 3, "speed_mult": 0.35, "regen": 0.8, "regen_delay": 0.7, "break_time": 1.5, "block_radius": 9, "push": 120 },
  "shout": { "windup": 0.12, "cooldown": 0.8, "speed": 170, "life": 0.5, "radius": 11, "damage_mult": 1.3, "pierce": 3, "knockback": 170 },
  "deadline_lines": { "fx_time": 1.8 },
  "vape": { "time": 10, "slow": 0.1 },
  "item_slots": 3,
  "donations": {
    "every": [13, 21], "first_delay": 6,
    "video_time": 5.5, "spin_time": 1.8, "result_time": 1.6,
    "amounts": [1000, 2000, 5000, 10000, 50000],
    "videos": ["ㅋㅋㅋ 고양이 영상", "마감송 30초", "땍꾸 레전드 모음", "응원 영상", "원고 하는 법(?)"],
    "roulette": [
      { "label": "연사 2배", "stat": "fire_rate", "mult": 2, "time": 10, "good": true },
      { "label": "공격력 1.5배", "stat": "attack", "mult": 1.5, "time": 10, "good": true },
      { "label": "체력 +1", "heal": 1, "good": true },
      { "label": "이동 빨라짐", "stat": "speed", "mult": 1.4, "time": 8, "good": true },
      { "label": "이동 느려짐", "stat": "speed", "mult": 0.6, "time": 6, "good": false },
      { "label": "꽝", "good": false }
    ],
    "manager_names": ["가량", "목버드"],
    "manager": ["도배 채팅 정리했습니다", "영상 후원은 잠깐 막아 둘게요", "땍꾸님 원고 집중 부탁드립니다", "룰렛은 마감 끝나고 돌려요!", "후원 감사합니다. 원고는 계속됩니다"]
  },
  "tools": [
    { "id": "pen", "label": "펜", "desc": "기본 펜촉 연사", "rate": 1, "dmg": 1, "speed": 1, "range": 1, "radius": 1, "count": 0, "spread": 0, "pierce": 0, "kb": 1 },
    { "id": "eraser", "label": "지우개", "desc": "가까이 넓게 지우기", "rate": 0.85, "dmg": 0.7, "speed": 0.85, "range": 0.45, "radius": 1.5, "count": 3, "spread": 22, "pierce": 1, "kb": 1.8 },
    { "id": "brush", "label": "붓", "desc": "마우스로 끌어서 먹선을 긋는다. 선에 닿은 적은 피해(방향키로는 펜처럼 쏜다)", "rate": 1, "dmg": 1, "speed": 1, "range": 1, "radius": 1, "count": 0, "spread": 0, "pierce": 0, "kb": 1 }
  ],
  "boss_warning": { "time": 1.8 },
  "chat_focus_time": 4,
  "item_tip_radius": 12,
  "hurt_flash": { "time": 0.3, "alpha": 0.45 },
  "brush": { "cooldown": 1.2, "max_len": 420, "life": 1.2, "width": 4, "dmg_mult": 1.4, "tick": 0.35 },

  "enemy": {
    "hit_radius_ratio": 0.3,
    "spawn_telegraph": 0.6,
    "spawn_min_distance": 70,
    "hit_flash": 0.08,
    "knockback": 40
  },

  "enemy_bullet": { "speed": 90, "radius": 2.5, "damage": 0.5 },

  "dungeon": {
    "grid_w": 9,
    "grid_h": 8,
    "normal_min": 10,
    "normal_max": 14,
    "specials": { "treasure": 1, "shop": 1, "event": [1, 2], "curse": [0, 1], "secret": [0, 1] },
    "min_boss_dist": 3,
    "max_tries": 300,
    "enemies_per_room": [2, 4],
    "per_floor_extra": 1,
    "enemy_mult": 2,
    "boss_hp_per_floor": 0.25,
    "door_width": 24,
    "floors_per_world": 4
  },

  "boss": { "hp_mult": 2, "phase_invuln": 1.5, "max_bullets_on_screen": 60 },

  "tags": {
    "perseverance": { "label": "끈기", "color": "#f59e0b" },
    "wild":         { "label": "야성", "color": "#84cc16" },
    "machine":      { "label": "기계", "color": "#38bdf8" },
    "damaged":      { "label": "손상", "color": "#ef4444" },
    "purify":       { "label": "정화", "color": "#f0abfc" },
    "curiosity":    { "label": "호기심", "color": "#fde047" },
    "thunder":      { "label": "번개", "color": "#facc15" },
    "light":        { "label": "빛", "color": "#fef3c7" },
    "dark":         { "label": "어둠", "color": "#a78bfa" },
    "bond":         { "label": "유대", "color": "#f9a8d4" },
    "module":       { "label": "모듈", "color": "#94a3b8" },
    "cartridge":    { "label": "카트리지", "color": "#f472b6" },
    "gear":         { "label": "장비", "color": "#cbd5e1" },
    "broadcast":    { "label": "방송", "color": "#f43f5e" },
    "caffeine":     { "label": "카페인", "color": "#a16207" },
    "water":        { "label": "물", "color": "#3b82f6" },
    "wind":         { "label": "바람", "color": "#86efac" }
  },

  "drops": {
    "enemy_bit_chance": 0.4, "enemy_bits": 1, "boss_bits": 10,
    "room_clear_chance": 0.35,
    "room_clear_table": [
      { "kind": "bits", "amount": 3, "w": 5 },
      { "kind": "heart", "amount": 1, "w": 3 },
      { "kind": "key", "amount": 1, "w": 2 },
      { "kind": "item", "item": "iced_americano", "amount": 1, "w": 3 }
    ],
    "pickup_radius": 9
  },

  "shop": {
    "item_price": 15, "heal_price": 6, "key_price": 5, "heal_amount": 1,
    "curse_hp_cost": 1,
    "secret_bits": 10
  },

  "virtue_labels": { "low_hp_attack_up": "체력 1칸 이하일 때 공격력 +30%", "reveal_secret": "비밀 방 자리를 미니맵에 흐리게 보여 줌",
                     "heal_on_clear": "방을 깰 때마다 15% 확률로 체력 반 칸 회복", "analyze": "아이템 이름 · 설명과 적 체력이 미리 보임",
                     "honest_curse": "손상(저주) 아이템의 단점이 절반", "calm_invuln": "맞은 뒤 무적 시간 +0.5초",
                     "revive_once": "쓰러지면 한 번 체력 1칸으로 일어남", "boss_damage_up": "보스에게 주는 피해 +20%" },
  "gimmick_labels": { "bug_chip": "버그 칩: 붉은 적은 단단하고 코드 2개", "sandstorm": "모래 폭풍: 가끔 시야가 좁아짐",
                      "mirror": "거울 방: 탄이 벽에 한 번 튕김(내 탄도, 적 탄도)", "collapse": "층 붕괴: 바닥이 꺼지고 아래층 적이 올라옴",
                      "blank": "백지: 가끔 종이가 하얗게 비어 시야가 좁아짐", "none": "장치 없음", "conti": "콘티 칸: 칸막이 선이 방을 칸으로 나눔", "basecoat": "밑색 붓기: 점선 구역에 밑색이 부어져 모두 느려짐", "eraser": "지우개 가루: 바닥 가루 위에서 느려짐",
                      "ink": "잉크 번짐: 바닥에 잉크가 번져 밟으면 피해", "layer": "투명 레이어: 탄이 벽에 한 번 튕김", "deadline": "막판: 마감 시계가 2배로 빨라짐",
                      "patch_module": "패치 모듈: 아머를 입어 공격 방식이 바뀜(이 월드에서만)", "cartridge": "카트리지: C로 10초 동안 다른 파트너의 기본 공격",
                      "record_fusion": "기록 융합: 이벤트 방에서 지난 형태와 합쳐짐", "mixed": "역대 장치: 층마다 지난 월드의 장치 하나" },
  "behavior_labels": { "charge": "돌진형", "shooter": "사격형", "flyer": "비행형", "splitter": "분열형", "burrower": "매복형", "summoner": "소환형" },
  "pattern_labels": { "aimed_spread": "조준 부채꼴탄", "ring": "원형탄", "charge": "돌진", "summon": "소환", "slam": "내려찍기", "burrow": "모래 잠행",
                      "stack": "탄 쌓기 → 터뜨리기", "bounce_ring": "튕기는 원형탄",
                      "shock": "방 전체 감전(안전 지대만 피함)", "rewind": "되감기(탄을 되돌리고 체력 회복)", "mimic": "지난 런 빌드 흉내" },
  "shot_labels": { "single": "직선 1발", "double": "2발", "pierce": "1회 관통", "spread3": "3갈래", "spread5": "5갈래",
                   "pierce2": "2회 관통", "pierce_double": "2회 관통 2발", "pierce_spread3": "2회 관통 3갈래",
                   "homing": "약한 유도", "homing_double": "약한 유도 2발", "homing_spread3": "유도 3갈래",
                   "vine": "짧은 3갈래 휩쓸기", "vine_wide": "짧은 5갈래 휩쓸기", "wave": "밀어내는 물결", "wave_double": "밀어내는 물결 2발",
                   "charge": "누르고 있으면 충전", "charge_double": "충전 2발", "claw": "짧은 집게 2발", "claw_wide": "짧은 집게 3발" },

  "sandstorm": { "period": 10, "duration": 4, "ramp": 1.0, "radius_min": 52, "color": "rgba(150,112,52,0.92)" },

  "bug_chip": { "chance": 0.12, "per_floor": 0.04, "hp_mult": 1.5, "color": "#ef4444" },

  "difficulty": {
    "normal":   { "label": "기본",        "desc": "처음 하는 사람용", "enemy_hp": 1.0,  "bullet_speed": 1.0,  "extra_enemies": 0, "fragments": 1.0, "unlock": null },
    "hard":     { "label": "하드",        "desc": "적 체력 +35% · 탄 +15% · 방마다 적 +1 · 기록 조각 ×1.5",
                  "enemy_hp": 1.35, "bullet_speed": 1.15, "extra_enemies": 1, "fragments": 1.5, "unlock": { "clear_on": "normal" } },
    "collapse": { "label": "데이터 붕괴", "desc": "하드 + 오늘의 고정 시드 · 상점 없음 · 기록 조각 ×2",
                  "enemy_hp": 1.35, "bullet_speed": 1.15, "extra_enemies": 1, "fragments": 2.0, "daily_seed": true, "no_shop": true,
                  "unlock": { "clear_on": "hard" } }
  },

  "options": {
    "slow_bullets": { "label": "적 탄 속도 80%", "mult": 0.8 },
    "show_hitbox":  { "label": "피격 판정 표시" },
    "auto_fire":    { "label": "자동 사격 (가까운 적 쪽 4방향)" }
  },

  "meta": {
    "save_key": "digitalworld.save.v1",
    "fragments": { "per_floor": 3, "per_boss": 4, "clear_bonus": 10 }
  },

  "capacity": {
    "unit": "MB",
    "stage_base": { "1": 8, "2": 32, "3": 96, "4": 256 },
    "note": "용량 = 단계 기본값 × 공격/100 × 연사/100 × (이동+사거리)/200. 아이템 배율도 곱한다."
  },

  "hud": {
    "bezel": "#0c0a09", "bezel_hi": "#dc2626", "bezel_lo": "#000000",
    "lcd": "#fafaf9", "lcd_dim": "#d6d3d1", "ink": "#1c1917", "ink_soft": "#78716c",
    "accent": "#fde047"
  },

  "code_families": { "machine": "기계", "damaged": "손상", "noise": "잡음" },

  "route_labels": { "normal": "정규", "variant": "변이", "overload": "폭주" },

  "room_labels": {
    "start": "시작 방", "normal": "", "boss": "보스 방", "treasure": "보물 방",
    "shop": "상점", "event": "이벤트 방",
    "curse": "저주 방 — 체력을 내고 손상 아이템", "secret": "비밀 방"
  },
  "room_colors": {
    "boss": "#ef4444", "treasure": "#facc15", "shop": "#60a5fa", "event": "#a78bfa", "curse": "#991b1b", "secret": "#9ca3af"
  },

  "attributes": {
    "guard":   { "label": "수호", "color": "#3b82f6" },
    "logic":   { "label": "연산", "color": "#22c55e" },
    "corrupt": { "label": "침식", "color": "#ef4444" },
    "mixed":   { "label": "섞임", "color": "#9ca3af" }
  },

  "mirror": { "bounces": 1, "tint": "rgba(199,210,254,0.10)" },
  "blank":  { "period": 11, "duration": 4, "ramp": 1.0, "radius_min": 56, "color": "rgba(250,250,249,0.94)", "msg": "종이가 하얗게 비었습니다!" },
  "eraser": { "patches": 4, "radius": 20, "slow": 0.55, "color": "rgba(244,114,182,0.28)" },
  "ink":    { "period": 8, "warn": 1.2, "hole_time": 5, "holes": 3, "hole_radius": 13, "damage": 0.5, "rise_enemy": 0, "color": "#0c0a09", "msg": "잉크가 번집니다" },
  "layer":  { "bounces": 1, "tint": "rgba(167,139,250,0.10)" },
  "basecoat": { "period": 7, "warn": 1.2, "time": 5, "count": 2, "w": [56, 88], "h": [40, 60], "slow": 0.5, "colors": ["#fecaca", "#bfdbfe", "#fde68a", "#bbf7d0"], "msg": "밑색을 붓습니다" },
  "obstacles": {
    "conti_wall":    { "label": "만화 컷 칸", "solid": "all", "thick": 10, "gap": 48, "count": [4, 6], "min_w": 84, "min_h": 76, "clear": 32 },
    "scribble":      { "label": "연필 낙서 뭉치", "solid": "all", "push": 0.65, "hp": 6, "w": 22, "h": 14, "count": [2, 4] },
    "ink_bottle":    { "label": "잉크병", "solid": "all", "push": 0.7, "hp": 4, "w": 12, "h": 12, "count": [2, 3],
                       "pool": { "r": 18, "time": 6, "damage": 0.5, "enemy_dmg": 1.5, "color": "#0b0a12" } },
    "paint_bucket":  { "label": "물감 양동이", "solid": "all", "push": 0.6, "hp": 4, "w": 14, "h": 12, "count": [2, 3],
                       "pool": { "r": 22, "time": 6, "slow": 0.5 } },
    "clip_plate":    { "label": "클리핑 레이어 판", "solid": "bullet", "push": 1, "w": 44, "h": 6, "count": [2, 3] },
    "light_beam":    { "label": "빛 번짐 줄기", "period": 5.5, "warn": 1.0, "on": 0.35, "width": 10, "damage": 0.5, "enemy_dmg": 2, "aim": 30 },
    "speech_bubble": { "label": "떠다니는 말풍선", "solid": "all", "push": 0.8, "w": 40, "h": 22, "count": [2, 2], "speed": 26 }
  },
  "deadline": { "start_hours": 48, "seconds_per_hour": 15, "clean_clear_hours": 1, "boss_hours": 3, "rush_mult": 2,
                "late_enemy_hp": 1.3, "late_fragments": 0.5, "fragments_per_hour": 1, "warn_hours": 6 },
  "collapse": { "period": 9, "warn": 1.2, "hole_time": 5, "holes": 3, "hole_radius": 12, "damage": 0.5, "rise_enemy": 1 },

  "elements": {
    "fire":    { "label": "불",   "color": "#f97316" },
    "water":   { "label": "물",   "color": "#3b82f6" },
    "ice":     { "label": "얼음", "color": "#7dd3fc" },
    "wind":    { "label": "바람", "color": "#86efac" },
    "thunder": { "label": "번개", "color": "#facc15" },
    "earth":   { "label": "땅",   "color": "#a16207" },
    "wood":    { "label": "나무", "color": "#16a34a" },
    "steel":   { "label": "강철", "color": "#94a3b8" },
    "light":   { "label": "빛",   "color": "#fef3c7" },
    "dark":    { "label": "어둠", "color": "#6d28d9" }
  },

  "stage_labels": { "1": "초기형", "2": "확장형", "3": "완성형", "4": "정점형" },

  "shot_patterns": {
    "single":  { "count": 1, "spread_deg": 0,  "pierce": 0 },
    "double":  { "count": 2, "spread_deg": 8,  "pierce": 0 },
    "pierce":  { "count": 1, "spread_deg": 0,  "pierce": 1 },
    "spread3": { "count": 3, "spread_deg": 14, "pierce": 0 },
    "spread5": { "count": 5, "spread_deg": 12, "pierce": 0 },
    "pierce2": { "count": 1, "spread_deg": 0,  "pierce": 2 },
    "pierce_double":  { "count": 2, "spread_deg": 6,  "pierce": 2 },
    "pierce_spread3": { "count": 3, "spread_deg": 12, "pierce": 2 },
    "homing":         { "count": 1, "spread_deg": 0,  "pierce": 0, "homing": 3.0 },
    "homing_double":  { "count": 2, "spread_deg": 16, "pierce": 0, "homing": 3.0 },
    "homing_spread3": { "count": 3, "spread_deg": 20, "pierce": 1, "homing": 3.5 },
    "vine":           { "count": 3, "spread_deg": 22, "pierce": 1, "range_mult": 0.5, "speed_mult": 1.2 },
    "vine_wide":      { "count": 5, "spread_deg": 18, "pierce": 1, "range_mult": 0.55, "speed_mult": 1.2 },
    "wave":           { "count": 1, "spread_deg": 0,  "pierce": 0, "knockback_mult": 3.0, "radius": 5, "speed_mult": 0.85 },
    "wave_double":    { "count": 2, "spread_deg": 12, "pierce": 1, "knockback_mult": 3.0, "radius": 5, "speed_mult": 0.85 },
    "charge":         { "count": 1, "spread_deg": 0,  "pierce": 0, "charge_time": 1.0, "charge_mult": 2.2 },
    "charge_double":  { "count": 2, "spread_deg": 10, "pierce": 0, "charge_time": 1.0, "charge_mult": 2.2 },
    "claw":           { "count": 2, "spread_deg": 30, "pierce": 1, "range_mult": 0.4, "speed_mult": 1.3 },
    "claw_wide":      { "count": 3, "spread_deg": 30, "pierce": 1, "range_mult": 0.45, "speed_mult": 1.3 }
  },

  "specials": {
    "big_flame":   { "label": "큰 불꽃",     "kind": "shot", "count": 1,  "spread_deg": 0,  "speed_mult": 0.8, "radius": 7, "damage_mult": 4, "pierce": 99 },
    "flame_ring":  { "label": "불꽃 고리",   "kind": "ring", "count": 8,  "spread_deg": 0,  "speed_mult": 1.0, "radius": 4, "damage_mult": 2, "pierce": 1 },
    "meteor":      { "label": "용암 낙하",   "kind": "shot", "count": 3,  "spread_deg": 20, "speed_mult": 0.8, "radius": 8, "damage_mult": 4, "pierce": 99 },
    "solar_burst": { "label": "태양 폭발",   "kind": "ring", "count": 16, "spread_deg": 0,  "speed_mult": 1.1, "radius": 5, "damage_mult": 3, "pierce": 99 },
    "blue_cannon": { "label": "푸른 포격",   "kind": "shot", "count": 1,  "spread_deg": 0,  "speed_mult": 1.5, "radius": 6, "damage_mult": 5, "pierce": 99 },
    "meltdown":    { "label": "멜트다운",    "kind": "ring", "count": 12, "spread_deg": 0,  "speed_mult": 0.9, "radius": 5, "damage_mult": 3, "pierce": 99 },
    "ice_burst":     { "label": "얼음 파편",   "kind": "ring", "count": 10, "spread_deg": 0,  "speed_mult": 1.0, "radius": 4, "damage_mult": 2, "pierce": 2 },
    "needle_rain":   { "label": "바늘비",      "kind": "shot", "count": 7,  "spread_deg": 9,  "speed_mult": 1.3, "radius": 3, "damage_mult": 2, "pierce": 3 },
    "frost_lance":   { "label": "서리 창",     "kind": "shot", "count": 1,  "spread_deg": 0,  "speed_mult": 1.6, "radius": 6, "damage_mult": 6, "pierce": 99 },
    "aurora_storm":  { "label": "오로라 폭풍", "kind": "ring", "count": 20, "spread_deg": 0,  "speed_mult": 1.2, "radius": 4, "damage_mult": 3, "pierce": 99 },
    "prism_beam":    { "label": "프리즘 광선", "kind": "shot", "count": 5,  "spread_deg": 6,  "speed_mult": 1.5, "radius": 4, "damage_mult": 3, "pierce": 99 },
    "black_shatter": { "label": "검은 파쇄",   "kind": "ring", "count": 14, "spread_deg": 0,  "speed_mult": 0.8, "radius": 6, "damage_mult": 3, "pierce": 99 },
    "paper_storm":   { "label": "종이 폭풍",   "kind": "shot", "count": 7,  "spread_deg": 12, "speed_mult": 1.2, "radius": 3, "damage_mult": 2, "pierce": 1 },
    "scroll_gale":   { "label": "두루마리 돌풍", "kind": "ring", "count": 12, "spread_deg": 0, "speed_mult": 1.2, "radius": 4, "damage_mult": 2, "pierce": 2 },
    "tempest":       { "label": "템페스트",    "kind": "ring", "count": 16, "spread_deg": 0,  "speed_mult": 1.1, "radius": 5, "damage_mult": 3, "pierce": 99 },
    "sky_arc_rain":  { "label": "창공 화살비", "kind": "shot", "count": 9,  "spread_deg": 8,  "speed_mult": 1.5, "radius": 4, "damage_mult": 3, "pierce": 99 },
    "static_field":  { "label": "정전기장",    "kind": "ring", "count": 8,  "spread_deg": 0,  "speed_mult": 0.8, "radius": 5, "damage_mult": 2, "pierce": 2 },
    "bolt_web":      { "label": "볼트 그물",   "kind": "ring", "count": 12, "spread_deg": 0,  "speed_mult": 0.9, "radius": 5, "damage_mult": 2, "pierce": 3 },
    "tesla_ring":    { "label": "테슬라 고리", "kind": "ring", "count": 16, "spread_deg": 0,  "speed_mult": 1.0, "radius": 5, "damage_mult": 3, "pierce": 99 },
    "thunder_crown": { "label": "천둥 왕관",   "kind": "ring", "count": 20, "spread_deg": 0,  "speed_mult": 1.2, "radius": 5, "damage_mult": 3, "pierce": 99 },
    "seed_burst":    { "label": "씨앗 터뜨리기", "kind": "ring", "count": 8, "spread_deg": 0, "speed_mult": 0.9, "radius": 4, "damage_mult": 2, "pierce": 1 },
    "thorn_ring":    { "label": "가시 고리",   "kind": "ring", "count": 12, "spread_deg": 0,  "speed_mult": 0.9, "radius": 4, "damage_mult": 2, "pierce": 2 },
    "petal_storm":   { "label": "꽃잎 폭풍",   "kind": "ring", "count": 16, "spread_deg": 0,  "speed_mult": 1.0, "radius": 4, "damage_mult": 3, "pierce": 99 },
    "grove_quake":   { "label": "숲의 진동",   "kind": "ring", "count": 18, "spread_deg": 0,  "speed_mult": 0.8, "radius": 7, "damage_mult": 3, "pierce": 99 },
    "tide_burst":    { "label": "물결 터뜨리기", "kind": "shot", "count": 1, "spread_deg": 0, "speed_mult": 0.8, "radius": 8, "damage_mult": 4, "pierce": 99 },
    "tide_ring":     { "label": "조수 고리",   "kind": "ring", "count": 10, "spread_deg": 0,  "speed_mult": 0.9, "radius": 6, "damage_mult": 2, "pierce": 2 },
    "coral_barrage": { "label": "산호 포격",   "kind": "shot", "count": 5,  "spread_deg": 14, "speed_mult": 0.9, "radius": 7, "damage_mult": 3, "pierce": 99 },
    "maelstrom":     { "label": "대소용돌이",  "kind": "ring", "count": 16, "spread_deg": 0,  "speed_mult": 0.8, "radius": 8, "damage_mult": 3, "pierce": 99 },
    "sun_puff":      { "label": "햇살 솜뭉치", "kind": "shot", "count": 1,  "spread_deg": 0,  "speed_mult": 0.7, "radius": 9, "damage_mult": 4, "pierce": 99 },
    "bell_ring":     { "label": "울림 종",     "kind": "ring", "count": 10, "spread_deg": 0,  "speed_mult": 1.0, "radius": 5, "damage_mult": 2, "pierce": 2 },
    "cloud_burst":   { "label": "구름 폭발",   "kind": "ring", "count": 14, "spread_deg": 0,  "speed_mult": 1.0, "radius": 6, "damage_mult": 3, "pierce": 99 },
    "zephyr_storm":  { "label": "서풍 폭풍",   "kind": "ring", "count": 20, "spread_deg": 0,  "speed_mult": 1.2, "radius": 5, "damage_mult": 3, "pierce": 99 },
    "mirror_snap":   { "label": "거울 가위",   "kind": "shot", "count": 4,  "spread_deg": 25, "speed_mult": 1.4, "radius": 4, "damage_mult": 3, "pierce": 2 },
    "prism_snap":    { "label": "프리즘 가위", "kind": "ring", "count": 12, "spread_deg": 0,  "speed_mult": 1.2, "radius": 4, "damage_mult": 3, "pierce": 99 },
    "halo_nova":     { "label": "후광 폭발",   "kind": "ring", "count": 20, "spread_deg": 0,  "speed_mult": 1.1, "radius": 5, "damage_mult": 3, "pierce": 99 }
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
    "melee":       ["KeyQ"],
    "guard":       ["ShiftLeft", "ShiftRight"],
    "temp_evolve": [],
    "special":     ["KeyE"],
    "lob":         ["KeyF", "ControlRight"],
    "item_1":      ["Digit1", "Numpad1"],
    "item_2":      ["Digit2", "Numpad2"],
    "item_3":      ["Digit3", "Numpad3"],
    "map":         ["Tab"],
    "pause":       ["KeyP"],
    "restart":     ["KeyR"],
    "mute":        ["KeyM"],
    "debug_bond":  ["KeyB"],
    "debug_hitbox":["KeyV"],
    "debug_codes": ["KeyU"],
    "debug_clear": ["KeyK"]
  },

  "pad": {
    "deadzone": 0.35,
    "buttons": { "move_skill": 0, "lob": 1, "melee": 2, "item_1": 3, "special": 5, "guard": 4, "map": 8, "pause": 9 }
  },

  "sound": { "volume": 0.15 },
  "voice": {
    "volume": 0.8,
    "clips": {
      "hurt":        { "files": ["hurt_a"], "priority": 8 },
      "hurt_again":  { "files": ["boss_angry"], "priority": 8.5 },
      "dead":        { "files": ["dead_quit"], "priority": 9 },
      "room_clear":  { "files": ["clear_hard", "clear_tired"], "cooldown": 6, "chance": 0.6, "priority": 2 },
      "floor_clear": { "files": ["floor_clear"], "priority": 8 },
      "boss":        { "files": ["boss_angry"], "priority": 7 },
      "shout":       { "files": ["boss_angry"], "priority": 5 },
      "guard":       { "files": ["guard_mask"], "cooldown": 8, "priority": 1 },
      "tool_pen":    { "files": ["tool_pen"], "cooldown": 1, "priority": 3 },
      "tool_eraser": { "files": ["tool_eraser"], "cooldown": 1, "priority": 3 },
      "tool_brush":  { "files": ["tool_brush"], "cooldown": 1, "priority": 3 },
      "stage_1":     { "files": ["stage_1"], "priority": 7 },
      "stage_2":     { "files": ["stage_2"], "priority": 7 },
      "stage_3":     { "files": ["stage_3"], "priority": 7 },
      "dono":        { "files": ["dono_thanks"], "cooldown": 4, "priority": 4 },
      "roulette_spin": { "files": ["roulette_spin"], "priority": 4 },
      "roulette_bad":  { "files": ["roulette_bad"], "priority": 6 },
      "vape":        { "files": ["vape"], "priority": 8.8 },
      "low_hp":      { "files": ["clear_tired"], "cooldown": 20, "priority": 5 },
      "idle_rest":   { "files": ["idle_rest"], "priority": 1 },
      "idle_busy":   { "files": ["idle_busy"], "priority": 1 }
    },
    "idle_every": [30, 60],
    "hurt_combo_time": 8
  }
};
