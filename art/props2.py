import sys
src=open(sys.argv[-1]+'/../../ashen-path-v4/src/props.py').read()
exec(src.split('# --- abbey facade')[0]);PACK='#'+src.split('# pack ->')[1]
def rock2(p,c,r,sub=4,rough=.42,flat=.0,mat='stone'):
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1);q=Vector((random.random()*99,random.random()*99,3))
    pl=[(Vector((random.gauss(0,1),random.gauss(0,1),random.gauss(0,.8))).normalized(),random.uniform(.62,.9)) for _ in range(9)]
    for v in bm.verts:
        d=v.co.normalized();m=1.0
        for n,k in pl:
            a=d.dot(n)
            if a>.05:m=min(m,k/a)
        m=m*.75+.25;m*=1+noise.fractal(d*1.7+q,1,2,5)*rough*.45;v.co=d*m;v.co=Vector((v.co.x*r[0],v.co.y*r[1],max(v.co.z,-.45)*r[2]))
    bm.transform(Matrix.Translation(c)@Matrix.Rotation(random.random()*6,4,'Z'));p.add(bm,M[mat],random.random())
yd=lambda x:.30+1.15*(math.cos(max(-1,min(1,x/5.2))*math.pi)+1)/2
A,B=2.75,1.16
p=P('bridge',51)
n=19
for i in range(n):
    t=(i+.5)/n*math.pi;c=Vector((math.cos(t)*(A+.17),0,math.sin(t)*(B+.17)-.1));nx=Vector((math.cos(t)/A,0,math.sin(t)/B)).normalized();ang=math.atan2(nx.x,nx.z)
    L=math.hypot(A*math.sin(t),B*math.cos(t))*math.pi/n
    for s in(-1,1):p.block((c.x,s*.66+random.uniform(-.02,.02),c.z),(L*1.06,1.28,.36),tilt=ang,rough=.035,cuts=2,tint=.45+random.random()*.5)
z=-.7;r=0
while z<1.5:
    H=random.uniform(.2,.27);x=-5.3+(r%2)*-.25
    while x<5.3:
        L=random.uniform(.38,.72);cx=x+L/2;x+=L;top=yd(cx)-.10
        if z+H>top+.06:continue
        if (cx/(A+.36))**2+((z+H/2+.1)/(B+.36))**2<1 or (abs(cx)<A+.30 and z<0.05):continue
        for s in(-1,1):p.block((cx,s*1.02+random.uniform(-.03,.03),z+H/2),(L-.02,.5,H-.015),rough=.03,cuts=1,bev=.05)
    z+=H;r+=1
for i in range(26):
    for k in range(4):
        x=-5.2+(i+.5)*.4+(k%2)*.1;sl=math.atan2(yd(x+.1)-yd(x-.1),.2)
        p.block((x,-.84+k*.56,yd(x)-.09+random.uniform(-.015,.015)),(.385,.54,.17),mat='stone',tilt=-sl,rough=.025,cuts=1,bev=.045)
for s in(-1,1):
    i=0;x=-5.05
    while x<5.05:
        L=random.uniform(.62,.9);cx=x+L/2;x+=L;sl=math.atan2(yd(cx+.1)-yd(cx-.1),.2);h=.30 if s<0 else .42
        p.block((cx,s*1.17,yd(cx)+h/2-.04),(L-.02,.30,h),tilt=-sl,rough=.035,cuts=2,bev=.07)
    for x in(-5.2,5.2):p.block((x,s*1.2,.42),(.5,.5,1.05),rough=.04,cuts=2,bev=.08);p.block((x,s*1.2,.99),(.6,.6,.14),rough=.03,cuts=1)
p.done(1.3)
for i,(r,s) in enumerate((((1.0,.8,.9),61),((.62,.52,.5),62),((1.6,1.1,1.45),63),((.8,.7,.32),64))):
    p=P('rk%d'%i,s);rock2(p,(0,0,.1),r,4 if i!=1 else 3)
    if i in(0,2):rock2(p,(r[0]*.95,-.35,.02),(r[0]*.38,r[1]*.36,r[2]*.32),3)
    p.done()
p=P('wall',65)
for r in range(8):
    x=-3
    while x<3:
        w=random.uniform(.34,.78);h=.155;p.block((x+w/2,random.uniform(-.07,.07)+r*.012,.12+r*.30),(w-.015,.72,.30),rot=random.uniform(-.05,.05),rough=.07,bev=.09,cuts=1);x+=w
for i in range(9):p.block((-2.7+i*.67,.05,2.5),(.64,.86,.16),rough=.04,cuts=2,rot=random.uniform(-.03,.03))
p.done(1.1)
for k in range(3):
    p=P('tr%d'%k,70+k);h=5.6+k*.6;b=random.uniform(-.7,.7);N0=16
    pts=[(0,0,-.15)]+[(b*(i/N0)**1.5+.13*math.sin(i*.8+k),.1*math.sin(i*.6+2*k),h*i/N0) for i in range(1,N0+1)];rs=[.72]+[.46*(1-i/N0*.72)+.2*math.exp(-i*.9) for i in range(1,N0+1)]
    p.tube(pts,rs,'bark',18,.07)
    for i in range(8):
        a=i/8*6.28+random.random()*.5;l=random.uniform(1.0,1.6);p.tube([(math.cos(a)*q*l,math.sin(a)*q*l,z) for q,z in((.1,.75),(.3,.42),(.52,.2),(.78,.08),(1,-.08))],[.24,.2,.15,.1,.04],'bark',9,.04)
    for i in range(10):
        a=i*2.4+k;z=2.5+i*.32;q=b*(z/h)**1.5;l=2.1-i*.1;p.tube([(q+math.cos(a)*l*t+.1*math.sin(t*7+i),math.sin(a)*l*t,z+1.3*t**1.4) for t in(0,.25,.5,.75,1)],[.17,.13,.10,.06,.03],'bark',8,.03)
    p.done()
p=P('lg',80);p.tube([(-1.9+i*.32,.05*math.sin(i),.32+.02*math.sin(i*2)) for i in range(13)],[.37,.35,.34,.35,.33,.34,.36,.33,.32,.31,.32,.30,.29],'bark',18,.06);p.tube([(.5,0,.5),(.62,-.15,.75),(.72,-.32,1)],[.13,.1,.06],'bark',9,.03);p.done()
p=P('lamp',81)
p.block((0,0,.12),(.42,.42,.3),rough=.03);p.tube([(0,0,.2),(.01,0,.9),(0,.01,1.6),(0,0,2.1)],[.075,.06,.055,.05],'wood',9,.01);p.tube([(0,0,2.05),(.14,0,2.13),(.34,0,2.12)],[.035,.03,.03],'iron',7,0)
p.tube([(.34,0,2.12),(.34,0,1.98)],[.012,.012],'iron',5,0);p.tube([(.34,0,1.98),(.34,0,1.94),(.34,0,1.88)],[.03,.12,.14],'iron',8,0)
for i in range(4):
    a=i/4*6.283+.78;p.block((.34+math.cos(a)*.115,math.sin(a)*.115,1.74),(.022,.022,.3),'iron',cuts=0,bev=.004)
p.rock((.34,0,1.72),(.075,.075,.11),'glow',2,.02);p.block((.34,0,1.57),(.24,.24,.04),'iron',cuts=0,bev=.01);p.done(.6)
exec(PACK)
