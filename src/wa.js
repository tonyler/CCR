// ---- landscape. LY is the height of whoever is asking, so a cave floor and the hill above it can share one spot
const WX=L.WX,BZ=L.BZ,LX=L.LX,LZ=L.LZ,rc=L.rc,rw=L.rw;let LY=99,Z={i:0},grp;
const DECKS=[[0,BZ,0],[-2.9,16,0],[2.9,-19,2.2]];
const yd=x=>.30+1.15*(Math.cos(cl(x/5.2,-1,1)*Math.PI)+1)/2;
const deckAt=(x,z,h=1.12,w=5.2)=>{for(const d of DECKS)if(Math.abs(x-d[0])<w&&Math.abs(z-d[1])<h)return d;return null};
const H=(x,z)=>L.surf(x,z,LY),onB=(x,z)=>!!deckAt(x,z);
const gy=(x,z)=>{const h=H(x,z),d=deckAt(x,z);return d?Math.max(d[2]+yd(x-d[0]),h):h};
const dep=(x,z)=>L.inCave(x,z,LY)?0:L.depth(x,z),wtr=(x,z)=>L.wl(x,z);
const bioAt=(x,z)=>{const b=L.bio(x,z);return b[1]>.5?2:b[2]>.5?3:b[0]>.5?1:0};
const lay=(y,f)=>{const o=LY;LY=y;const q=f();LY=o;return q};
