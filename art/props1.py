# Blender: sculpt every prop as real masonry / bark / iron, bake AO into vertices, export packed mesh
import bpy,bmesh,math,random,struct,json,sys
from mathutils import Vector,Matrix,noise
from mathutils.bvhtree import BVHTree
OUT=sys.argv[-1]
# material ids match texture atlas order; 8 iron 9 gold 10 glow 11 cloth
M=dict(cobble=0,stone=1,wood=2,bark=3,earth=4,pebble=5,moss=6,roof=7,iron=8,gold=9,glow=10,cloth=11,bone=12)
props={}
class P:
    def __init__(s,name,seed=1): s.V=[];s.F=[];s.n=name;random.seed(seed);s.cur=1
    def add(s,bm,mat,tint=None):
        bmesh.ops.triangulate(bm,faces=bm.faces);bm.verts.ensure_lookup_table();o=len(s.V);t=random.random() if tint is None else tint
        for v in bm.verts:s.V.append(v.co.copy())
        for f in bm.faces:s.F.append((tuple(o+v.index for v in f.verts),mat,t))
        bm.free()
    def block(s,c,d,mat='stone',rot=0,rough=.05,bev=.06,tilt=0,cuts=1,tint=None):
        bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=d,verts=bm.verts)
        bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(d)*.3),segments=1,affect='EDGES')
        if cuts:bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if e.calc_length()>.3],cuts=cuts,use_grid_fill=True)
        q=random.random()*99
        for v in bm.verts:v.co+=noise.noise_vector(v.co*2.3+Vector((q,q,q)))*rough
        bm.transform(Matrix.Translation(c)@Matrix.Rotation(rot,4,'Z')@Matrix.Rotation(tilt,4,'Y')@Matrix.Rotation(random.uniform(-.02,.02),4,'X'));s.add(bm,M[mat],tint)
    def rock(s,c,r,mat='stone',sub=2,rough=.35):
        bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=sub,radius=1);q=random.random()*99
        for v in bm.verts:
            n=noise.fractal(v.co*1.1+Vector((q,0,q)),1,2,4);f=1+n*rough;v.co*=f;v.co=Vector((v.co.x*r[0],v.co.y*r[1],max(v.co.z,-.35)*r[2]))
        bm.transform(Matrix.Translation(c)@Matrix.Rotation(random.random()*6,4,'Z'));s.add(bm,M[mat])
    def tube(s,pts,rs,mat='bark',seg=9,rough=.04,cap=True):
        bm=bmesh.new();rings=[];q=random.random()*99
        for i,p in enumerate(pts):
            p=Vector(p);d=(Vector(pts[min(i+1,len(pts)-1)])-Vector(pts[max(i-1,0)])).normalized();a=d.cross(Vector((0.13,1,0.1))).normalized();b=d.cross(a);R=[]
            for k in range(seg):
                t=k/seg*2*math.pi;v=p+(a*math.cos(t)+b*math.sin(t))*rs[i]*(1+.18*noise.noise(Vector((math.cos(t)*2+q,math.sin(t)*2,i*.5)))*(rough>0));R.append(bm.verts.new(v+noise.noise_vector(v*3)*rough))
            rings.append(R)
        for i in range(len(rings)-1):
            for k in range(seg):bm.faces.new((rings[i][k],rings[i][(k+1)%seg],rings[i+1][(k+1)%seg],rings[i+1][k]))
        if cap:bm.faces.new(rings[-1]);bm.faces.new(rings[0][::-1])
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces);s.add(bm,M[mat])
    def done(s,ao=1.6):
        bvh=BVHTree.FromPolygons([tuple(v) for v in s.V],[f[0] for f in s.F]);N=[Vector() for _ in s.V]
        for f,_,_ in s.F:
            n=(s.V[f[1]]-s.V[f[0]]).cross(s.V[f[2]]-s.V[f[0]])
            for i in f:N[i]+=n
        dirs=[];
        for i in range(28):
            z=1-(i+.5)/28;r=math.sqrt(1-z*z);t=i*2.39996;dirs.append(Vector((r*math.cos(t),r*math.sin(t),z)))
        AO=[]
        for v,n in zip(s.V,N):
            n.normalize() if n.length else None;q=n.to_track_quat('Z','Y').to_matrix() if n.length else Matrix.Identity(3);h=0
            for d in dirs:
                w=q@d;o=v+n*.03
                if w.z<0 and o.z+w.z*ao<0:h+=.7;continue
                r=bvh.ray_cast(o,w,ao)
                if r[0]:h+=1-r[3]/ao*.6
            AO.append(max(0,1-h/28*1.25))
        # unshared by (mat,tint) already since each piece is own verts
        vm=[(1,0)]*len(s.V)
        for f,m,t in s.F:
            for i in f:vm[i]=(m,t)
        props[s.n]=dict(v=s.V,n=N,ao=AO,m=vm,f=[f[0] for f in s.F]);print(s.n,len(s.V),len(s.F))
# Blender coords: x right, y = away from camera, z up
def wall(p,x0,x1,y,h,depth=.7,ruin=None,bh=.42,bl=.85,gap=None):
    r=0;z=0
    while z<h:
        H=bh*random.uniform(.88,1.12);x=x0+(0 if r%2 else -bl*.45)
        while x<x1:
            L=bl*random.uniform(.7,1.25);a=max(x,x0);b=min(x+L,x1);cx=(a+b)/2;x+=L
            if b-a<.16:continue
            top=ruin(cx) if ruin else h
            if z+H*.5>top or (gap and gap(cx,z+H/2)):continue
            p.block((cx,y+random.uniform(-.04,.04),z+H/2),(b-a-.025,depth*random.uniform(.92,1.08),H-.025),rot=random.uniform(-.015,.015),cuts=1 if L>.5 else 0)
        z+=H;r+=1
def column(p,x,y,h,r=.42,broken=False):
    p.block((x,y,.16),(r*2.9,r*2.9,.32));p.block((x,y,.42),(r*2.5,r*2.5,.22))
    z=.53
    while z<h:
        H=random.uniform(.55,.8);bm=bmesh.new();n=16;bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r*.985,depth=H-.02);bm.verts.ensure_lookup_table()
        for i,v in enumerate(bm.verts):
            a=math.atan2(v.co.y,v.co.x);k=round(a/(2*math.pi)*n);f=.86 if k%2 else 1.04;v.co.x*=f;v.co.y*=f
        bmesh.ops.subdivide_edges(bm,edges=[e for e in bm.edges if abs(e.verts[0].co.z-e.verts[1].co.z)>.3],cuts=1);last=z+H>=h
        for v in bm.verts:
            v.co+=noise.noise_vector(v.co*3+Vector((x,y,z)))*.05
            if broken and last and v.co.z>0:v.co.z+=noise.noise(v.co*3)*.5
        bm.transform(Matrix.Translation((x+random.uniform(-.02,.02),y,z+H/2))@Matrix.Rotation(random.random(),4,"Z"));p.add(bm,1);z+=H
    if not broken:p.block((x,y,z+.12),(r*2.5,r*2.5,.24));p.block((x,y,z+.38),(r*3.1,r*3.1,.28));return z+.52
def garch(p,xa,xb,y,z0,rise,depth=.8,th=.55,frm=0,to=1,n=9):
    # pointed gothic arch of voussoirs
    w=(xb-xa)/2;R=(rise*rise+w*w)/(2*w);am=math.asin(min(1,rise/R))
    for side in(0,1):
        for i in range(n):
            t=(i+.5)/n;u=t/2 if side==0 else 1-t/2
            if not frm<=u<=to:continue
            a=am*t;px=xa+R-R*math.cos(a);pz=z0+R*math.sin(a);cx=R-(R+th/2)*math.cos(a)+xa;cz=z0+(R+th/2)*math.sin(a)
            if side:cx=xa+xb-cx
            ang=a if side==0 else -a
            p.block((cx,y,cz),(th,depth*random.uniform(.94,1.06),R*am/n*1.12),tilt=ang)
def rubble(p,x0,x1,y0,y1,n,s=.3):
    for _ in range(n):
        d=random.uniform(.5,1.2)*s;p.block((random.uniform(x0,x1),random.uniform(y0,y1),d*.3),(d*1.4,d,d*.8),rot=random.random()*3,tilt=random.uniform(-.4,.4),cuts=0)
# --- abbey facade
p=P('abbey',3)
rn=lambda x:7.6+1.6*math.sin(x*.9+1)-abs(x)*.10+noise.noise(Vector((x*1.3,2,0)))*1.8
def gp(x,z):
    for c,w,h in((0,1.9,4.0),(-6.2,1.0,3.6),(6.2,1.0,3.6)):
        zz=z-(0 if c==0 else 1.4)
        if zz<0:continue
        base=h*.55
        if abs(x-c)<w and (zz<base or ((zz-base)/(h*.62))**1.6+(abs(x-c)/w)**1.4<1):return True
    return math.hypot(x,(z-6.9))<1.25
wall(p,-10,10,0,9.6,.9,rn,.5,1.0,gp)
garch(p,-1.9,1.9,-.25,2.2,2.6,1.2,.5)
for c in(-6.2,6.2):
    garch(p,c-1,c+1,-.2,3.4,2.0,1.1,.36,n=7);p.block((c,-.2,1.3),(2.6,1.2,.25));p.block((c,-.05,3.2),(.16,.2,3.6),cuts=2)
for i in range(18):
    a=i/18*2*math.pi;p.block((math.cos(a)*1.45,-.2,6.9+math.sin(a)*1.45),(.42,1.1,.5),tilt=-a)
for i in range(6):
    a=i/6*math.pi;p.block((0,0,6.9),(2.6,.16,.12),tilt=a,cuts=1)
for x in(-9.6,-3.7,3.7,9.6):
    h=rn(x)*.86;z=0;w=1.25
    while z<h:
        p.block((x,-.75+z*.05,z+.27),(w,1.3-z*.09,.54));z+=.55
    p.block((x,-.35,z+.1),(w*1.2,1,.22),tilt=.05)
rubble(p,-9,9,-2.6,-.8,34,.42);p.done(2.2)
# --- arcades & ruins
p=P('arcade',5)
t=column(p,-3,0,3.1);column(p,0,0,3.1);column(p,3,0,2.2,broken=True)
garch(p,-2.75,-.25,0,t,1.7,.75,.42);garch(p,.25,2.75,0,t,1.7,.75,.42,0,.34)
wall(p,-3.4,-.2,0,1.1,.7,lambda x:.9+.35*math.sin(x*3));
for v in p.V[-1:]:pass
rubble(p,.6,4.2,-1.2,.8,12,.42);p.done()
p=P('column',6);column(p,0,0,3.6);p.done()
p=P('colbroken',7);column(p,0,0,1.5,broken=True);rubble(p,-1,1,-1,.6,5,.35);p.done()
p=P('ruinA',8);wall(p,-2.2,2.2,0,2.6,.75,lambda x:1.5+x*.42+.4*math.sin(x*4));rubble(p,-2.6,2.4,-1.1,-.4,8,.36);p.done()
p=P('ruinB',9);wall(p,-1.3,1.3,0,1.7,.9,lambda x:1.35+.35*math.sin(x*5));p.done()
p=P('retain',10)  # retaining wall 6 wide, irregular fieldstone
for r in range(6):
    x=-3
    while x<3:
        w=random.uniform(.4,.8);p.rock((x+w/2,random.uniform(-.06,.06),.2+r*.38),(w*.56,.4,.27),sub=1,rough=.25);x+=w*.95
p.done(1.1)
# --- sluice + bridge over the fall
p=P('sluice',11)
for s in(-1,1):
    for r in range(8):
        for k in range(2):p.block((s*(3.0+k*.8*(1 if r%2 else .96)),-.1,.24+r*.46-.6),(.84,1.7,.45),cuts=1)
    p.block((s*3.4,-.1,3.05),(1.9,2,.25))
for i in range(17):p.block((-2.9+i*.363,.1+random.uniform(-.05,.05),2.62+.1*math.sin(i/16*math.pi)),(.33,2.2,.12),'wood',cuts=1,rot=random.uniform(-.03,.03))
for y in(-.9,1.1):
    for x in(-2.6,-1.3,0,1.3,2.6):p.block((x,y,3.1),(.17,.17,1.1),'wood',cuts=0)
    p.tube([(-3,y,3.55),(-1,y,3.5),(1,y,3.52),(3,y,3.56)],[.075]*4,'wood',6,.01)
    p.tube([(-3,y,3.1),(0,y,3.05),(3,y,3.1)],[.055]*3,'wood',6,.01)
p.block((0,-1.05,2.42),(6,.22,.3),'wood',cuts=2);p.done()
# --- bonfire with coiled sword
p=P('bonfire',12)
for i in range(11):
    a=i/11*2*math.pi;p.rock((math.cos(a)*.86,math.sin(a)*.86,.08),(.24,.2,.24),sub=1)
for i in range(8):
    a=random.random()*6.28;p.tube([(math.cos(a)*.6,math.sin(a)*.6,.06),(math.cos(a+.3)*.12,math.sin(a+.3)*.12,.42)],[.07,.05],'bark',6,.01)
for i in range(5):p.rock((random.uniform(-.4,.4),random.uniform(-.4,.4),.1),(.16,.16,.12),'glow',1)
p.block((0,0,.95),(.13,.05,1.5),'iron',cuts=0,bev=.02)
co=[(math.cos(t*.7)*.11,math.sin(t*.7)*.11,.4+t*.045) for t in range(24)];p.tube(co,[.035]*24,'iron',5,0)
p.block((0,0,1.7),(.62,.09,.09),'iron',cuts=0,bev=.03);p.tube([(0,0,1.7),(0,0,2.15)],[.045,.045],'iron',6,0);p.rock((0,0,2.2),(.09,.09,.09),'gold',1,.05);p.done(.8)
# --- altar & chest
p=P('altar',13)
for i,(w,d,h) in enumerate(((5,3.2,.24),(4.1,2.5,.24),(3.2,1.8,.24))):
    n=int(w/.8)
    for k in range(n):
        for j in range(int(d/.8)):p.block((-w/2+(k+.5)*w/n,-d/2+(j+.5)*d/int(d/.8),i*.24+.12),(w/n-.02,d/int(d/.8)-.02,h),cuts=0)
p.done()
p=P('chest',14)
p.block((0,0,.3),(1.2,.72,.56),'wood',bev=.04)
bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=14,radius1=.37,radius2=.37,depth=1.2);bm.transform(Matrix.Translation((0,0,.6))@Matrix.Rotation(math.pi/2,4,'Y'));p.add(bm,2,.4)
for x in(-.5,0,.5):
    p.block((x,0,.3),(.11,.78,.6),'gold',cuts=0,bev=.02);p.tube([(x,math.cos(a/8*math.pi)*.39,.6+math.sin(a/8*math.pi)*.39) for a in range(9)],[.06]*9,'gold',5,0)
p.block((0,-.4,.56),(.24,.08,.28),'gold',cuts=0,bev=.02);p.block((0,-.45,.55),(.09,.05,.12),'glow',cuts=0,bev=.01);p.done(.8)
# --- brazier
p=P('brazier',15)
for i in range(3):
    a=i/3*2*math.pi+.4;p.tube([(math.cos(a)*.5,math.sin(a)*.5,0),(math.cos(a)*.13,math.sin(a)*.13,.6),(math.cos(a)*.36,math.sin(a)*.36,1.2)],[.05,.045,.05],'iron',6,0)
p.tube([(0,0,1.02),(0,0,1.1),(0,0,1.28),(0,0,1.42)],[.16,.36,.5,.54],'iron',12,0)
for i in range(9):
    a=i/9*2*math.pi;p.block((math.cos(a)*.52,math.sin(a)*.52,1.52),(.07,.07,.22),'iron',cuts=0,bev=.01)
for i in range(8):p.rock((random.uniform(-.3,.3),random.uniform(-.3,.3),1.45),(.15,.15,.13),'glow',1)
p.done(.7)
# --- nature
for i,(r,s) in enumerate((((1.0,.8,.85),21),((.62,.5,.5),22),((1.5,1.0,1.35),23))):
    p=P('rock%d'%i,s);p.rock((0,0,.1),r,'stone',3,.5);p.rock((r[0]*.8,-.3,.02),(r[0]*.35,r[1]*.35,r[2]*.3),'stone',2,.4);p.done()
p=P('log',24);p.tube([(-1.9,0,.34),(-1,.04,.36),(0,0,.35),(1,-.05,.34),(1.9,0,.36)],[.36,.34,.35,.33,.3],'bark',12,.05);p.tube([(.5,0,.5),(.7,-.3,.95)],[.12,.07],'bark',6,.02);p.done()
for k in range(3):
    p=P('tree%d'%k,30+k);h=5.2+k*.7;b=random.uniform(-.5,.5)
    p.tube([(0,0,-.1),(.05,0,.5),(b*.3,0,1.6),(b*.7,.1,3),(b,.1,h)],[.62,.42,.34,.27,.14],'bark',11,.06)
    for i in range(7):
        a=i/7*6.28+random.random();p.tube([(0,0,.42),(math.cos(a)*.55,math.sin(a)*.55,.16),(math.cos(a)*1.15,math.sin(a)*1.15,-.06)],[.2,.15,.05],'bark',6,.03)
    for i in range(7):
        a=i*2.4+k;z=2.3+i*.42;q=b*z/h;l=1.7-i*.12;p.tube([(q,.05,z),(q+math.cos(a)*l*.5,math.sin(a)*l*.5,z+.45),(q+math.cos(a)*l,math.sin(a)*l,z+1)],[.14,.09,.04],'bark',6,.03)
    p.done()
# graves & statue
p=P('grave',40);p.block((0,0,.5),(.62,.2,1.1),tilt=.06,cuts=1);p.block((0,-.02,1.05),(.44,.2,.3),tilt=.8);p.block((0,-.1,.06),(.9,.5,.14));p.done()
p=P('cross',41);p.block((0,0,.75),(.2,.18,1.6),tilt=-.07);p.block((-.04,0,1.12),(.86,.17,.2),tilt=-.07);p.block((0,0,.1),(.6,.5,.2));p.done()
p=P('statue',42)
p.block((0,0,.3),(1.5,1.5,.6),cuts=1);p.block((0,0,.75),(1.2,1.2,.3))
bm=bmesh.new();seg=44;prof=[(.88,.64,0),(1.2,.58,0),(1.6,.50,0),(2.0,.46,0),(2.3,.47,-.01),(2.5,.45,-.02),(2.62,.34,-.04),(2.72,.27,-.06),(2.84,.31,-.09),(2.98,.33,-.11),(3.12,.31,-.12),(3.26,.25,-.10),(3.38,.16,-.04),(3.46,.05,.03)];R=[]
for z,r,oy in prof:
    ring=[]
    for k in range(seg):
        a=k/seg*6.283;fo=max(0,min(1,(2.45-z)/1.2));q=r*(1+fo*.13*math.sin(a*9+z*.8)+fo*.06*math.sin(a*17));y=math.sin(a)*q*.82+oy
        fr=max(0,-math.sin(a)-.72)/.28
        if 2.76<z<3.2 and fr>0:y+=.30*min(1,fr*2.2)
        ring.append(bm.verts.new((math.cos(a)*q,y,z)))
    R.append(ring)
for i in range(len(R)-1):
    for k in range(seg):bm.faces.new((R[i][k],R[i][(k+1)%seg],R[i+1][(k+1)%seg],R[i+1][k]))
bm.faces.new(R[-1]);bm.faces.new(R[0][::-1]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);p.add(bm,M['stone'],.45)
for s in(-1,1):p.tube([(s*.32,0,2.6),(s*.42,-.2,2.15),(s*.06,-.42,2.05)],[.13,.11,.09],'stone',7,.01)
p.block((0,-.46,1.55),(.13,.07,1.5),cuts=0,bev=.02);p.block((0,-.46,2.2),(.5,.09,.1),cuts=0,bev=.02);p.done()
# flag stones step
p=P('steps',43)
for i in range(3):
    for k in range(4):p.block((-1.5+k,i*.5,i*.2+.05),(1.0-.02,.62,.3),cuts=0)
p.done()
# pack -> y up, z toward camera
buf=bytearray();idx={}
for n,d in props.items():
    nv=len(d['v']);o=len(buf)
    for v in d['v']:buf+=struct.pack('<3hH',*(int(max(-32767,min(32767,c*2000))) for c in(v.x,v.z,-v.y)),0)
    for q in d['n']:buf+=struct.pack('<4b',int(q.x*127),int(q.z*127),int(-q.y*127),0)
    for a,(m,t) in zip(d['ao'],d['m']):buf+=struct.pack('<4B',int(a*255),m,int(t*255),0)
    fo=len(buf)
    for f in d['f']:buf+=struct.pack('<3H',*f)
    while len(buf)%4:buf+=b'\0'
    idx[n]=[o,nv,fo,len(d['f'])*3]
assert all(len(d['v'])<65536 for d in props.values())
open(OUT+'/props.bin','wb').write(buf);json.dump(idx,open(OUT+'/props.json','w'));print('bytes',len(buf))
