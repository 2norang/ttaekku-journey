// 아이와 파트너 8명. 한결 · 지크(처음부터), 다온 · 프로스(캐시 섬 클리어), 나머지 6명은 5단계.
// unlock: world_clear(그 월드를 깸) / world_enter(그 월드에 처음 들어감) / flag(이벤트로 얻는 표시).
// 새 6계열은 기획서에 변이 · 폭주가 "미정"이라 정규 루트만 있다.
// virtue_passive: 덕목 패시브(기획서 3장). sync: 동기화 합체 짝과 합체 형태(6단계).
// routes: 루트마다 형태 순서(시작 형태 다음부터), 필요 태그, 소스 코드 해금 조건.
// 정규 루트는 조건 없이 늘 열려 있다(사용자 결정). 변이·폭주의 태그 개수와 코드 개수는 기획서에 정해지지 않은 임시값이다(OPEN_QUESTIONS 참고).
var GAME_DATA = GAME_DATA || {};
GAME_DATA.partners = [
  {
    "id": "hangyeol",
    "sync": { "with": "daon", "form": "solstice" },
    "child": "땍꾸",
    "avatar": "assets/sprites/ttaekku.png?v=16",
    "avatar_sheet": { "cell": 80, "poses": 23, "rows": { "idle": 0, "walk": 1, "run": 5, "crouch": 9, "breath": 10, "blink": 16, "slide": 22 }, "exprs": ["normal", "smile", "angry"] },
    "skill_names": { "shot": "펜촉 콕", "melee": "외침 말풍선", "guard": "컷 칸 막기", "move": "지우개 대시", "lob": "페인트통 던지기", "special": "전자담배의 호흡!", "temp": "몰입 모드" },
    "virtue": "끈기",
    "virtue_passive": { "id": "low_hp_attack_up", "hp_at_most": 1, "attack_mult": 1.3 },
    "start_monster": "zik",
    "unlock": null,
    "routes": {
      "normal":   { "forms": ["flareback", "volcano", "corona_drake"], "tags": {},                    "code_unlock": null },
      "variant":  { "forms": ["flareback", "bluefuse"],                "tags": { "gear": 2 },         "code_unlock": null },
      "overload": { "forms": ["flareback", "thermal_run"],             "tags": { "caffeine": 2 },     "code_unlock": null }
    },
    "route_labels": { "normal": "펜선", "variant": "디지털", "overload": "각성" },
    "stage_labels": { "1": "신인", "2": "연재", "3": "작업 스타일", "4": "장인" }
    },
  {
    "id": "daon",
    "sync": { "with": "hangyeol", "form": "solstice" },
    "child": "다온",
    "virtue": "호기심",
    "virtue_passive": { "id": "reveal_secret" },
    "start_monster": "fros",
    "unlock": { "world_clear": 0 },
    "routes": {
      "normal":   { "forms": ["crispine", "glacia", "aurora_spine"], "tags": {},                  "code_unlock": null },
      "variant":  { "forms": ["crispine", "prismatic"],              "tags": { "purify": 1, "light": 1 }, "code_unlock": { "family": "noise", "count": 40 } },
      "overload": { "forms": ["crispine", "black_ice"],              "tags": { "damaged": 3 },    "code_unlock": { "family": "damaged", "count": 30 } }
    }
  },
  {
    "id": "seojin",
    "sync": { "with": "ian", "form": "thunderwing" },
    "child": "서진",
    "virtue": "배려",
    "virtue_passive": {"id": "heal_on_clear", "chance": 0.15, "amount": 0.5},
    "start_monster": "poldi",
    "unlock": {"world_enter": 1},
    "routes": {
      "normal": { "forms": ["wingscroll", "tempesta", "sky_arc"], "tags": {}, "code_unlock": null }
    }
  },
  {
    "id": "ian",
    "sync": { "with": "seojin", "form": "thunderwing" },
    "child": "이안",
    "virtue": "분석",
    "virtue_passive": {"id": "analyze"},
    "start_monster": "jit",
    "unlock": {"world_clear": 1},
    "routes": {
      "normal": { "forms": ["boltjel", "teslabell", "storm_queen"], "tags": {}, "code_unlock": null }
    }
  },
  {
    "id": "bora",
    "sync": { "with": "taeo", "form": "garden_shell" },
    "child": "보라",
    "virtue": "정직",
    "virtue_passive": {"id": "honest_curse", "mult": 0.5},
    "start_monster": "moss",
    "unlock": {"flag": "oasis"},
    "routes": {
      "normal": { "forms": ["vinekeeper", "bloomguard", "grovheart"], "tags": {}, "code_unlock": null }
    }
  },
  {
    "id": "taeo",
    "sync": { "with": "bora", "form": "garden_shell" },
    "child": "태오",
    "virtue": "침착",
    "virtue_passive": {"id": "calm_invuln", "add": 0.5},
    "start_monster": "drop",
    "unlock": {"world_enter": 2},
    "routes": {
      "normal": { "forms": ["tideshell", "coralfort", "leviashell"], "tags": {}, "code_unlock": null }
    }
  },
  {
    "id": "haru",
    "sync": { "with": "ria", "form": "halo_cloud" },
    "child": "하루",
    "virtue": "믿음",
    "virtue_passive": {"id": "revive_once", "hp": 1},
    "start_monster": "puff",
    "unlock": {"flag": "mirror_lake"},
    "routes": {
      "normal": { "forms": ["airbell", "cloudwing", "zephyrus"], "tags": {}, "code_unlock": null }
    }
  },
  {
    "id": "ria",
    "sync": { "with": "haru", "form": "halo_cloud" },
    "child": "리아",
    "virtue": "대담",
    "virtue_passive": {"id": "boss_damage_up", "mult": 1.2},
    "start_monster": "mirror_claw",
    "unlock": {"world_clear": 2},
    "routes": {
      "normal": { "forms": ["prism_claw", "halo_crab"], "tags": {}, "code_unlock": null }
    }
  }
];
