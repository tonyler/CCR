import json,glob,base64
from PIL import Image
F=[f for p in sorted(glob.glob('../out/spr/*.json')) for f in json.load(open(p))]
F.sort(key=lambda f:(-f['h'],f['n'],f['k'],f['i']));W=2048;x=y=rh=0
for f in F:
    if x+f['w']+1>W:x=0;y+=rh+1;rh=0
    f['x'],f['y']=x,y;x+=f['w']+1;rh=max(rh,f['h'])
H=(y+rh+3)//4*4;A=Image.new('RGBA',(W,H));N=Image.new('RGBA',(W,H));at={};q=[v&0xF8 for v in range(256)]
for f in F:
    z=(f['w'],f['h']);a=Image.frombytes('RGBA',z,base64.b64decode(f['A']));m=a.getchannel('A').point(lambda v:255 if v else 0);n=Image.frombytes('RGBA',z,base64.b64decode(f['N']));r,g,e,_=n.split();n=Image.merge('RGBA',(r.point(q),g.point(q),e,m));A.paste(a,(f['x'],f['y']),m);N.paste(n,(f['x'],f['y']),m)
    t=at.setdefault(f['n'],{'d':{}});t['d'][f['k'][:-1]]=f['d'];t.setdefault(f['k'],{})[f['i']]=[f['x'],f['y'],f['w'],f['h'],f['ox'],f['oy'],f['t']]
for t in at.values():
    for k in t:
        if k!='d':t[k]=[t[k][i] for i in range(len(t[k]))]
for n,a in(('spr',A),('sprn',N)):a.save(f'../out/{n}.webp',lossless=True,quality=80,method=5,exact=False)
json.dump(at,open('../out/atlas.json','w'),separators=(',',':'));print(len(F),'frames',W,H)
