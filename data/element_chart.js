// 원소 상성. 속성(수호 · 연산 · 침식) 위에 겹치는 두 번째 상성이다. 최종 배율 = 속성 배율 × 원소 배율.
// strong: 이 원소로 공격하면 강한 상대(×strong_mult). 반대로 맞으면 약하다(상대가 나를 strong에 두면 ×weak_mult).
// 빛과 어둠은 서로에게 강하다. 나머지는 한쪽으로만 강하다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.element_chart = {
  "strong_mult": 1.3,
  "weak_mult": 0.75,
  "strong": {
    "fire":    ["wood", "ice", "steel"],
    "water":   ["fire", "earth"],
    "ice":     ["wind", "water"],
    "wind":    ["earth", "wood"],
    "thunder": ["water", "steel", "wind"],
    "earth":   ["thunder", "fire"],
    "wood":    ["earth", "water"],
    "steel":   ["ice", "earth"],
    "light":   ["dark"],
    "dark":    ["light"]
  }
};
