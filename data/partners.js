// 주인공 땍꾸. virtue_passive: 덕목 '끈기'(체력이 적을 때 공격력 증가).
// routes: 작업 스타일 루트마다 형태 순서(시작 형태 다음부터)와 필요한 아이템 태그. 정규 루트는 조건 없이 늘 열려 있다.
// twins: 같은 단계에서 나란히 고르는 짝 형태(다음 단계로 가는 길은 앞의 형태와 같다).
var GAME_DATA = GAME_DATA || {};
GAME_DATA.partners = [
  {
    "id": "hangyeol",
    "child": "땍꾸",
    "avatar": "assets/sprites/ttaekku.png?v=17",
    "avatar_sheet": { "cell": 84, "poses": 23, "rows": { "idle": 0, "walk": 1, "run": 5, "crouch": 9, "breath": 10, "blink": 16, "slide": 22 }, "exprs": ["normal", "smile", "angry"] },
    "skill_names": { "shot": "펜촉 콕", "melee": "외침 말풍선", "guard": "클리핑 마스크", "move": "지우개 대시", "lob": "페인트통 던지기", "special": "전자담배의 호흡!", "temp": "몰입 모드" },
    "virtue": "끈기",
    "virtue_passive": { "id": "low_hp_attack_up", "hp_at_most": 1, "attack_mult": 1.3 },
    "start_monster": "zik",
    "routes": {
      "normal":   { "forms": ["flareback", "volcano", "corona_drake"], "tags": {} },
      "variant":  { "forms": ["flareback", "bluefuse"],                "tags": { "gear": 2 } },
      "overload": { "forms": ["flareback", "thermal_run"],             "tags": { "caffeine": 2 } }
    },
    "twins": { "flareback": "bold_line", "corona_drake": "one_stroke" },
    "route_labels": { "normal": "펜선", "variant": "디지털", "overload": "거친 붓" },
    "stage_labels": { "1": "신인", "2": "연재", "3": "작업 스타일", "4": "장인" }
  }
];
