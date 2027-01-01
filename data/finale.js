// 마지막 스테이지 뒤의 이야기: 방종 선언 → 큰 문 → 채팅 폭발 → 꽉 찬 화면의 택청자 전원 → 히든: 보스 7명이 한꺼번에(한 번은 반드시 지고, 택청자가 준 백업으로 풀피 부활) → 폭죽 → 울렁이며 캠 화면으로 → 마감 완료.
// ring: 화면 위(12시)부터 시계방향으로 gap초마다 한 명씩 나타난다. 택청자를 지우면 클리피 drop_clippy개는 반드시, 그와 따로 drop_chance로 drops에서 하나를 뽑는다(w = 가중치). gear는 장비 하나, boost · focus · clock은 소재장터의 한정판 펜촉 · 헤드셋 · 타이머. once는 한 판에 하나만.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.finale = {
  "bgm": { "door": "deadline_end", "crowd": "isekai", "hidden": "noisy" },
  "arena": { "w": 32, "h": 22 },
  "crowd": ["doodle_bug", "blank_ghost", "panel_box", "eraser_crumb", "messy_line", "fan_biber", "ink_blot", "smudge", "fan_rolurala", "bubble_mob", "fan_kimeunhui", "slime_sprout", "fan_quokka",
            "paint_drop", "bucket_turret", "fan_neogulkim", "layer_ghost", "pencil_dart", "slime_horn", "fan_sergeant", "nib_bird", "slime_mask", "fan_sh", "notif_popup", "typo_bug"],
  "crowd_gap": 0.12,
  "drop_clippy": 1, "drop_chance": 0.65, "drops": [{ "kind": "gear", "amount": 1, "w": 7 }, { "kind": "heart", "amount": 0.5, "w": 4 }, { "kind": "heart", "amount": 1, "w": 2 },
            { "kind": "item", "item": "iced_americano", "amount": 1, "w": 3 }, { "kind": "boost", "amount": 1, "w": 3 }, { "kind": "focus", "amount": 1, "w": 1, "once": true }, { "kind": "clock", "amount": 1, "w": 1, "once": true }],
  "bosses": ["blank_terror", "deadline_demon", "tangle_lump", "mokbird", "layer_knot", "garyang", "shaky_hand"],
  "boss_gap": 0.35, "boss_hp": 42, "boss_wait": 1.5, "boss_drops": { "heart": 1, "clippy": 2 },
  // boss_wait: 히든 보스가 기술을 쓴 뒤 쉬는 시간의 배수(클수록 덜 자주 공격한다). 일반 스테이지 보스는 그대로
  // 첫 판(ambush): rage초 뒤부터 막을 수도 피할 수도 없는 합동 공격이 이어져 체력이 닳아 쓰러진다. gap은 공격 간격(처음 → 가장 빠를 때), dmg는 한 발의 피해. 보스 체력은 floor 비율 밑으로 안 내려간다
  "ambush": { "rage": 3, "gap": [0.8, 0.3], "dmg": 0.5, "floor": 0.6 },
  // 부활 연출 길이(초). 응원 뒷절반이 다 뜰 만큼 길어야 한다
  "revive_time": 4.8,
  // 택청자 전원의 응원 말풍선: [택청자, 한마디]. cheer_gap초마다 하나씩, 앞절반은 쓰러졌을 때 · 뒷절반은 되살아날 때
  "cheer_gap": 0.28,
  "cheers": [["fan_quokka", "땍꾸님 일어나요!!"], ["fan_biber", "마감 할 수 있어요!"], ["fan_kimeunhui", "포기하지 마요 ㅠㅠ"], ["fan_rolurala", "우리가 있잖아요!"],
             ["blank_ghost", "아직 안 끝났어요!"], ["fan_sergeant", "땍꾸 화이팅!!"], ["bubble_mob", "원고 거의 다 왔어요!"], ["slime_mask", "힘내라 땍꾸!"],
             ["fan_neogulkim", "다시 가 봅시다!"], ["fan_sh", "믿고 있었다고요!"], ["doodle_bug", "여기서 지면 안 돼요!"], ["panel_box", "한 칸만 더!"], ["eraser_crumb", "눈 떠요 땍꾸님!"],
             ["messy_line", "일어난다!!"], ["pencil_dart", "가자 땍꾸!!"], ["ink_blot", "할 수 있다!"], ["nib_bird", "펜 다시 잡아요!"], ["smudge", "우리가 지켜 줄게요!"],
             ["paint_drop", "힘을 받아요!"], ["layer_ghost", "저도 응원해요!"], ["bucket_turret", "끝까지 같이 가요!"], ["slime_sprout", "땍꾸 최고!"], ["slime_horn", "본때를 보여 줘요!"],
             ["typo_bug", "이번엔 이긴다!"], ["notif_popup", "땍꾸! 땍꾸! 땍꾸!"]],
  // 마지막 캠 화면의 실시간 채팅: night_gap초마다 한 줄씩
  "night_gap": 0.8,
  "night": ["택바~", "고생하셨어요!", "굿밤", "수고하셨습니다!!", "택바택바", "푹 쉬세요 ㅎㅎ", "오늘도 재밌었어요!", "잘 자요~", "마감 축하해요!!", "내일 또 봐요!", "ㅂㅂ", "꿀잠 주무세요~", "다음 화 기다릴게요!"],
  "bye": ["택바!", "안녕", "ㅂㅂ"],
  "flood": ["방종?!", "안 돼", "가지 마요", "벌써요??", "ㄴㄴㄴㄴ", "못 보내", "2부 ㄱㄱ", "땍꾸님!!", "문 잠가", "ㅠㅠㅠㅠ"],
  "party_time": 6, "wobble_time": 2.4, "off_time": 2.6, "over_time": 9,
  "talk": {
    "cheer": [["땍꾸", "야호! 이제 끝! 다 그렸다, 마감 끝!!", { "expr": "smile" }], ["땍꾸", "이제 방종할게요??", { "expr": "smile" }]],
    "stay": [["택청자들", "이대로 보낼 수 없어!!"], ["땍꾸", "저 진짜 피곤해서 쉬어야 해요...", { "expr": "normal" }], ["택청자들", "저희 상대하시면 곱게 보내 드리죠."]],
    "rest": [["땍꾸", "알았어요, 조금만 쉬고 2부 켤게요..", { "expr": "normal" }]],
    "hidden": [["???", "누가 그 말을 믿을까?"], ["매니저들", "끝난 줄 알았지?"]],
    "scold": [["땍꾸", "아... 마감 해야 하는데... ㅜㅜ", { "expr": "normal" }], ["매니저들", "그러니까 방송을 제때제때 켜야죠! 맨날 피곤하다고 사라지니 ㅎㅎ"], ["매니저들", "다시는 우리들을 무시하지 마시죠."], ["땍꾸", "네... 죄송합니다.", { "expr": "normal" }]],
    "end": [["땍꾸", "아... 이게 무슨 날벼락이야 ㅎㅎ"], ["땍꾸", "이제 진짜 자러 가야지."], ["땍꾸", "드디어 방종이다 ㅎㅎ 다음에 봐요!! 제발~~", { "voice": "end_bye" }]],
    "backup": [["택청자들", "혹시 몰라 좀 전에 백업해 두었어요."], ["택청자들", "컨트롤 S 잊지 마세요!"], ["땍꾸", "정말 감사합니다!!", { "expr": "smile" }]]
  }
};
