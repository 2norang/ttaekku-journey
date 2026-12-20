// guide: 콘티 첫 방에서 이야기 다음에 나오는 이노랑의 조작 안내(처음 한 번). 채팅으로 한 가지씩 시키고, 직접 해 보면 GOOD!!과 함께 다음으로 넘어간다
//   intro · outro: 앞뒤 대사(Enter로 넘김) / steps: rooms의 단계와 같은 모양. key · do는 여럿이면 배열(do는 모두 해야 넘어감)
//   이노랑은 2스테이지 보스라서 끌려가며 끝난다
// 연습 스테이지: 작업실의 '연습'에서 연다. 체력은 줄지 않고 마감 시계 · 후원도 멈춘다.
// layout: 방 한 줄에 하나(모두 S) / rooms: 방마다 차례로 할 일. 비옹(coach)이 text를 한 줄씩 말한다
//   key: 크게 보여 줄 글쇠(WASD · left · right는 그림) / do: move · fire · dash · guard(1초) · brush(오른쪽 버튼) · mask(Q) · eraser(E) · shout · lob · special · kill(모두 지우기) · go(문 열림) · end(끝)
//   n: 몇 번 하면 넘어가나 / spawn: [적, 방 가운데에서 x, y] / hp_mult: 그 적의 체력 배수 / fill: 클리피를 채워 준다
// tips: 콘티의 일반 방(wave 번호)에서 그 도구를 처음 쓸 때까지 t초 동안 띄우는 팁. 조작 설명은 적이 없는 첫 방에서만 하므로 비워 둔다
//   예: { "wave": 0, "tool": "eraser", "key": "E", "t": 14, "text": "<b>E</b>는 지우개." }
var GAME_DATA = GAME_DATA || {};
GAME_DATA.tutorial = {
  "name": "방송 전 연습", "gimmick": "none", "coach": "layer_ghost", "enemy_name": "연습 낙서",
  "tiles": { "floor": ["#f5f5f4", "#ecebe9"], "wall": "#a8a29e", "wall_face": "#c4bfba", "door": "#57534e" },
  "layout": ["S", "S", "S"], "enemies": ["slime_blue", "panel_box", "layer_ghost"],
  "guide": {
    "intro": [["매니저 이노랑", "이노랑이에요! 저도 원고에 빨려 들어왔는데 채팅은 쳐져요. 조작법을 알려 드릴 테니 하나씩 따라 해 보세요!"]],
    "steps": [
      { "key": ["WASD", "left"], "do": ["move", "fire"], "n": 3, "text": "<span class='gold'><b>WASD</b></span>로 걷고, <span class='gold'><b>마우스 왼쪽</b></span>으로 커서 쪽에 펜을 날려요. 직접 움직이면서 쏴 보세요!" },
      { "key": "Space", "do": "dash", "text": "<span class='gold'><b>Space</b></span>는 대시! 탄이 사방에서 올 때 빠져나와요. 지나간 길의 탄도 지워져요. 한번 달려 보세요!" },
      { "key": "Shift", "do": "guard", "text": "<span class='gold'><b>Shift</b></span>를 누르는 동안 적도 탄도 나를 통과해요. 1초만 꾹 눌러 보세요!" },
      { "key": "right", "do": "brush", "text": "<span class='gold'><b>마우스 오른쪽</b></span>을 누른 채 끌면 그 자리가 탄을 막아요. 앞에 쓱 칠해 보세요!" },
      { "key": ["Q", "left"], "do": "mask", "text": "<span class='gold'><b>Q</b></span>는 퀵마스크! 칠한 자리에 닿은 적은 못 움직여요. Q를 누르고 <span class='gold'><b>마우스 왼쪽</b></span>으로 끌어 보세요!" },
      { "key": ["E", "left"], "do": "eraser", "text": "<span class='gold'><b>E</b></span>는 지우개! 바짝 붙은 적을 밀쳐 내고 가까운 탄도 지워요. E를 누르고 <span class='gold'><b>마우스 왼쪽</b></span>으로 휘둘러 보세요!" },
      { "key": "C", "do": "shout", "text": "<span class='gold'><b>C</b></span>는 외침! 말풍선이 적을 모두 뚫고 날아가요. 여럿이 몰려올 때 좋아요. 크게 외쳐 보세요!" },
      { "key": "F", "do": "lob", "text": "<span class='gold'><b>F</b></span>는 페인트통! 커서 쪽으로 던지면 맞은 적이 3초 멈춰요. 하나 던져 보세요!" },
      { "key": "R", "do": "special", "fill": true, "text": "적이 주는 클리피 10개를 모으면 <span class='gold'><b>R</b></span>! 10초 동안 나만 빼고 다 느려져요. 지금은 채워 드릴게요, 눌러 보세요!" }
    ],
    "outro": [
      ["매니저 이노랑", "다 해냈어요! 어… 몸이 다음 층 스케치로 끌려가요! 거기서 제가 마감을 독촉하고 있으면 꼭 지워 주세요!"],
      ["땍꾸", "이노랑님!? …알려 주신 대로 해 볼게요. 금방 데리러 갑니다!", {"expr": "smile"}]
    ]
  },
  "rooms": [
    [
      { "key": "WASD", "do": "move", "text": "방송 켜기 전에 손부터 풀까요? <b>WASD</b>로 걸어 봐요." },
      { "key": "left", "do": "fire", "n": 3, "text": "<b>왼쪽 버튼</b>을 누르면 커서 쪽으로 펜이 나가요." },
      { "key": "left", "do": "kill", "spawn": [["slime_blue", 0, 110]], "text": "낙서가 나타났어요! 펜으로 지워 봐요." },
      { "key": "S", "do": "go", "text": "잘했어요. <b>아래 문</b>으로 내려가요." }
    ],
    [
      { "key": "Space", "do": "dash", "spawn": [["panel_box", 0, 10]], "hp_mult": 4, "text": "탄이 날아와요! <b>스페이스</b>로 휙 미끄러지면 지나간 길의 탄이 지워져요." },
      { "key": "Shift", "do": "guard", "text": "<b>시프트</b>를 꾹 누르면 적도 탄도 그냥 지나가요." },
      { "key": "right", "do": "brush", "text": "<b>오른쪽 버튼</b>을 누른 채 끌어 봐요. 칠한 자리가 탄을 막아요." },
      { "key": "left", "do": "kill", "text": "이제 쏘는 낙서를 지워 봐요!" },
      { "key": "S", "do": "go", "text": "완벽해요. <b>아래 문</b>으로 내려가요." }
    ],
    [
      { "key": "C", "do": "shout", "spawn": [["slime_blue", -60, 80], ["slime_blue", 0, 110], ["slime_blue", 60, 80]], "hp_mult": 3, "text": "여럿이 몰려오면 <b>C</b>! 외침 말풍선이 낙서를 밀쳐 내요." },
      { "key": "F", "do": "lob", "text": "<b>F</b>로 페인트통을 던져요. 맞은 낙서는 잠깐 멈춰요." },
      { "key": "R", "do": "special", "fill": true, "text": "클리피 10개를 모으면 <b>R</b>! 나만 빼고 모두 느려져요. 지금은 채워 둘게요." },
      { "key": "left", "do": "kill", "text": "남은 낙서를 모두 지우면 끝이에요!" },
      { "do": "end", "text": "준비 끝! 이제 방송을 켜 볼까요?" }
    ]
  ],
  "tips": []
};
