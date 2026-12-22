// 충청남도 블록 탐방 — 그림 효과: 가까운 그림자, 구석 그늘(AO), 풀밭, 가로등과 불빛, 새와 나비
import * as THREE from 'three';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

// ---------- one sun, two shadow maps: light 0 is the sun with the map of the whole board (baked), light 1 only lends its sharp map around the explorer
export function patchLights(){
  const K=THREE.ShaderChunk, s=K.lights_fragment_begin, a=s.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), b=s.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if(a<0||b<a||s.indexOf('directionalShadowMap[ i ]')<0) return false;
  K.lights_fragment_begin=s.slice(0,a)+`#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight = directionalLights[ 0 ];
	getDirectionalLightInfo( directionalLight, directLight );
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	if ( directLight.visible && receiveShadow ) {
		float farW = 1.0, shd = 1.0; DirectionalLightShadow dls;
		#if NUM_DIR_LIGHT_SHADOWS > 1
		dls = directionalLightShadows[ 1 ];
		if ( dls.shadowIntensity > 0.0 ) {
			vec3 nq = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w; vec2 ne = abs( nq.xy * 2.0 - 1.0 );
			farW = nq.z > 1.0 ? 1.0 : smoothstep( 0.8, 0.97, max( ne.x, ne.y ) );
			if ( farW < 1.0 ) shd = getShadow( directionalShadowMap[ 1 ], dls.shadowMapSize, 1.0, dls.shadowBias, dls.shadowRadius, vDirectionalShadowCoord[ 1 ] );
		}
		#endif
		if ( farW > 0.0 ) { dls = directionalLightShadows[ 0 ]; shd = mix( shd, getShadow( directionalShadowMap[ 0 ], dls.shadowMapSize, dls.shadowIntensity, dls.shadowBias, dls.shadowRadius, vDirectionalShadowCoord[ 0 ] ), farW ); }
		directLight.color *= shd;
	}
	#endif
	#if NUM_DIR_LIGHTS > 1
	{ vec2 cw = cameraPosition.xz + ( -vViewPosition * mat3( viewMatrix ) ).xz; float ct = directionalLights[ 1 ].color.g;   // light 1 carries the cloud strength and the time instead of a colour
		directLight.color *= 1.0 - directionalLights[ 1 ].color.r * smoothstep( 0.2, 0.75, sin( cw.x * 0.013 + ct * 1.1 + sin( cw.y * 0.017 + ct * 0.3 ) * 1.7 ) * sin( cw.y * 0.015 - ct * 0.6 + sin( cw.x * 0.011 ) * 1.9 ) ); }
	#endif
	RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
`+s.slice(b);
  return true; }

export function nearSun(scene,size){
  const L=new THREE.DirectionalLight(0xffffff,0); L.castShadow=true; const sh=L.shadow; sh.mapSize.set(size,size); sh.bias=-.0007; sh.normalBias=.05; sh.radius=1.7; sh.autoUpdate=false; sh.intensity=0;
  scene.add(L,L.target); const z=new THREE.Vector3(), x=new THREE.Vector3(), y=new THREE.Vector3(), c=new THREE.Vector3(); let R=0;
  return {light:L,
    // the frame is moved in whole texels so that still shadows do not crawl
    update(dir,tx,ty,tz,yaw,dist,on,due){ if(!on){ sh.intensity=0; return; } if(!due&&sh.intensity>0) return;
      const want=Math.min(300,Math.max(34,dist*1.75+6)), r=Math.pow(2,Math.ceil(Math.log2(want)*2)/2);
      if(r!==R){ R=r; const k=sh.camera; k.left=-r; k.right=r; k.top=r; k.bottom=-r; k.near=1; k.far=900; k.updateProjectionMatrix(); sh.normalBias=.03+r*.0009; }
      z.copy(dir).normalize(); x.set(0,1,0).cross(z).normalize(); y.copy(z).cross(x);
      c.set(tx-Math.sin(yaw)*R*.34,ty,tz-Math.cos(yaw)*R*.34); const t=2*R/size, a=Math.round(c.dot(x)/t)*t, b=Math.round(c.dot(y)/t)*t, d=c.dot(z);
      c.set(0,0,0).addScaledVector(x,a).addScaledVector(y,b).addScaledVector(z,d); L.target.position.copy(c); L.position.copy(c).addScaledVector(z,420); L.target.updateMatrixWorld(); L.updateMatrixWorld();
      sh.intensity=1; sh.needsUpdate=true; } }; }

// ---------- darker corners: ambient occlusion from the depth buffer, at half resolution
export class AOPass extends Pass{
  constructor(camera,taps){ super(); this.needsSwap=false; this.camera=camera; this.radius=2;
    const o={type:THREE.UnsignedByteType,format:THREE.RedFormat,depthBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false};
    this.a=new THREE.WebGLRenderTarget(2,2,o); this.b=new THREE.WebGLRenderTarget(2,2,o);
    const vs='varying vec2 vUv;\nvoid main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
    const head='uniform highp sampler2D tDepth; uniform vec2 uNF; uniform vec2 uT; uniform vec2 uPx; varying vec2 vUv;\nfloat vz(vec2 u){ return uNF.x*uNF.y/((uNF.y-uNF.x)*textureLod(tDepth,u,0.0).r-uNF.y); }\n';
    this.m1=new THREE.ShaderMaterial({uniforms:{tDepth:{value:null},uNF:{value:new THREE.Vector2()},uT:{value:new THREE.Vector2()},uPx:{value:new THREE.Vector2()},uR:{value:2}},vertexShader:vs,depthTest:false,depthWrite:false,fragmentShader:head+`uniform float uR;
vec3 vp(vec2 u){ float z=vz(u); return vec3((u*2.0-1.0)*uT*-z,z); }
void main(){ vec3 p=vp(vUv); if(-p.z>uNF.y*.9){ gl_FragColor=vec4(1.0); return; }
  vec3 l=p-vp(vUv-vec2(uPx.x,0.0)), r=vp(vUv+vec2(uPx.x,0.0))-p, d=p-vp(vUv-vec2(0.0,uPx.y)), u=vp(vUv+vec2(0.0,uPx.y))-p;
  vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
  float sr=min(uR/(uT.y*-p.z)*.5,.16), asp=uPx.x/uPx.y; if(sr<uPx.y*1.2){ gl_FragColor=vec4(1.0); return; }
  float ph=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2831853, oc=0.0, r2=uR*uR, bias=.02+.0012*-p.z;
  for(int i=0;i<TAPS;i++){ float f=(float(i)+.5)/float(TAPS), an=ph+f*float(TAPS)*2.399963; vec3 v=vp(vUv+vec2(cos(an)*asp,sin(an))*sqrt(f)*sr)-p; float vv=dot(v,v), k=max(r2-vv,0.0)/r2; oc+=k*k*max((dot(v,n)-bias)/sqrt(vv+.0004),0.0); }
  gl_FragColor=vec4(clamp(1.0-oc*2.1/float(TAPS),0.0,1.0)); }`,defines:{TAPS:taps}});
    this.m2=new THREE.ShaderMaterial({uniforms:{tDepth:{value:null},tA:{value:null},uNF:this.m1.uniforms.uNF,uT:this.m1.uniforms.uT,uPx:this.m1.uniforms.uPx},vertexShader:vs,depthTest:false,depthWrite:false,fragmentShader:head+`uniform sampler2D tA;
void main(){ float z=vz(vUv), s=0.0, w=0.0; for(int j=-2;j<2;j++) for(int i=-2;i<2;i++){ vec2 u=vUv+(vec2(float(i),float(j))+.5)*uPx; float q=max(0.0,1.0-abs(vz(u)-z)/(.012*-z+.12)); s+=textureLod(tA,u,0.0).r*q; w+=q; }
  gl_FragColor=vec4(w>0.01?s/w:textureLod(tA,vUv,0.0).r); }`});
    this.q=new FullScreenQuad(this.m1); }
  get texture(){ return this.b.texture; }
  setSize(w,h){ w=Math.max(2,w>>1); h=Math.max(2,h>>1); this.a.setSize(w,h); this.b.setSize(w,h); this.m1.uniforms.uPx.value.set(1/w,1/h); }
  render(r,wb,rb){ if(!rb.depthTexture) return; const c=this.camera, u=this.m1.uniforms, t=Math.tan(c.fov*Math.PI/360); u.tDepth.value=this.m2.uniforms.tDepth.value=rb.depthTexture; u.uNF.value.set(c.near,c.far); u.uT.value.set(t*c.aspect,t); u.uR.value=this.radius;
    r.setRenderTarget(this.a); this.q.material=this.m1; this.q.render(r); this.m2.uniforms.tA.value=this.a.texture; r.setRenderTarget(this.b); this.q.material=this.m2; this.q.render(r); }
  dispose(){ this.a.dispose(); this.b.dispose(); this.m1.dispose(); this.m2.dispose(); this.q.dispose(); } }

// ---------- small geometry helpers: coloured triangles
const tri=()=>({p:[],n:[],c:[]});
function boxTo(o,x,y,z,w,h,d,c,taper=1){ const C=new THREE.Color(c), a=w/2, b=d/2, t=taper, v=[[-a,0,-b],[a,0,-b],[a,0,b],[-a,0,b],[-a*t,h,-b*t],[a*t,h,-b*t],[a*t,h,b*t],[-a*t,h,b*t]].map(q=>[q[0]+x,q[1]+y,q[2]+z]);
  for(const [f,n] of [[[4,7,6,5],[0,1,0]],[[0,1,2,3],[0,-1,0]],[[3,2,6,7],[0,0,1]],[[1,0,4,5],[0,0,-1]],[[2,1,5,6],[1,0,0]],[[0,3,7,4],[-1,0,0]]]) for(const i of [0,1,2,0,2,3]){ o.p.push(...v[f[i]]); o.n.push(...n); o.c.push(C.r,C.g,C.b); } return o; }
function geoOf(o){ const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(o.p,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(o.n,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(o.c,3)); return g; }

// ---------- the meadow: grass, flowers, bushes and stones grow in a ring that follows the explorer (nothing is stored for the rest of the map)
export function meadow(scene,{topAt,greens,uTime,R,dens}){
  const U={uTime,uCen:{value:new THREE.Vector3()},uR:{value:R}}, CELL=14, N=2*Math.ceil(R/CELL)+1, kinds=[];
  const hash=(i,j,k)=>{ let h=(i*374761393+j*668265263+k*2147483647)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
  const smooth=(x,z,f)=>{ x*=f; z*=f; const i=Math.floor(x), j=Math.floor(z), u=x-i, v=z-j, s=u*u*(3-2*u), t=v*v*(3-2*v); return (hash(i,j,9)*(1-s)+hash(i+1,j,9)*s)*(1-t)+(hash(i,j+1,9)*(1-s)+hash(i+1,j+1,9)*s)*t; };
  const mk=(o,per,sway,soft,cast,fill)=>{ const g=geoOf(o), n=N*N*per, A=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), B=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA',A); g.setAttribute('iB',B); g.instanceCount=n;
    const pat=s=>{ Object.assign(s.uniforms,U); s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 iA;attribute vec4 iB;uniform float uTime;uniform vec3 uCen;uniform float uR;')
        .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>\n{ float c=cos(iB.x),q=sin(iB.x); objectNormal=vec3(c*objectNormal.x+q*objectNormal.z,objectNormal.y,c*objectNormal.z-q*objectNormal.x); ${soft?'objectNormal=normalize(objectNormal*.35+vec3(0.,1.,0.));':''} }`)
        .replace('#include <begin_vertex>',`#include <begin_vertex>\n{ float c=cos(iB.x),q=sin(iB.x), k=iA.w*(1.-smoothstep(uR*.7,uR*.98,distance(iA.xz,uCen.xz))); transformed=vec3(c*transformed.x+q*transformed.z,transformed.y,c*transformed.z-q*transformed.x)*k;
          float w=sin(uTime*1.7+iA.x*.23+iA.z*.17)+.5*sin(uTime*3.1+iA.x*.61); transformed.xz+=vec2(.8,.5)*w*${sway.toFixed(3)}*transformed.y; transformed+=iA.xyz;\n#ifdef USE_COLOR\nvColor.rgb*=iB.yzw;\n#endif\n}`); };
    const mt=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,side:sway>.05?THREE.DoubleSide:THREE.FrontSide}); mt.onBeforeCompile=pat; mt.customProgramCacheKey=()=>'mead'+sway+soft;
    const m=new THREE.Mesh(g,mt); m.frustumCulled=false; m.receiveShadow=true; if(cast){ m.castShadow=true; const dm=new THREE.MeshDepthMaterial(); dm.onBeforeCompile=pat; dm.customProgramCacheKey=()=>'meadd'+sway; m.customDepthMaterial=dm; } scene.add(m); kinds.push({m,per,A,B,fill,own:new Float64Array(N*N).fill(-1)}); };
  // a tuft: seven bent blades
  { const o=tri(), lo=new THREE.Color(0x3f9a3c), hi=new THREE.Color(0x9ad95a); for(let i=0;i<7;i++){ const a=i*2.4, r=.1+.09*(i%3), x=Math.cos(a)*r, z=Math.sin(a)*r, h=.55+.33*((i*5)%7)/7, w=.075, l=.16+.1*(i%2), cx=Math.cos(a), cz=Math.sin(a), P=[[x-cz*w,0,z+cx*w],[x+cz*w,0,z-cx*w],[x+cx*l*.45-cz*w*.7,h*.6,z+cz*l*.45+cx*w*.7],[x+cx*l*.45+cz*w*.7,h*.6,z+cz*l*.45-cx*w*.7],[x+cx*l,h,z+cz*l]], md=lo.clone().lerp(hi,.55), Cc=[lo,lo,md,md,hi];
      for(const q of [0,1,2,2,1,3,2,3,4]){ o.p.push(...P[q]); o.n.push(0,1,0); o.c.push(Cc[q].r,Cc[q].g,Cc[q].b); } }
    mk(o,Math.round(26*dens),.13,true,false,(i,j,k,x,z)=>{ const d=smooth(x,z,.045); if(hash(i,j,k*7+3)>d*1.35-.05) return 0; const v=hash(i,j,k*7+4); return [.8+v*.9,.9+v*.34,.96+v*.14,.8+v*.2]; }); }
  // a block flower: stem, leaf, four petals and a yellow middle
  { const o=tri(); boxTo(o,0,0,0,.07,.62,.07,0x3c9140); boxTo(o,.1,.2,0,.2,.05,.1,0x58b04a); for(const [x,z] of [[.17,0],[-.17,0],[0,.17],[0,-.17]]) boxTo(o,x,.6,z,.2,.12,.2,0xffffff); boxTo(o,0,.62,0,.16,.16,.16,0xffd23f);
    const cols=[[1,.36,.42],[1,.78,.2],[1,1,1],[.95,.55,.85],[.62,.5,1],[1,.6,.3]];
    mk(o,Math.round(6*dens),.05,false,false,(i,j,k,x,z)=>{ const d=smooth(x+500,z,.03); if(hash(i,j,k*7+13)>(d-.42)*2.4) return 0; const c=cols[Math.floor(smooth(x,z+900,.02)*5.99+hash(i,j,k)*1.2)%6]; return [.9+hash(i,j,k*7+14)*.7,...c]; }); }
  // a brick bush and a stone
  { const o=tri(); boxTo(o,0,0,0,1.5,.75,1.3,0x3f9440,.94); boxTo(o,.1,.75,.05,1.05,.5,.9,0x55ad4a,.9); boxTo(o,-.75,0,.35,.7,.5,.7,0x4aa045,.9); boxTo(o,.3,1.25,.1,.3,.12,.3,0x6cc05a); boxTo(o,-.25,1.25,-.1,.3,.12,.3,0x6cc05a);
    mk(o,1,.006,false,true,(i,j,k,x,z)=>{ if(hash(i,j,41)>.3) return 0; const v=hash(i,j,42); return [.7+v*.7,.85+v*.4,.95+v*.1,.8+v*.2]; }); }
  { const o=tri(); boxTo(o,0,0,0,1.1,.5,.85,0xa9afb4,.8); boxTo(o,.45,0,.4,.55,.3,.5,0xbcc1c4,.8); boxTo(o,-.15,.5,-.05,.5,.22,.4,0xc3c8ca,.75);
    mk(o,1,.001,false,true,(i,j,k,x,z)=>{ if(hash(i,j,51)>.1) return 0; const v=hash(i,j,52); return [.6+v*.9,.95+v*.1,.95+v*.1,.95+v*.1]; }); }
  let on=true;
  const fillCell=(K,i,j,s)=>{ const {per,A,B}=K; for(let k=0;k<per;k++){ const n=(s*per+k)*4, x=(i+hash(i,j,k*7+1))*CELL, z=(j+hash(i,j,k*7+2))*CELL; let r=K.fill(i,j,k,x,z), y=0; if(r){ const b=topAt(x,z); if(!b||!greens.has(b[6])||(y=b[1]+b[4])>1.95) r=0; }
      if(!r){ A.array[n+3]=0; A.array[n+1]=-50; } else { A.array[n]=x; A.array[n+1]=y-.02; A.array[n+2]=z; A.array[n+3]=r[0]; B.array[n]=hash(i,j,k*7+5)*6.283; B.array[n+1]=r[1]; B.array[n+2]=r[2]; B.array[n+3]=r[3]; } }
    A.addUpdateRange(s*per*4,per*4); B.addUpdateRange(s*per*4,per*4); A.needsUpdate=B.needsUpdate=true; };
  return {set(v){ if(v===on) return; on=v; for(const k of kinds) k.m.visible=v; },
    update(x,z,budget){ if(!on) return; U.uCen.value.set(x,0,z); const ci=Math.floor(x/CELL), cj=Math.floor(z/CELL), H=(N-1)/2; let left=budget;
      for(const K of kinds){ K.A.clearUpdateRanges(); K.B.clearUpdateRanges(); }
      for(let r=0;r<=H&&left>0;r++) for(let dj=-r;dj<=r&&left>0;dj++) for(let di=-r;di<=r;di++){ if(Math.max(Math.abs(di),Math.abs(dj))!==r) continue; const i=ci+di, j=cj+dj, s=(((i%N)+N)%N)*N+(((j%N)+N)%N), key=i*100000+j; if(kinds[0].own[s]===key) continue; for(const K of kinds){ K.own[s]=key; fillCell(K,i,j,s); } if(--left<=0) break; } } }; }

// ---------- street lamps with pools of light, and the light in front of every car
export function lamps(scene,spots,nCars){
  const uN={value:0}, o=tri(); boxTo(o,0,0,0,.5,.3,.5,0x59616b); boxTo(o,0,.3,0,.2,5,.2,0x6b747e); boxTo(o,.55,5.15,0,1.3,.16,.18,0x6b747e); boxTo(o,1.05,4.95,0,.62,.2,.4,0xffe9b0);
  const g=geoOf(o), a=new Float32Array(spots.length*4); spots.forEach((s,i)=>a.set(s,i*4)); g.setAttribute('iA',new THREE.InstancedBufferAttribute(a,4)); g.instanceCount=spots.length;
  const rot='float lc=cos(iA.w),ls=sin(iA.w);';
  const mt=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5}); mt.onBeforeCompile=s=>{ s.uniforms.uN=uN; s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 iA;varying float vHd;').replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>\n${rot} objectNormal=vec3(lc*objectNormal.x+ls*objectNormal.z,objectNormal.y,lc*objectNormal.z-ls*objectNormal.x);`).replace('#include <begin_vertex>','#include <begin_vertex>\nvHd=step(.7,transformed.x)*step(transformed.y,5.16); transformed=vec3(lc*transformed.x+ls*transformed.z,transformed.y,lc*transformed.z-ls*transformed.x)+iA.xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uN;varying float vHd;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.78,.42)*vHd*uN*3.2;'); };
  const m=new THREE.Mesh(g,mt); m.frustumCulled=false; m.receiveShadow=true; scene.add(m);
  const quad=n=>{ const q=new THREE.InstancedBufferGeometry(); q.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,-1,-1,0,1,1,0,1,-1,0,-1,1,0,1,1,0,-1],3)); const A=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), B=new THREE.InstancedBufferAttribute(new Float32Array(n*2),2); q.setAttribute('iA',A); q.setAttribute('iS',B); q.instanceCount=n;
    const w=new THREE.Mesh(q,new THREE.ShaderMaterial({uniforms:{uN},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8,vertexShader:'attribute vec4 iA;attribute vec2 iS;varying vec2 vP;void main(){ vP=position.xz; vec2 p=position.xz*iS; float c=cos(iA.w),s=sin(iA.w); gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+c*p.x+s*p.y,iA.y,iA.z+c*p.y-s*p.x,1.0); }',fragmentShader:'uniform float uN;varying vec2 vP;void main(){ float d=1.0-clamp(length(vP),0.0,1.0); gl_FragColor=vec4(vec3(1.0,.74,.4)*d*d*uN*.62,1.0); }'})); w.frustumCulled=false; w.visible=false; w.renderOrder=5; scene.add(w); return {w,A,B,q}; };
  const pool=quad(spots.length), beam=quad(nCars); spots.forEach((s,i)=>{ pool.A.setXYZW(i,s[0]+Math.cos(s[3])*1.6,s[1]+.5,s[2]-Math.sin(s[3])*1.6,0); pool.B.setXY(i,7.5,7.5); }); beam.A.setUsage(THREE.DynamicDrawUsage);
  return {update(night,cars,cx,cz,S,y){ uN.value=night; const on=night>.04; pool.w.visible=beam.w.visible=on; if(!on) return; let n=0;
      for(const c of cars){ const b=c.box, x=(b[0]+b[1])/2*S, z=(b[2]+b[3])/2*S; if(Math.abs(x-cx)>260||Math.abs(z-cz)>260) continue; const f=(c.len/2+3)*S, ex=c.ax==='x'; beam.A.setXYZW(n,x+(ex?c.dir*f:0),y,z+(ex?0:-f),ex?0:Math.PI/2); beam.B.setXY(n,4.6,2.3); n++; }
      beam.q.instanceCount=n; beam.A.needsUpdate=beam.B.needsUpdate=true; }}; }

// ---------- birds overhead and butterflies over the grass (one flapping shape, two sizes)
export function flyers(scene,uTime){
  const NB=27, NF=14, n=NB+NF, o=tri(); boxTo(o,0,-.09,0,.24,.2,1.1,0xffffff,.8); boxTo(o,0,-.02,.62,.16,.14,.3,0xffb03a,.6); const base=o.p.length/3;
  for(const s of [-1,1]) for(const q of [[.1,0,-.3],[1.25,0,-.1],[1.05,0,.32],[.1,0,-.3],[1.05,0,.32],[.1,0,.36]]){ o.p.push(q[0]*s,q[1],q[2]); o.n.push(0,1,0); o.c.push(1,1,1); }
  const g=geoOf(o), w=new Float32Array(o.p.length/3); for(let i=base;i<w.length;i++) w[i]=1; g.setAttribute('aW',new THREE.BufferAttribute(w,1)); const A=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), B=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4), C=new THREE.InstancedBufferAttribute(new Float32Array(n*3),3); A.setUsage(THREE.DynamicDrawUsage); B.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA',A); g.setAttribute('iB',B); g.setAttribute('iC',C);
  const mt=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,side:THREE.DoubleSide}); mt.onBeforeCompile=s=>{ s.uniforms.uTime=uTime; s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aW;attribute vec4 iA;attribute vec4 iB;attribute vec3 iC;uniform float uTime;').replace('#include <begin_vertex>',`#include <begin_vertex>\n{ float bf=step(iA.w,.6); transformed.xz*=vec2(1.-.72*bf*(1.-aW),1.-.35*bf*(1.-aW)); transformed.z*=1.+.55*bf*aW; float fl=sin(uTime*iB.y+iB.z)*(.75+.5*bf)*aW; float ax=abs(transformed.x); transformed.y+=ax*fl; transformed.x*=1.-.22*abs(fl); float c=cos(iB.x),q=sin(iB.x); transformed=vec3(c*transformed.x+q*transformed.z,transformed.y,c*transformed.z-q*transformed.x)*iA.w+iA.xyz;\n#ifdef USE_COLOR\nvColor.rgb*=mix(vec3(1.),iC,aW);\n#endif\n}`); };
  const m=new THREE.Mesh(g,mt); m.frustumCulled=false; scene.add(m); const cols=[[1,.62,.05],[1,.25,.45],[.25,.5,1],[1,.95,.5]]; const fl=[0,1,2].map(i=>({x:0,z:0,a:i*2.1,set:false})), fr=[]; for(let i=0;i<NF;i++) fr.push({x:0,z:0,y:2.5,a:i,set:false});
  for(let i=0;i<n;i++){ B.setZ(i,i*1.7); B.setY(i,i<NB?6+(i%5)*.4:15+(i%4)); const c=i<NB?[1,1,1]:cols[i%4]; C.setXYZ(i,...c); }
  return {update(t,dt,x,z,day,near){ m.visible=day; if(!day) return;
      fl.forEach((f,k)=>{ if(!f.set||Math.hypot(f.x-x,f.z-z)>330){ f.a=k*2.1+t*.7; f.x=x-Math.sin(f.a)*230; f.z=z-Math.cos(f.a)*230; f.set=true; } f.a+=Math.sin(t*.13+k*2)*dt*.12; f.x+=Math.sin(f.a)*dt*11; f.z+=Math.cos(f.a)*dt*11;
        for(let i=0;i<9;i++){ const n=k*9+i, s=i%2?1:-1, r=Math.ceil(i/2)*2.6; A.setXYZW(n,f.x-Math.sin(f.a)*r+Math.cos(f.a)*r*s*.8,31+k*7+Math.sin(t+i)*.6,f.z-Math.cos(f.a)*r-Math.sin(f.a)*r*s*.8,1.15); B.setX(n,f.a); } });
      fr.forEach((f,i)=>{ const n=NB+i; if(!near){ A.setW(n,0); return; } if(!f.set||Math.hypot(f.x-x,f.z-z)>34){ const a=i*2.4+t; f.x=x+Math.cos(a)*(9+i); f.z=z+Math.sin(a)*(9+i); f.set=true; } f.a+=(Math.sin(t*1.3+i*3)+Math.sin(t*2.9+i))*dt*1.6; f.x+=Math.sin(f.a)*dt*2.2; f.z+=Math.cos(f.a)*dt*2.2; A.setXYZW(n,f.x,3.1+Math.sin(t*2.1+i*2)*.7+(i%3)*.5,f.z,.36); B.setX(n,f.a); });
      A.needsUpdate=B.needsUpdate=true; }}; }
