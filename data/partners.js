// 아이와 파트너. 4단계: 한결 · 지크(처음부터), 다온 · 프로스(캐시 섬 클리어로 해금).
// unlock: null(처음부터) 또는 { "world_clear": 월드 번호 }. virtue_passive: 덕목 패시브(기획서 3장).
// routes: 루트마다 형태 순서(시작 형태 다음부터), 필요 태그, 소스 코드 해금 조건.
// 정규 루트는 조건 없이 늘 열려 있다(사용자 결정). 변이·폭주의 태그 개수와 코드 개수는 기획서에 정해지지 않은 임시값이다(OPEN_QUESTIONS 참고).
var GAME_DATA = GAME_DATA || {};
GAME_DATA.partners = [
  {
    "id": "hangyeol",
    "child": "한결",
    "virtue": "끈기",
    "virtue_passive": { "id": "low_hp_attack_up", "hp_at_most": 1, "attack_mult": 1.3 },
    "start_monster": "zik",
    "unlock": null,
    "routes": {
      "normal":   { "forms": ["flareback", "volcano", "corona_drake"], "tags": {},                    "code_unlock": null },
      "variant":  { "forms": ["flareback", "bluefuse"],                "tags": { "machine": 2, "thunder": 1 }, "code_unlock": { "family": "machine", "count": 40 } },
      "overload": { "forms": ["flareback", "thermal_run"],             "tags": { "damaged": 3 },      "code_unlock": { "family": "damaged", "count": 30 } }
    }
    },
  {
    "id": "daon",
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
  }
];
