// 충청남도 블록 탐방 — 마을 사람, 동물, 혼자 여는 보물 상자. 사람은 모두 한 번에 그린다 (친구 캐릭터 포함)
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {SPECIAL} from './special.js';
import {EASY,FUNNY} from './riddle.js';

const last=w=>{ const c=w.charCodeAt(w.length-1)-0xac00; return c>=0&&c<11172&&c%28>0; };
const josa=(w,a,b)=>w+(last(w)?a:b);

// ---------- one drawing for a whole crowd: every vertex knows its colour slot, its joint and the kind of figure it belongs to
class Crowd{
  constructor(scene,parts,pal,max,shadow){ const pos=[],nor=[],K=[],V=[];
    for(const q of parts){ const g=(q.r&&q.s[0]*q.s[1]*q.s[2]>.055?new RoundedBoxGeometry(q.s[0],q.s[1],q.s[2],1,Math.min(q.r,Math.min(...q.s)/2-.001)):new THREE.BoxGeometry(...q.s).toNonIndexed()), p=g.attributes.position.array, n=g.attributes.normal.array;
      for(let i=0;i<p.length;i+=3){ pos.push(p[i]+q.p[0],p[i+1]+q.p[1],p[i+2]+q.p[2]); nor.push(n[i],n[i+1],n[i+2]); K.push(q.c,q.own||0,q.sw||0,q.wv||0); V.push(...(q.v||[0,0,0])); } g.dispose(); }
    const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); g.setAttribute('aK',new THREE.Float32BufferAttribute(K,4)); g.setAttribute('aV',new THREE.Float32BufferAttribute(V,3));
    this.A=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4); this.B=new THREE.InstancedBufferAttribute(new Float32Array(max*4),4); this.C=new THREE.InstancedBufferAttribute(new Float32Array(max*2),2); for(const a of [this.A,this.B,this.C]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA',this.A); g.setAttribute('iB',this.B); g.setAttribute('iD',this.C); g.instanceCount=0; this.g=g; this.max=max; this.n=0;
    const W=12, H=pal.length, d=new Uint8Array(W*H*4); pal.forEach((r,j)=>r.forEach((c,i)=>{ const o=(j*W+i)*4; d[o]=c>>16&255; d[o+1]=c>>8&255; d[o+2]=c&255; d[o+3]=255; })); const tx=new THREE.DataTexture(d,W,H); tx.colorSpace=THREE.SRGBColorSpace; tx.needsUpdate=true;
    const pat=s=>{ s.uniforms.uPal={value:tx}; s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 aK;attribute vec3 aV;attribute vec4 iA;attribute vec4 iB;attribute vec2 iD;uniform sampler2D uPal;
vec3 poseD(vec3 p){ float a=aK.z*iB.x+aK.w*iB.y, c=cos(a), s=sin(a); p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c); c=cos(iA.w); s=sin(iA.w); return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x); }
vec3 poseP(vec3 p){ float own=aK.y; if(own>.5&&abs(own-(own<10.?iD.x:iD.y))>.25) return iA.xyz; float a=aK.z*iB.x+aK.w*iB.y, c=cos(a), s=sin(a); p-=aV; p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c); p+=aV; c=cos(iA.w); s=sin(iA.w); return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x)*iB.w+iA.xyz; }`)
        .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=poseD(objectNormal);')
        .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=poseP(transformed);\n#ifdef USE_COLOR\nvColor.rgb=texelFetch(uPal,ivec2(int(aK.x+.5),int(iB.z+.5)),0).rgb;\n#endif'); };
    const mt=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42}); mt.onBeforeCompile=pat; mt.customProgramCacheKey=()=>'crowd'; const m=this.m=new THREE.Mesh(g,mt); m.frustumCulled=false; m.receiveShadow=true;
    if(shadow){ m.castShadow=true; const dm=new THREE.MeshDepthMaterial(); dm.onBeforeCompile=pat; dm.customProgramCacheKey=()=>'crowdd'; m.customDepthMaterial=dm; } scene.add(m); }
  begin(){ this.n=0; }
  put(x,y,z,yaw,swing,wave,row,scale,a,b){ const n=this.n; if(n>=this.max) return; this.A.setXYZW(n,x,y,z,yaw); this.B.setXYZW(n,swing,wave,row,scale); this.C.setXY(n,a,b); this.n++; }
  end(){ this.g.instanceCount=this.n; this.m.visible=this.n>0; for(const a of [this.A,this.B,this.C]){ a.clearUpdateRanges(); if(this.n) a.addUpdateRange(0,this.n*a.itemSize); a.needsUpdate=true; } } }

// colour slots: 0 skin 1 top 2 trousers 3 shoes 4 hat 5 pack or apron 6 white 7 dark 8 hair 9 cheek 10 belt 11 sole
const LEG=s=>({v:[s*.2,.72,0],sw:-s}), ARM=s=>({v:[s*.54,1.36,0],sw:s,wv:s>0?1:0});
const HUMAN=[];
{ const h=(c,x,y,z,w,hh,d,r,o)=>HUMAN.push(Object.assign({c,p:[x,y,z],s:[w,hh,d],r},o));
  for(const s of [-1,1]){ const L=LEG(s), A=ARM(s); h(2,s*.2,.42,0,.34,.62,.38,.07,L); h(3,s*.2,.14,.05,.38,.2,.5,.07,L); h(11,s*.2,.05,.05,.4,.06,.52,0,L); h(1,s*.54,1.1,0,.24,.56,.28,.08,A); h(0,s*.54,.76,0,.22,.2,.24,.07,A);
    h(7,s*.15,1.82,.315,.09,.13,.02,0); h(9,s*.24,1.68,.312,.12,.07,.02,0); h(11,s*.26,1.2,0,.1,.6,.5,.03,{own:10}); }
  h(1,0,1.06,0,.82,.74,.46,.11); h(6,0,.96,.235,.5,.12,.02,0,{own:10}); h(10,0,.74,0,.84,.12,.48,.03); h(6,0,1.36,.12,.5,.18,.3,.05); h(0,0,1.78,0,.66,.6,.62,.14); h(9,0,1.66,.315,.16,.04,.02,0);
  h(5,0,1.08,-.33,.62,.66,.24,.09,{own:10}); h(10,0,.94,-.47,.4,.26,.06,0,{own:10});                                                    // the explorers' pack
  h(5,0,.94,.25,.62,.7,.05,.02,{own:11}); h(5,0,.62,.25,.7,.3,.06,.02,{own:11});                                                            // an apron
  h(4,0,2.1,-.02,.72,.24,.7,.09,{own:1}); h(4,0,2.02,.4,.6,.07,.3,.02,{own:1}); h(6,0,2.24,-.02,.14,.08,.14,0,{own:1});                      // cap
  h(4,0,2.14,0,.7,.3,.68,.12,{own:2}); h(6,0,2.02,0,.74,.12,.72,.04,{own:2}); h(6,0,2.38,0,.22,.2,.22,.08,{own:2});                          // beanie
  h(8,0,2.1,-.03,.7,.2,.68,.08,{own:3}); h(8,0,1.84,-.3,.7,.5,.1,.04,{own:3}); h(4,0,2.02,.02,.72,.08,.7,.03,{own:3}); h(4,.25,2.2,.12,.2,.14,.12,.04,{own:3});   // hair band
  h(4,0,2.03,0,1.25,.07,1.25,.03,{own:4}); h(4,0,2.17,0,.72,.26,.7,.1,{own:4}); h(10,0,2.09,0,.75,.07,.73,.02,{own:4});                      // straw hat
  h(8,0,2.1,-.03,.7,.2,.68,.08,{own:5}); h(8,0,1.95,-.27,.7,.3,.14,.05,{own:5});                                                              // short hair
  h(8,0,2.1,-.03,.7,.2,.68,.09,{own:6}); h(8,0,1.98,-.27,.7,.3,.14,.05,{own:6}); h(8,0,2.12,-.42,.3,.3,.26,.09,{own:6}); }                     // hair in a bun
const FOUR=[];
{ const h=(c,x,y,z,w,hh,d,r,o)=>FOUR.push(Object.assign({c,p:[x,y,z],s:[w,hh,d],r},o));
  for(const [x,z,s] of [[-.26,.5,1],[.26,.5,-1],[-.26,-.5,-1],[.26,-.5,1]]){ h(2,x,.3,z,.2,.6,.2,.04,{v:[x,.6,z],sw:s}); h(7,x,.05,z,.22,.1,.22,0,{v:[x,.6,z],sw:s}); }
  h(1,0,.85,0,.8,.62,1.4,.12); h(6,.02,.9,.12,.84,.34,.4,.06); h(1,0,1.25,.82,.5,.5,.5,.09); h(9,0,1.12,1.1,.36,.24,.16,.05); h(7,-.16,1.33,1.08,.07,.09,.02,0); h(7,.16,1.33,1.08,.07,.09,.02,0); h(1,0,1.05,-.76,.1,.45,.1,.03,{v:[0,1.2,-.74],sw:.5});
  for(const s of [-1,1]){ h(6,s*.2,1.6,.78,.08,.2,.08,.02,{own:1}); h(8,s*.32,1.42,.76,.2,.1,.08,.02,{own:1}); h(8,s*.17,1.58,.76,.14,.2,.08,.03,{own:2}); h(8,s*.24,1.34,.78,.08,.34,.2,.03,{own:3}); } }
const CHEST=[];
{ const h=(c,x,y,z,w,hh,d,r,o)=>CHEST.push(Object.assign({c,p:[x,y,z],s:[w,hh,d],r},o)), lid={v:[0,.62,-.42],wv:1};
  h(0,0,.32,0,1.3,.6,.86,.04); h(1,-.5,.32,0,.13,.64,.9,.02); h(1,.5,.32,0,.13,.64,.9,.02); h(2,0,.6,0,1.12,.06,.7,0);
  h(0,0,.76,0,1.32,.3,.9,.09,lid); h(1,-.5,.77,0,.13,.34,.94,.04,lid); h(1,.5,.77,0,.13,.34,.94,.04,lid); h(1,0,.62,.46,.26,.3,.08,.03,lid); h(3,0,.6,.51,.08,.12,.03,0,lid); }

// ---------- who lives here: [이름, 모자, 앞치마(11), 윗옷, 바지, 모자색, 앞치마색, 머리색, 살빛]
const FOLK=[['농부 아저씨',4,0,0x4d7ea8,0x4a5568,0xe6c36a,0,0x3a2a20,0xe0a878],['과일 가게 아주머니',6,11,0xd9587a,0x5b4a6b,0,0xfff2cf,0x2d2320,0xf6c08a],['동네 할머니',6,0,0xb48bd0,0x6b5a73,0,0,0xd8dadd,0xf2c79a],['동네 할아버지',1,0,0x8a9a6b,0x5a5246,0x7d6b52,0,0xd8dadd,0xe9b98a],
  ['문화 해설사',1,10,0x2aa198,0x3b4a5a,0xf2f2f2,0xf2a33a,0x2d2320,0xf6c08a],['학교 선생님',5,0,0xf0f0ea,0x35506e,0,0,0x2a211d,0xf6c08a],['동생',2,0,0xffb83d,0x4f8a5b,0xe45858,0,0x3a2a20,0xffd58a],['여행 온 누나',3,10,0x6fb7e9,0xe9e4d8,0xff7fb0,0x8b6bd6,0x4a3324,0xffd58a],
  ['시장 상인',5,11,0xe4572e,0x3f4756,0,0x3d6fb5,0x241d1a,0xe0a878],['우체부',1,10,0xd64545,0x39424f,0xd64545,0xc98b3c,0x2d2320,0xf6c08a],['산책하는 이웃',5,0,0x5aa469,0x7a7f87,0,0,0x4b362a,0xe9b98a],['과수원 아주머니',4,11,0xf08a5d,0x4b5d67,0xf0d58a,0x8cc084,0x2d2320,0xf2c79a]];
const BEASTS=[['소',1,1.25,0x9a623c,0xf3eadb,0x7a4a2c],['강아지',2,.6,0xd9a45b,0xffffff,0x8a5a2b],['흰둥이',2,.62,0xf4f1ea,0xffffff,0xc9b79c],['염소',1,.72,0xeeeae0,0xffffff,0xb8a58a],['고라니',2,.85,0xb07a45,0xe9d7b8,0x7a5230]];
const SAFE=['길을 건널 때는 차가 오는지 꼭 살펴봐요.','철길 가까이에서는 기차를 조심해요.','천천히 걸으면 안 보이던 것도 보여요.','모르는 게 있으면 친구랑 같이 이야기해 봐요.','빛기둥이 보이면 가까이 가 봐요. 보물 상자예요. 가끔 꽝도 있대요!'];
const DIRS=['북쪽','북동쪽','동쪽','남동쪽','남쪽','남서쪽','서쪽','북서쪽'];

export function initLife(o){ const {scene,camera,P,POI,topAt,greens,hits,charSpec,say,lbBox,MW,MH,tile,regions,blob}=o;
  const skin=[0xffd58a,0xf6c08a,0xe0a878], pal=[]; for(let v=0;v<30;v++){ const s=charSpec(v); pal.push([s.skin,s.jacket,s.pants,0xffffff,s.cap,s.pack,0xfff4e0,0x23262b,0x4a3324,0xe88f78,0xffd23f,0x3a4050]); }
  for(const f of FOLK) pal.push([f[8],f[3],f[4],0x5b4636,f[5]||0xffffff,f[6]||0xffffff,0xf6efe0,0x23262b,f[7],0xe88f78,0x8a5a2b,0x3a3230]);
  const people=new Crowd(scene,HUMAN,pal,120,true), beasts=new Crowd(scene,FOUR,BEASTS.map(b=>[0,b[3],b[3],0,0,0,b[4],0x2a2422,b[5],0xe6a58e,0,0]),24,true), boxes=new Crowd(scene,CHEST,[[0x9a5b2c,0xfbbc04,0x3a2413,0x5a3a12],[0xc23b3b,0xffe08a,0x4a1616,0x7a4a12],[0xb79f86,0xcdbb8d,0x6b5a48,0x7a6a50]],100,true);
  const seeded=str=>{ let s=0; for(const ch of str) s=(s*31+ch.charCodeAt(0))>>>0; return ()=>((s=(s*1664525+1013904223)>>>0)/4294967296); };
  const lawn=(x,z)=>{ const b=topAt(x,z); return b&&greens.has(b[6])&&b[1]+b[4]<1.95?b[1]+b[4]:0; };
  const open=(x,z,r)=>{ if(x<4||z<4||x>MW-4||z>MH-4) return 0; const y=lawn(x,z); if(!y) return 0; for(const [a,b] of [[r,0],[-r,0],[0,r],[0,-r]]) if(!lawn(x+a,z+b)) return 0; return hits(x,y+.05,z)?0:y; };
  // the emptiest spots of a region first: a jittered grid, each cell keeping its candidate farthest from every place and from what is already there
  const taken=[]; const placesOf=c=>POI.filter(p=>p.c===c);
  function empties(c,n,rnd,gap){ const [x0,z0,w,d]=tile(c), ps=placesOf(c), out=[], cols=Math.max(1,Math.round(Math.sqrt(n*w/d))), rows=Math.ceil(n/cols), near=taken.filter(q=>q[0]>x0-20&&q[0]<x0+w+20&&q[1]>z0-20&&q[1]<z0+d+20), cells=[]; for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) cells.push([i,j]);
    for(let pass=0;pass<3&&out.length<n;pass++) for(const [i,j] of cells){ if(out.length>=n) break; let best=null, bd=gap; for(let k=0;k<7;k++){ const x=x0+w*(.02+.96*(i+rnd())/cols), z=z0+d*(.02+.96*(j+rnd())/rows), y=open(x,z,1.6); if(!y) continue; let m=70; for(const p of ps) m=Math.min(m,Math.hypot(p.t[0]-x,p.t[1]-z),Math.hypot(p.l[0]-x,p.l[2]-z)); for(const q of near) m=Math.min(m,Math.hypot(q[0]-x,q[1]-z)*1.25); if(m>bd){ bd=m; best=[x,z,y]; } } if(best){ out.push(best); near.push(best); taken.push(best); } }
    return out; }

  // ---------- light pillars over unopened chests, seen from far away
  const PM=800, pg=new THREE.InstancedBufferGeometry(); { const p=[],u=[]; for(const [ax,az] of [[1,0],[0,1]]) for(const [s,h] of [[-1,0],[1,0],[1,1],[-1,0],[1,1],[-1,1]]){ p.push(ax*s*.62,h,az*s*.62); u.push(s,h); } pg.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); pg.setAttribute('uv',new THREE.Float32BufferAttribute(u,2)); }
  const pA=new THREE.InstancedBufferAttribute(new Float32Array(PM*4),4); pg.setAttribute('iA',pA); pg.instanceCount=0; const uP={uTime:o.uTime};
  const pillars=new THREE.Mesh(pg,new THREE.ShaderMaterial({uniforms:uP,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,vertexShader:'attribute vec4 iA;varying vec2 vU;varying float vG;varying float vD;void main(){ vU=uv; vG=step(1.5,iA.w); vec4 v=viewMatrix*vec4(iA.x+position.x*(1.+.5*vG),iA.y+position.y*(vG>.5?19.:12.),iA.z+position.z*(1.+.5*vG),1.); vD=-v.z; gl_Position=projectionMatrix*v; }',
    fragmentShader:'uniform float uTime;varying vec2 vU;varying float vG;varying float vD;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}void main(){ float e=1.-abs(vU.x), a=e*e*(1.-vU.y)*(1.-vU.y)*.5; vec2 g=vec2(vU.x*4.,vU.y*22.-uTime*1.6); vec2 c=floor(g), f=fract(g)-.5; float s=step(.86,h(c))*smoothstep(.32,.0,length(f))*(1.-vU.y)*e; a+=s*1.1; a*=smoothstep(420.,240.,vD)*smoothstep(2.,7.,vD); gl_FragColor=vec4(mix(vec3(1.,.86,.45),vec3(1.,.55,.75),vG)*a,1.); }'}));
  pillars.frustumCulled=false; pillars.renderOrder=6; scene.add(pillars);
  // gold pieces that jump out
  const CO=36, coin=new THREE.InstancedMesh(new THREE.BoxGeometry(.24,.24,.1),new THREE.MeshStandardMaterial({color:0xffffff,roughness:.3,metalness:.25}),CO), cs=[], m4=new THREE.Matrix4(), qt=new THREE.Quaternion(), eu=new THREE.Euler(), v1=new THREE.Vector3(1,1,1), v0=new THREE.Vector3(), gold=new THREE.Color(0xffc21f), puff=[new THREE.Color(0x6f6a86),new THREE.Color(0x3f3b52),new THREE.Color(0x8fae5a)]; for(let i=0;i<CO;i++) coin.setColorAt(i,gold); coin.frustumCulled=false; coin.visible=false; scene.add(coin);
  function burst(x,y,z,n=16,bad=false){ for(let i=0;i<n;i++){ const a=Math.random()*6.28, r=1.5+Math.random()*2.6; if(cs.length>=CO) cs.shift(); cs.push({x,y:y+.7,z,vx:Math.cos(a)*r,vy:(bad?2.5:6)+Math.random()*5,vz:Math.sin(a)*r,t:0,s:Math.random()*9,b:bad?i%3+1:0}); } }

  // ---------- treasure chests that one explorer opens alone (everyone finds the same places, everyone opens their own)
  const chests=[]; let onOpen=()=>{}, nOpen=0;
  const pillarSync=()=>{ let n=0; for(const c of chests) if(!c.open&&n<PM) pA.setXYZW(n++,c.x,c.y,c.z,c.gold?2:1); pg.instanceCount=n; pA.needsUpdate=true; pillars.visible=n>0; };
  function treasure(regs,per,key,opened,cb){ onOpen=cb||onOpen; const r=seeded('보물'+key); for(const c of regs) for(const s of empties(c,per,r,9)) chests.push({x:s[0],z:s[1],y:s[2],c,i:chests.length,gold:r()<.14,yaw:Math.floor(r()*4)*Math.PI/2+.3*(r()-.5),open:false,k:0}); for(const i of opened||[]) if(chests[i]){ chests[i].open=true; chests[i].k=1; nOpen++; } pillarSync(); return chests; }

  // ---------- people
  const folk=[], animals=[]; let onMeet=()=>{}, chat=null, clueOf=()=>true;
  const bub=document.createElement('div'); bub.className='npcb'; bub.innerHTML='<b></b><span></span><em>퀴즈 풀기</em>'; bub.style.display='none'; lbBox.appendChild(bub);
  function people_(regs,per,key,cb,ok){ onMeet=cb||onMeet; clueOf=ok||clueOf; const r=seeded('사람'+key);
    for(const c of regs){ const n=per(c), ps=placesOf(c), a=Math.min(ps.length,Math.round(n*.45)); const spots=[]; for(let k=0,t=0;k<a&&t<a*14;t++){ const p=ps[Math.floor(r()*ps.length)], g=r()*6.28, d=6+r()*12, x=p.t[0]+Math.cos(g)*d, z=p.t[1]+Math.sin(g)*d, y=open(x,z,1.2); if(!y||taken.some(q=>Math.hypot(q[0]-x,q[1]-z)<9)) continue; spots.push([x,z,y]); taken.push([x,z]); k++; }
      for(const s of empties(c,n-spots.length,r,7)) spots.push(s);
      for(const s of spots){ const f=Math.floor(r()*FOLK.length); folk.push({x:s[0],z:s[1],y:s[2],hx:s[0],hz:s[1],c,f,i:folk.length,yaw:r()*6.28,t:r()*4,go:false,ph:r()*6,sw:0,wv:0,n:0,met:false,sc:FOLK[f][0]==='동생'?1.34:1.716}); }
      for(const s of empties(c,Math.max(1,Math.round(n*.3)),r,10)){ const b=Math.floor(r()*BEASTS.length); animals.push({x:s[0],z:s[1],y:s[2],hx:s[0],hz:s[1],b,yaw:r()*6.28,t:r()*4,go:false,ph:0,sw:0}); } } }
  // ---------- quizzes: a question card used by the villagers (and by the class game for taking a flag)
  const mix=(L,r)=>{ const a=L.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
  let deckE=mix(EASY,Math.random), deckF=mix(FUNNY,Math.random), qn=0, quizOn=false, quizPts=0, onQuiz=()=>{}, asking=null;
  const nextQ=()=>{ const k=qn++, f=Math.floor(k/3); return k%3===2?[deckF[f%deckF.length],true]:[deckE[(k-f)%deckE.length],false]; };   // every third one is a riddle for fun
  const canAsk=q=>quizOn&&!q.solved&&clueOf(null,q.c);
  const mk=(t,c,x)=>{ const e=document.createElement(t); if(c) e.className=c; if(x!==undefined) e.textContent=x; return e; };
  const card=mk('div'), sheet=mk('div','sheet'); card.id='npq'; card.appendChild(sheet); document.body.appendChild(card);
  for(const ev of ['pointerdown','pointermove','wheel','touchstart','touchmove']) card.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
  addEventListener('keydown',e=>{ if(!asking) return; e.stopPropagation(); if(e.code==='Escape') closeAsk(); },true);
  const closeAsk=()=>{ asking=null; card.style.display='none'; };
  function ask(a){ if(asking) return; asking=a; if(o.still) o.still(); const [t,,,,why]=a.q, opts=mix(a.q.slice(1,4).map((x,i)=>[x,i===0]),Math.random), box=mk('div','qo'), foot=mk('div'), head=mk('div','qh'); sheet.textContent=''; head.append(mk('b','',a.name)); if(a.tag) head.append(mk('i',a.fun?'fun':'',a.tag));
    const later=mk('button','lt','나중에 풀기'); later.onclick=closeAsk; foot.append(later);
    for(const [x,ok] of opts){ const b=mk('button','',x); b.onclick=()=>{ if(asking!==a||a.done) return; a.done=true; [...box.children].forEach((e,i)=>{ e.disabled=true; if(opts[i][1]) e.className='ok'; }); if(!ok) b.className='no'; const m=a.cb(ok)||''; foot.textContent=''; const r=mk('p',ok?'re ok':'re no'); r.append(mk('b','',ok?'딩동댕! 정답이에요. ':'아쉬워요! '),(why||'')+(m?' '+m:'')); const c=mk('button','btn','확인'); c.onclick=closeAsk; foot.append(r,c); c.scrollIntoView({block:'nearest'}); }; box.append(b); }
    sheet.append(head,mk('p','qt',t),box,foot); sheet.scrollTop=0; card.style.display='flex'; }
  function askFolk(q){ if(!q||asking||!canAsk(q)) return; if(!q.q) q.q=nextQ(); const [w,fun]=q.q; ask({name:`${FOLK[q.f][0]}의 퀴즈`,tag:fun?'넌센스':quizPts?`맞히면 ${quizPts}점`:'',fun,q:w,cb:ok=>{ q.solved=true; q.after=true; q.n=0; return onQuiz(q,ok,fun); }}); }
  bub.addEventListener('click',()=>{ if(chat&&!(o.dragged&&o.dragged())) askFolk(chat); });
  // a question mark floats over everyone who still has a quiz
  const QM=60, qmk=(()=>{ const c=document.createElement('canvas'); c.width=c.height=96; const g=c.getContext('2d'); g.fillStyle='#fff'; g.beginPath(); g.arc(48,48,46,0,7); g.fill(); g.fillStyle='#fbbc04'; g.beginPath(); g.arc(48,48,39,0,7); g.fill(); g.fillStyle='#3c2a00'; g.font='900 62px "Noto Sans KR",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText('?',48,52); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; const m=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5,1.5),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}),QM); m.frustumCulled=false; m.renderOrder=7; m.visible=false; scene.add(m); return m; })();
  const OFFER=['퀴즈 하나 풀고 갈래요?','내가 문제 하나 낼게요. 맞혀 볼래요?','심심한데 퀴즈 어때요?','이거 알아맞히면 정말 똑똑한 거예요!'], OFUN=['웃긴 퀴즈가 하나 있는데 들어 볼래요?','이건 진짜 어려울걸요? 넌센스 퀴즈예요!'];
  function lineFor(q){ if(canAsk(q)&&q.q) return '안녕! '+(q.q[1]?OFUN[q.i%OFUN.length]:OFFER[q.i%OFFER.length]); const s=lineFor2(q); if(q.after){ q.after=false; return s.replace('안녕! ','재미있었어요! '); } return s; }
  function lineFor2(q){ const spec=SPECIAL[q.c], live=clueOf(null,q.c); let best=null,bd=1e9; if(live) for(const p of POI){ if(p.off||p.v||p.x||!clueOf(p)) continue; const d=Math.hypot(p.t[0]-q.x,p.t[1]-q.z); if(d<bd){ bd=d; best=p; } }
    const L=[]; if(best){ const a=Math.atan2(best.t[0]-q.x,-(best.t[1]-q.z))*180/Math.PI, dir=DIRS[Math.round(((a+360)%360)/45)%8]; L.push(`안녕! ${josa(best.n,'은','는')} 여기서 ${dir}으로 ${bd<45?'조금만':bd<140?'쭉':'한참'} 가면 있어요.`); if(o.free) L.push(`${best.n} 이야기를 해 줄까요? ${best.d}`); }
    if(live&&spec) L.push(`우리 ${josa(q.c,'은','는')} ${josa(spec[0],'이','가')} 유명해요. 길에서 보이면 주워 봐요!`); L.push('안녕! 반가워요. '+SAFE[(q.i+q.n)%SAFE.length]); return L[q.n++%L.length]; }
  function wander(q,dt,sp,R){ q.t-=dt; if(q.go){ const dx=q.tx-q.x, dz=q.tz-q.z, d=Math.hypot(dx,dz); if(d<.3||q.t<-14){ q.go=false; q.t=1.5+Math.random()*4.5; } else { const w=Math.atan2(dx,dz); let e=w-q.yaw; e=Math.atan2(Math.sin(e),Math.cos(e)); q.yaw+=e*Math.min(1,dt*6); q.x+=dx/d*sp*dt; q.z+=dz/d*sp*dt; q.ph+=dt*sp*2.6; } }
    else if(q.t<=0){ const a=Math.random()*6.28, r=4+Math.random()*R, x=q.hx+Math.cos(a)*r, z=q.hz+Math.sin(a)*r; let ok=true; for(let k=1;k<=5&&ok;k++){ const X=q.x+(x-q.x)*k/5, Z=q.z+(z-q.z)*k/5; if(!open(X,Z,.8)) ok=false; } if(ok){ q.tx=x; q.tz=z; q.go=true; q.t=0; } else q.t=.6; }
    q.sw+=((q.go?Math.sin(q.ph)*.6:0)-q.sw)*Math.min(1,dt*12); }
  const handles=new Set(), vv=new THREE.Vector3(); let scan=0, nearFolk=[], nearBeast=[], nearChest=[];
  return {SPECIAL,taken,treasure,folk:people_,burst,empties,open,chests,people:folk,beasts:animals,get opened(){ return nOpen; }, get chatting(){ return chat; },
    ask,closeQuiz:closeAsk,askFolk,nextQ:()=>nextQ()[0],get asking(){ return !!asking; }, get quizN(){ return qn; }, get offer(){ return chat&&!asking&&canAsk(chat)?chat:null; }, nameOf:q=>FOLK[q.f][0],
    quiz(seed,s,pts,cb){ const r=seeded('퀴즈'+seed); deckE=mix(EASY,r); deckF=mix(FUNNY,r); quizOn=true; quizPts=pts; onQuiz=cb||onQuiz; if(s&&Number.isInteger(s.n)&&s.n>0) qn=s.n; for(const i of (s&&s.done)||[]) if(folk[i]) folk[i].solved=true; },
    // a friend's figure: an empty object the game moves about; the crowd draws it
    avatar(v){ v=((v|0)%30+30)%30; const h=new THREE.Object3D(); h.userData={v,ph:0,sw:0,x:null,z:0}; handles.add(h); return h; },
    update(dt,quiet){ quiet=quiet||!!asking; let mq=0; const x=P.x, z=P.z, wide=o.cam.dist>230, vr=Math.min(230,90+o.cam.dist);
      if((scan-=dt)<=0){ scan=.4; const f=(L,r)=>L.filter(q=>Math.abs(q.x-x)<r&&Math.abs(q.z-z)<r&&Math.hypot(q.x-x,q.z-z)<r); nearFolk=wide?[]:f(folk,vr).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,o.lite?28:56); nearBeast=wide?[]:f(animals,vr).slice(0,o.lite?10:20); nearChest=wide?[]:f(chests,vr).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,100); for(const h of handles) if(h.userData.x!==null&&!h.parent) handles.delete(h); }
      people.begin();
      for(const h of handles){ if(!h.parent) continue; const u=h.userData, p=h.position; if(u.x===null){ u.x=p.x; u.z=p.z; } const d=Math.hypot(p.x-u.x,p.z-u.z), v=dt>0?d/dt:0; u.x=p.x; u.z=p.z; u.ph+=Math.min(d,1.2)*1.1; u.sw+=((v>1?Math.sin(u.ph)*.7:0)-u.sw)*Math.min(1,dt*14); if(!wide&&Math.hypot(p.x-x,p.z-z)<vr+60) people.put(p.x,p.y,p.z,h.rotation.y,u.sw,0,u.v,1.716,1+Math.floor(u.v/10),10); }
      let who=null, wd=5.2; for(const q of nearFolk){ const dx=x-q.x, dz=z-q.z, d=Math.hypot(dx,dz), near=d<5.2&&Math.abs(P.y-q.y)<3; if(near&&d<wd){ wd=d; who=q; }
        if(near){ let e=Math.atan2(dx,dz)-q.yaw; e=Math.atan2(Math.sin(e),Math.cos(e)); q.yaw+=e*Math.min(1,dt*7); q.sw+=(0-q.sw)*Math.min(1,dt*10); q.hello=Math.max(0,(q.hello===undefined?1.8:q.hello)-dt); if(d<1.35&&d>.01&&open(q.x-dx/d*.2,q.z-dz/d*.2,.4)){ q.x-=dx/d*(1.35-d)*.6; q.z-=dz/d*(1.35-d)*.6; } } else { if(d>9) q.hello=undefined; wander(q,dt,2.3,13); }
        const wv=q.hello>0?-2.5+Math.sin(performance.now()*.012)*.35:0; q.wv+=(wv-q.wv)*Math.min(1,dt*9); const k=FOLK[q.f]; people.put(q.x,q.y,q.z,q.yaw,q.sw,q.wv,30+q.f,q.sc,k[1],k[2]); if(quizOn&&mq<QM&&d<120&&q!==chat&&canAsk(q)) qmk.setMatrixAt(mq++,m4.compose(v0.set(q.x,q.y+2.55*q.sc+.75+Math.sin(performance.now()*.003+q.i)*.14,q.z),camera.quaternion,v1.setScalar(1))); }
      people.end(); qmk.count=mq; qmk.visible=mq>0; if(mq) qmk.instanceMatrix.needsUpdate=true;
      beasts.begin(); for(const q of nearBeast){ const b=BEASTS[q.b]; wander(q,dt,b[2]>1?1.1:1.9,11); beasts.put(q.x,q.y,q.z,q.yaw,q.sw,0,q.b,b[2]*1.25,b[1],0); } beasts.end();
      boxes.begin(); for(const c of nearChest){ if(c.open&&c.k<1) c.k=Math.min(1,c.k+dt*3); if(!c.open&&!quiet&&Math.abs(c.x-x)<2.3&&Math.abs(c.z-z)<2.3&&Math.abs(P.y-c.y)<3.2){ c.open=true; nOpen++; const bad=onOpen(c,nOpen)===false; burst(c.x,c.y,c.z,bad?18:c.gold?30:16,bad); pillarSync(); } const s=c.k*(2-c.k); boxes.put(c.x,c.y,c.z,c.yaw,0,-1.9*s,c.open&&c.k>=1?2:c.gold?1:0,c.gold?1.7:1.35,0,0); } boxes.end();
      if(cs.length||coin.visible){ let n=0; for(let i=cs.length-1;i>=0;i--){ const c=cs[i]; c.t+=dt; if(c.t>1.25){ cs.splice(i,1); continue; } c.vy-=22*dt; c.x+=c.vx*dt; c.y=Math.max(1.85,c.y+c.vy*dt); c.z+=c.vz*dt; } for(const c of cs){ qt.setFromEuler(eu.set(c.t*7+c.s,c.t*9,0)); v0.set(c.x,c.y,c.z); v1.setScalar(Math.min(1,(1.25-c.t)*4)*(c.b?1.7:1)); coin.setColorAt(n,c.b?puff[c.b-1]:gold); coin.setMatrixAt(n++,m4.compose(v0,qt,v1)); } coin.count=n; coin.visible=n>0; coin.instanceMatrix.needsUpdate=true; coin.instanceColor.needsUpdate=true; }
      // the nearest villager speaks
      if(quiet) who=null; if(who!==chat){ chat=who; if(who){ if(canAsk(who)&&!who.q) who.q=nextQ(); bub.classList.toggle('q',canAsk(who)); bub.firstChild.textContent=FOLK[who.f][0]; bub.children[1].textContent=lineFor(who); if(!who.met){ who.met=true; onMeet(who); } } else bub.style.display='none'; }
      if(chat){ vv.set(chat.x,chat.y+2.62*chat.sc,chat.z).project(camera); const on=vv.z<1&&Math.abs(vv.x)<1.15&&Math.abs(vv.y)<1.2; bub.style.display=on?'':'none'; if(on){ const nar=innerWidth<620&&innerHeight>560; if(nar!==bub.nar){ bub.nar=nar; bub.classList.toggle('dock',nar); } const w=Math.min(150,innerWidth*.36), px=Math.min(innerWidth-w-70,Math.max(w+8,(vv.x+1)/2*innerWidth)); bub.style.transform=nar?`translate(${(innerWidth/2-6).toFixed(0)}px,${innerHeight-222}px) translate(-50%,-100%)`:`translate(${px.toFixed(1)}px,${Math.max(150,(1-vv.y)/2*innerHeight).toFixed(1)}px) translate(-50%,-100%)`; } }
    }}; }
