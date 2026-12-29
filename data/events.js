// 이벤트 방. 방 가운데 물건에 닿으면 선택지 창이 열린다.
// cost: 고를 때 내는 것 (bits / keys / hp). 모자라면 고를 수 없다.
// outcomes: w(가중치)로 하나를 뽑는다. give: bits(골드) / heal("half"면 최대 체력의 절반) / keys / item(true) / fragments(기록 조각, 원정이 끝나면 저장)
var GAME_DATA = GAME_DATA || {};
GAME_DATA.events = [
  {
    "id": "locked_chest", "name": "잠긴 상자", "color": "#facc15",
    "text": "낡은 자물쇠가 달린 상자입니다.",
    "options": [
      { "label": "열쇠로 열기", "cost": { "keys": 1 },
        "outcomes": [ { "w": 1, "text": "안에 물건이 들어 있습니다.", "give": { "item": true } } ] },
      { "label": "억지로 부수기 (체력 1)", "cost": { "hp": 1 },
        "outcomes": [ { "w": 1, "text": "부서진 틈으로 골드가 쏟아집니다.", "give": { "bits": 5 } } ] },
      { "label": "그냥 간다", "cost": {}, "outcomes": [ { "w": 1, "text": "", "give": {} } ] }
    ]
  },
  {
    "id": "data_spring", "name": "택모님의 사식", "color": "#38bdf8",
    "text": "택모님이 넣어 주신 따끈한 사식입니다.",
    "options": [
      { "label": "먹는다", "cost": {},
        "outcomes": [ { "w": 1, "text": "든든하게 먹고 기운이 났습니다.", "give": { "heal": "half" } } ] },
      { "label": "싸 가서 판다", "cost": {},
        "outcomes": [ { "w": 1, "text": "골드로 바꿨습니다.", "give": { "bits": 4 } } ] }
    ]
  },
  {
    "id": "lost_resident", "name": "길 잃은 주민", "color": "#a78bfa",
    "text": "\"작업실까지 가는 길을 아세요? 사례는 꼭 할게요.\"",
    "options": [
      { "label": "골드 5개와 길을 알려 준다", "cost": { "bits": 5 },
        "outcomes": [ { "w": 1, "text": "\"고마워요! 작업실에서 기록을 정리해 둘게요.\" (기록 조각 +4)", "give": { "fragments": 4 } } ] },
      { "label": "길만 알려 준다", "cost": {},
        "outcomes": [ { "w": 1, "text": "\"고마워요!\" 열쇠 하나를 건넵니다.", "give": { "keys": 1 } } ] }
    ]
  }
];
