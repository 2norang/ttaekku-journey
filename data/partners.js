// 아이와 파트너. 1단계에서는 한결 · 지크만 채운다.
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
    "unlock_condition": "start",
    "routes": {
      "normal":   { "forms": ["flareback", "volcano", "corona_drake"], "tags": {},                    "code_unlock": null },
      "variant":  { "forms": ["flareback", "bluefuse"],                "tags": { "machine": 3 },      "code_unlock": { "family": "machine", "count": 40 } },
      "overload": { "forms": ["flareback", "thermal_run"],             "tags": { "damaged": 3 },      "code_unlock": { "family": "damaged", "count": 30 } }
    }
  }
];
