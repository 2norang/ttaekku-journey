// 연습 스테이지: 처음 켠 사람만 콘티 앞에서 한 번 하고, 작업실의 '연습'으로 다시 할 수 있다. 체력은 줄지 않고 마감 시계 · 후원도 멈춘다.
// layout: 방 한 줄에 하나(모두 S) / rooms: 방마다 차례로 할 일. 비옹(coach)이 text를 한 줄씩 말한다
//   key: 크게 보여 줄 글쇠(WASD · left · right는 그림) / do: move · fire · dash · guard(1초) · brush · shout · lob · special · kill(모두 지우기) · go(문 열림) · end(끝)
//   n: 몇 번 하면 넘어가나 / spawn: [적, 방 가운데에서 x, y] / hp_mult: 그 적의 체력 배수 / fill: 클리피를 채워 준다
// tips: 콘티의 일반 방(wave 번호)에서 그 도구를 처음 쓸 때까지 t초 동안 띄우는 팁
var GAME_DATA = GAME_DATA || {};
GAME_DATA.tutorial = {
  "name": "방송 전 연습", "gimmick": "none", "coach": "layer_ghost", "enemy_name": "연습 낙서",
  "tiles": { "floor": ["#f5f5f4", "#ecebe9"], "wall": "#a8a29e", "wall_face": "#c4bfba", "door": "#57534e" },
  "layout": ["S", "S", "S"], "enemies": ["slime_blue", "panel_box", "layer_ghost"],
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
  "tips": [
    { "wave": 0, "tool": "eraser", "key": "E", "t": 14, "text": "<b>E</b>는 지우개. 가까운 탄을 지우고 적을 밀쳐 내요. 한 번 더 누르면 펜!" },
    { "wave": 1, "tool": "brush", "key": "Q", "t": 14, "text": "<b>Q</b>는 퀵마스크. 칠한 자리에 닿은 적은 3초 동안 못 움직여요." }
  ]
};
