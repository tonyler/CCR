import sys
src=open(sys.argv[-1]+'/../../../ashen-path-v4/src/props.py').read()
exec(src.split('# --- abbey facade')[0]);PACK='#'+src.split('# pack ->')[1];M['ice']=13
def limb(p,a,d,l,r,dep,mat='bark'):
    # forked bare branches
    pts=[a];q=Vector(a);d=Vector(d).normalized();n=5
    for i in range(n):
        d=(d+Vector((random.uniform(-.28,.28),random.uniform(-.22,.22),random.uniform(-.05,.22)))).normalized();q=q+d*l/n;pts.append(tuple(q))
    rs=[r*(1-i/n*.55) for i in range(n+1)];p.tube(pts,rs,mat,11 if r>.2 else 8 if r>.07 else 5,.05 if r>.1 else .015)
    if dep>0:
        for k in range(3 if dep>1 else 2):
            j=random.randint(2,n);a2=random.uniform(-1.1,1.1);e=(d*.8+Vector((math.sin(a2+k*2.2)*.9,math.cos(a2+k*2.2)*.6,random.uniform(.0,.7)))).normalized();limb(p,pts[j],e,l*random.uniform(.5,.75),rs[j]*.68,dep-1,mat)
for k in(0,1):
    p=P('dead%d'%k,90+k)
    for i in range(6):
        a=i/6*6.28+.3;l=random.uniform(.7,1.2);p.tube([(math.cos(a)*q*l,math.sin(a)*q*l,z) for q,z in((.05,.6),(.3,.3),(.6,.12),(1,-.08))],[.2,.16,.1,.04],'bark',8,.03)
    limb(p,(0,0,-.1),(.12-.24*k,0,1),3.0,.34,3);p.done()
p=P('pine',93);p.tube([(.05*math.sin(i),.03*math.sin(i*2),i*.62-.1) for i in range(12)],[.27*(1-i/12.5) +.02 for i in range(12)],'bark',11,.05);
for i in range(5):
    a=i/5*6.28;p.tube([(math.cos(a)*q,math.sin(a)*q,z) for q,z in((.1,.4),(.32,.14),(.62,-.08))],[.13,.1,.04],'bark',7,.02)
p.done()
# ice crystals: six-sided shards leaning out of one root
def shard(p,c,d,l,r,mat):
    bm=bmesh.new();d=Vector(d).normalized();a=d.cross(Vector((.2,1,.1))).normalized();b=d.cross(a);R=[];o=random.random()
    for z,k in((-.1,.8),(.62,1),(.8,.72)):
        R.append([bm.verts.new(Vector(c)+d*l*z+(a*math.cos(t*1.0472+o)+b*math.sin(t*1.0472+o))*r*k*(1 if t%2 else .82)) for t in range(6)])
    tip=bm.verts.new(Vector(c)+d*l+a*r*.2)
    for u,v in((0,1),(1,2)):
        for t in range(6):bm.faces.new((R[u][t],R[u][(t+1)%6],R[v][(t+1)%6],R[v][t]))
    for t in range(6):bm.faces.new((R[2][t],R[2][(t+1)%6],tip))
    # split the edges so every facet stays flat
    bmesh.ops.split_edges(bm,edges=bm.edges[:]);p.add(bm,M[mat],random.random())
p=P('crys',94)
for i in range(11):
    a=i*2.4;t=.12+i*.055;shard(p,(math.cos(a)*i*.055,math.sin(a)*i*.045,0),(math.sin(t)*math.cos(a),math.sin(t)*math.sin(a)*.7,math.cos(t)),2.3*(1-i*.065)*random.uniform(.8,1.1),.30*(1-i*.05),'ice')
for i in range(5):p.rock((math.cos(i*1.3)*.75,math.sin(i*1.3)*.6,.02),(.3,.26,.2),'stone',2)
p.done(1.0)
# basalt: broken hexagonal columns
p=P('basalt',95);u=.40
for i in range(-4,5):
    for j in range(-2,3):
        x=(i+(j%2)*.5)*u*1.75;y=j*u*1.52;q=math.hypot(x*.62,y*1.2);h=2.6*math.exp(-q*q*.55)+random.uniform(-.1,.5)
        if q>2.0 or h<.15:continue
        bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=6,radius1=u*.99,radius2=u*.94,depth=h+.4);bmesh.ops.bevel(bm,geom=bm.edges[:],offset=.035,segments=1,affect='EDGES');bm.transform(Matrix.Translation((x,y,h/2-.2))@Matrix.Rotation(random.uniform(-.05,.05),4,'X')@Matrix.Rotation(math.pi/6,4,'Z'));p.add(bm,M['stone'],random.random())
p.done(1.2)
p=P('fence',96)
for i in range(13):
    x=-1.8+i*.3;h=1.25+(.18 if i%6==0 else 0)+random.uniform(-.03,.03);l=random.uniform(-.03,.03)
    if i in(8,):h=.55
    p.tube([(x,0,-.1),(x+l,0,h)],[.03,.026] if i%6 else [.055,.05],'iron',6,0)
    if h>.6:p.tube([(x+l,0,h),(x+l,0,h+.05),(x+l,0,h+.17)],[.02,.055,.004],'iron',6,0)
for z in(.25,1.02):p.tube([(-1.85,0,z),(0,.0,z-.02),(1.85,0,z)],[.026]*3,'iron',6,0)
for x in(-1.95,1.95):p.block((x,0,.5),(.34,.34,1.2),rough=.04,cuts=1);p.block((x,0,1.16),(.44,.44,.14),rough=.03);p.rock((x,0,1.36),(.15,.15,.16),'stone',2,.1)
p.done(.8)
# banner on a pole
p=P('flag',97);p.tube([(0,0,-.1),(.02,0,1.5),(-.02,0,3.3)],[.06,.05,.04],'wood',8,.01);p.tube([(-.1,0,3.05),(.95,0,3.1)],[.03,.025],'wood',6,.005)
bm=bmesh.new();nx,nz=10,16;V=[[None]*(nz+1) for _ in range(nx+1)]
for i in range(nx+1):
    for j in range(nz+1):
        t=j/nz;ln=1.75-.35*abs(math.sin(i*1.3))-.25*(i%3==0);V[i][j]=bm.verts.new((.05+i/nx*.82+.05*math.sin(t*5)*t,.10*math.sin(i*.9+t*4)*t+.02,3.04-t*ln))
for i in range(nx):
    for j in range(nz):
        bm.faces.new((V[i][j],V[i+1][j],V[i+1][j+1],V[i][j+1]))
W=[[bm.verts.new((v.co.x,v.co.y+.012,v.co.z)) for v in c] for c in V]
for i in range(nx):
    for j in range(nz):bm.faces.new((W[i][j],W[i][j+1],W[i+1][j+1],W[i+1][j]))
p.add(bm,M['cloth'],.5)
for i in range(4):p.rock((math.cos(i*1.6)*.2,math.sin(i*1.6)*.18,.04),(.2,.18,.16),'stone',2)
p.done(.8)
# great furnace: arch mouth full of embers under a heavy hood
p=P('forge',98);r=0;z=0
while z<5.2:
    h=random.uniform(.34,.46);x=-3.4+(r%2)*-.3;w0=3.4 if z<3.6 else 3.4-(z-3.6)*.9
    while x<3.4:
        w=random.uniform(.55,1.05);cx=x+w/2;x+=w
        if abs(cx)>w0:continue
        zc=z+h/2
        if abs(cx)<1.75 and zc<1.5 or zc>=1.5 and math.hypot(cx,zc-1.5)<1.95:continue
        p.block((cx,random.uniform(-.06,.06),zc),(w-.02,1.5,h-.02),rough=.05,cuts=1,bev=.07)
    z+=h;r+=1
for i in range(15):
    t=(i+.5)/15*math.pi;p.block((math.cos(t)*1.98,-.42,1.5+math.sin(t)*1.98),(.44,.9,.52),tilt=-t+math.pi/2,rough=.04,cuts=1,bev=.07,tint=.9)
for s in(-1,1):
    for k in range(4):p.block((s*1.98,-.42,.2+k*.37),(.52,.9,.35),rough=.04,cuts=1)
    p.tube([(s*3.0,-.85,-.1),(s*3.0,-.85,4.6)],[.36,.3],'stone',12,.03);p.block((s*3.0,-.85,4.7),(.95,.95,.3),rough=.04);p.block((s*3.0,-.85,.15),(1,1,.4),rough=.04)
p.block((0,-.2,-.05),(3.6,1.3,.5),rough=.05,cuts=2)
for i in range(46):p.rock((random.uniform(-1.6,1.6),random.uniform(-.35,.5),.28+random.random()*.28),(.24,.2,.18),'glow' if random.random()<.62 else 'iron',1,.3)
bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(3.7,.1,3.6),verts=bm.verts);bm.transform(Matrix.Translation((0,.62,1.7)));p.add(bm,M['iron'],.2)
for i in range(7):x=-1.5+i*.5;p.tube([(x,-.55,.15),(x,-.55,1.5+math.sqrt(max(0,1.9*1.9-x*x))-.05)],[.05,.05],'iron',7,0)
for z in(1.1,2.2):p.tube([(-1.75,-.55,z),(1.75,-.55,z)],[.05,.05],'iron',7,0)
p.done(1.2)
exec(PACK)
