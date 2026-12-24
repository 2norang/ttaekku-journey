// 작업실 상점: 영구 강화. costs[레벨] 기록 조각으로 산다. 효과는 레벨 × per_level, steps는 화면에 보일 단계별 효과.
//   shop_discount: 소재장터 가격 비율 할인 / start_bits: 원정 시작 골드 / steady: 내 탄이 가까운 적 쪽으로 휘는 세기(라디안/초)
var GAME_DATA = GAME_DATA || {};
GAME_DATA.hub = {
  "upgrades": [
    { "id": "shop_discount", "name": "소재장터 할인", "desc": "소재장터 물건을 싸게 삽니다",      "per_level": 0.1, "costs": [8, 20, 40],  "steps": ["10%", "20%", "30%"] },
    { "id": "start_bits",    "name": "비상금",        "desc": "골드를 들고 시작합니다",          "per_level": 5,   "costs": [6, 15, 30],  "steps": ["5골드", "10골드", "15골드"] },
    { "id": "steady",        "name": "손떨림 보정",   "desc": "내 탄이 가까운 적 쪽으로 휩니다", "per_level": 0.9, "costs": [10, 25, 50], "steps": ["약하게", "보통", "강하게"] }
  ]
};
