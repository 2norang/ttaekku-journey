import sys
from PIL import Image
from collections import deque
im=Image.open('shots/first.png').convert('RGBA'); W,H=im.size; px=im.load()
KEY=px[1,1][:3]
def near(c): return sum(abs(a-b) for a,b in zip(c[:3],KEY))<=24
# flood from image border over key-like pixels -> transparent
seen=set(); q=deque((x,y) for x in range(W) for y in (0,H-1)); q.extend((x,y) for y in range(H) for x in (0,W-1))
while q:
    x,y=q.popleft()
    if (x,y) in seen or not(0<=x<W and 0<=y<H): continue
    if not near(px[x,y]): continue
    seen.add((x,y)); q.extend(((x+1,y),(x-1,y),(x,y+1),(x,y-1)))
for x,y in seen: px[x,y]=(0,0,0,0)
im.save('shots/keyed.png')
def cell(cx,fy,size):
    return im.crop((cx-size//2, fy-size+1, cx+size//2, fy+1))  # fy = floor+1 row
out={}
for row,name in enumerate(['boss_neogul','boss_jumun','boss_inorang']):
    sh=Image.new('RGBA',(192,48),(0,0,0,0))
    for f in range(4):
        c=cell(28+f*56, 52+row*56+1, 48); sh.paste(c,(f*48,0))
        bb=Image.new('RGBA',(80,80)); 
    # report bbox of each frame in a bigger window
    for f in range(4):
        big=im.crop((28+f*56-28, 52+row*56-55, 28+f*56+28, 52+row*56+3)); print(name,f,big.getbbox(), 'size',big.size)
    out[name]=sh
for name,cx in (('notif_popup',14),('typo_bug',70)):
    fy=52+3*56-4+1
    big=im.crop((cx-14, fy-28, cx+14, fy+3)); print(name,big.getbbox())
    out[name]=cell(cx,fy,24)
for k,v in out.items(): v.save(f'shots/{k}.png')
