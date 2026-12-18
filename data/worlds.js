// 월드와 층. 층마다 타일 색(바닥 두 색, 벽, 벽 앞면, 문), 등장 적, 층 보스.
// 3단계: 1~3층 끝은 중간 보스(녹슨 경비대장), 4층 끝은 월드 보스(크래시 크로우). 층마다 보스 체력 +25%.
// 월드 1 패킷 사막: 1~3층 지연 도마뱀 우두머리, 4층 핑 서펀트. 고유 장치 sandstorm(모래 폭풍: 주기적으로 시야가 좁아짐).
// unlock: null(처음부터) 또는 { "world_clear": 앞 월드 번호 }.
// 월드 2 미러 성: 고유 장치 mirror(탄이 벽에 한 번 튕김). 월드 3 스택 탑: collapse(바닥이 꺼지고 아래층 적이 올라옴).
// 땍꾸는 마감중: 월드 0 = 원고 1화. 층 = 원고 스테이지(7개), 층마다 gimmick · obstacle(장애물, config obstacles)과 보스가 다르다. deadline: 마감 시계를 쓴다.
// ending: 이 월드를 처음 깨면 그 엔딩을 보여 준다(5단계: 스택 탑 = 노멀 엔딩, 1부 끝).
// 6단계: 월드 4~6은 스택 탑을 깨면 한꺼번에 열려 순서 자유. 월드 7은 { "world_clear_all": [4,5,6] }.
//   월드 7 휴지통 바다는 층마다 gimmick(지난 월드 장치)을 따로 쓴다. ending final: 트루 엔딩 조건이면 true로 바뀐다.
//   npc: 이 월드를 깨면 캐시 섬으로 이사 오는 주민.
// bug_chip: 이 월드의 고유 장치. 버그 칩이 박힌 적은 체력이 늘고 붉은 테두리로 보인다.
var GAME_DATA = GAME_DATA || {};
GAME_DATA.worlds = [
  {
    "id": 0, "name": "원고 1화", "main_attribute": "mixed", "unlock": null, "deadline": true, "item_set": "ttaekku",
    "mid_boss": "blank_terror", "gimmick": "none", "world_boss": "shaky_hand",
    "floors": [
      { "name": "콘티", "gimmick": "conti", "obstacle": "conti_wall",
        "tiles": { "floor": ["#f5f5f4", "#ecebe9"], "wall": "#a8a29e", "wall_face": "#c4bfba", "door": "#57534e" },
        "enemies": ["doodle_bug", "blank_ghost", "fan_kimeunhui", "slime_blue", "slime_blue"], "boss": "blank_terror",
        "layout": [".S.", "T1.", ".2E", ".3.", "$4.", ".5.", ".B."],
        "waves": [["doodle_bug", "slime_blue"], ["blank_ghost", "fan_kimeunhui", "slime_blue"], ["doodle_bug", "blank_ghost", "slime_blue", "slime_blue"], ["fan_kimeunhui", "slime_blue", "slime_blue"], ["doodle_bug", "blank_ghost", "slime_blue", "slime_blue"]],
        "lecture": ["콘티는 그림이 아니라 흐름이에요. 졸라맨으로 충분해요.", "컷이 크면 시간이 느려져요. 중요한 순간에 큰 컷을 쓰세요.", "스크롤을 내리는 손가락이 곧 연출이에요. 여백으로 숨을 고르게 하세요.", "한 컷에는 한 가지 정보만. 대사와 행동을 나눠 보세요."],
        "story": {"intro": [["땍꾸", "안녕하세요, 땍꾸입니다. 오늘은 원고 1화 마감 방송! 진짜 집중해서 끝냅니다.", {"fx": "live", "expr": "smile"}], ["채팅", "ㅎㅇㅎㅇ / 집중 가능? ㅋㅋ / 영도 하나 갑니다~ / 룰렛 돌려 주세요", {"fx": "live", "expr": "smile"}], ["땍꾸", "후원은 감사한데 원고부터... 어? 채팅창이 원고 쪽으로 쏟아진다—", {"fx": "suck", "expr": "angry"}], ["채팅", "어 나 왜 작아짐?? / 픽셀 됐다 ㅋㅋㅋ / 원고 안에 들어옴", {"fx": "suck", "expr": "angry"}], ["땍꾸", "시청자분들이 픽셀이 돼서 원고 위를 돌아다니네요. 하다 하다 선까지 긋고 계셔...", {"fx": "arrive", "expr": "normal"}], ["시청자 비옹", "땍꾸님, 원고에 들어간 분들은 지우면 채팅으로 돌아온답니다. 그런데… 매니저들도 같이 빨려 들어갔어요.", {"fx": "arrive", "expr": "normal"}], ["시청자 비옹", "비디피아 · 이노랑 · 차세인 · 목버드 · 주황문어 · 가량 · 너굴 매니저님이 층마다 끝 칸을 막고 있어요. 지워서 데려와 주세요!", {"fx": "arrive", "expr": "normal"}], ["땍꾸", "좋아요. 펜으로 쏘고, 붓으로 긋고, 지우개로 지웁니다. 원고는 지킵니다!", {"fx": "ready", "expr": "smile"}], ["채팅", "살살 지워 주세요 ㅋㅋ / 붓 ㄱㄱ / 마감 가즈아", {"fx": "ready", "expr": "smile"}]], "boss": [["매니저 비디피아", "(픽셀) 땍꾸님! 저도 빨려 들어왔어요… 근데 몸이 멋대로 콘티 칸을 '정리'하고 있어요!"], ["채팅", "매니저님도 픽셀 됨 ㅋㅋ / 비디피아님 크다"], ["땍꾸", "비디피아님, 조금만 참으세요. 붓으로 쓱 지우면 매니저석으로 돌아가요!"], ["채팅", "ㅋㅋㅋ 매니저 지우기 / 붓 ㄱㄱ"]]} },
      { "name": "스케치", "gimmick": "eraser", "obstacle": "scribble",
        "tiles": { "floor": ["#e7e5e4", "#dedbd9"], "wall": "#78716c", "wall_face": "#8f8984", "door": "#3f3b38" },
        "enemies": ["eraser_crumb", "messy_line", "fan_biber", "slime_water", "slime_water"], "boss": "deadline_demon",
        "layout": [".S.", ".1?", "T2.", ".3.", ".4$", ".5.", ".6.", ".B."],
        "waves": [["eraser_crumb", "slime_water"], ["messy_line", "fan_biber", "slime_water"], ["eraser_crumb", "slime_water", "slime_water"], ["messy_line", "fan_biber", "slime_water", "slime_water"], ["eraser_crumb", "messy_line", "slime_water"], ["fan_biber", "eraser_crumb", "slime_water", "slime_water"]],
        "lecture": ["얼굴보다 몸의 기울기부터. 선 하나로 동세를 먼저 잡아요.", "지우개를 덜 쓰려면 연하게, 여러 번 겹쳐 그려요.", "자료 사진은 베끼지 말고 구조만 읽어요.", "캐릭터 키를 머리 몇 개로 정해 두면 흔들리지 않아요."],
        "story": {"intro": [["땍꾸", "콘티 끝! 스케치 들어갑니다. 바닥 지우개 가루 밟으면 느려져요."], ["채팅", "비디피아님 매니저석 복귀 ㅋㅋ / 영도 또 준비 중"], ["매니저 비디피아", "(복귀) 살았다… 영상 후원은 원고 칸 안 가리게 부탁드렸습니다."]], "boss": [["매니저 이노랑", "(픽셀) 땍꾸님 스케치 언제 끝나요? 언제 끝나요? 아직 2단계인데 마감 관리가 멈추질 않아요!"], ["채팅", "이노랑님 벌써 독촉 모드 ㅋㅋㅋ / 스케치부터 마감 냄새"], ["땍꾸", "아직 스케치예요! 독촉은 지우개로 살살 지워 드릴게요."], ["채팅", "독촉 지우기 ㅋㅋ / ㄱㄱ"]]} },
      { "name": "펜선", "gimmick": "ink", "obstacle": "ink_bottle",
        "tiles": { "floor": ["#fafaf9", "#f0efed"], "wall": "#1c1917", "wall_face": "#292524", "door": "#000000" },
        "enemies": ["ink_blot", "smudge", "fan_rolurala", "slime_fire", "slime_fire"], "boss": "tangle_lump",
        "layout": [".S.", ".1E", "$2.", ".3?", "T4.", ".5.", ".6.", ".7.", ".B."],
        "waves": [["ink_blot", "slime_fire"], ["smudge", "slime_fire"], ["fan_rolurala", "ink_blot", "slime_fire"], ["smudge", "slime_fire", "slime_fire"], ["fan_rolurala", "ink_blot", "slime_fire", "slime_fire"], ["smudge", "fan_rolurala", "slime_fire"], ["ink_blot", "smudge", "slime_fire", "slime_fire"]],
        "lecture": ["가까운 건 굵게, 먼 건 가늘게. 선 굵기로 거리를 만들어요.", "선이 떨리면 손목 말고 팔꿈치로 길게 그어요.", "손떨림 보정은 적당히. 너무 높이면 선이 죽어요.", "선이 만나는 곳을 살짝 비우면 그림이 숨을 쉬어요."],
        "story": {"intro": [["땍꾸", "펜선 들어갑니다. 바닥에 번진 잉크는 밟지 마세요."], ["채팅", "손떨림 보정 몇 쓰세요? / 감자깡 또 누워 있음"], ["매니저 이노랑", "(복귀) 독촉 멈췄습니다… 그래도 마감까지 시간은 계속 가요!"], ["땍꾸", "보정은... 비밀입니다."], ["채팅", "ㅋㅋㅋ 0이네 / 장인이다"]], "boss": [["매니저 차세인", "(픽셀) 도배 채팅 지우려다… 펜선까지 지우고 있습니다. 손이 안 멈춰요!"], ["채팅", "차세인님 지우개 됨 ㅋㅋ / 펜선 다 날아간다"], ["땍꾸", "제 펜선은 지우지 마세요! 지우개는 제가 씁니다. 2번!"], ["채팅", "지우개 대결 ㄷㄷ / ㄱㄱ"]]} },
      { "name": "밑색", "gimmick": "basecoat", "obstacle": "paint_bucket",
        "tiles": { "floor": ["#e5e7eb", "#dadde2"], "wall": "#374151", "wall_face": "#4b5563", "door": "#111827" },
        "enemies": ["bubble_mob", "panel_box", "slime_sprout", "fan_quokka", "slime_leaf", "slime_leaf", "slime_leaf"], "boss": "mokbird",
        "layout": [".S.", "$1.", ".2T", "E3.", ".4?", ".5.", ".6.", ".7.", ".B."],
        "waves": [["bubble_mob", "slime_leaf"], ["panel_box", "slime_leaf"], ["slime_sprout", "fan_quokka", "slime_leaf"], ["bubble_mob", "slime_leaf", "slime_leaf"], ["panel_box", "slime_sprout", "slime_leaf", "slime_leaf"], ["fan_quokka", "bubble_mob", "slime_leaf"], ["panel_box", "slime_sprout", "slime_leaf", "slime_leaf"]],
        "lecture": ["밑색은 레이어를 나눠서. 고칠 때 덜 울어요.", "밑색은 선 밖으로 안 새게. 자동 선택하고 한 칸 넓혀요.", "피부 · 머리 · 옷처럼 덩어리별로 깔아 두면 채색이 편해요.", "밑색은 채도를 조금 낮게. 채색에서 올리기 쉬워요."],
        "story": {"intro": [["땍꾸", "펜선 끝! 밑색 깔고 갑니다. 선 밖으로 새면 다시 칠해야 해요."], ["채팅", "자동 선택 ㄱ? / 칸 넓히기 필수"], ["매니저 차세인", "(복귀) 지우개 손 이제 멈췄습니다. 밑색은 절대 안 건드릴게요!"], ["땍꾸", "믿습니다. 진짜로."]], "boss": [["매니저 목버드", "(픽셀) 밑색 깔아 드리려다… 날개로 물감을 다 흩뿌리고 있어요! 멈출 수가 없어요!"], ["채팅", "목버드님 날아다님 ㅋㅋ / 물감 눈보라"], ["땍꾸", "튄 물감은 제가 정리할게요. 날개 치는 틈에 붓으로 한 번에!"], ["채팅", "새 잡기 ㅋㅋ / ㄱㄱ"]]} },
      { "name": "채색", "gimmick": "layer", "obstacle": "clip_plate",
        "tiles": { "floor": ["#fde68a", "#fcd9a0"], "wall": "#7c3aed", "wall_face": "#8b5cf6", "door": "#2e1065" },
        "enemies": ["paint_drop", "layer_ghost", "fan_neogulkim", "slime_spark", "slime_star"], "boss": "layer_knot",
        "layout": [".S.", "T1.", ".2$", "E3.", ".4C", ".5.", ".6.", ".7.", ".B."],
        "waves": [["paint_drop", "slime_spark"], ["layer_ghost", "fan_neogulkim", "slime_star"], ["paint_drop", "slime_spark", "slime_star"], ["layer_ghost", "fan_neogulkim", "slime_spark", "slime_star"], ["paint_drop", "layer_ghost", "slime_spark", "slime_star"], ["fan_neogulkim", "paint_drop", "slime_spark"], ["layer_ghost", "fan_neogulkim", "slime_star", "slime_spark"]],
        "lecture": ["밑색 위에 클리핑 레이어로 그림자를 올려요.", "그림자는 회색 말고 보라나 파랑 쪽으로 섞어 보세요.", "곱하기 레이어로 그림자, 더하기로 빛을 올려요.", "배경 채도를 낮추면 캐릭터가 앞으로 나와요."],
        "story": {"intro": [["땍꾸", "채색입니다. 레이어가 겹쳐서 탄이 벽에 한 번 튕겨요."], ["채팅", "레이어 몇 개 쓰세요? / 민용기 룰렛 또 돌림"], ["땍꾸", "...레이어는 세지 마세요."], ["매니저 목버드", "(복귀) 날개 접었어요. 밑색 정리 끝, 채색 가세요!"]], "boss": [["매니저 주황문어", "(픽셀) 레이어 정리해 드리려다… 전부 병합해 버렸어요. 오가님까지 같이 들어왔어요!"], ["채팅", "주황문어님 병합 사고 ㄷㄷ / 오가 악어 왔다 ㅋㅋ"], ["땍꾸", "괜찮아요, 퀵마스크로 버티면서 떼어 냅니다. 조금만 기다리세요!"], ["채팅", "Shift 꾹! / 퀵마스크 ㄱㄱ"]]} },
      { "name": "후보정", "gimmick": "blank", "obstacle": "light_beam",
        "tiles": { "floor": ["#ecfccb", "#e2f5bf"], "wall": "#3f6212", "wall_face": "#4d7c0f", "door": "#1a2e05" },
        "enemies": ["pencil_dart", "slime_horn", "fan_sergeant", "slime_pirate", "slime_spike"], "boss": "garyang",
        "layout": [".S.", ".1$", "T2.", ".3E", ".4?", ".5.", ".6.", ".7.", ".B."],
        "waves": [["pencil_dart", "slime_pirate"], ["slime_horn", "fan_sergeant", "slime_spike"], ["pencil_dart", "slime_pirate", "slime_spike"], ["slime_horn", "fan_sergeant", "slime_pirate"], ["pencil_dart", "slime_horn", "slime_spike", "slime_pirate"], ["fan_sergeant", "slime_spike", "slime_pirate"], ["pencil_dart", "slime_horn", "slime_spike", "slime_pirate"]],
        "lecture": ["후보정은 마지막에 한 번. 그리면서 자꾸 만지면 끝이 안 나요.", "흑백으로 한 번 줄여 보면 명암이 뭉친 곳이 보여요.", "색조 · 채도는 조정 레이어로. 언제든 되돌릴 수 있게.", "빛 번짐은 살짝만. 과하면 화면이 하얗게 떠요."],
        "story": {"intro": [["땍꾸", "채색 끝! 후보정 들어갑니다. 가끔 화면이 하얗게 날아가니까 놀라지 마세요."], ["채팅", "보정 필터 뭐 쓰세요? / 빛 번짐 장인 등판"], ["매니저 주황문어", "(복귀) 레이어는 제가 다시 나눠 놨어요. 보정은 조정 레이어로 따로 하세요!"], ["땍꾸", "네, 조정 레이어로. 약속."]], "boss": [["매니저 가량", "(픽셀) 땍꾸님! 저도 빨려 들어왔어요… 보정해 드리려는데 손이 멋대로 효과선을 긋고 있어요!"], ["채팅", "가량님 보정 폭주 ㅋㅋ / 화면이 다 번쩍"], ["땍꾸", "보정은 살짝만! 펜으로 하나씩 끊어 드릴게요."], ["채팅", "가량님 정신 차려요 / ㄱㄱ"]]} },
      { "name": "식자 · 마감", "gimmick": "deadline", "obstacle": "speech_bubble",
        "tiles": { "floor": ["#e0f2fe", "#d5ecfa"], "wall": "#0f172a", "wall_face": "#1e293b", "door": "#020617" },
        "enemies": ["bucket_turret", "nib_bird", "slime_mask", "fan_sh", "slime_halo", "slime_crown", "slime_halo", "slime_crown"], "boss": "shaky_hand",
        "layout": [".S.", "$1.", ".2E", ".3.", "T4?", ".5.", ".6.", ".7.", ".8.", ".B."],
        "waves": [["bucket_turret", "slime_halo"], ["nib_bird", "slime_crown"], ["slime_mask", "fan_sh", "slime_halo"], ["bucket_turret", "slime_crown"], ["nib_bird", "slime_halo", "slime_crown"], ["slime_mask", "fan_sh", "slime_halo", "slime_crown"], ["bucket_turret", "nib_bird", "slime_halo"], ["slime_mask", "fan_sh", "slime_crown", "slime_halo"]],
        "lecture": ["말풍선은 읽는 순서대로, 왼쪽 위에서 오른쪽 아래로.", "대사는 한 풍선에 두 줄 안쪽이 읽기 편해요.", "올리기 전에 휴대폰 화면으로 한 번 내려 보세요.", "마감 30분 전엔 새로 그리지 말고 고치기만 해요."],
        "story": {"intro": [["땍꾸", "마지막, 식자랑 마감. 여기선 시계가 두 배로 가요."], ["채팅", "업로드 10분 전 각 / 마감 냄새 난다"], ["매니저 가량", "(복귀) 보정 다 정리했어요. 후원 알림 잠시 끕니다, 마지막 집중!"], ["땍꾸", "감사합니다. 제발."]], "boss": [["매니저 너굴", "(픽셀) 룰렛 벌칙 관리하다가 제가 벌칙이 됐어요… 나체님까지 따라 들어왔어요! 손이 떨려서 대사가 다 번져요!"], ["채팅", "너굴님 손떨림 ㅋㅋㅋ / 나체 로봇도 왔다"], ["땍꾸", "너굴님까지 지우면 매니저 전원 복귀! 그다음 업로드 버튼만 누르면 끝입니다!"], ["채팅", "업로드 가즈아 / ㄱㄱㄱㄱ"]]} }
    ]
  },
  {
    "id": 1, "name": "패킷 사막", "main_attribute": "corrupt", "unlock": { "world_clear": 0 },
    "mid_boss": "lizard_alpha", "world_boss": "ping_serpent", "gimmick": "sandstorm",
    "floors": [
      { "name": "모래 언덕",
        "tiles": { "floor": ["#e0b872", "#d8ae66"], "wall": "#9a6f34", "wall_face": "#b0823f", "door": "#3d2a12" },
        "enemies": ["lag_lizard", "sand_eel", "noise_bat"], "boss": "lizard_alpha" },
      { "name": "데이터 협곡",
        "tiles": { "floor": ["#c98f5a", "#c08552"], "wall": "#7a4a26", "wall_face": "#8f5a30", "door": "#2e1b0d" },
        "enemies": ["lag_lizard", "sand_eel", "dup_jelly"], "boss": "lizard_alpha" },
      { "name": "폭풍 지대",
        "tiles": { "floor": ["#b8a07a", "#ae9670"], "wall": "#6b5a3e", "wall_face": "#7d6a4a", "door": "#251d12" },
        "enemies": ["sand_eel", "dup_jelly", "noise_bat", "lag_lizard"], "boss": "lizard_alpha" },
      { "name": "핑 신전",
        "tiles": { "floor": ["#8a7f6a", "#827762"], "wall": "#4a4232", "wall_face": "#5a5140", "door": "#18140d" },
        "enemies": ["sand_eel", "dup_jelly", "rusty_guard", "lag_lizard"], "boss": "ping_serpent" }
    ]
  },
  {
    "id": 2, "name": "미러 성", "main_attribute": "logic", "unlock": { "world_clear": 1 },
    "mid_boss": "reflect_knight", "world_boss": "reflex_queen", "gimmick": "mirror",
    "floors": [
      { "name": "거울 회랑",
        "tiles": { "floor": ["#b9c2d6", "#b0b9ce"], "wall": "#5b6478", "wall_face": "#6d7790", "door": "#1e2230" },
        "enemies": ["mirror_sentry", "glass_soldier", "noise_bat"], "boss": "reflect_knight" },
      { "name": "그림자 정원",
        "tiles": { "floor": ["#5d5a7a", "#565371"], "wall": "#2d2a45", "wall_face": "#3a3656", "door": "#14121f" },
        "enemies": ["shade_moth", "mirror_sentry", "dup_jelly"], "boss": "reflect_knight" },
      { "name": "반사 탑",
        "tiles": { "floor": ["#9aa6c4", "#919dba"], "wall": "#4a5370", "wall_face": "#5a6585", "door": "#1a1e2c" },
        "enemies": ["glass_soldier", "shade_moth", "mirror_sentry"], "boss": "reflect_knight" },
      { "name": "왕좌의 방",
        "tiles": { "floor": ["#d8d0e8", "#cfc6e0"], "wall": "#6b5f86", "wall_face": "#7e70a0", "door": "#221c30" },
        "enemies": ["mirror_sentry", "glass_soldier", "shade_moth"], "boss": "reflex_queen" }
    ]
  },
  {
    "id": 3, "name": "스택 탑", "main_attribute": "guard", "unlock": { "world_clear": 2 }, "ending": "normal",
    "mid_boss": "stack_admins", "world_boss": "overflow", "gimmick": "collapse",
    "floors": [
      { "name": "바닥 층",
        "tiles": { "floor": ["#8c8579", "#847d71"], "wall": "#4a453d", "wall_face": "#5a544a", "door": "#1a1814" },
        "enemies": ["stack_block", "turret_shroom", "noise_bat"], "boss": "stack_admins" },
      { "name": "푸시 층",
        "tiles": { "floor": ["#7f8a96", "#77828e"], "wall": "#3f4752", "wall_face": "#4d5663", "door": "#15181c" },
        "enemies": ["stack_block", "spawner_tower", "drill_mole"], "boss": "stack_admins" },
      { "name": "팝 층",
        "tiles": { "floor": ["#8f7d9a", "#867491"], "wall": "#4a3d54", "wall_face": "#5a4b66", "door": "#18131c" },
        "enemies": ["turret_shroom", "drill_mole", "spawner_tower"], "boss": "stack_admins" },
      { "name": "오버플로 정상",
        "tiles": { "floor": ["#a0605a", "#975852"], "wall": "#542a26", "wall_face": "#66342f", "door": "#1f0e0c" },
        "enemies": ["stack_block", "spawner_tower", "turret_shroom", "drill_mole"], "boss": "overflow" }
    ]
  },
  {
    "id": 4, "name": "펌웨어 공장", "main_attribute": "logic", "unlock": { "world_clear": 3 },
    "mid_boss": "assembly_squad", "world_boss": "motherboard", "gimmick": "patch_module", "npc": "볼트",
    "floors": [
      { "name": "조립 라인",
        "tiles": { "floor": ["#6b7280", "#636a77"], "wall": "#374151", "wall_face": "#454d5c", "door": "#111827" },
        "enemies": ["assembly_bot", "press_turret", "weld_drone"], "boss": "assembly_squad" },
      { "name": "도장 구역",
        "tiles": { "floor": ["#7c6f64", "#74685d"], "wall": "#3f3832", "wall_face": "#4d453e", "door": "#17130f" },
        "enemies": ["assembly_bot", "weld_drone", "bolt_spawner"], "boss": "assembly_squad" },
      { "name": "검수실",
        "tiles": { "floor": ["#8a9a9b", "#819192"], "wall": "#3e4a4b", "wall_face": "#4b5859", "door": "#141a1a" },
        "enemies": ["press_turret", "bolt_spawner", "assembly_bot"], "boss": "assembly_squad" },
      { "name": "중앙 기판",
        "tiles": { "floor": ["#14532d", "#124b29"], "wall": "#052e16", "wall_face": "#0a3d1f", "door": "#021208" },
        "enemies": ["assembly_bot", "weld_drone", "press_turret", "bolt_spawner"], "boss": "motherboard" }
    ]
  },
  {
    "id": 5, "name": "핫픽스 도시", "main_attribute": "mixed", "unlock": { "world_clear": 3 },
    "mid_boss": "fixers", "world_boss": "rollback", "gimmick": "cartridge", "npc": "유나",
    "floors": [
      { "name": "네온 골목",
        "tiles": { "floor": ["#3b2f4a", "#362b44"], "wall": "#1e1529", "wall_face": "#2a1f38", "door": "#0b0710" },
        "enemies": ["neon_thug", "glitch_cat", "patch_sniper"], "boss": "fixers" },
      { "name": "패치 시장",
        "tiles": { "floor": ["#4a3b2f", "#44362b"], "wall": "#291e15", "wall_face": "#382a1f", "door": "#100b07" },
        "enemies": ["neon_thug", "hotfix_slime", "patch_sniper"], "boss": "fixers" },
      { "name": "지하 서버",
        "tiles": { "floor": ["#2f3b4a", "#2b3644"], "wall": "#151e29", "wall_face": "#1f2a38", "door": "#070b10" },
        "enemies": ["glitch_cat", "hotfix_slime", "patch_sniper"], "boss": "fixers" },
      { "name": "시계탑",
        "tiles": { "floor": ["#4a4a2f", "#44442b"], "wall": "#29291a", "wall_face": "#383824", "door": "#10100a" },
        "enemies": ["neon_thug", "glitch_cat", "hotfix_slime", "patch_sniper"], "boss": "rollback" }
    ]
  },
  {
    "id": 6, "name": "아카이브 화산", "main_attribute": "corrupt", "unlock": { "world_clear": 3 },
    "mid_boss": "fossil_guard", "world_boss": "legacy", "gimmick": "record_fusion", "npc": "화석지기 오닉스",
    "floors": [
      { "name": "잿빛 기슭",
        "tiles": { "floor": ["#57534e", "#504c47"], "wall": "#292524", "wall_face": "#38332f", "door": "#0c0a09" },
        "enemies": ["fossil_beast", "ash_crow", "magma_record"], "boss": "fossil_guard" },
      { "name": "기록 갱도",
        "tiles": { "floor": ["#6b4f3a", "#634935"], "wall": "#3a2a1f", "wall_face": "#4a3628", "door": "#140e0a" },
        "enemies": ["magma_record", "ember_totem", "fossil_beast"], "boss": "fossil_guard" },
      { "name": "용암 서고",
        "tiles": { "floor": ["#7f2d1d", "#76291b"], "wall": "#3f160e", "wall_face": "#521d12", "door": "#170805" },
        "enemies": ["ash_crow", "ember_totem", "magma_record"], "boss": "fossil_guard" },
      { "name": "분화구",
        "tiles": { "floor": ["#991b1b", "#8f1919"], "wall": "#450a0a", "wall_face": "#5c0f0f", "door": "#1a0404" },
        "enemies": ["fossil_beast", "ash_crow", "magma_record", "ember_totem"], "boss": "legacy" }
    ]
  },
  {
    "id": 7, "name": "휴지통 바다", "main_attribute": "mixed", "unlock": { "world_clear_all": [4, 5, 6] }, "ending": "final",
    "mid_boss": "echo_crash_crow", "world_boss": "defrag", "gimmick": "mixed",
    "floors": [
      { "name": "얕은 삭제층", "gimmick": "bug_chip",
        "tiles": { "floor": ["#1e3a5f", "#1b3556"], "wall": "#0c1a2e", "wall_face": "#12243d", "door": "#050b14" },
        "enemies": ["deleted_fish", "trash_crab", "noise_bat"], "boss": "echo_crash_crow" },
      { "name": "가라앉은 섬", "gimmick": "sandstorm",
        "tiles": { "floor": ["#1e293b", "#1b2535"], "wall": "#0b1120", "wall_face": "#111a2c", "door": "#04070d" },
        "enemies": ["deleted_fish", "null_jelly", "sand_eel"], "boss": "echo_ping_serpent" },
      { "name": "거울 해구", "gimmick": "mirror",
        "tiles": { "floor": ["#312e81", "#2c2975"], "wall": "#16143f", "wall_face": "#1f1c55", "door": "#080716" },
        "enemies": ["void_sentry", "null_jelly", "shade_moth"], "boss": "echo_reflex_queen" },
      { "name": "디프래그의 심연", "gimmick": "collapse",
        "tiles": { "floor": ["#0f0f1a", "#0d0d17"], "wall": "#05050a", "wall_face": "#0a0a12", "door": "#000000" },
        "enemies": ["trash_crab", "void_sentry", "deleted_fish", "spawner_tower"], "boss": "defrag" }
    ]
  }
];
