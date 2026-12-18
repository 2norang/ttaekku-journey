// 파트너 몬스터의 형태(진화형). 5단계: 8계열 35형태 (지크 · 프로스 6형태씩, 나머지 6계열은 정규 루트만).
// reflect: 근접 공격이 부채꼴 안의 적 탄을 되돌려 보낸다(미러클로 계열).
// sync: 동기화 합체 형태(6단계). 루트에 없고, 정점형에서 짝 파트너의 유대 아이템 2개를 모두 가지고 Q를 쓰면 8초 동안 된다.
// 모든 형태가 원거리(방향키) · 근접(Shift) · 간접(F, 곡사)을 함께 쓴다. attacks: 세 공격의 기술 이름(도감 · HUD에 보임). move_skill(Space): dash(돌진, 닿은 적에게 피해) / fly(날기, 지상 적과 탄을 넘어감).
// sprite 파일이 없으면 플레이스홀더(속성 색 테두리 원 + 단계 숫자)를 그린다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.monsters = [
  {
    "id": "zik", "name": "신인 땍꾸", "stage": 1, "attribute": "guard", "element": "fire",
    "attacks": { "shot": "펜촉 콕", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 100, "attack": 100, "fire_rate": 100, "range": 100 },
    "shot": "single",
    "special": { "name": "big_flame", "cooldown": 8 },
    "sprite": "assets/sprites/zik.png", "size": 32, "color": "#b4532a"
  },
  {
    "id": "flareback", "name": "연재 땍꾸", "stage": 2, "attribute": "guard", "element": "fire",
    "attacks": { "shot": "펜촉 두 줄", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "move_skill": "fly",
    "stats": { "hp": 3, "speed": 105, "attack": 140, "fire_rate": 110, "range": 110 },
    "shot": "double",
    "special": { "name": "flame_ring", "cooldown": 12 },
    "sprite": "assets/sprites/flareback.png", "size": 32, "color": "#c2410c"
  },
  {
    "id": "volcano", "name": "깔끔 펜선", "stage": 3, "attribute": "guard", "element": "earth",
    "attacks": { "shot": "깔끔한 펜선", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "펜선이 적을 꿰뚫는다(관통 2)",
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 100, "attack": 180, "fire_rate": 105, "range": 120 },
    "shot": "pierce2",
    "special": { "name": "meteor", "cooldown": 14 },
    "sprite": "assets/sprites/volcano.png", "size": 48, "color": "#9a3412"
  },
  {
    "id": "corona_drake", "name": "펜선 장인", "stage": 4, "attribute": "guard", "element": "light",
    "attacks": { "shot": "장인의 펜선", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "세 갈래 펜선이 적을 꿰뚫는다(관통 · 3줄)",
    "move_skill": "fly",
    "stats": { "hp": 3, "speed": 110, "attack": 230, "fire_rate": 115, "range": 130 },
    "shot": "pierce_spread3",
    "special": { "name": "solar_burst", "cooldown": 15 },
    "sprite": "assets/sprites/corona_drake.png", "size": 48, "color": "#ea580c"
  },
  {
    "id": "bluefuse", "name": "디지털 브러시", "stage": 3, "attribute": "logic", "element": "thunder",
    "attacks": { "shot": "브러시 탄", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "브러시 탄이 적을 따라간다(유도 2발)",
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 110, "attack": 170, "fire_rate": 100, "range": 140 },
    "shot": "homing_double",
    "special": { "name": "blue_cannon", "cooldown": 12 },
    "sprite": "assets/sprites/bluefuse.png", "size": 48, "color": "#1e3a8a"
  },
  {
    "id": "thermal_run", "name": "거친 붓 · 각성 작가", "stage": 3, "attribute": "corrupt", "element": "fire",
    "attacks": { "shot": "거친 붓질", "melee": "외침 말풍선", "lob": "페인트통 던지기" },
    "style": "커피 각성! 붓질이 넓게 퍼진다(범위 5줄)",
    "move_skill": "dash",
    "stats": { "hp": 3, "speed": 105, "attack": 200, "fire_rate": 120, "range": 110 },
    "shot": "spread5",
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
  },
  {
    "id": "poldi", "name": "폴디", "stage": 1, "attribute": "logic", "element": "wind",
    "attacks": {"shot": "종이 날개", "melee": "접은 부리", "lob": "종이 뭉치"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 115, "attack": 85, "fire_rate": 110, "range": 90},
    "shot": "spread3",
    "special": {"name": "paper_storm", "cooldown": 8},
    "sprite": "assets/sprites/poldi.png", "size": 32, "color": "#e5e7eb"
  },
  {
    "id": "wingscroll", "name": "윙스크롤", "stage": 2, "attribute": "logic", "element": "wind",
    "attacks": {"shot": "두루마리 날개", "melee": "말린 꼬리", "lob": "먹물 방울"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 120, "attack": 115, "fire_rate": 120, "range": 95},
    "shot": "spread5",
    "special": {"name": "scroll_gale", "cooldown": 11},
    "sprite": "assets/sprites/wingscroll.png", "size": 32, "color": "#fde68a"
  },
  {
    "id": "tempesta", "name": "템페스타", "stage": 3, "attribute": "logic", "element": "thunder",
    "attacks": {"shot": "폭풍 깃", "melee": "번개 부리", "lob": "천둥 구름"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 130, "attack": 150, "fire_rate": 125, "range": 100},
    "shot": "spread5",
    "special": {"name": "tempest", "cooldown": 12},
    "sprite": "assets/sprites/tempesta.png", "size": 48, "color": "#a5b4fc"
  },
  {
    "id": "sky_arc", "name": "스카이아크", "stage": 4, "attribute": "logic", "element": "wind",
    "attacks": {"shot": "하늘 활", "melee": "궤도 베기", "lob": "창공 낙하"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 140, "attack": 190, "fire_rate": 135, "range": 110},
    "shot": "pierce_spread3",
    "special": {"name": "sky_arc_rain", "cooldown": 13},
    "sprite": "assets/sprites/sky_arc.png", "size": 48, "color": "#bae6fd"
  },
  {
    "id": "jit", "name": "지트", "stage": 1, "attribute": "logic", "element": "thunder",
    "attacks": {"shot": "유도 전기탄", "melee": "찌릿 촉수", "lob": "정전기 공"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 90, "attack": 95, "fire_rate": 90, "range": 120},
    "shot": "homing",
    "special": {"name": "static_field", "cooldown": 8},
    "sprite": "assets/sprites/jit.png", "size": 32, "color": "#fde047"
  },
  {
    "id": "boltjel", "name": "볼트젤", "stage": 2, "attribute": "logic", "element": "thunder",
    "attacks": {"shot": "볼트 구슬", "melee": "감전 촉수", "lob": "전류 덩어리"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 95, "attack": 130, "fire_rate": 100, "range": 125},
    "shot": "homing_double",
    "special": {"name": "bolt_web", "cooldown": 11},
    "sprite": "assets/sprites/boltjel.png", "size": 32, "color": "#facc15"
  },
  {
    "id": "teslabell", "name": "테슬라벨", "stage": 3, "attribute": "logic", "element": "thunder",
    "attacks": {"shot": "테슬라 구슬", "melee": "코일 채찍", "lob": "고압 종"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 100, "attack": 165, "fire_rate": 105, "range": 135},
    "shot": "homing_double",
    "special": {"name": "tesla_ring", "cooldown": 12},
    "sprite": "assets/sprites/teslabell.png", "size": 48, "color": "#eab308"
  },
  {
    "id": "storm_queen", "name": "스톰퀸", "stage": 4, "attribute": "corrupt", "element": "thunder",
    "attacks": {"shot": "폭풍 구슬", "melee": "왕관 번개", "lob": "낙뢰"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 105, "attack": 200, "fire_rate": 115, "range": 140},
    "shot": "homing_spread3",
    "special": {"name": "thunder_crown", "cooldown": 13},
    "sprite": "assets/sprites/storm_queen.png", "size": 48, "color": "#ca8a04"
  },
  {
    "id": "moss", "name": "모스", "stage": 1, "attribute": "guard", "element": "wood",
    "attacks": {"shot": "덩굴 채찍", "melee": "화분 박치기", "lob": "씨앗 폭탄"},
    "move_skill": "dash",
    "stats": {"hp": 4, "speed": 95, "attack": 80, "fire_rate": 100, "range": 80},
    "shot": "vine",
    "special": {"name": "seed_burst", "cooldown": 8},
    "sprite": "assets/sprites/moss.png", "size": 32, "color": "#65a30d"
  },
  {
    "id": "vinekeeper", "name": "바인키퍼", "stage": 2, "attribute": "guard", "element": "wood",
    "attacks": {"shot": "가시 덩굴", "melee": "뿌리 감기", "lob": "도토리 폭탄"},
    "move_skill": "dash",
    "stats": {"hp": 4, "speed": 95, "attack": 110, "fire_rate": 105, "range": 85},
    "shot": "vine",
    "special": {"name": "thorn_ring", "cooldown": 11},
    "sprite": "assets/sprites/vinekeeper.png", "size": 32, "color": "#4d7c0f"
  },
  {
    "id": "bloomguard", "name": "블룸가드", "stage": 3, "attribute": "guard", "element": "wood",
    "attacks": {"shot": "꽃잎 채찍", "melee": "꽃방패 밀기", "lob": "꽃가루 폭탄"},
    "move_skill": "dash",
    "stats": {"hp": 5, "speed": 95, "attack": 140, "fire_rate": 110, "range": 90},
    "shot": "vine_wide",
    "special": {"name": "petal_storm", "cooldown": 12},
    "sprite": "assets/sprites/bloomguard.png", "size": 48, "color": "#f472b6"
  },
  {
    "id": "grovheart", "name": "그로브하트", "stage": 4, "attribute": "guard", "element": "earth",
    "attacks": {"shot": "숲의 채찍", "melee": "고목 내려치기", "lob": "거목 열매"},
    "move_skill": "dash",
    "stats": {"hp": 5, "speed": 100, "attack": 175, "fire_rate": 115, "range": 95},
    "shot": "vine_wide",
    "special": {"name": "grove_quake", "cooldown": 13},
    "sprite": "assets/sprites/grovheart.png", "size": 48, "color": "#166534"
  },
  {
    "id": "drop", "name": "드롭", "stage": 1, "attribute": "guard", "element": "water",
    "attacks": {"shot": "물결탄", "melee": "등딱지 밀치기", "lob": "물풍선"},
    "move_skill": "dash",
    "stats": {"hp": 4, "speed": 85, "attack": 110, "fire_rate": 80, "range": 90},
    "shot": "wave",
    "special": {"name": "tide_burst", "cooldown": 8},
    "sprite": "assets/sprites/drop.png", "size": 32, "color": "#38bdf8"
  },
  {
    "id": "tideshell", "name": "타이드셸", "stage": 2, "attribute": "guard", "element": "water",
    "attacks": {"shot": "조수탄", "melee": "등딱지 회전", "lob": "파도 덩이"},
    "move_skill": "dash",
    "stats": {"hp": 4, "speed": 88, "attack": 145, "fire_rate": 85, "range": 95},
    "shot": "wave",
    "special": {"name": "tide_ring", "cooldown": 11},
    "sprite": "assets/sprites/tideshell.png", "size": 32, "color": "#0ea5e9"
  },
  {
    "id": "coralfort", "name": "코랄포트", "stage": 3, "attribute": "guard", "element": "earth",
    "attacks": {"shot": "산호 포탄", "melee": "요새 박치기", "lob": "산호 덩이"},
    "move_skill": "dash",
    "stats": {"hp": 5, "speed": 85, "attack": 185, "fire_rate": 85, "range": 100},
    "shot": "wave_double",
    "special": {"name": "coral_barrage", "cooldown": 12},
    "sprite": "assets/sprites/coralfort.png", "size": 48, "color": "#fb7185"
  },
  {
    "id": "leviashell", "name": "리바이어셸", "stage": 4, "attribute": "guard", "element": "water",
    "attacks": {"shot": "해일탄", "melee": "심해 박치기", "lob": "소용돌이"},
    "move_skill": "dash",
    "stats": {"hp": 5, "speed": 92, "attack": 225, "fire_rate": 90, "range": 105},
    "shot": "wave_double",
    "special": {"name": "maelstrom", "cooldown": 13},
    "sprite": "assets/sprites/leviashell.png", "size": 48, "color": "#1d4ed8"
  },
  {
    "id": "puff", "name": "퍼프", "stage": 1, "attribute": "mixed", "element": "light",
    "attacks": {"shot": "공기탄", "melee": "풍선 튕기기", "lob": "솜구름"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 100, "attack": 90, "fire_rate": 105, "range": 100},
    "shot": "charge",
    "special": {"name": "sun_puff", "cooldown": 8},
    "sprite": "assets/sprites/puff.png", "size": 32, "color": "#f8fafc"
  },
  {
    "id": "airbell", "name": "에어벨", "stage": 2, "attribute": "mixed", "element": "light",
    "attacks": {"shot": "종소리 공기탄", "melee": "바람 종 치기", "lob": "햇살 구름"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 105, "attack": 125, "fire_rate": 110, "range": 105},
    "shot": "charge",
    "special": {"name": "bell_ring", "cooldown": 11},
    "sprite": "assets/sprites/airbell.png", "size": 32, "color": "#fef9c3"
  },
  {
    "id": "cloudwing", "name": "클라우드윙", "stage": 3, "attribute": "guard", "element": "wind",
    "attacks": {"shot": "구름 날개탄", "melee": "구름 날개 베기", "lob": "비구름"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 115, "attack": 160, "fire_rate": 115, "range": 110},
    "shot": "charge_double",
    "special": {"name": "cloud_burst", "cooldown": 12},
    "sprite": "assets/sprites/cloudwing.png", "size": 48, "color": "#e0f2fe"
  },
  {
    "id": "zephyrus", "name": "제피어스", "stage": 4, "attribute": "guard", "element": "wind",
    "attacks": {"shot": "서풍탄", "melee": "돌풍 베기", "lob": "하늘 폭풍"},
    "move_skill": "fly",
    "stats": {"hp": 3, "speed": 125, "attack": 200, "fire_rate": 120, "range": 120},
    "shot": "charge_double",
    "special": {"name": "zephyr_storm", "cooldown": 13},
    "sprite": "assets/sprites/zephyrus.png", "size": 48, "color": "#7dd3fc"
  },
  {
    "id": "mirror_claw", "name": "미러클로", "stage": 2, "attribute": "logic", "element": "steel",
    "attacks": {"shot": "집게 연타", "melee": "거울 집게 (탄 반사)", "lob": "거울 조각"},
    "move_skill": "dash",
    "stats": {"hp": 3, "speed": 110, "attack": 105, "fire_rate": 95, "range": 70},
    "shot": "claw",
    "special": {"name": "mirror_snap", "cooldown": 9},
    "reflect": true,
    "sprite": "assets/sprites/mirror_claw.png", "size": 32, "color": "#cbd5e1"
  },
  {
    "id": "prism_claw", "name": "프리즘클로", "stage": 3, "attribute": "guard", "element": "light",
    "attacks": {"shot": "프리즘 집게", "melee": "굴절 집게 (탄 반사)", "lob": "빛 조각"},
    "move_skill": "dash",
    "stats": {"hp": 3, "speed": 115, "attack": 150, "fire_rate": 105, "range": 75},
    "shot": "claw",
    "special": {"name": "prism_snap", "cooldown": 12},
    "reflect": true,
    "sprite": "assets/sprites/prism_claw.png", "size": 48, "color": "#e0e7ff"
  },
  {
    "id": "halo_crab", "name": "헤일로크랩", "stage": 4, "attribute": "guard", "element": "light",
    "attacks": {"shot": "후광 집게", "melee": "후광 집게 (탄 반사)", "lob": "후광 원반"},
    "move_skill": "dash",
    "stats": {"hp": 4, "speed": 120, "attack": 195, "fire_rate": 110, "range": 80},
    "shot": "claw_wide",
    "special": {"name": "halo_nova", "cooldown": 13},
    "reflect": true,
    "sprite": "assets/sprites/halo_crab.png", "size": 48, "color": "#fef3c7"
  },
  {
    "id": "solstice", "name": "솔스티스", "stage": 4, "sync": true, "attribute": "guard", "element": "light",
    "attacks": {"shot": "하지 광선", "melee": "서리불꽃 베기", "lob": "해빙 구슬"},
    "move_skill": "fly",
    "stats": {"hp": 4, "speed": 130, "attack": 240, "fire_rate": 140, "range": 130},
    "shot": "pierce_spread3",
    "special": {"name": "solar_burst", "cooldown": 6},
    "sprite": "assets/sprites/solstice.png", "size": 48, "color": "#fef3c7"
  },
  {
    "id": "thunderwing", "name": "썬더윙", "stage": 4, "sync": true, "attribute": "logic", "element": "thunder",
    "attacks": {"shot": "뇌운 날개탄", "melee": "번개 깃 베기", "lob": "뇌운 폭탄"},
    "move_skill": "fly",
    "stats": {"hp": 4, "speed": 145, "attack": 230, "fire_rate": 145, "range": 140},
    "shot": "homing_spread3",
    "special": {"name": "thunder_crown", "cooldown": 6},
    "sprite": "assets/sprites/thunderwing.png", "size": 48, "color": "#fde047"
  },
  {
    "id": "garden_shell", "name": "가든셸", "stage": 4, "sync": true, "attribute": "guard", "element": "wood",
    "attacks": {"shot": "정원 물결", "melee": "등딱지 정원 밀기", "lob": "꽃씨 해일"},
    "move_skill": "dash",
    "stats": {"hp": 6, "speed": 100, "attack": 250, "fire_rate": 110, "range": 110},
    "shot": "wave_double",
    "special": {"name": "grove_quake", "cooldown": 6},
    "sprite": "assets/sprites/garden_shell.png", "size": 48, "color": "#4ade80"
  },
  {
    "id": "halo_cloud", "name": "헤일로클라우드", "stage": 4, "sync": true, "attribute": "guard", "element": "light",
    "attacks": {"shot": "후광 충전탄", "melee": "구름 집게", "lob": "빛구름"},
    "move_skill": "fly",
    "stats": {"hp": 4, "speed": 130, "attack": 235, "fire_rate": 125, "range": 120},
    "shot": "charge_double",
    "special": {"name": "halo_nova", "cooldown": 6},
    "reflect": true,
    "sprite": "assets/sprites/halo_cloud.png", "size": 48, "color": "#fffbeb"
  }
];
