// 월드와 층. 층마다 타일 색(바닥 두 색, 벽, 벽 앞면, 문), 등장 적, 층 보스.
// 3단계: 1~3층 끝은 중간 보스(녹슨 경비대장), 4층 끝은 월드 보스(크래시 크로우). 층마다 보스 체력 +25%.
// bug_chip: 이 월드의 고유 장치. 버그 칩이 박힌 적은 체력이 늘고 붉은 테두리로 보인다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.worlds = [
  {
    "id": 0, "name": "캐시 섬", "main_attribute": "mixed",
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
  }
];
