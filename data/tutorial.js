// guide: 콘티 첫 방에서 이야기 다음에 나오는 나이트봇의 조작 안내(처음 한 번). 채팅에 있던 나이트봇이 맵으로 날아와 말풍선으로 시키고, 직접 연습 상대가 된다
//   intro · outro: 앞뒤 대사(Enter로 넘김) / cheer: 해냈을 때 올라오는 시청자 채팅
//   n: 몇 번 해야 넘어가나(할 일마다). 짧은 안내 뒤에 해낸 횟수/전체가 붙는다. sum: true면 할 일을 가리지 않고 합쳐서 n번. 같은 동작은 한 번만 센다(대시 · 돌진 · 그은 선 · 외침 · Shift 한 번)
//   steps: text 처음 보이는 설명(say초, 기본 4) → tip 짧은 안내로 줄어듦 / when: 해낸 뒤 '이럴 때 써요'로 보여 주는 팁(Enter로 넘김) / act: 나이트봇이 하는 일(src/game.js AI.nightbot) / drag: 끌어서 그리는 시범(erase 오른쪽 버튼 · hold 퀵마스크)
//     do(여럿이면 모두): move · hit 맞히기 · dodge 탄을 대시로 뚫기 · bump 대시로 들이받기 · pass Shift로 돌진 통과 · phase Shift로 탄 통과 · block 마스크로 탄 막기 · hold 묶기 · push 지우개로 밀기 · pierce 외침으로 둘 이상 꿰뚫기 · stun 페인트로 멈추기 · special · slow · 쓰기만 하면 되는 dash · guard · brush · mask · eraser · shout · lob
//     read: 설명만(Enter를 누르거나 조금 기다리면 넘어간다)
//     act trio: 나이트봇이 셋으로 늘어 땍꾸 둘레를 돌며 탄을 쏜다(마지막 복습)
// bot: 나이트봇의 몸. 연습 스테이지에서도 땍꾸 옆을 떠다닌다
// 연습 스테이지: 작업실의 '연습'에서 연다. 체력은 줄지 않고 마감 시계 · 후원도 멈춘다.
// layout: 방 한 줄에 하나(모두 S) / rooms: 방마다 차례로 할 일. 나이트봇이 text를 한 줄씩 말한다
//   key: 크게 보여 줄 글쇠(WASD · left · right는 그림) / do: move · fire · dash · guard(1초) · brush(오른쪽 버튼) · mask(Q) · eraser(E) · shout · lob · special · kill(모두 지우기) · go(문 열림) · end(끝)
//   n: 몇 번 하면 넘어가나 / spawn: [적, 방 가운데에서 x, y] / hp_mult: 그 적의 체력 배수 / fill: 클리피를 채워 준다
// tips: 콘티의 일반 방(wave 번호)에서 그 도구를 처음 쓸 때까지 t초 동안 띄우는 팁. 조작 설명은 적이 없는 첫 방에서만 하므로 비워 둔다
//   예: { "wave": 0, "tool": "eraser", "key": "E", "t": 14, "text": "<b>E</b>는 지우개." }
var GAME_DATA = GAME_DATA || {};
GAME_DATA.tutorial = {
  "name": "방송 전 연습", "gimmick": "none", "enemy_name": "연습 낙서",
  "tiles": { "floor": ["#f5f5f4", "#ecebe9"], "wall": "#a8a29e", "wall_face": "#c4bfba", "door": "#57534e" },
  "bot": { "id": "nightbot", "name": "나이트봇", "behavior": "nightbot", "hp": 99, "speed": 60, "contact_damage": 0.5, "size": 26, "draw_size": 32, "sprite": "assets/sprites/nightbot_body.png?v=2", "color": "#ffffff", "params": {} },
  "layout": ["S", "S", "S"], "enemies": ["slime_blue", "panel_box", "layer_ghost"],
  "guide": {
    "intro": [
      ["매니저 @nightbot", "삐빅! 나이트봇입니다. 매니저님들이 모두 원고에 들어가셔서 제가 조작법을 안내해요."],
      ["매니저 @nightbot", "글로만 보면 어렵죠? 제가 직접 들어갈게요. 맞아도 체력은 안 줄어요! 기술은 손에 익게 3번씩 해 보고, 언제 쓰면 좋은지도 알려 드릴게요."]
    ],
    "cheer": ["나이스!", "오 잘한다", "땍꾸님 손 풀렸다", "나이트봇 귀여워", "이거지 ㅋㅋ", "바로 하시네"],
    "steps": [
      { "key": ["WASD", "left"], "do": ["move", "hit"], "n": 3, "act": "drift", "tip": "걸으면서 저를 맞혀요", "when": "펜은 언제나 쓰는 기본 공격이에요. 멈춰 서서 쏘면 맞기 쉬우니 늘 걸으면서 쏘세요!",
        "text": "<span class='red'><b>WASD</b></span>로 걷고 <span class='red'><b>마우스 왼쪽</b></span>으로 커서 쪽에 펜을 날려요. 움직이면서 저를 3번 맞혀 보세요!" },
      { "key": "Space", "do": "dodge", "n": 3, "act": "fan", "tip": "탄이 오면 대시로 뚫어요", "when": "탄이 벽처럼 몰려와 피할 틈이 없을 때! 옆으로 피하지 말고 대시로 뚫고 나가요.",
        "text": "<span class='red'><b>Space</b></span>는 대시! 지나간 길의 탄을 지워요. 제가 탄을 쏠 테니 그 사이를 <span class='red'><b>3번</b></span> 뚫고 나와 보세요!" },
      { "key": "Space", "do": "bump", "n": 3, "act": "drift", "tip": "저한테 대시로 쾅!", "when": "적이 바짝 붙었을 때나 길을 막을 때, 쾅 밀어내고 지나가요.",
        "text": "대시는 <span class='red'><b>공격</b></span>도 돼요! 부딪힌 적은 다치고 밀려나요. 저를 향해 달려와 <span class='red'><b>3번</b></span> 쾅 부딪혀 보세요!" },
      { "key": "Shift", "do": ["pass", "phase"], "n": 3, "sum": true, "act": "rushfire", "say": 7, "tip": "닿기 직전에 Shift 짧게! (게이지 아껴요)", "when": "돌진하는 적, 도저히 못 피할 탄이 올 때! Shift 게이지(왼쪽 SH 칸)는 누르는 동안 닳고, 다 닳으면 잠깐 못 써요. 꼭 필요할 때만 짧게 써요.",
        "text": "<span class='red'><b>Shift</b></span>를 누르는 동안 적도 탄도 나를 통과해요. 제가 탄을 쏘고, <span class='sky'><b>하늘색 길</b></span>을 보여 준 뒤 그 길로 돌진도 할게요. 어느 쪽이든 합쳐서 <span class='red'><b>3번</b></span>만 통과해 보세요! Shift는 <span class='red'><b>게이지</b></span>가 있어서 오래 누르면 닳아요. 닿기 직전에 짧게!" },
      { "key": "right", "do": "block", "n": 3, "act": "stream", "drag": "erase", "tip": "오른쪽 버튼을 누른 채 끌어 탄을 막아요", "when": "탄이 많이 날아올 때! 탄이 오는 쪽에 선을 그어 벽을 세우고 그 뒤에서 싸워요.",
        "text": "<span class='red'><b>마우스 오른쪽</b></span>을 누른 채 <span class='red'><b>쭉 끌면</b></span> 선이 그려져요. 그 선이 탄을 막아요. 저와 땍꾸님 사이에 그어 <span class='red'><b>3번</b></span> 막아 보세요!" },
      { "key": ["Q", "left"], "do": "hold", "n": 3, "say": 6, "act": "follow", "drag": "hold", "tip": "Q 누르고, 왼쪽 버튼을 누른 채 저한테 끌어요", "when": "적이 많아질 때! 몰려오는 적들 위로 길게 그으면 한꺼번에 묶어 두고 하나씩 지울 수 있어요.",
        "text": "<span class='red'><b>Q</b></span>를 누르고 <span class='red'><b>마우스 왼쪽</b></span>을 누른 채 <span class='red'><b>쭉 끌면</b></span> 퀵마스크! 선에 닿은 적은 못 움직여요. 제 몸 위로 <span class='red'><b>3번</b></span> 그어 보세요! <span class='red'><b>Q</b></span>를 한 번 더 누르면 펜으로 돌아와요." },
      { "key": ["E", "left"], "do": "push", "n": 3, "say": 6, "act": "cling", "tip": "E 누르고, 붙은 저를 왼쪽 클릭", "when": "적에게 둘러싸였을 때! 붙은 적을 밀어내고 가까운 탄도 같이 지워요.",
        "text": "<span class='red'><b>E</b></span>는 지우개! 바짝 붙은 적을 밀쳐 내고 가까운 탄도 지워요. E를 누르고 <span class='red'><b>마우스 왼쪽</b></span>으로 저를 <span class='red'><b>3번</b></span> 밀어내 보세요! <span class='red'><b>E</b></span>를 한 번 더 누르면 펜으로 돌아와요." },
      { "key": "C", "do": "pierce", "n": 3, "act": "line", "tip": "커서를 저한테 두고 외쳐요", "when": "적이 줄지어 몰려올 때! 한 번 외치면 줄 선 적을 모두 꿰뚫어요.",
        "text": "<span class='red'><b>C</b></span>는 외침! 말풍선이 커서 쪽으로 적을 모두 뚫고 날아가요. 꼬마 봇을 부를 테니 한 번에 꿰뚫어 보세요! <span class='red'><b>3번</b></span>!" },
      { "key": "F", "do": "stun", "n": 3, "act": "run", "tip": "커서를 저한테 두고 던져요", "when": "빨리 돌아다니는 적이나 단단한 적을 잠깐 세워 둘 때! 멈춘 동안 펜으로 몰아쳐요.",
        "text": "<span class='red'><b>F</b></span>는 페인트통! 커서 자리에 떨어지고, 맞은 적은 2초 멈춰요. 돌아다니는 저를 <span class='red'><b>3번</b></span> 맞혀 보세요!" },
      { "key": "R", "do": ["special", "slow"], "fill": true, "act": "ring", "tip": "R로 느리게 만들고 버텨요", "when": "R은 아껴 두었다가 보스 앞이나 탄이 화면을 덮을 때 쓰세요. 쓰면 클리피는 0개부터 다시 모아요.",
        "say": 7,
        "text": "적을 지우면 가끔 <span class='red'><b>클리피</b></span>가 떨어져요. 주워서 <span class='red'><b>10개</b></span>를 모으면(오른쪽 클리피 칸이 10/10) 필살기 <span class='red'><b>R</b></span>! 10초 동안 나만 빼고 다 느려져요. 지금은 채워 드릴게요. 탄이 쏟아질 때 눌러 보세요!" },
      { "key": "Enter", "do": "read", "say": 9, "tip": "다 읽었으면 Enter",
        "text": "하나 더! 오른쪽 레이어 칸의 <span class='red'><b>몰입</b></span> 게이지는 시간이 지나면 저절로 차고, 적을 지우면 더 차요. 안 맞고 방을 정리하면 크게 차요. 가득 차면 <span class='red'><b>10초</b></span> 동안 다음 형태로 강해져요(붉은 아우라). 끝나면 <span class='red'><b>3초</b></span> 동안 조금 느려지니 조심!" },
      { "key": ["Space", "Shift", "right", "Q", "E", "C", "F"], "do": ["dash", "guard", "brush", "mask", "eraser", "shout", "lob"], "act": "trio", "say": 6, "tip": "R 말고 배운 기술을 한 번씩!",
        "text": "마지막 복습! 제가 <span class='red'><b>셋</b></span>으로 늘어날게요. <span class='red'><b>R</b></span> 말고 배운 기술을 <span class='red'><b>한 번씩</b></span> 다 써 보세요. 해낸 글쇠는 초록으로 바뀌어요!" }
    ],
    "outro": [
      ["매니저 @nightbot", "하나만 더! 플레이 중에 <span class='red'><b>Ctrl+S</b></span>를 누르면 저장돼요. 층마다 한 번! 쓰러지거나 새로고침해도 로비의 <span class='sky'><b>이어하기</b></span>로 저장한 층부터 다시 할 수 있어요."],
      ["매니저 @nightbot", "삐빅! 조작 확인 완료. 저는 채팅창에서 도배를 막고 있을게요. 이제 아래 문으로 내려가면 돼요!"],
      ["땍꾸", "고마워요, 나이트봇! 그럼 다들 데리러 가 볼까요?", {"expr": "smile"}]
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
