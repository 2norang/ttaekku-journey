// 월드와 층. 층마다 타일 색(바닥 두 색, 벽, 벽 앞면, 문), 등장 적, 층 보스.
// 2단계는 월드 0 '캐시 섬'만. 층 보스는 기획서에 따로 없어 월드 보스(크래시 크로우)를 쓴다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.worlds = [
  {
    "id": 0, "name": "캐시 섬", "main_attribute": "mixed",
    "mid_boss": null, "world_boss": "crash_crow",
    "floors": [
      { "name": "해변",
        "tiles": { "floor": ["#d6c38f", "#cdb983"], "wall": "#8a7a55", "wall_face": "#a08f66", "door": "#3a2f1e" },
        "enemies": ["rusty_guard", "lag_lizard", "noise_bat"], "boss": "crash_crow" },
      { "name": "초원",
        "tiles": { "floor": ["#6f9e55", "#679650"], "wall": "#3f5f33", "wall_face": "#4b6f3c", "door": "#1c2a17" },
        "enemies": ["rusty_guard", "lag_lizard", "noise_bat"], "boss": "crash_crow" },
      { "name": "숲",
        "tiles": { "floor": ["#4a6b3f", "#456439"], "wall": "#2b3d25", "wall_face": "#34492d", "door": "#121a10" },
        "enemies": ["rusty_guard", "lag_lizard", "noise_bat"], "boss": "crash_crow" },
      { "name": "옛 서버실",
        "tiles": { "floor": ["#5b6170", "#555a68"], "wall": "#2e313a", "wall_face": "#3a3e49", "door": "#111318" },
        "enemies": ["rusty_guard", "lag_lizard", "noise_bat"], "boss": "crash_crow" }
    ]
  }
];
