// 게임 전체 수치. 코드에는 수치를 직접 쓰지 않고 여기서 읽는다.
// 브라우저에서 파일로 바로 열리게 JSON 대신 JS 파일에 JSON 모양 그대로 담는다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.config = {
  "screen": { "w": 640, "h": 360 },
  "tile": 16,
  "room_tiles": { "w": 17, "h": 27 },
  "small_rooms": { "treasure": { "w": 7, "h": 7 }, "shop": { "w": 7, "h": 9 }, "event": { "w": 7, "h": 7 }, "curse": { "w": 7, "h": 7 }, "secret": { "w": 7, "h": 7 }, "roulette": { "w": 7, "h": 7 } },
  "item_margin": 20,
  "roulette_room": { "price": 5, "item_chance": 0.15, "jackpot_chance": 0.12, "heal_chance": 0.06, "jackpot_bits": 13, "heal": 0.5, "spin_time": 1.6 },

  "player": {
    "base_move_speed": 88, "clear_speed_mult": 1.3,
    "hit_radius": 3.5,
    "invuln_time": 1.0,
    "tackle_invuln": 0.5,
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
    "per_second": 1.67,
    "per_kill": 7,
    "room_clear_no_hit": 17.5,
    "temp_duration": 10, "shots": 2, "shot_gap": 0.07,
    "exhaust_duration": 3,
    "exhaust_speed_mult": 0.8
  },

  "move_skills": {
    "dash": { "label": "지우개 대시", "erase_radius": 14, "duration": 0.2, "speed_mult": 3.2, "cooldown": 1.5, "damage_mult": 1.5, "knockback": 120 }
  },

  "lob": { "cooldown": 3, "damage_mult": 1.1, "radius": 44, "flight_time": 0.55, "range_mult": 0.85, "arc_height": 46, "min_range": 20,
           "stun": 2, "boss_stun": 1, "boss_immune": 5, "colors": ["#ef4444", "#3b82f6", "#f59e0b", "#22c55e", "#a855f7"] },

  "melee": { "damage_mult": 1.8 },
  "guard": { "time": 2.5, "repair_time": 4, "speed_mult": 0.875 },
  "shout": { "windup": 0.12, "cooldown": 2, "speed": 230, "life": 4, "radius": 11, "damage_mult": 1.3, "knockback": 170 },
  "deadline_lines": { "fx_time": 1.8 },
  "clippy": { "need": 10, "enemy_chance": 0.25, "sure_chance": 0.625, "boss": 2 },
  "vape": { "time": 10, "slow": 0.1 },
  "donations": {
    "every": [13, 21], "first_delay": 6,
    "video_time": 5.5, "picture_time": 3, "picture_fade": 0.5, "picture_size": [0.32, 0.38], "picture_chance": 0.5,
    "pictures": ["assets/dono/pic1.png", "assets/dono/pic2.png", "assets/dono/pic3.png", "assets/dono/pic4.png"], "spin_time": 1.8, "result_time": 1.6,
    "amounts": [1000, 2000, 5000, 10000, 50000],
    "videos": ["ㅋㅋㅋ 고양이 영상", "마감송 30초", "땍꾸 레전드 모음", "응원 영상", "원고 하는 법(?)"],
    "roulette": [
      { "label": "클릭당 두 발", "stat": "fire_rate", "mult": 2, "time": 10, "good": true },
      { "label": "공격력 1.5배", "stat": "attack", "mult": 1.5, "time": 10, "good": true },
      { "label": "이동 빨라짐", "stat": "speed", "mult": 1.4, "time": 8, "good": true },
      { "label": "이동 느려짐", "stat": "speed", "mult": 0.6, "time": 6, "good": false },
      { "label": "꽝", "good": false }
    ],
    "manager_names": ["가량", "목버드"],
    "manager": ["도배 채팅 정리했습니다", "영상 후원은 잠깐 막아 둘게요", "땍꾸님 원고 집중 부탁드립니다", "룰렛은 마감 끝나고 돌려요!", "후원 감사합니다. 원고는 계속됩니다"]
  },
  "tools": [
    { "id": "pen", "label": "펜", "desc": "기본 펜촉 연사", "rate": 1, "dmg": 1, "speed": 1.2, "range": 1, "radius": 1, "count": 0, "spread": 0, "pierce": 0, "kb": 1 },
    { "id": "eraser", "label": "지우개", "desc": "커서 쪽 120도를 몽둥이처럼 갔다 오게 휘둘러 적을 크게 밀쳐 내고, 날아오는 탄을 지운다. 왼쪽 버튼을 길게 눌렀다 떼면 한 번, 오래 누를수록 멀리 닿고 멀리 밀친다", "rate": 1.1, "dmg": 1.8, "kb": 7.35, "reach": 57.6, "arc": 120, "time": 0.26, "width": 6 },
    { "id": "brush", "label": "퀵마스크", "desc": "끌어서 퀵마스크를 칠한다. 칠한 자리는 3초 남고, 닿은 적은 못 움직인다, 피해는 없다", "rate": 1, "dmg": 1, "speed": 1, "range": 1, "radius": 1, "count": 0, "spread": 0, "pierce": 0, "kb": 1 }
  ],
  "boss_warning": { "time": 1.8, "at": 0.333, "fill": 1.1 },
  "boss_out": { "hit": 0.8, "crack": 0.45, "gone": 2.3, "evo_wait": 2.2 },
  "chat_focus_time": 4,
  "item_tip_radius": 12,
  "hurt_flash": { "time": 0.3, "alpha": 0.45 },
  "press": { "hold": 0.25, "full": 0.79, "reach_min": 0.2, "kb_full": 2, "hit_stop": 0.1, "drag_px": 16, "drag_time": 0.2, "drag_keep": 28 },
  "brush": { "max_len": 420, "width": 10, "hold": { "cooldown": 3.5, "life": 3 }, "erase": { "cooldown": 1.2, "life": 2.5 } },
  "stage_art_alpha": 0.5,
  "stage_light": { "shadow": ["#57534e", "#475569", "#1e293b", "#3b3a6b", "#4c1d95", "#3b0764", "#2e1065"], "light": ["#fffbeb", "#eff6ff", "#f8fafc", "#fef9c3", "#ffedd5", "#fef08a", "#ffe4e6"] },

  "enemy": {
    "hit_radius_ratio": 0.3,
    "spawn_telegraph": 0.6,
    "room_delay": 2,
    "spawn_min_distance": 70,
    "notice_range": 100,
    "lose_range": 130,
    "lose_time": 0.6,
    "wander_radius": 26,
    "wander_speed": 0.45,
    "rush_mult": 1.3,
    "hit_flash": 0.14,
    "dash_speed_mult": 0.7,
    "hp_mult": 0.9504,
    "hop": { "time": 0.62, "air": 0.7, "height": 11 },
    "knockback": 40
  },

  "enemy_bullet": { "speed": 90, "radius": 2.5, "damage": 0.5, "fade_time": 0.35, "reload_per_extra": 0.7, "big": { "size": 2, "speed": 0.5 }, "tri": { "start": 0.35, "top": 2.2, "time": 1.5, "radius": 3 },
    "gear": { "start": 0.2, "hold": 0.65, "top": 2.8, "time": 0.45, "radius": 3.5 },
    "maple": [{ "radius": 3, "sway": 14, "time": 1.1 }, { "radius": 4.5, "sway": 20, "time": 1.4 }, { "radius": 7, "sway": 26, "time": 1.8 }] },

  "dungeon": {
    "enemy_mult": 2,
    "enemy_extra": { "mult": 1.5, "top_free": 0.3333 },
    "boss_hp_per_floor": 0.25,
    "door_width": 24
  },

  "boss": { "phase_speed": 1.5, "eraser_kb": 0.7, "bar_levels": [0.6, 0.3], "hp_mult": 2.6, "phase_invuln": 1.5, "max_bullets_on_screen": 60 },

  "tags": {
    "machine":      { "label": "기계", "color": "#38bdf8" },
    "damaged":      { "label": "손상", "color": "#ef4444" },
    "purify":       { "label": "정화", "color": "#f0abfc" },
    "curiosity":    { "label": "호기심", "color": "#fde047" },
    "thunder":      { "label": "번개", "color": "#facc15" },
    "light":        { "label": "빛", "color": "#fef3c7" },
    "bond":         { "label": "유대", "color": "#f9a8d4" },
    "gear":         { "label": "장비", "color": "#cbd5e1" },
    "broadcast":    { "label": "방송", "color": "#f43f5e" },
    "caffeine":     { "label": "카페인", "color": "#a16207" }
  },

  "drops": {
    "enemy_bit_chance": 0.25, "enemy_bits": 1, "boss_bits": 6, "boss_add_heart_chance": 0.1,
    "boss_scatter": { "spots": 4, "gap": 80, "center": 48, "edge": 22, "spread": 14, "fly": 0.6, "arc": 46 },
    "room_heart": { "rooms": 2, "amount": 0.5 },
    "room_clear_chance": 0.22,
    "small_scale": 2,
    "room_clear_spot": { "from_door": 48, "radius": 16 },
    "room_clear_table": [
      { "kind": "bits", "amount": 3, "w": 5 },
      { "kind": "key", "amount": 1, "w": 3 },
      { "kind": "item", "item": "iced_americano", "amount": 1, "w": 5 }
    ],
    "pickup_radius": 9,
    "magnet": { "radius": 30, "speed": 260 }
  },

  "shop": {
    "item_price": 15, "heal_price": 6, "clippy_price": 1, "clippy_amount": 2, "heal_amount": 1,
    "boost": { "price": 10, "stat": "attack", "mult": 1.125, "time": 60 },
    "focus": { "price": 15, "stat": "bond", "mult": 1.176 },
    "clock": { "price": 18, "stat": "cooldown", "mult": 0.85 },
    "curse_hp_cost": 1,
    "secret_bits": 6
  },

  "virtue_labels": { "low_hp_attack_up": "체력 1칸 이하일 때 공격력 +30%" },
  "gimmick_labels": { "none": "장치 없음", "conti": "콘티 칸: 칸막이 선이 방을 칸으로 나눔", "basecoat": "밑색 붓기: 점선 구역에 밑색이 부어져 모두 느려짐", "eraser": "지우개 가루: 바닥 가루 위에서 느려짐",
                      "ink": "잉크 번짐: 바닥에 잉크가 번져 밟으면 피해", "layer": "투명 레이어: 탄이 벽에 한 번 튕김", "deadline": "막판: 마감 시계가 2배로 빨라짐" },
  "behavior_labels": { "charge": "돌진형", "shooter": "사격형", "flyer": "비행형", "splitter": "분열형", "burrower": "매복형", "summoner": "소환형" },
  "strike_labels": { "snipe": "저격형", "spin": "회전형", "swing": "휘두르기형", "paint": "이미지 후원형" },
  "pattern_labels": { "aimed_spread": "조준 부채꼴탄", "ring": "원형탄", "charge": "돌진", "rush": "톱니바퀴 돌진", "summon": "소환", "slam": "내려찍기", "pounce": "덮치기",
                      "ink_stream": "먹물 줄기", "ink_lob": "먹물 던지기", "ink_cloud": "먹물 안개",
                      "stack": "탄 쌓기", "seek": "단풍잎 유도탄", "leaf_shot": "큰 단풍잎", "snipe": "저격", "log": "통나무", "gust": "떠밀기", "bounce_ring": "튕기는 원형탄",
                      "shock": "포효", "rewind": "되감기" },
  "shot_labels": { "single": "직선 1발", "double": "2발", "spread5": "5갈래", "pierce2": "2회 관통",
                   "pierce_spread3": "2회 관통 3갈래", "homing_double": "약한 유도 2발" },

  "game_over_fade": 3,

  "difficulty": {
    "practice": { "label": "평화",   "desc": "맞아도 체력이 닳지 않음 · 이야기 없음 · 기록에 남지 않음", "practice": true,
                  "enemy_hp": 1.0,  "bullet_speed": 1.0,  "extra_enemies": 0, "fragments": 0, "unlock": null },
    "story":    { "label": "스토리", "desc": "1단계부터 · 조작 안내와 대화를 건너뛸 수 없음", "story": true, "enemy_hp": 1.0,  "bullet_speed": 1.0,  "extra_enemies": 0, "fragments": 1.0, "unlock": null },
    "normal":   { "label": "스테이지", "desc": "고른 스테이지부터 · 대화를 건너뛸 수 있음", "enemy_hp": 1.0,  "bullet_speed": 1.0,  "extra_enemies": 0, "fragments": 1.0, "unlock": null },
    "onepunch": { "label": "원펀맨", "desc": "탄은 쏘기만 하고 안 먹힘 · 스치거나 대시로 타격 · 졸개는 한 방, 보스는 다섯 방 · 체력이 닳지 않음 · 문이 안 잠김 · 아이템 · 이야기 없음 · 기록에 남지 않음", "practice": true, "dash_only": true, "boss_hits": 5,
                  "one_hit": true, "open_doors": true, "no_items": true,
                  "enemy_hp": 1.0,  "bullet_speed": 1.0,  "extra_enemies": 0, "fragments": 0, "unlock": null }
  },

  "options": {
    "show_hitbox":  { "label": "피격 판정 표시" }
  },

  "meta": {
    "save_key": "ttaekku.save.v1", "old_save_key": "digitalworld.save.v1",
    "fragments": { "per_floor": 3, "per_boss": 4, "clear_bonus": 10 },
    "gold_per_fragment": 5
  },

  "capacity": {
    "unit": "MB",
    "stage_base": { "1": 8, "2": 32, "3": 96, "4": 256 },
    "note": "용량 = 단계 기본값 × 공격/100 × 연사/100 × (이동+사거리)/200. 아이템 배율도 곱한다."
  },

  "code_families": { "machine": "기계", "damaged": "손상", "noise": "잡음" },

  "route_labels": { "normal": "정규", "variant": "변이", "overload": "폭주" },

  "room_labels": {
    "start": "시작 방", "normal": "", "boss": "보스 방", "treasure": "보물 방",
    "shop": "소재장터", "event": "이벤트 방",
    "curse": "저주 방 — 체력을 내고 손상 아이템", "secret": "비밀 방", "roulette": "룰렛 방"
  },
  "hub_setup_fade": 0.7,
  "room_colors": {
    "boss": "#ef4444", "treasure": "#facc15", "shop": "#60a5fa", "event": "#a78bfa", "curse": "#991b1b", "secret": "#9ca3af", "roulette": "#fb923c"
  },

  "eraser": { "patches": 4, "radius": 20, "slow": 0.55, "color": "rgba(244,114,182,0.28)" },
  "ink":    { "period": 8, "warn": 1.2, "hole_time": 5, "holes": 3, "hole_radius": 13, "damage": 0.5, "rise_enemy": 0, "color": "#0c0a09", "msg": "잉크가 번집니다" },
  "layer":  { "bounces": 1, "tint": "rgba(167,139,250,0.10)" },
  "basecoat": { "period": 7, "warn": 1.2, "time": 5, "count": 2, "w": [56, 88], "h": [40, 60], "slow": 0.5, "colors": ["#fecaca", "#bfdbfe", "#fde68a", "#bbf7d0"], "msg": "밑색을 붓습니다" },
  "obstacles": {
    "conti_wall":    { "label": "만화 컷 칸", "solid": "all", "thick": 6, "gap": 60, "min": 20, "solid_share": 0.55,
                       "cuts": [[[29, 241, 454, 550]], [[30, 222, 450, 571]], [[30, 60, 453, 731]], [[30, 235, 450, 561]], [[32, 93, 450, 696]], [[29, 222, 453, 572]], [[33, 247, 449, 549]], [[34, 46, 345, 548], [190, 483, 447, 741]], [[29, 112, 447, 683]]] },
    "scribble":      { "label": "작업 장비", "solid": "all", "push": 0.65, "hp": 10, "count": [4, 6], "sizes": [24, 32, 40, 48],
                       "icons": ["mech_keyboard", "mouse", "pen_tablet"],
                       "loot": { "chance": 0.25, "table": [{ "kind": "bits", "amount": 1, "w": 6 }, { "kind": "bits", "amount": 2, "w": 2 }] } },
    "ink_bottle":    { "label": "잉크병", "solid": "all", "push": 0.7, "hp": 8, "w": 24, "h": 22, "count": [3, 4],
                       "pool": { "r": 18, "time": 6, "damage": 0.5, "enemy_dmg": 1.5, "color": "#0b0a12" } },
    "paint_bucket":  { "label": "물감 양동이", "solid": "all", "push": 0.6, "hp": 8, "w": 28, "h": 22, "count": [3, 4],
                       "pool": { "r": 22, "time": 6, "slow": 0.5 } },
    "clip_plate":    { "label": "클리핑 레이어 판", "solid": "bullet", "push": 1, "w": 58, "h": 12, "count": [3, 4] },
    "filter_card":   { "label": "보정 필터 카드", "solid": "all", "push": 0.8, "w": 40, "h": 22, "count": [3, 4] },
    "speech_bubble": { "label": "떠다니는 말풍선", "solid": "all", "push": 0.8, "w": 52, "h": 30, "count": [3, 3], "speed": 26 }
  },
  "deadline": { "start_hours": 48, "seconds_per_hour": 15, "clean_clear_hours": 1, "boss_hours": 3, "rush_mult": 2,
                "late_enemy_hp": 1.3, "late_fragments": 0.5, "fragments_per_hour": 1, "warn_hours": 6 },

  "stage_labels": { "1": "초기형", "2": "확장형", "3": "완성형", "4": "정점형" },

  "shot_patterns": {
    "single":  { "count": 1, "spread_deg": 0,  "pierce": 0 },
    "double":  { "count": 2, "spread_deg": 8,  "pierce": 0 },
    "spread5": { "count": 5, "spread_deg": 12, "pierce": 0 },
    "bold":    { "count": 1, "spread_deg": 0,  "pierce": 0, "radius": 1.6 },
    "pierce4": { "count": 1, "spread_deg": 0,  "pierce": 4 },
    "pierce2": { "count": 1, "spread_deg": 0,  "pierce": 2 },
    "pierce_spread3": { "count": 3, "spread_deg": 12, "pierce": 2 },
    "homing_double":  { "count": 2, "spread_deg": 16, "pierce": 0, "homing": 3.0 }
  },

  "input": {
    "move_up":     ["KeyW"],
    "move_down":   ["KeyS"],
    "move_left":   ["KeyA"],
    "move_right":  ["KeyD"],
    "move_skill":  ["Space"],
    "melee":       ["KeyE"],
    "guard":       ["ShiftLeft", "ShiftRight"],
    "special":     ["KeyR"],
    "lob":         ["KeyF", "ControlRight"],
    "item_1":      ["Digit1", "Numpad1"],
    "item_2":      ["Digit2", "Numpad2"],
    "item_3":      ["Digit3", "Numpad3"],
    "tool_brush":  ["KeyQ"],
    "map":         ["Tab"],
    "quit":        ["Escape"],
    "restart":     ["KeyR"],
    "mute":        ["KeyM"],
    "debug_bond":  ["KeyB"],
    "debug_hitbox":[],
    "debug_clear": ["KeyK"]
  },

  "pad": {
    "deadzone": 0.35,
    "buttons": { "move_skill": 0, "lob": 1, "melee": 2, "item_1": 3, "special": 5, "guard": 4, "map": 8, "quit": 9 }
  },

  "sound": {
    "volume": 0.15,
    "levels": {
      "shoot": 3.25, "brush": 3.34, "hit": 1.85, "pop": 1.19, "rub": 0.9, "peel": 0.32, "squish": 0.29, "wade": 0.89,
      "uiMove": 1.43, "uiSelect": 1.68, "uiBack": 2.23, "uiError": 2.4, "clippy": 1.28, "item": 1.75, "good": 1.3, "door": 0.96,
      "evolve": 1.34, "shout": 2.21, "homing": 1.83, "boing": 0.88, "flame": 0.9, "slide": 0.7, "swing": 0.66, "lob": 0.74,
      "splurt": 0.81, "paintLand": 0.76, "lobLand": 2.7, "fuse": 2.4, "aim": 1.8, "heart": 1.1, "warning": 2.08, "hurt": 2.45, "ouch": 0.81,
      "snipe": 0.71, "roar": 1.34, "bossPhase": 1.78, "bossGone": 1.65, "phaseShift": 0.67, "bossBoom": 0.59, "slimeHit": 0.6, "rubber": 0.85, "dono": 0.77, "tv": 1.17, "wheel": 2.26, "slimeDie": 1.13,
      "bossVoice": 1.02, "bossFan": 0.59, "bossRing": 0.85, "bossBounce": 1.85, "bossCharge": 1.19, "bossRush": 0.91, "bossSlam": 0.77, "bossClaw": 0.92,
      "bossSummon": 0.61, "bossCloud": 0.92, "bossBurst": 0.62, "bossGather": 1.78, "bossRewind": 1.04, "bossLeaf": 0.38, "bossLog": 0.7, "bossLogHop": 0.6, "bossGust": 0.7, "bossWind": 0.7,
      "bossSpanner": 0.75, "bossGear": 0.75, "bossLetter": 0.7, "bossMaple": 0.7, "bossTwig": 0.75, "bossGold": 0.65, "bossTooth": 0.35, "bossGearRush": 0.85, "bossStep": 0.35, "bossWall": 0.7, "bossRaise": 0.6, "summonRobot": 0.75, "summonCroc": 0.85, "blast": 0.95, "doorBell": 0.6
    }
  },
  "bgm": {
    "volume": 0.35, "voice_duck": 0.4, "fade_time": 0.6,
    "gain": {"aspirant": 0.997, "battle_slime": 1.093, "casino": 1.043, "ctrlz": 0.963, "deadline_end": 0.909, "deadline_time": 0.941, "goblin": 0.963, "hidden13": 0.909, "isekai": 1.068, "logoff": 0.997, "logon": 0.974, "mak_hae": 0.898, "managers": 1.212, "manja_cafe": 1.105, "memory": 0.898, "next_episode": 0.963, "noisy": 0.952, "prologue": 0.974, "sketchup": 1.093, "ttaekkunasi": 1.105, "two_am": 0.997, "unssitbap": 0.952, "yanggu": 1.068},
    "intro": "logon", "lesson": "aspirant", "practice": "prologue", "roulette": "casino", "over": "manja_cafe", "clear": "logoff", "boss": "managers",
    "stages": ["goblin", "sketchup", "ctrlz", "battle_slime", "next_episode", "two_am", "deadline_time"]
  },
  "voice": {
    "volume": 0.8,
    "clips": {
      "hurt":        { "files": ["hurt_a"], "priority": 8 },
      "hurt_again":  { "files": ["boss_angry"], "priority": 8.5 },
      "dead":        { "files": ["dead_quit"], "priority": 9 },
      "room_clear":  { "files": ["clear_hard", "clear_tired"], "cooldown": 6, "chance": 0.6, "priority": 2 },
      "floor_clear": { "files": ["floor_clear"], "priority": 8 },
      "boss":        { "files": ["boss_angry"], "priority": 7 },
      "shout":       { "files": ["shout_uah"], "priority": 5 },
      "guard":       { "files": ["guard_mask"], "cooldown": 8, "priority": 1 },
      "guard_slip":  { "files": ["guard_slip"], "priority": 2 },
      "pause":       { "files": ["pause_rest"], "priority": 9 },
      "slow":        { "files": ["slow_sleep", "slow_tired"], "in_order": true, "priority": 6 },
      "tool_pen":    { "files": ["tool_pen"], "cooldown": 1, "priority": 3 },
      "tool_eraser": { "files": ["tool_eraser"], "cooldown": 0, "priority": 3 },
      "tool_brush":  { "files": ["tool_brush"], "cooldown": 1, "priority": 3 },
      "stage_1":     { "files": ["stage_1"], "priority": 7 },
      "stage_2":     { "files": ["stage_2"], "priority": 7 },
      "stage_3":     { "files": ["stage_3"], "priority": 7 },
      "dono":        { "files": ["dono_thanks"], "cooldown": 4, "priority": 4 },
      "roulette_spin": { "files": ["roulette_spin"], "priority": 4 },
      "roulette_bad":  { "files": ["roulette_bad"], "priority": 6 },
      "end_bye":     { "files": ["end_bye"], "priority": 9 },
      "vape":        { "files": ["vape"], "priority": 8.8 },
      "low_hp":      { "files": ["clear_tired"], "cooldown": 20, "priority": 5 },
      "idle_rest":   { "files": ["idle_rest"], "priority": 1 },
      "idle_busy":   { "files": ["idle_busy"], "priority": 1 }
    },
    "idle_every": [30, 60],
    "hurt_combo_time": 8
  }
};
