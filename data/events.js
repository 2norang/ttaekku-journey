// 이벤트 방. 방 가운데 물건에 닿으면 선택지 창이 열린다.
// cost: 고를 때 내는 것 (bits / keys / hp). 모자라면 고를 수 없다.
// outcomes: w(가중치)로 하나를 뽑는다. give: bits / heal / keys / item(true) / fragments(기록 조각, 런이 끝나면 저장)
//   / flag(파트너 해금 표시, 런이 끝나면 저장).
// worlds: 이 월드에서만 나옴. once_flag: 그 표시를 얻기 전까지 그 월드의 첫 이벤트 방에 먼저 나옴.
// always: 그 월드의 이벤트 방에는 늘 이것이 나옴(기록 융합로). give.fuse: 지금 형태와 지난 형태를 융합.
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
  },
  {
    "id": "oasis", "name": "모래 속 오아시스", "color": "#22c55e", "worlds": [1], "once_flag": "oasis",
    "text": "모래 한가운데 작은 샘이 있습니다. 옆에서 화분 하나가 시든 잎을 늘어뜨리고, 아이 하나가 물통을 흔들고 있습니다.",
    "options": [
      { "label": "물을 나눠 준다", "cost": {},
        "outcomes": [ { "w": 1, "text": "화분이 일어나 걷기 시작합니다. 보라와 모스가 캐시 섬으로 가겠다고 합니다. (파트너 해금)", "give": { "flag": "oasis", "heal": 1 } } ] },
      { "label": "그냥 간다", "cost": {}, "outcomes": [ { "w": 1, "text": "", "give": {} } ] }
    ]
  },
  {
    "id": "mirror_lake", "name": "거울 호수", "color": "#c7d2fe", "worlds": [2], "once_flag": "mirror_lake",
    "text": "물에 비친 그림자 속에 구름 풍선을 안은 아이가 갇혀 있습니다. 손을 넣으면 차가운 물이 손목을 물어뜯습니다.",
    "options": [
      { "label": "손을 내민다 (체력 1)", "cost": { "hp": 1 },
        "outcomes": [ { "w": 1, "text": "하루와 퍼프가 거울 밖으로 나왔습니다. 캐시 섬에서 다시 만나기로 합니다. (파트너 해금)", "give": { "flag": "mirror_lake" } } ] },
      { "label": "그냥 간다", "cost": {}, "outcomes": [ { "w": 1, "text": "", "give": {} } ] }
    ]
  },
  {
    "id": "fusion_forge", "name": "기록 융합로", "color": "#f97316", "worlds": [6], "always": true,
    "text": "녹은 기록이 흐르는 화로입니다. 지금 형태와 이번 런의 지난 형태를 하나로 녹여 붙일 수 있습니다.",
    "options": [
      { "label": "융합한다 (체력 1)", "cost": { "hp": 1 },
        "outcomes": [ { "w": 1, "text": "두 기록이 하나로 굳었습니다. 능력치는 둘 중 높은 쪽, 기본 공격은 지난 형태의 것을 씁니다.", "give": { "fuse": true } } ] },
      { "label": "그냥 간다", "cost": {}, "outcomes": [ { "w": 1, "text": "", "give": {} } ] }
    ]
  }
];
