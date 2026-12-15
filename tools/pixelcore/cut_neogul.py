import sys
from PIL import Image
from collections import deque
src=sys.argv[1]; out=sys.argv[2]
im=Image.open(src).convert('RGBA'); W,H=im.size; px=im.load(); KEY=px[1,1][:3]
near=lambda c: sum(abs(a-b) for a,b in zip(c[:3],KEY))<=24
seen=set(); q=deque([(x,y) for x in range(W) for y in (0,H-1)]+[(x,y) for y in range(H) for x in (0,W-1)])
while q:
    x,y=q.popleft()
    if (x,y) in seen or not(0<=x<W and 0<=y<H) or not near(px[x,y]): continue
    seen.add((x,y)); q.extend(((x+1,y),(x-1,y),(x,y+1),(x,y-1)))
for p in seen: px[p]=(0,0,0,0)
# holes the flood cannot reach (key grey shut in between an arm and the tail)
for y in range(H):
    for x in range(W):
        if px[x,y][3] and near(px[x,y]): px[x,y]=(0,0,0,0)
bb=im.getbbox(); print('all bbox',bb)
N=(W-8)//56
bot=max(im.crop((28+f*56-28,0,28+f*56+28,H)).getbbox()[3] for f in range(N))  # one ground line for every cell
print('ground',bot)
sh=Image.new('RGBA',(48*N,48),(0,0,0,0))
for f in range(N):
    cx=28+f*56; big=im.crop((cx-28,0,cx+28,H)); print(f,big.getbbox())
    sh.paste(im.crop((cx-24,bot-48,cx+24,bot)),(f*48,0))
sh.save(out)
