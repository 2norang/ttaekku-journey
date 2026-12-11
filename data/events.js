// 이벤트 방. 방 가운데 물건에 닿으면 선택지 창이 열린다.
// cost: 고를 때 내는 것 (bits / keys / hp). 모자라면 고를 수 없다.
// outcomes: w(가중치)로 하나를 뽑는다. give: bits / heal / keys / item(true) / fragments(기록 조각, 런이 끝나면 저장).
var GAME_DATA = GAME_DATA || {};
GAME_DATA.events = [
  {
    "id": "old_vending", "name": "낡은 자판기", "color": "#60a5fa",
    "text": "버튼 하나만 불이 들어오는 자판기입니다.",
    "options": [
      { "label": "5비트 넣기", "cost": { "bits": 5 },
        "outcomes": [
          { "w": 1, "text": "덜컹! 무언가 떨어졌습니다.", "give": { "item": true } },
          { "w": 1, "text": "비트만 삼키고 조용합니다.", "give": {} }
        ] },
      { "label": "그냥 간다", "cost": {}, "outcomes": [ { "w": 1, "text": "", "give": {} } ] }
    ]
  },
  {
    "id": "locked_chest", "name": "잠긴 상자", "color": "#facc15",
    "text": "낡은 자물쇠가 달린 상자입니다.",
    "options": [
      { "label": "열쇠로 열기", "cost": { "keys": 1 },
        "outcomes": [ { "w": 1, "text": "안에 물건이 들어 있습니다.", "give": { "item": true } } ] },
      { "label": "억지로 부수기 (체력 1)", "cost": { "hp": 1 },
        "outcomes": [ { "w": 1, "text": "부서진 틈으로 비트가 쏟아집니다.", "give": { "bits": 8 } } ] },
      { "label": "그냥 간다", "cost": {}, "outcomes": [ { "w": 1, "text": "", "give": {} } ] }
    ]
  },
  {
    "id": "data_spring", "name": "데이터 샘", "color": "#38bdf8",
    "text": "맑은 데이터가 솟는 작은 샘입니다.",
    "options": [
      { "label": "마신다", "cost": {},
        "outcomes": [ { "w": 1, "text": "몸이 가벼워졌습니다.", "give": { "heal": 99 } } ] },
      { "label": "병에 담아 판다", "cost": {},
        "outcomes": [ { "w": 1, "text": "비트로 바꿨습니다.", "give": { "bits": 6 } } ] }
    ]
  },
  {
    "id": "lost_resident", "name": "길 잃은 주민", "color": "#a78bfa",
    "text": "\"캐시 섬까지 가는 길을 아세요? 사례는 꼭 할게요.\"",
    "options": [
      { "label": "5비트와 길을 알려 준다", "cost": { "bits": 5 },
        "outcomes": [ { "w": 1, "text": "\"고마워요! 섬에서 기록을 정리해 둘게요.\" (기록 조각 +4)", "give": { "fragments": 4 } } ] },
      { "label": "길만 알려 준다", "cost": {},
        "outcomes": [ { "w": 1, "text": "\"고마워요!\" 열쇠 하나를 건넵니다.", "give": { "keys": 1 } } ] }
    ]
  }
];
