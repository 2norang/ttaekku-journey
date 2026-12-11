// 월드와 층. 층마다 타일 색(바닥 두 색, 벽, 벽 앞면, 문), 등장 적, 층 보스.
// 3단계: 1~3층 끝은 중간 보스(녹슨 경비대장), 4층 끝은 월드 보스(크래시 크로우). 층마다 보스 체력 +25%.
// 월드 1 패킷 사막: 1~3층 지연 도마뱀 우두머리, 4층 핑 서펀트. 고유 장치 sandstorm(모래 폭풍: 주기적으로 시야가 좁아짐).
// unlock: null(처음부터) 또는 { "world_clear": 앞 월드 번호 }.
// 월드 2 미러 성: 고유 장치 mirror(탄이 벽에 한 번 튕김). 월드 3 스택 탑: collapse(바닥이 꺼지고 아래층 적이 올라옴).
// ending: 이 월드를 처음 깨면 그 엔딩을 보여 준다(5단계: 스택 탑 = 노멀 엔딩, 1부 끝).
// bug_chip: 이 월드의 고유 장치. 버그 칩이 박힌 적은 체력이 늘고 붉은 테두리로 보인다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.worlds = [
  {
    "id": 0, "name": "캐시 섬", "main_attribute": "mixed", "unlock": null,
    "mid_boss": "rusty_chief", "gimmick": "bug_chip", "world_boss": "crash_crow",
    "floors": [
      { "name": "해변",
        "tiles": { "floor": ["#d6c38f", "#cdb983"], "wall": "#8a7a55", "wall_face": "#a08f66", "door": "#3a2f1e" },
        "enemies": ["rusty_guard", "lag_lizard", "noise_bat"], "boss": "rusty_chief" },
      { "name": "초원",
        "tiles": { "floor": ["#6f9e55", "#679650"], "wall": "#3f5f33", "wall_face": "#4b6f3c", "door": "#1c2a17" },
        "enemies": ["rusty_guard", "lag_lizard", "noise_bat"], "boss": "rusty_chief" },
      { "name": "숲",
        "tiles": { "floor": ["#4a6b3f", "#456439"], "wall": "#2b3d25", "wall_face": "#34492d", "door": "#121a10" },
        "enemies": ["rusty_guard", "lag_lizard", "noise_bat"], "boss": "rusty_chief" },
      { "name": "옛 서버실",
        "tiles": { "floor": ["#5b6170", "#555a68"], "wall": "#2e313a", "wall_face": "#3a3e49", "door": "#111318" },
        "enemies": ["rusty_guard", "lag_lizard", "noise_bat"], "boss": "crash_crow" }
    ]
    },
  {
    "id": 1, "name": "패킷 사막", "main_attribute": "corrupt", "unlock": { "world_clear": 0 },
    "mid_boss": "lizard_alpha", "world_boss": "ping_serpent", "gimmick": "sandstorm",
    "floors": [
      { "name": "모래 언덕",
        "tiles": { "floor": ["#e0b872", "#d8ae66"], "wall": "#9a6f34", "wall_face": "#b0823f", "door": "#3d2a12" },
        "enemies": ["lag_lizard", "sand_eel", "noise_bat"], "boss": "lizard_alpha" },
      { "name": "데이터 협곡",
        "tiles": { "floor": ["#c98f5a", "#c08552"], "wall": "#7a4a26", "wall_face": "#8f5a30", "door": "#2e1b0d" },
        "enemies": ["lag_lizard", "sand_eel", "dup_jelly"], "boss": "lizard_alpha" },
      { "name": "폭풍 지대",
        "tiles": { "floor": ["#b8a07a", "#ae9670"], "wall": "#6b5a3e", "wall_face": "#7d6a4a", "door": "#251d12" },
        "enemies": ["sand_eel", "dup_jelly", "noise_bat", "lag_lizard"], "boss": "lizard_alpha" },
      { "name": "핑 신전",
        "tiles": { "floor": ["#8a7f6a", "#827762"], "wall": "#4a4232", "wall_face": "#5a5140", "door": "#18140d" },
        "enemies": ["sand_eel", "dup_jelly", "rusty_guard", "lag_lizard"], "boss": "ping_serpent" }
    ]
  },
  {
    "id": 2, "name": "미러 성", "main_attribute": "logic", "unlock": { "world_clear": 1 },
    "mid_boss": "reflect_knight", "world_boss": "reflex_queen", "gimmick": "mirror",
    "floors": [
      { "name": "거울 회랑",
        "tiles": { "floor": ["#b9c2d6", "#b0b9ce"], "wall": "#5b6478", "wall_face": "#6d7790", "door": "#1e2230" },
        "enemies": ["mirror_sentry", "glass_soldier", "noise_bat"], "boss": "reflect_knight" },
      { "name": "그림자 정원",
        "tiles": { "floor": ["#5d5a7a", "#565371"], "wall": "#2d2a45", "wall_face": "#3a3656", "door": "#14121f" },
        "enemies": ["shade_moth", "mirror_sentry", "dup_jelly"], "boss": "reflect_knight" },
      { "name": "반사 탑",
        "tiles": { "floor": ["#9aa6c4", "#919dba"], "wall": "#4a5370", "wall_face": "#5a6585", "door": "#1a1e2c" },
        "enemies": ["glass_soldier", "shade_moth", "mirror_sentry"], "boss": "reflect_knight" },
      { "name": "왕좌의 방",
        "tiles": { "floor": ["#d8d0e8", "#cfc6e0"], "wall": "#6b5f86", "wall_face": "#7e70a0", "door": "#221c30" },
        "enemies": ["mirror_sentry", "glass_soldier", "shade_moth"], "boss": "reflex_queen" }
    ]
  },
  {
    "id": 3, "name": "스택 탑", "main_attribute": "guard", "unlock": { "world_clear": 2 }, "ending": "normal",
    "mid_boss": "stack_admins", "world_boss": "overflow", "gimmick": "collapse",
    "floors": [
      { "name": "바닥 층",
        "tiles": { "floor": ["#8c8579", "#847d71"], "wall": "#4a453d", "wall_face": "#5a544a", "door": "#1a1814" },
        "enemies": ["stack_block", "turret_shroom", "noise_bat"], "boss": "stack_admins" },
      { "name": "푸시 층",
        "tiles": { "floor": ["#7f8a96", "#77828e"], "wall": "#3f4752", "wall_face": "#4d5663", "door": "#15181c" },
        "enemies": ["stack_block", "spawner_tower", "drill_mole"], "boss": "stack_admins" },
      { "name": "팝 층",
        "tiles": { "floor": ["#8f7d9a", "#867491"], "wall": "#4a3d54", "wall_face": "#5a4b66", "door": "#18131c" },
        "enemies": ["turret_shroom", "drill_mole", "spawner_tower"], "boss": "stack_admins" },
      { "name": "오버플로 정상",
        "tiles": { "floor": ["#a0605a", "#975852"], "wall": "#542a26", "wall_face": "#66342f", "door": "#1f0e0c" },
        "enemies": ["stack_block", "spawner_tower", "turret_shroom", "drill_mole"], "boss": "overflow" }
    ]
  }
];
