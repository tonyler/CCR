// The people of the village: they walk their routes, stop, look round, step aside and say a few words. No graphics in here.
// They are not part of the fight, so nothing can hit them, and they never stand in anyone's way.
import{cl}from'../rules/ground.ts';
const PACE={merchant:1.05,elder:.72,woman:1.15,labourer:1.25,child:2.1},ROOM=1.15,HEAR=2.4,HURRY=1.9;
export class Folk{
 // o.keep(x,z) gives back the nearest place to stand as [x,z]; o.on({p,text}) is told when someone speaks
 constructor(J,o){Object.assign(this,{J,rnd:o.rnd,keep:o.keep||((x,z)=>[x,z]),on:o.on||(()=>{}),mood:'day',t:0,quiet:0,last:'',P:[]});
  for(const r of J.routes)r.looks.forEach((look,i)=>{const n=r.points.length,k=Math.floor(i*n/r.looks.length)%n,[x,z]=r.points[k];
   this.P.push({look,r,to:(k+1)%n,x,z,px:x,pz:z,vx:0,vz:0,face:1,view:0,a:'idle',t:this.rnd()*2,rp:0,wait:this.rnd()*2,side:(this.rnd()-.5)*.7,pace:PACE[look]||1.1,said:0,stuck:0,talk:0,on:true})})}
 // after dusk only a few are left, and they hurry
 set(mood){this.mood=mood;this.P.forEach((p,i)=>{p.on=mood==='day'||i%4===1&&p.look!=='child';p.wait=0})}
 goal(p){const R=p.r.points,n=R.length,b=R[p.to],a=R[(p.to+n-1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[b[0]-(b[1]-a[1])/l*p.side,b[1]+(b[0]-a[0])/l*p.side]}
 look(p,x,z){if(Math.abs(z)>Math.abs(x)*1.4)p.view=z>0?2:3;else{p.view=0;p.face=x<0?-1:1}}
 step(dt,h){this.t+=dt;this.quiet-=dt;
  for(const p of this.P){if(!p.on)continue;p.px=p.x;p.pz=p.z;p.t+=dt;p.talk-=dt;p.said-=dt;
   const dx=p.x-h.x,dz=p.z-h.z,d=Math.hypot(dx,dz)||.01,day=this.mood==='day';let wx=0,wz=0;
   if(p.wait>0||p.talk>0)p.wait-=dt;
   else{const[gx,gz]=this.goal(p),x=gx-p.x,z=gz-p.z,l=Math.hypot(x,z),v=p.pace*(day?1:HURRY);
    if(l<.35||p.stuck>2){p.to=(p.to+1)%p.r.points.length;p.stuck=0;const q=p.r.pause||0;p.wait=day&&this.rnd()<.7?q*(.5+this.rnd()):0}
    else{wx=x/l*v;wz=z/l*v;
     // someone ahead: go round on the side that is already nearer
     const X=x/l,Z=z/l,side=(ox,oz,far)=>{const e=Math.hypot(ox,oz);if(e>far||e<.01||-(ox*X+oz*Z)/e<.35)return;const q=(oz*X-ox*Z>=0?1:-1)*(1-e/far)*1.6*v;wx-=Z*q;wz+=X*q};
     side(dx,dz,2.6);for(const q of this.P)if(q!==p&&q.on)side(p.x-q.x,p.z-q.z,1.4)}}
   // too close: give way at once, faster than anyone can walk into them
   if(d<ROOM){const k=(ROOM-d)*9;wx+=dx/d*k;wz+=dz/d*k}
   for(const q of this.P)if(q!==p&&q.on){const a=p.x-q.x,b=p.z-q.z,e=Math.hypot(a,b);if(e<.7&&e>.01){wx+=a/e*(.7-e)*3;wz+=b/e*(.7-e)*3}}
   const k=1-Math.exp(-dt*9);p.vx+=(wx-p.vx)*k;p.vz+=(wz-p.vz)*k;
   const was=[p.x,p.z],[nx,nz]=this.keep(p.x+p.vx*dt,p.z+p.vz*dt);p.x=nx;p.z=nz;
   const go=Math.hypot(p.x-was[0],p.z-was[1])/dt;if(p.wait<=0&&p.talk<=0)p.stuck=go<.15?p.stuck+dt:0;
   if(go>.25){if(p.a!=='walk'){p.a='walk';p.t=0}p.rp+=go*dt/1.5;this.look(p,p.vx,p.vz)}
   else{if(p.a==='walk'){p.a='idle';p.t=0}if(d<HEAR+.4)this.look(p,-dx,-dz)}
   if(d<HEAR&&p.said<=0&&this.quiet<=0){const L=this.J.barks.filter(b=>b.look===p.look&&(b.mood||'day')===this.mood&&b.text!==this.last);if(L.length){const b=L[Math.floor(cl(this.rnd(),0,.999)*L.length)];this.last=b.text;p.said=40;this.quiet=6;p.talk=day?2.2:0;this.on({p,text:b.text})}}}}}
