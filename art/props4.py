# open world pieces: craggy cliff panels, a cave mouth, stairs, a chest, a signpost, rowing boat
import sys
src=open(sys.argv[-1]+'/../../../ashen-path-v4/src/props.py').read()
exec(src.split('# --- abbey facade')[0]);PACK='#'+src.split('# pack ->')[1]
for k in range(3):
    p=P('cl%d'%k,200+k);z=-.35
    while z<2.75:
        h=random.uniform(.42,.8);x=-1.45+random.uniform(0,.3)
        while x<1.45:
            w=random.uniform(.6,1.25);d=.42+.22*(1-z/3)+random.uniform(-.1,.14)
            p.rock((x+w/2,.12+z*.05,z+h*.5),(w*.62,d,h*.66),'stone' if random.random()>.16 else 'earth',2,.42);x+=w*.86
        z+=h*.82
    for i in range(5):p.rock((-1.25+i*.62+random.uniform(-.1,.1),-.02,2.93),(random.uniform(.38,.55),.42,.16),'moss',2,.4)
    for i in range(3):
        x=random.uniform(-1.3,1.3);l=random.uniform(.5,1.3);p.tube([(x+.06*math.sin(j*1.7),-.42-.05*math.sin(j),2.95-j*l/4) for j in range(5)],[.05,.045,.035,.028,.012],'moss' if i else 'bark',5,.02)
    for i in range(3):p.rock((random.uniform(-1.3,1.3),-.55+random.uniform(-.15,.1),-.05),(random.uniform(.2,.42),.28,.24),'stone',1,.3)
    p.done(1.4)
p=P('cave',210)
# boulders around a 2.9 wide 2.7 high opening, propped by an old timber frame
for s in(-1,1):
    for i in range(6):p.rock((s*(1.78+random.uniform(0,.28)),random.uniform(-.2,.2),.1+i*.55),(.62+.1*(5-i)*.3,.72,.44),'stone',3,.4)
    for i in range(4):p.rock((s*(2.45+random.uniform(0,.2)),.15,.1+i*.62),(.6,.6,.45),'stone',2,.4)
for i in range(7):
    a=math.pi*(i+.5)/7;p.rock((-math.cos(a)*1.75,-.05+random.uniform(-.1,.1),2.55+math.sin(a)*.72),(.62,.8,.42),'stone',3,.4)
for i in range(6):p.rock((-1.7+i*.68,.05,3.5+.12*math.sin(i*2)-.05*abs(i-2.5)),(.55,.6,.2),'moss',2,.4)
for s in(-1,1):p.block((s*1.28,-.42,1.2),(.22,.24,2.5),'wood',rough=.03,cuts=3,tilt=s*.03)
p.block((0,-.44,2.5),(3.0,.28,.26),'wood',rough=.04,cuts=3,tilt=.02)
for i in range(4):
    x=-1.2+i*.8;p.tube([(x,-.62,2.75),(x+.05,-.72,2.45),(x-.03,-.7,2.2-.2*(i%2))],[.05,.04,.015],'moss',5,.02)
p.tube([(.95,-.6,2.42),(.95,-.62,2.16)],[.018,.018],'iron',5,0);p.block((.95,-.62,2.0),(.2,.2,.26),'glow',rough=0,cuts=0);p.block((.95,-.62,2.16),(.27,.27,.06),'iron',rough=0,cuts=0);p.block((.95,-.62,1.85),(.25,.25,.05),'iron',rough=0,cuts=0)
p.done(1.4)
p=P('stair',211)
for i in range(4):
    x=-1.35
    while x<1.3:
        w=min(random.uniform(.5,.95),1.4-x);p.block((x+w/2,.2+i*.4,.08+i*.25-.12),(w-.015,.5,.38),rough=.03,bev=.05,cuts=1);x+=w
for s in(-1,1):
    for i in range(3):p.block((s*1.58,.25+i*.53,.22+i*.33),(.36,.56,.7),rough=.05,bev=.07,cuts=1)
p.done(1.0)
p=P('chest0',212)
for i in range(3):p.block((0,-.33,.11+i*.17),(.98,.09,.165),'wood',rough=.012,cuts=1)
p.block((0,.33,.28),(.98,.09,.52),'wood',rough=.01);[p.block((s*.46,0,.28),(.09,.66,.52),'wood',rough=.01) for s in(-1,1)];p.block((0,0,.06),(.9,.62,.1),'wood',rough=.01)
for s in(-1,1):p.block((s*.36,-.37,.28),(.1,.05,.56),'iron',rough=.004,cuts=0);p.block((s*.5,-.32,.28),(.07,.1,.57),'iron',rough=.004,cuts=0)
p.block((0,-.37,.53),(1.04,.06,.07),'iron',rough=.004,cuts=0);p.block((0,.0,.36),(.8,.5,.1),'gold',rough=.05,cuts=2);p.done(.6)
p=P('chest1',213) # lid, hinge at the back edge
for i in range(5):
    a=math.pi*(i+.5)/5;p.block((0,-.36-math.cos(a)*.31,.02+math.sin(a)*.2),(1.02,.24,.07),'wood',rough=.01,cuts=1) if 0 else p.tube([(-.52,-.36-math.cos(a)*.3,math.sin(a)*.2),(.52,-.36-math.cos(a)*.3,math.sin(a)*.2)],[.115,.115],'wood',6,0)
for x in(-.36,.36):p.tube([(x,-.36-math.cos(math.pi*i/8)*.41,math.sin(math.pi*i/8)*.32) for i in range(9)],[.045]*9,'iron',5,0)
p.block((0,-.79,.0),(.2,.07,.24),'gold',rough=.004,cuts=0);p.done(.6)
p=P('sign',214)
p.block((0,0,.85),(.16,.16,1.9),'wood',rough=.03,cuts=3,tilt=.03);p.block((.22,-.11,1.52),(1.0,.07,.26),'wood',rough=.02,cuts=2,tilt=-.05);p.block((-.2,-.11,1.14),(.9,.07,.24),'wood',rough=.02,cuts=2,tilt=.07)
for i in range(4):p.rock((math.cos(i*1.6)*.2,math.sin(i*1.6)*.2,.03),(.17,.15,.13),'stone',1,.3)
p.done(.8)
p=P('boat',215)
for s in(-1,1):
    for r in range(3):p.tube([(-1.5+i*.375,s*(.18+.12*r+.3*math.sin(math.pi*min(1,(i+.6)/7))),.1+r*.15+.16*abs((i-4)/4)**2) for i in range(9)],[.085]*9,'wood',5,.01)
for i in range(4):p.block((-.9+i*.6,0,.08),(.55,.7,.06),'wood',rough=.01)
for x in(-.6,.5):p.block((x,0,.38),(.24,1.05,.06),'wood',rough=.01)
p.tube([(-.5,-.75,.55),(1.4,-.35,.5)],[.035,.035],'wood',5,0);p.done(.8)
exec(PACK)
