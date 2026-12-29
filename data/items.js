// 아이템. type: passive(주우면 바로) / consumable(주우면 바로 쓰고 사라진다). tags는 작업 스타일 조건에 쓰인다(config.tags).
// effects: stat(attack · fire_rate · speed · range 배율. fire_rate는 보너스 탄: 1.125면 0.125씩 쌓여 8번 쏠 때마다 덤으로 한 번 더 나간다) / heal(amount 또는 "full") / invuln(무적 시간 +초)
//   pierce(관통 +n) / bond(몰입 증가 배율) / melee(외침 피해 배율) / move_cd(대시 대기 배율) / clippy_need(필살기에 드는 클리피 배율)
//   bits(골드를 바로 받음) / buff(duration초 동안 stat 배율) / headband(대시 기믹, 나중에 주운 것이 이긴다)
var GAME_DATA = GAME_DATA || {};
GAME_DATA.items = [
  {"id": "fox_headband", "name": "여우 귀 머리띠", "type": "passive", "tags": ["broadcast", "bond"], "desc": "방송 필수. 몰입 +10%. 대시하면 뒤로 여우불 3발", "color": "#e2623a", "effects": [{"type": "bond", "mult": 1.1}, {"type": "headband", "gimmick": "fox"}]},
  {"id": "cat_headband", "name": "고양이 귀 머리띠", "type": "passive", "tags": ["broadcast"], "desc": "냥. 이동 +5%. 대시를 곧바로 한 번 더 쓸 수 있다", "color": "#4f4c5c", "effects": [{"type": "stat", "stat": "speed", "mult": 1.05}, {"type": "headband", "gimmick": "cat"}]},
  {"id": "rabbit_headband", "name": "토끼 귀 머리띠", "type": "passive", "tags": ["broadcast", "purify"], "desc": "깡충. 대시가 높이 뛰기로 바뀌고 착지할 때 주변을 친다", "color": "#f29bb5", "effects": [{"type": "invuln", "add": 0.05}, {"type": "headband", "gimmick": "rabbit"}]},
  {"id": "bolt_ear_headband", "name": "번개 귀 머리띠", "type": "passive", "tags": ["broadcast", "thunder"], "desc": "한쪽 귀만 달렸다. 20번 클릭마다 한 발 더. 대시가 번개 순간이동, 지나간 줄에 피해", "color": "#f6cf45", "effects": [{"type": "stat", "stat": "fire_rate", "mult": 1.05}, {"type": "headband", "gimmick": "bolt"}]},
  {"id": "e_cigarette", "name": "전자담배", "type": "passive", "tags": ["damaged"], "desc": "한 모금 쉬고 집중. 8번 클릭마다 한 발 더, 대신 이동 -10%", "color": "#94a3b8", "effects": [{"type": "stat", "stat": "fire_rate", "mult": 1.125}, {"type": "stat", "stat": "speed", "mult": 0.9}]},
  {"id": "pen_tablet", "name": "판 타블렛", "type": "passive", "tags": ["gear"], "desc": "손에 익은 판 타블렛. 펜 피해 +10%", "color": "#334155", "effects": [{"type": "stat", "stat": "attack", "mult": 1.1}]},
  {"id": "pen_display", "name": "액정 타블렛", "type": "passive", "tags": ["gear", "machine"], "desc": "화면에 바로 그린다. 펜 피해 +7.5%, 사거리 +10%", "color": "#1e293b", "effects": [{"type": "stat", "stat": "attack", "mult": 1.075}, {"type": "stat", "stat": "range", "mult": 1.1}]},
  {"id": "herman_miller", "name": "허먼밀러 의자", "type": "passive", "tags": ["gear"], "desc": "허리가 산다. 닳은 하트 2칸 회복", "color": "#111827", "effects": [{"type": "heal", "amount": 2}]},
  {"id": "stream_mic", "name": "방송용 마이크", "type": "passive", "tags": ["broadcast"], "desc": "외치면서 휘두른다. 말풍선 피해 +20%", "color": "#52525b", "effects": [{"type": "melee", "mult": 1.2}]},
  {"id": "webcam", "name": "웹캠", "type": "passive", "tags": ["broadcast", "machine"], "desc": "다 보고 있다. 사거리 +12.5%", "color": "#0f172a", "effects": [{"type": "stat", "stat": "range", "mult": 1.125}]},
  {"id": "ring_light", "name": "링 라이트", "type": "passive", "tags": ["broadcast", "light"], "desc": "눈부신 조명. 펜촉이 적 1명을 뚫고 지나감", "color": "#fef3c7", "effects": [{"type": "pierce", "add": 1}]},
  {"id": "dual_monitor", "name": "듀얼 모니터", "type": "passive", "tags": ["gear", "machine"], "desc": "레퍼런스는 옆 화면에. 13번 클릭마다 한 발 더, 사거리 +5%", "color": "#475569", "effects": [{"type": "stat", "stat": "fire_rate", "mult": 1.077}, {"type": "stat", "stat": "range", "mult": 1.05}]},
  {"id": "mech_keyboard", "name": "기계식 키보드", "type": "passive", "tags": ["gear", "machine"], "desc": "단축키가 빨라진다. 대시 대기 -15%", "color": "#e5e7eb", "effects": [{"type": "move_cd", "mult": 0.85}]},
  {"id": "left_hand_device", "name": "왼손 디바이스", "type": "passive", "tags": ["gear"], "desc": "단축키 패드. 필살기에 드는 클리피 -12.5%", "color": "#a78bfa", "effects": [{"type": "clippy_need", "mult": 0.875}]},
  {"id": "wrist_guard", "name": "손목 보호대", "type": "passive", "tags": ["gear", "purify"], "desc": "손목이 버틴다. 닳은 하트 1칸 회복, 맞은 뒤 무적 +0.15초", "color": "#d6d3d1", "effects": [{"type": "heal", "amount": 1}, {"type": "invuln", "add": 0.15}]},
  {"id": "nc_headphones", "name": "노이즈 캔슬링 헤드폰", "type": "passive", "tags": ["gear", "bond"], "desc": "잡음 차단, 몰입. 몰입 게이지 +15%", "color": "#1f2937", "effects": [{"type": "bond", "mult": 1.15}]},
  {"id": "iced_americano", "name": "아이스 아메리카노", "type": "consumable", "tags": ["caffeine"], "desc": "수혈. 주우면 8초 동안 이동 +15%", "color": "#7c2d12", "effects": [{"type": "buff", "stat": "speed", "mult": 1.15, "duration": 8}]},
  {"id": "energy_drink", "name": "에너지 드링크", "type": "passive", "tags": ["caffeine", "damaged"], "desc": "날개를 달았다. 이동 속도 +50%", "color": "#22c55e", "effects": [{"type": "stat", "stat": "speed", "mult": 1.5}]},
  {"id": "donation_alert", "name": "후원 알림", "type": "passive", "tags": ["broadcast"], "desc": "띠링! 원고료 +10", "color": "#facc15", "effects": [{"type": "bits", "amount": 10}]},
  {"id": "stream_deck", "name": "방송 버튼 패드", "type": "passive", "tags": ["broadcast", "machine"], "desc": "장면 전환 한 번에. 대시 대기 -10%, 필살기에 드는 클리피 -10%", "color": "#0ea5e9", "effects": [{"type": "move_cd", "mult": 0.9}, {"type": "clippy_need", "mult": 0.9}]},
  {"id": "reference_book", "name": "레퍼런스 북", "type": "passive", "tags": ["curiosity"], "desc": "자료가 다 있다. 펜 피해 +5%, 사거리 +5%", "color": "#b45309", "effects": [{"type": "stat", "stat": "attack", "mult": 1.05}, {"type": "stat", "stat": "range", "mult": 1.05}]}
];
// 아이템 도트 아이콘 시트(tools/make_item_icons.py가 만든다). order 순서로 가로 cols칸, 한 칸 cell px, 게임에서는 size 크기(화면 2배라 1:1)
GAME_DATA.item_icons = { "sheet": "assets/sprites/items.png?v=6", "cell": 32, "size": 16, "cols": 8,
  "order": ["fox_headband", "e_cigarette", "pen_tablet", "pen_display", "herman_miller", "stream_mic", "webcam", "ring_light",
    "dual_monitor", "mech_keyboard", "left_hand_device", "wrist_guard", "nc_headphones", "iced_americano", "energy_drink", "donation_alert",
    "stream_deck", "reference_book", "cat_headband", "rabbit_headband", "bolt_ear_headband", "coin", "clippy", "mouse", "dinner"] };
