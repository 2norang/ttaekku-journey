// 속성 상성 배율. 행 = 공격, 열 = 방어.
// 수호 → 침식 → 연산 → 수호 순으로 유리하다. 섞임은 상성을 받지 않는다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.attribute_chart = {
  "guard":   { "guard": 1.0,  "logic": 0.75, "corrupt": 1.5,  "mixed": 1.0 },
  "logic":   { "guard": 1.5,  "logic": 1.0,  "corrupt": 0.75, "mixed": 1.0 },
  "corrupt": { "guard": 0.75, "logic": 1.5,  "corrupt": 1.0,  "mixed": 1.0 },
  "mixed":   { "guard": 1.0,  "logic": 1.0,  "corrupt": 1.0,  "mixed": 1.0 }
};
