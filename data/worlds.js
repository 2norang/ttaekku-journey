// 월드와 층. 층마다 타일 색(바닥 두 색, 벽, 벽 앞면, 문), 등장 적, 층 보스.
// 3단계: 1~3층 끝은 중간 보스(녹슨 경비대장), 4층 끝은 월드 보스(크래시 크로우). 층마다 보스 체력 +25%.
// 월드 1 패킷 사막: 1~3층 지연 도마뱀 우두머리, 4층 핑 서펀트. 고유 장치 sandstorm(모래 폭풍: 주기적으로 시야가 좁아짐).
// unlock: null(처음부터) 또는 { "world_clear": 앞 월드 번호 }.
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
  }
];
