// 작업실: 영구 강화. costs[레벨] 기록 조각으로 산다. 효과는 레벨 × per_level.
//   shop_discount: 상점 가격 비율 할인 / start_bits: 원정 시작 골드
var GAME_DATA = GAME_DATA || {};
GAME_DATA.hub = {
  "upgrades": [
    { "id": "shop_discount", "name": "단골 할인",   "desc": "상점 가격 10% 할인",  "per_level": 0.1, "costs": [8, 20] },
    { "id": "start_bits",    "name": "비상금",      "desc": "시작 골드 +5",     "per_level": 5,   "costs": [6, 15] }
  ]
};
