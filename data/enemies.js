// 일반 적. 종류는 behavior 6종(charge/shooter/flyer/splitter/burrower/summoner)과 수치 조합으로만 늘린다.
// 4단계: splitter(쓰러지면 child로 나뉨) · burrower(모래 속을 다니다 튀어나와 원형탄)를 더했다.
// 땍꾸는 마감중: 원고 1화 적은 팬 캐릭터(assets/ref/fans.webp). 이름은 팬 닉네임.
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
  },
  {"id": "assembly_bot", "name": "조립 로봇", "behavior": "charge", "attribute": "logic", "element": "steel", "hp": 9, "speed": 40, "contact_damage": 0.5, "size": 32, "code_family": "machine", "sprite": "assets/sprites/assembly_bot.png", "color": "#64748b", "params": {"trigger_range": 85, "windup": 0.45, "dash_speed": 180, "dash_time": 0.4, "rest": 0.7}},
  {"id": "weld_drone", "name": "용접 드론", "behavior": "flyer", "attribute": "logic", "element": "fire", "hp": 6, "speed": 60, "contact_damage": 0.5, "size": 32, "code_family": "machine", "sprite": "assets/sprites/weld_drone.png", "color": "#f97316", "params": {"hover_height": 16, "dive_interval": 2.6, "telegraph": 0.4, "dive_speed": 165, "dive_time": 0.5}},
  {"id": "press_turret", "name": "프레스 포탑", "behavior": "shooter", "attribute": "guard", "element": "steel", "hp": 10, "speed": 10, "contact_damage": 0.5, "size": 32, "code_family": "machine", "sprite": "assets/sprites/press_turret.png", "color": "#475569", "params": {"keep_distance": 150, "fire_interval": 1.6, "count": 4, "spread_deg": 14}},
  {"id": "bolt_spawner", "name": "볼트 공급기", "behavior": "summoner", "attribute": "logic", "element": "steel", "hp": 12, "speed": 0, "contact_damage": 0.5, "size": 32, "code_family": "machine", "sprite": "assets/sprites/bolt_spawner.png", "color": "#334155", "params": {"child": "nut_mite", "interval": 3.0, "max_children": 3, "telegraph": 0.5}},
  {"id": "nut_mite", "name": "너트 진드기", "behavior": "splitter", "attribute": "logic", "element": "steel", "hp": 2, "speed": 60, "contact_damage": 0.5, "size": 32, "code_family": "machine", "size_mult": 0.5, "sprite": "assets/sprites/nut_mite.png", "color": "#94a3b8", "params": {"child": null, "split_count": 0}},
  {"id": "neon_thug", "name": "네온 건달", "behavior": "charge", "attribute": "mixed", "element": "thunder", "hp": 9, "speed": 45, "contact_damage": 0.5, "size": 32, "code_family": "noise", "sprite": "assets/sprites/neon_thug.png", "color": "#e879f9", "params": {"trigger_range": 90, "windup": 0.4, "dash_speed": 195, "dash_time": 0.35, "rest": 0.6}},
  {"id": "patch_sniper", "name": "패치 저격수", "behavior": "shooter", "attribute": "logic", "element": "light", "hp": 7, "speed": 30, "contact_damage": 0.5, "size": 32, "code_family": "noise", "sprite": "assets/sprites/patch_sniper.png", "color": "#22d3ee", "params": {"keep_distance": 160, "fire_interval": 1.4, "count": 1, "spread_deg": 0}},
  {"id": "glitch_cat", "name": "글리치 고양이", "behavior": "flyer", "attribute": "corrupt", "element": "dark", "hp": 6, "speed": 70, "contact_damage": 0.5, "size": 32, "code_family": "damaged", "sprite": "assets/sprites/glitch_cat.png", "color": "#a21caf", "params": {"hover_height": 12, "dive_interval": 2.2, "telegraph": 0.4, "dive_speed": 175, "dive_time": 0.5}},
  {"id": "hotfix_slime", "name": "핫픽스 슬라임", "behavior": "splitter", "attribute": "mixed", "element": "water", "hp": 10, "speed": 25, "contact_damage": 0.5, "size": 32, "code_family": "noise", "sprite": "assets/sprites/hotfix_slime.png", "color": "#2dd4bf", "params": {"child": "hotfix_drop", "split_count": 3}},
  {"id": "hotfix_drop", "name": "핫픽스 방울", "behavior": "splitter", "attribute": "mixed", "element": "water", "hp": 3, "speed": 45, "contact_damage": 0.5, "size": 32, "code_family": "noise", "size_mult": 0.55, "sprite": "assets/sprites/hotfix_drop.png", "color": "#5eead4", "params": {"child": null, "split_count": 0}},
  {"id": "magma_record", "name": "용암 기록", "behavior": "burrower", "attribute": "corrupt", "element": "fire", "hp": 9, "speed": 60, "contact_damage": 0.5, "size": 32, "code_family": "damaged", "sprite": "assets/sprites/magma_record.png", "color": "#dc2626", "params": {"hide_time": 1.8, "telegraph": 0.6, "up_time": 1.2, "ring_count": 10, "ring_speed": 80}},
  {"id": "fossil_beast", "name": "화석 짐승", "behavior": "charge", "attribute": "guard", "element": "earth", "hp": 14, "speed": 35, "contact_damage": 0.5, "size": 32, "code_family": "damaged", "sprite": "assets/sprites/fossil_beast.png", "color": "#a8a29e", "params": {"trigger_range": 80, "windup": 0.6, "dash_speed": 170, "dash_time": 0.45, "rest": 0.9}},
  {"id": "ash_crow", "name": "잿빛 까마귀", "behavior": "flyer", "attribute": "corrupt", "element": "fire", "hp": 7, "speed": 65, "contact_damage": 0.5, "size": 32, "code_family": "damaged", "sprite": "assets/sprites/ash_crow.png", "color": "#57534e", "params": {"hover_height": 18, "dive_interval": 2.4, "telegraph": 0.4, "dive_speed": 170, "dive_time": 0.5}},
  {"id": "ember_totem", "name": "불씨 토템", "behavior": "summoner", "attribute": "corrupt", "element": "fire", "hp": 14, "speed": 0, "contact_damage": 0.5, "size": 32, "code_family": "damaged", "sprite": "assets/sprites/ember_totem.png", "color": "#b45309", "params": {"child": "ember_mite", "interval": 2.8, "max_children": 3, "telegraph": 0.5}},
  {"id": "ember_mite", "name": "불씨 진드기", "behavior": "splitter", "attribute": "corrupt", "element": "fire", "hp": 2, "speed": 65, "contact_damage": 0.5, "size": 32, "code_family": "damaged", "size_mult": 0.5, "sprite": "assets/sprites/ember_mite.png", "color": "#fb923c", "params": {"child": null, "split_count": 0}},
  {"id": "deleted_fish", "name": "지워진 물고기", "behavior": "flyer", "attribute": "mixed", "element": "water", "hp": 8, "speed": 70, "contact_damage": 0.5, "size": 32, "code_family": "noise", "sprite": "assets/sprites/deleted_fish.png", "color": "#60a5fa", "params": {"hover_height": 10, "dive_interval": 2.0, "telegraph": 0.4, "dive_speed": 180, "dive_time": 0.5}},
  {"id": "trash_crab", "name": "휴지통 게", "behavior": "charge", "attribute": "corrupt", "element": "steel", "hp": 12, "speed": 40, "contact_damage": 0.5, "size": 32, "code_family": "damaged", "sprite": "assets/sprites/trash_crab.png", "color": "#71717a", "params": {"trigger_range": 85, "windup": 0.45, "dash_speed": 190, "dash_time": 0.4, "rest": 0.7}},
  {"id": "null_jelly", "name": "널 젤리", "behavior": "splitter", "attribute": "mixed", "element": "dark", "hp": 12, "speed": 25, "contact_damage": 0.5, "size": 32, "code_family": "noise", "sprite": "assets/sprites/null_jelly.png", "color": "#1e1b4b", "params": {"child": "dup_jelly_small", "split_count": 3}},
  {"id": "void_sentry", "name": "공허 보초", "behavior": "shooter", "attribute": "corrupt", "element": "dark", "hp": 9, "speed": 25, "contact_damage": 0.5, "size": 32, "code_family": "noise", "sprite": "assets/sprites/void_sentry.png", "color": "#312e81", "params": {"keep_distance": 130, "fire_interval": 1.5, "count": 5, "spread_deg": 12}},
  {"id": "doodle_bug", "name": "정구리", "behavior": "charge", "attribute": "mixed", "element": "wood", "hp": 4, "speed": 40, "contact_damage": 0.5, "size": 40, "code_family": "noise", "sprite": "assets/sprites/fan_jeonggury.png", "color": "#9ca3af", "params": {"trigger_range": 80, "windup": 0.55, "dash_speed": 150, "dash_time": 0.4, "rest": 0.9}},
  {"id": "blank_ghost", "name": "지니", "behavior": "flyer", "attribute": "guard", "element": "light", "hp": 3, "speed": 55, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 32, "sprite": "assets/sprites/fan_jini.png", "color": "#f8fafc", "params": {"hover_height": 14, "dive_interval": 3.0, "telegraph": 0.4, "dive_speed": 150, "dive_time": 0.5}},
  {"id": "panel_box", "name": "슈가", "behavior": "shooter", "attribute": "logic", "element": "steel", "hp": 5, "speed": 18, "contact_damage": 0.5, "size": 24, "code_family": "machine", "draw_size": 28, "sprite": "assets/sprites/fan_suga.png", "color": "#e5e7eb", "params": {"keep_distance": 120, "fire_interval": 2.0, "count": 1, "spread_deg": 0}},
  {"id": "eraser_crumb", "name": "바다", "behavior": "splitter", "attribute": "mixed", "element": "earth", "hp": 6, "speed": 30, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 32, "sprite": "assets/sprites/fan_bada.png", "color": "#f9a8d4", "params": {"child": "crumb_small", "split_count": 2}},
  {"id": "crumb_small", "name": "작은 바다", "behavior": "splitter", "attribute": "mixed", "element": "earth", "hp": 2, "speed": 45, "contact_damage": 0.5, "size": 24, "code_family": "noise", "size_mult": 0.55, "draw_size": 32, "sprite": "assets/sprites/fan_bada.png", "color": "#fbcfe8", "params": {"child": null, "split_count": 0}},
  {"id": "messy_line", "name": "리곰", "behavior": "charge", "attribute": "corrupt", "element": "wind", "hp": 6, "speed": 45, "contact_damage": 0.5, "size": 40, "code_family": "damaged", "sprite": "assets/sprites/fan_rigom.png", "color": "#6b7280", "params": {"trigger_range": 90, "windup": 0.45, "dash_speed": 175, "dash_time": 0.4, "rest": 0.8}},
  {"id": "pencil_dart", "name": "아포리아", "behavior": "shooter", "attribute": "logic", "element": "wood", "hp": 5, "speed": 28, "contact_damage": 0.5, "size": 24, "code_family": "machine", "draw_size": 32, "sprite": "assets/sprites/fan_aporia.png", "color": "#fbbf24", "params": {"keep_distance": 140, "fire_interval": 1.6, "count": 2, "spread_deg": 10}},
  {"id": "ink_blot", "name": "감자깡", "behavior": "burrower", "attribute": "corrupt", "element": "dark", "hp": 7, "speed": 55, "contact_damage": 0.5, "size": 24, "code_family": "damaged", "draw_size": 32, "sprite": "assets/sprites/fan_gamjakkang.png", "color": "#111827", "params": {"hide_time": 2.0, "telegraph": 0.7, "up_time": 1.2, "ring_count": 8, "ring_speed": 75}},
  {"id": "nib_bird", "name": "다시마", "behavior": "flyer", "attribute": "logic", "element": "steel", "hp": 5, "speed": 65, "contact_damage": 0.5, "size": 28, "code_family": "machine", "draw_size": 32, "sprite": "assets/sprites/fan_dasima.png", "color": "#334155", "params": {"hover_height": 16, "dive_interval": 2.4, "telegraph": 0.4, "dive_speed": 170, "dive_time": 0.5}},
  {"id": "smudge", "name": "월향미", "behavior": "splitter", "attribute": "corrupt", "element": "water", "hp": 8, "speed": 25, "contact_damage": 0.5, "size": 24, "code_family": "damaged", "draw_size": 28, "sprite": "assets/sprites/fan_wolhyangmi.png", "color": "#1f2937", "params": {"child": "smudge_small", "split_count": 3}},
  {"id": "smudge_small", "name": "작은 월향미", "behavior": "splitter", "attribute": "corrupt", "element": "water", "hp": 2, "speed": 42, "contact_damage": 0.5, "size": 24, "code_family": "damaged", "size_mult": 0.55, "draw_size": 28, "sprite": "assets/sprites/fan_wolhyangmi.png", "color": "#374151", "params": {"child": null, "split_count": 0}},
  {"id": "paint_drop", "name": "사슴쿤", "behavior": "splitter", "attribute": "mixed", "element": "water", "hp": 8, "speed": 30, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 32, "sprite": "assets/sprites/fan_saseumkun.png", "color": "#38bdf8", "params": {"child": "paint_small", "split_count": 3}},
  {"id": "paint_small", "name": "작은 사슴쿤", "behavior": "splitter", "attribute": "mixed", "element": "water", "hp": 2, "speed": 48, "contact_damage": 0.5, "size": 24, "code_family": "noise", "size_mult": 0.55, "draw_size": 32, "sprite": "assets/sprites/fan_saseumkun.png", "color": "#7dd3fc", "params": {"child": null, "split_count": 0}},
  {"id": "layer_ghost", "name": "비옹", "behavior": "flyer", "attribute": "guard", "element": "light", "hp": 6, "speed": 60, "contact_damage": 0.5, "size": 40, "code_family": "noise", "sprite": "assets/sprites/fan_biong.png", "color": "#c4b5fd", "params": {"hover_height": 14, "dive_interval": 2.4, "telegraph": 0.4, "dive_speed": 170, "dive_time": 0.5}},
  {"id": "bucket_turret", "name": "마브방", "behavior": "shooter", "attribute": "guard", "element": "fire", "hp": 9, "speed": 12, "contact_damage": 0.5, "size": 40, "code_family": "machine", "sprite": "assets/sprites/fan_mabeubang.png", "color": "#f97316", "params": {"keep_distance": 140, "fire_interval": 1.5, "count": 4, "spread_deg": 14}},
  {"id": "slime_blue", "name": "택사단1", "behavior": "charge", "attribute": "mixed", "element": "water", "hp": 3, "speed": 34, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 34, "sprite": "assets/sprites/slime_base.png", "color": "#93c5fd", "params": {"trigger_range": 0, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_red", "name": "목버드", "behavior": "charge", "attribute": "mixed", "element": "fire", "hp": 3, "speed": 38, "contact_damage": 0.5, "size": 24, "code_family": "noise", "sprite": "assets/sprites/fan_mokbird.png", "color": "#93c5fd", "params": {"trigger_range": 70, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_sprout", "name": "고그", "behavior": "charge", "attribute": "mixed", "element": "wood", "hp": 3, "speed": 38, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 32, "sprite": "assets/sprites/fan_gog.png", "color": "#93c5fd", "params": {"trigger_range": 70, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_bolt", "name": "가량", "behavior": "charge", "attribute": "mixed", "element": "thunder", "hp": 3, "speed": 38, "contact_damage": 0.5, "size": 24, "code_family": "noise", "sprite": "assets/sprites/fan_garyang.png", "color": "#93c5fd", "params": {"trigger_range": 70, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_mask", "name": "우앙국", "behavior": "charge", "attribute": "mixed", "element": "wind", "hp": 3, "speed": 38, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 32, "sprite": "assets/sprites/fan_wangguk.png", "color": "#93c5fd", "params": {"trigger_range": 70, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_horn", "name": "째렁", "behavior": "charge", "attribute": "mixed", "element": "fire", "hp": 3, "speed": 38, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 32, "sprite": "assets/sprites/fan_jjaereong.png", "color": "#93c5fd", "params": {"trigger_range": 70, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_halo", "name": "택사단9", "behavior": "charge", "attribute": "mixed", "element": "light", "hp": 5, "speed": 59, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 34, "sprite": "assets/sprites/slime_halo.png", "color": "#93c5fd", "params": {"trigger_range": 0, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_crown", "name": "택사단10", "behavior": "charge", "attribute": "mixed", "element": "earth", "hp": 6, "speed": 62, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 34, "sprite": "assets/sprites/slime_crown.png", "color": "#93c5fd", "params": {"trigger_range": 0, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_water", "name": "택사단2", "behavior": "charge", "attribute": "mixed", "element": "water", "hp": 3, "speed": 37, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 34, "sprite": "assets/sprites/slime_water.png", "color": "#93c5fd", "params": {"trigger_range": 0, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_fire", "name": "택사단3", "behavior": "charge", "attribute": "mixed", "element": "fire", "hp": 3, "speed": 40, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 34, "sprite": "assets/sprites/slime_fire.png", "color": "#93c5fd", "params": {"trigger_range": 0, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_leaf", "name": "택사단4", "behavior": "charge", "attribute": "mixed", "element": "wood", "hp": 4, "speed": 43, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 34, "sprite": "assets/sprites/slime_sprout.png", "color": "#93c5fd", "params": {"trigger_range": 0, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_spark", "name": "택사단5", "behavior": "charge", "attribute": "mixed", "element": "thunder", "hp": 4, "speed": 46, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 34, "sprite": "assets/sprites/slime_bolt.png", "color": "#93c5fd", "params": {"trigger_range": 0, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_pirate", "name": "택사단7", "behavior": "charge", "attribute": "mixed", "element": "dark", "hp": 5, "speed": 53, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 34, "sprite": "assets/sprites/slime_pirate.png", "color": "#93c5fd", "params": {"trigger_range": 0, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_spike", "name": "택사단8", "behavior": "charge", "attribute": "mixed", "element": "fire", "hp": 5, "speed": 56, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 34, "sprite": "assets/sprites/slime_horn.png", "color": "#93c5fd", "params": {"trigger_range": 0, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "slime_star", "name": "택사단6", "behavior": "charge", "attribute": "mixed", "element": "ice", "hp": 4, "speed": 50, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 34, "sprite": "assets/sprites/slime_ice.png", "color": "#93c5fd", "params": {"trigger_range": 0, "windup": 0.6, "dash_speed": 130, "dash_time": 0.35, "rest": 1.0}, "extra": true},
  {"id": "typo_bug", "name": "오가", "behavior": "charge", "attribute": "corrupt", "element": "thunder", "hp": 5, "speed": 55, "contact_damage": 0.5, "size": 24, "code_family": "damaged", "draw_size": 32, "sprite": "assets/sprites/fan_oga.png", "color": "#ef4444", "params": {"trigger_range": 95, "windup": 0.4, "dash_speed": 195, "dash_time": 0.35, "rest": 0.6}},
  {"id": "bubble_mob", "name": "준사랑", "behavior": "shooter", "attribute": "mixed", "element": "wind", "hp": 8, "speed": 25, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 32, "sprite": "assets/sprites/fan_junsarang.png", "color": "#ffffff", "params": {"keep_distance": 130, "fire_interval": 1.5, "count": 3, "spread_deg": 16}},
  {"id": "notif_popup", "name": "나체", "behavior": "summoner", "attribute": "logic", "element": "thunder", "hp": 12, "speed": 0, "contact_damage": 0.5, "size": 24, "code_family": "machine", "draw_size": 32, "sprite": "assets/sprites/fan_nache.png", "color": "#facc15", "params": {"child": "slime_halo", "interval": 3.0, "max_children": 3, "telegraph": 0.5}},
  {"id": "fan_kimeunhui", "name": "김은희", "behavior": "charge", "attribute": "mixed", "element": "wood", "hp": 4, "speed": 40, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 32, "sprite": "assets/sprites/fan_kimeunhui.png", "color": "#9ca3af", "params": {"trigger_range": 80, "windup": 0.55, "dash_speed": 150, "dash_time": 0.4, "rest": 0.9}},
  {"id": "fan_biber", "name": "비버", "behavior": "shooter", "attribute": "mixed", "element": "earth", "hp": 8, "speed": 25, "contact_damage": 0.5, "size": 24, "code_family": "noise", "draw_size": 32, "sprite": "assets/sprites/fan_biber.png", "color": "#ffffff", "params": {"keep_distance": 130, "fire_interval": 1.5, "count": 3, "spread_deg": 16}},
  {"id": "fan_rolurala", "name": "롤루랄라", "behavior": "flyer", "attribute": "logic", "element": "light", "hp": 5, "speed": 65, "contact_damage": 0.5, "size": 28, "code_family": "machine", "draw_size": 32, "sprite": "assets/sprites/fan_rolurala.png", "color": "#334155", "params": {"hover_height": 16, "dive_interval": 2.4, "telegraph": 0.4, "dive_speed": 170, "dive_time": 0.5}},
  {"id": "fan_quokka", "name": "황금쿼카", "behavior": "shooter", "attribute": "logic", "element": "fire", "hp": 6, "speed": 18, "contact_damage": 0.5, "size": 24, "code_family": "machine", "draw_size": 32, "sprite": "assets/sprites/fan_quokka.png", "color": "#e5e7eb", "params": {"keep_distance": 120, "fire_interval": 2.0, "count": 1, "spread_deg": 0}},
  {"id": "fan_neogulkim", "name": "너굴킴", "behavior": "charge", "attribute": "corrupt", "element": "dark", "hp": 5, "speed": 55, "contact_damage": 0.5, "size": 24, "code_family": "damaged", "draw_size": 32, "sprite": "assets/sprites/fan_neogulkim.png", "color": "#ef4444", "params": {"trigger_range": 95, "windup": 0.4, "dash_speed": 195, "dash_time": 0.35, "rest": 0.6}},
  {"id": "fan_sergeant", "name": "말년병장", "behavior": "shooter", "attribute": "logic", "element": "steel", "hp": 7, "speed": 28, "contact_damage": 0.5, "size": 24, "code_family": "machine", "draw_size": 32, "sprite": "assets/sprites/fan_sergeant.png", "color": "#fbbf24", "params": {"keep_distance": 140, "fire_interval": 1.6, "count": 2, "spread_deg": 10}},
  {"id": "fan_sh", "name": "SH", "behavior": "charge", "attribute": "corrupt", "element": "steel", "hp": 10, "speed": 32, "contact_damage": 0.5, "size": 24, "code_family": "damaged", "draw_size": 32, "sprite": "assets/sprites/fan_sh.png", "color": "#6b7280", "params": {"trigger_range": 90, "windup": 0.45, "dash_speed": 175, "dash_time": 0.4, "rest": 0.8}}
];
