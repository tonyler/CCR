// ---- pieces that repeat a lot are drawn together, grouped by neighbourhood
const INS=/^(rk\d|cl\d|tr\d|grave|cross|fence|pine|wall|stair|dead\d|basalt|crys|lamp|colbroken|column)$/;let bins={},CAVE=0;const _q=new THREE.Quaternion(),_e=new THREE.Euler();
let solids=[],SG=new Map(),aoS=[],lights=[],fires=[];let mProp,mSh;
function prop(n,x,z,r=0,s=1,o={}){const y=o.y??H(x,z);_e.set(o.rx||0,r,o.rz||0);const M4=new THREE.Matrix4().compose(V3(x,y,z),_q.setFromEuler(_e),V3(s*(o.sx||1),s*(o.sy||1),s*(o.sz||1)));let m=null;
 if(INS.test(n)){const k=n+'|'+Math.floor(x/13)+'|'+Math.floor(z/13)+'|'+(CAVE?1:0);(bins[k]=bins[k]||[]).push(M4)}else{m=new THREE.Mesh(propGeo[n],mProp);m.userData.out=!CAVE&&n!=='cave';m.matrixAutoUpdate=false;m.matrix.copy(M4);m.matrixWorld.copy(M4);m.position.set(x,y,z);m.userData.sm=mSh;grp.add(m);stat.push(m)}
 if(o.c)solids.push([x,z,o.c,CAVE]);if(o.box){const[w,d]=o.box;for(let i=-w;i<=w+.01;i+=.6)solids.push([x+Math.cos(r)*i,z-Math.sin(r)*i,d,CAVE])}if(!o.na&&!CAVE)aoS.push([x,z,(o.ao||propGeo[n].boundingSphere.radius*.8)*s,o.aw||1]);return m}
function flushProps(){for(const k in bins){const A=bins[k],m=new THREE.InstancedMesh(propGeo[k.split('|')[0]],mProp,A.length);m.userData.out=k.endsWith('0');A.forEach((a,i)=>m.setMatrixAt(i,a));m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();m.userData.sm=mSh;grp.add(m);stat.push(m)}bins={}}
const hashSolids=()=>{SG.clear();for(const s of solids){const R1=s[2]+1.2;for(let i=Math.floor((s[0]-R1)/3);i<=Math.floor((s[0]+R1)/3);i++)for(let j=Math.floor((s[1]-R1)/3);j<=Math.floor((s[1]+R1)/3);j++){const k=i*1000+j;SG.has(k)?SG.get(k).push(s):SG.set(k,[s])}}};
const NOS=[],around=(x,z)=>SG.get(Math.floor(x/3)*1000+Math.floor(z/3))||NOS;
// room for something to stand: off the paths, on level dry land, clear of stairs and cave mouths
const free=(x,z,r=1.5)=>L.pdist(x,z)>r&&!L.steep(x,z)&&L.edist(x,z)>.7&&L.rdist(x,z)>.7&&!L.MOUTHS.some(m=>Math.hypot(m[0]-x,m[1]-z)<2.6);
