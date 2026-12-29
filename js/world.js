// 땅과 바위. 땅은 높이판을 따라 촘촘함이 저절로 바뀌는 판, 바위는 미리 구워 둔 진짜 3D 현무암(tools/bake/rock.hpp), 그 위에 박은 덩어리와 돌은 tools/bake/kit.cpp
import { ST, glv } from './stages.js';
import { T, U, Q, mat, cast, bin, tex, pack, later, rest, idle, clamp, smooth, rng } from './core.js';
import { FullScreenQuad } from '../vendor/postprocessing/Pass.js';
const TV = new T.Vector3(), KD = Q.lo ? 75 : 120, V = 9, v = x => ({ value: x }), DIR = ST.dir, lo = Q.lo;
// ---------- 재료 ----------
const quad = (R, w, h, fs, un, o = {}) => { const rt = new T.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: lo ? 2 : 4, ...o }), q = new FullScreenQuad(new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: un, vertexShader: 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;in vec2 u;out vec4 o;' + fs, depthTest: false, depthWrite: false, toneMapped: false })), old = R.getRenderTarget(); R.setRenderTarget(rt); q.render(R); R.setRenderTarget(old); q.dispose(); rt.texture.userData.rt = rt; return rt.texture; };
// 회색 넷이 2x2 로 붙은 사진을 네 채널 그림 하나로 푼다
const again = async f => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 2) throw e?.message ? e : Error('땅 재료를 읽지 못함'); await new Promise(r => setTimeout(r, 300 * (i + 1))); } };
// 처음에는 가벼운 판(_s)으로 띄우고, 컴퓨터에서는 달릴 준비가 된 뒤 고화질로 바꾼다. 가장 가벼운 화질(Q.min)은 잔결을 반으로
async function sheet(R, n, big) { const t = await again(() => tex(`assets/ground/${n}${big ? '' : '_s'}.webp?v=${V}`, { mip: false })), w = t.image.width / 2, s = Q.min && n !== 'lava' && n !== 'turf' ? 256 : w; const o = quad(R, s, s, 'uniform sampler2D t;void main(){vec2 p=u*.5;o=vec4(texture(t,p).r,texture(t,p+vec2(.5,0.)).r,texture(t,p+vec2(0.,.5)).r,texture(t,p+.5).r);}', { t: v(t) }); setTimeout(() => t.dispose(), 0); return o; }
// 바위 파일 풀기. 자리는 1cm 단위로 옆 꼭짓점과의 차이만 적혀 있다
function unpack(buf) {
  const D = new DataView(buf), B = new Uint8Array(buf), n = D.getUint32(0, true), len = []; let p = 4; for (let i = 0; i < 6; i++, p += 4) len.push(D.getUint32(p, true)); const rec = []; for (let i = 0; i < n * 6; i++, p += 4) rec.push(D.getInt32(p, true)); const at = []; for (const l of len) { at.push(p); p += l; }
  const vi = s => { let x = 0, h = 0, b; do { b = B[at[s]++]; x |= (b & 127) << h; h += 7; } while (b > 127); return x; }, zz = s => { const x = vi(s); return (x >>> 1) ^ -(x & 1); }, out = [];
  for (let m = 0; m < n; m++) {
    const [tx, tz, lod, nv, nt, qz] = rec.slice(m * 6, m * 6 + 6), q = qz * .001, ix = nv > 65535 ? new Uint32Array(nt * 3) : new Uint16Array(nt * 3), I = new Int32Array(nv * 3), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Uint8Array(nv * 4); let hi = 0;
    for (let i = 0; i < nt * 3; i++) { const a = hi - vi(3); ix[i] = a; if (a === hi) hi++; } hi = 0;
    for (let i = 0; i < nt * 3; i += 3) for (let k = 0; k < 3; k++) { const a = ix[i + k]; if (a !== hi) continue; const r = (k ? ix[i + k - 1] : ix[i + 1] < hi ? ix[i + 1] : ix[i + 2] < hi ? ix[i + 2] : hi - 1) * 3, h = hi * 3; for (let c = 0; c < 3; c++) I[h + c] = zz(c) + (r < 0 ? 0 : I[r + c]); hi++; }
    for (let i = 0; i < nv; i++) { P[i * 3] = I[i * 3] * q + tx * 32; P[i * 3 + 1] = I[i * 3 + 1] * q; P[i * 3 + 2] = I[i * 3 + 2] * q + tz * 32; } for (let c = 0; c < 2; c++) { let a = 0; for (let i = 0; i < nv; i++) A[i * 4 + c] = a = (a + B[at[4 + c]++]) & 255; }
    for (let i = 0; i < nt * 3; i += 3) { const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } }
    const N8 = new Int8Array(nv * 4); for (let i = 0; i < nv; i++) { const l = 127 / (Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1); for (let c = 0; c < 3; c++) N8[i * 4 + c] = Math.round(N[i * 3 + c] * l); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N8, 4, true)); g.setAttribute('ra', new T.BufferAttribute(A, 4, true)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); out.push({ tx, tz, lod, g });
  }
  return out;
}
// ---------- 현무암 ----------
// 세 방향에서 비춘 사진 결. 돌려주는 값: xyz = 표면 기울기(세계 좌표), 그늘과 밝기는 al 로
const TRI = /* glsl */`uniform sampler2D tL,tF;
vec3 slope(vec4 t,vec3 a,vec3 b){vec2 n=t.xy*2.-1.;n/=sqrt(max(1.-dot(n,n),.1));return -(a*n.x+b*n.y);}
// 많이 기운 쪽은 읽지 않는다(그림 읽기가 바위 값의 대부분). dx, dy = 화소 사이의 자리 차이
void tri(sampler2D m,vec3 p,vec3 dx,vec3 dy,vec3 w,inout vec3 G,out vec2 al){G=vec3(0.);al=vec2(0.);vec4 t;if(w.x>0.){t=textureGrad(m,p.zy,dx.zy,dy.zy);G+=w.x*slope(t,vec3(0,0,1),vec3(0,1,0));al+=w.x*t.zw;}if(w.y>0.){t=textureGrad(m,p.xz,dx.xz,dy.xz);G+=w.y*slope(t,vec3(1,0,0),vec3(0,0,1));al+=w.y*t.zw;}if(w.z>0.){t=textureGrad(m,p.xy,dx.xy,dy.xy);G+=w.z*slope(t,vec3(1,0,0),vec3(0,1,0));al+=w.z*t.zw;}}
precision highp sampler3D;uniform sampler3D tV;float nz(vec3 p){vec3 i=floor(p),f=p-i;return texture(tV,(i+f*f*(3.-2.*f)+.5)/32.).r;} // 미리 만든 3D 잡음
// 현무암 한 점의 색. P 무늬 자리, W 세계 자리, vis 하늘 보임, cv 좁은 틈(1 = 열린 곳)
vec4 basalt(vec3 P,vec3 W,vec3 Ng,vec3 Nf,float vis,float cv,float sh,float wet){
 vec3 w=pow(abs(Nf),vec3(4.));w=max(w/(w.x+w.y+w.z)-.12,0.);w/=w.x+w.y+w.z;vec3 dx=dFdx(P),dy=dFdy(P);float D=length(W-uCam);vec3 g1,g2,g3=vec3(0.);vec2 a1,a2,a3=vec2(.8,.5);tri(tL,P*.42+.13,dx*.42,dy*.42,w,g1,a1);tri(tF,P*.18+.37,dx*.18,dy*.18,w,g2,a2);
 ${lo ? '' : 'float nr=smoothstep(11.,4.,D);if(nr>0.){tri(tL,P*1.73,dx*1.73,dy*1.73,w,g3,a3);a3=mix(vec2(.8,.5),a3,nr);g3*=nr;}'}
 float fa=smoothstep(160.,25.,D);vec3 G=g1*mix(1.,mix(1.1,1.7,smoothstep(3.,13.,D)),fa)+g2*.8+g3*.55;vec3 N=normalize(Ng-(G-dot(G,Ng)*Ng));
 float cav=mix(.62,a1.x,mix(.5,1.,fa))*1.35*mix(.62,1.,a2.x)*mix(1.,a3.x*1.25,.7);cav=clamp(cav,0.,1.);float lum=a1.y*2.*mix(1.,a2.y*2.,.6)*mix(1.,a3.y*2.,.5);
 float n1=nz(W*.55),n2=nz(W*2.3+4.),n3=nz(W*7.),open=smoothstep(.35,.95,cv)*smoothstep(.25,.75,vis),up=smoothstep(.05,.75,N.y*.6+Ng.y*.5);
 vec3 c=mix(vec3(.024,.0215,.0185),vec3(.052,.044,.034),n1);float dry=smoothstep(.8,3.2,W.y+n1*1.4);
 float wx=up*open*smoothstep(.25,.7,n1*.55+n2*.45+cav*.25)*dry;c=mix(c,mix(vec3(.070,.062,.050),vec3(.108,.096,.078),n2),wx*.8); // 볕과 비에 바랜 윗면: 회갈색
 float li=smoothstep(.60,.74,n2*.55+n3*.25+n1*.30)*smoothstep(.72,.95,vis+.15)*dry*smoothstep(-.2,.5,N.y);c=mix(c,mix(vec3(.20,.20,.175),vec3(.19,.125,.035),smoothstep(.50,.62,nz(W*.9+20.))),li*.34*smoothstep(.3,.8,cav)); // 지의류: 잿빛, 가끔 황토빛
 c*=mix(.72,1.35,lum*.5)*mix(.42,1.12,smoothstep(.05,.75,cav))*mix(.6,1.,cv)*1.32;c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),.35);
 float fr=smoothstep(22.,80.,D);c*=mix(1.,.35+.95*smoothstep(.25,.75,n1*.4+n2*.6),fr*.85); // 멀리서는 덩어리 사이의 검은 틈을 무늬로 대신한다
 float al=smoothstep(1.7,.35,W.y+n2*.7)*smoothstep(.2,.8,n1+up*.3);${ST.id === 2 ? 'c=mix(c,mix(vec3(.085,.082,.016),vec3(.060,.105,.018),n1),smoothstep(1.75,.7,W.y+n2*.5)*smoothstep(.15,.6,Ng.y)*smoothstep(.25,.55,n2)*.85);' : ''}c=mix(c,vec3(.020,.019,.010),al*${ST.id === 2 ? .25 : .6}); // 물가의 검은 이끼
 c*=mix(1.,.42,wet);float r=mix(mix(.93,.80,n2),.17+.25*(1.-cav),wet);N=normalize(mix(N,Ng,wet*.25));
 float nk=smoothstep(4.,14.,D),s=sh*mix(1.,smoothstep(mix(-.1,.12,nk),mix(.55,.72,nk),cav),mix(.6,.85,nk)),ao=mix(.05,1.,vis)*mix(.6,1.,cav)*mix(.7,1.,cv);
 vec3 o=lit(c,N,W,r,ao,s,0.,.04);if(!clay())o+=c*(1.-vis)*mix(.25,1.,vis)*uSunC*max(uSun.y,.05)*.055*vec3(1.08,1.,.84);return vec4(o,1.);}
float wetAt(vec3 W){if(W.y>1.9)return 0.;float t=.5+.28*sin(uT*.55+W.x*.11+W.z*.07);return smoothstep(.95,.30,W.y-(vn(W.xz*.8)-.5)*1.1-t*.25);}
`;
// 깨진 바위는 모서리가 날카롭다: 매끈하게 이은 방향에 삼각형의 진짜 방향을 섞는다. F = 무늬를 입힐 면 방향
const FACE = '#define SHR (dot(N,uSun)<-.2?0.:shadow(vP,N))\n' + /* 해를 등진 면은 어차피 제 그늘이라 그림자를 찾지 않는다 */ 'vec3 face(out vec3 F){F=normalize(cross(dFdx(vP),dFdy(vP)));vec3 N=normalize(vN);if(dot(F,N)<0.)F=-F;N=normalize(mix(N,F,.55));F=normalize(mix(F,N,.4));return N;}';
// ---------- 바위 조각 ----------
// 바탕 바위 위에 박아 넣은 덩어리와 풀밭의 돌. 32m 조각마다 큰 것부터 줄 세워 두고, 멀어지면 작은 것부터 뺀다
function makeKit(kb, pl, BU, group, F) {
  let S = new Float32Array(0), K = new Uint8Array(0); const tiles = [], more = p => { const n = K.length, S2 = new Float32Array(S.length + p.S.length), K2 = new Uint8Array(n + p.K.length); S2.set(S); S2.set(p.S, S.length); K2.set(K); K2.set(p.K, n); S = S2; K = K2; for (const t of p.tiles) tiles.push({ a: t.a + n, b: t.b + n, box: new T.Box3(new T.Vector3(...t.lo), new T.Vector3(...t.hi)).expandByScalar(2.6) }); }; more(pl);
  const L = []; for (const o of unpack(kb)) { const k = o.tz; o.g.translate(0, 0, -32 * k); (L[k] ||= [])[o.lod] = o.g; } const NK = L.length;
  const m = mat({ name: 'kit', uniforms: BU, vary: 'vec4 vR;', vert: `in vec4 ra,iP,iQ;void vert(inout vec3 P,inout vec3 N){float r=floor(iP.w)*.001,v=fract(iP.w),D=distance(iP.xyz,uCam);r*=smoothstep(1.,.86,D/(r*${KD}.));vec3 q=normalize(iQ).xyz;float qw=iQ.w/length(iQ);vec3 p=position*r;P=p+2.*cross(q,cross(q,p)+qw*p)+iP.xyz;N=normal+2.*cross(q,cross(q,normal)+qw*normal);vR=vec4(ra.r*v*mix(.45,1.,smoothstep(-.7,.5,position.y)),ra.g*mix(.4,1.,smoothstep(-.75,-.1,position.y)),r,v);}`, frag: TRI + FACE + 'vec4 frag(){vec3 F,N=face(F);return basalt(vP,vP,N,F,vR.r,vR.g,SHR,wetAt(vP));}' });
  const mk = (g, max, sh) => { const q = new T.InstancedBufferGeometry(); q.index = g.index; for (const a in g.attributes) q.setAttribute(a, g.attributes[a]); const A = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4), B = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); A.setUsage(T.DynamicDrawUsage); B.setUsage(T.DynamicDrawUsage); q.setAttribute('iP', A); q.setAttribute('iQ', B); q.instanceCount = 0; return { q, A, B, n: 0, max }; };
  const MX = lo ? [0, 260, 900] : [420, 1200, 2400], see = [], sh = [[], []];
  for (let k = 0; k < NK; k++) for (let l = lo ? 1 : 0; l < 3; l++) { const b = mk(L[k][l], MX[l]); see[k * 3 + l] = b; const M = new T.Mesh(b.q, m); M.frustumCulled = false; M.renderOrder = 5.3 + l * .1; /* 앞에 있는 것부터 그린다: 뒤에 가려진 화소는 색을 셈하지 않는다 */ group.add(M); }
  for (let k = 0; k < NK; k++) for (let c = 0; c < 2; c++) { const b = sh[c][k] = mk(L[k][2], c ? 500 : 420), M = new T.Mesh(b.q, m); M.frustumCulled = false; M.visible = true; const p = cast(M, !c, !!c, false); p.frustumCulled = false; }
  const put = (b, i) => { if (b.n >= b.max) return; const o = b.n++ * 4, j = i * 8, A = b.A.array, B = b.B.array; A[o] = S[j]; A[o + 1] = S[j + 1]; A[o + 2] = S[j + 2]; A[o + 3] = S[j + 3]; B[o] = S[j + 4]; B[o + 1] = S[j + 5]; B[o + 2] = S[j + 6]; B[o + 3] = S[j + 7]; }, fin = b => { b.q.instanceCount = b.n; if (b.n) { b.A.clearUpdateRanges(); b.B.clearUpdateRanges(); b.A.addUpdateRange(0, b.n * 4); b.B.addUpdateRange(0, b.n * 4); b.A.needsUpdate = b.B.needsUpdate = true; } b.n = 0; }, at = new T.Vector3(1e9, 0, 0);
  const old = new Float32Array(16), e0 = lo ? 0 : 19, e1 = lo ? 24 : 54; // 반지름 1m 덩어리가 이 거리 안이면 정밀한 모양
  return { L, m, see, sh, more(p) { more(p); old.fill(1e9); at.set(1e9, 0, 0); }, update(cam, fr) {
    const C = cam.position, tr = cam.matrixWorld.elements; let mv = 0; for (const a of [0, 4, 8, 9, 12, 13, 14]) mv += Math.abs(tr[a] - old[a]) * (a > 11 ? 1 : 6); if (mv > .22) { for (let a = 0; a < 16; a++) old[a] = tr[a]; // 조금 움직인 동안은 다시 고르지 않는다
    const vis = []; for (const t of tiles) if (fr.intersectsBox(t.box)) { t.d = t.box.distanceToPoint(C); vis.push(t); } vis.sort((a, b) => a.d - b.d); for (const t of vis) { const d0 = t.d; for (let i = t.a; i < t.b; i++) { const j = i * 8, r = S[j + 3] * .001; if (d0 > r * KD) break; const x = S[j] - C.x, y = S[j + 1] - C.y, z = S[j + 2] - C.z, d = Math.sqrt(x * x + y * y + z * z) / r; if (d > KD) continue; put(see[K[i] * 3 + (d < e0 ? 0 : d < e1 ? 1 : 2)] || see[K[i] * 3 + 1], i); } } for (const b of see) if (b) fin(b); }
    if (at.distanceTo(C) > 3) { at.copy(C); const f = cam.getWorldDirection(TV), fx = C.x + f.x * 40, fz = C.z + f.z * 40, nx = C.x + f.x * 8, nz = C.z + f.z * 8; for (const t of tiles) { const cx = (t.box.min.x + t.box.max.x) / 2, cz = (t.box.min.z + t.box.max.z) / 2; if (Math.hypot(cx - fx, cz - fz) > 100) continue; for (let i = t.a; i < t.b; i++) { const j = i * 8, r = S[j + 3] * .001; if (r < .16) break; if (Math.hypot(S[j] - nx, S[j + 2] - nz) < 17) put(sh[0][K[i]], i); if (r > .55 && Math.hypot(S[j] - fx, S[j + 2] - fz) < 62) put(sh[1][K[i]], i); } } for (const c of sh) for (const b of c) fin(b); }
  } };
}
// ---------- 새 코스의 길 겉면과 모래 ----------
// uPs = 시작, 끝(길 위 거리 m), 종류, 반너비. 1 조각 포장 2 붉은 벽돌 3 납작돌 4 모래 5 보도블록
const NP = ST.ps?.length || 0, SAND = ST.id === 2 ? '#b9a88c' : ST.id === 3 ? '#ebe5da' : '#d3c3ab', PAVE = !NP ? '' : /* glsl */`uniform vec4 uPs[${NP}];
// 불규칙한 돌판: x 이음매까지 거리(칸), yz 돌마다 다른 수
vec3 slab(vec2 p){vec2 i=floor(p),f=p-i,mg,mr,id;float m=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+.18+.64*h22(i+g)-f;float d=dot(r,r);if(d<m){m=d;mr=r;mg=g;}}id=h22(i+mg+5.);m=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 g=mg+vec2(x,y),r=g+.18+.64*h22(i+g)-f;vec2 e=r-mr;if(dot(e,e)>1e-4)m=min(m,dot(.5*(mr+r),normalize(e)));}return vec3(m,id);}
void pave(int k,float s,float d,float D,float px,float n1,float n2,vec4 tf,inout vec3 c,inout vec2 G,inout float cav,inout float r){
 float fj=smoothstep(.20,.02,px),grit=wn(vec2(s,d)*90.)-.5,g2=wn(vec2(s,d)*31.)-.5,fg=smoothstep(.02,.004,px);vec3 o;float j=0.,h=0.;vec2 id=vec2(.5);
 if(k==1||k==3){float sc=k==1?1.95:1.30;vec2 q=vec2(s,d)*sc+(vec2(wn(vec2(s,d)*2.3),wn(vec2(d,s)*2.3+9.))-.5)*.16;vec3 v=slab(q);id=v.yz;float e=v.x/sc,w=k==1?.014:.026;j=1.-smoothstep(w,w+max(.006,px),e);h=smoothstep(w,w+.03,e);
  if(k==1)o=mix(${glv('#7d7a78')},${glv('#9f9c99')},id.x)*mix(vec3(1.),vec3(1.05,.99,.92),id.y);else o=mix(vec3(.068,.072,.073),vec3(.150,.150,.146),id.x)*mix(vec3(1.),vec3(1.10,1.,.88),id.y);
  o*=.80+.4*tf.w;o*=1.+.30*g2+.35*grit*fg;vec3 jc=k==1?vec3(.66,.64,.60)*(.8+.4*n2):mix(vec3(.075,.056,.036),vec3(.060,.090,.018),smoothstep(.4,.6,n1));o=mix(o,jc,j*mix(k==1?.55:.6,1.,fj));}
 else{vec2 sz=k==2?vec2(.215,.105):vec2(.30,.30),q=k==2?vec2(d,s):vec2(s,d);vec2 u=q/sz;float ro=floor(u.y);u.x+=k==2?.5*mod(ro,2.):0.;vec2 i=vec2(floor(u.x),ro),f=(fract(u)-.5)*sz;id=h22(i+3.);vec2 a=sz*.5-abs(f);float e=min(a.x,a.y);j=1.-smoothstep(.0025,.0035+max(.003,px),e);h=smoothstep(.002,.012,e);
  if(k==2)o=mix(vec3(.175,.062,.036),vec3(.300,.135,.080),id.x)*mix(vec3(1.),vec3(.80,.86,.92),id.y*.6);else{o=mix(vec3(.265,.262,.255),vec3(.345,.338,.322),id.x);float bd=step(1.42,abs(d));o=mix(o,vec3(.36,.150,.095)*(.8+.4*id.x),bd*.85);}
  o*=1.+.22*g2+.45*grit*fg;o=mix(o,vec3(.085,.075,.060)*(.7+.6*n2),j*mix(.40,.85,fj));}
 float st=smoothstep(.50,.80,n1*.55+n2*.45);o*=mix(1.,.80,st);o=mix(o,vec3(.25,.215,.165),smoothstep(.62,.85,n2*.6+n1*.4)*.22); // 물때와 바람에 온 흙
 c=o;cav=mix(1.,.55,j*fj);r=mix(.80,.66,id.y)+.1*j;G=(vec2(g2,wn(vec2(d,s)*31.+7.)-.5)*.22+(id-.5)*.05*h)*fj;}
vec3 sandy(vec2 p,float px,float n1,float n2,float wet,out vec2 g){float a=wn(p*.9)*2.+wn(p*.21)*5.,rp=sin((p.x*.86+p.y*.5)*17.+a*3.2),f=smoothstep(.14,.03,px);g=vec2(.86,.5)*rp*.13*f*smoothstep(.35,.65,n1)+vec2(wn(p*4.3)-.5,wn(p*4.3+9.)-.5)*.42*smoothstep(.12,.03,px);vec3 c=${glv(SAND)}*(.86+.20*n2+.10*wn(p*60.)*f+.05*rp*f);c=mix(c,c*vec3(.70,.66,.62),smoothstep(.66,.84,wn(p*.33+20.)*.7+n2*.3)*.35);return c*mix(1.,.50,wet);}
`;
// ---------- 땅 ----------
const GROUND = /* glsl */`precision highp sampler3D;uniform sampler3D tV;uniform sampler2D tT,tN,tG,tNor;
float wn(vec2 p){vec2 i=floor(p),f=p-i;return texture(tV,vec3(i+f*f*(3.-2.*f)+.5,3.5)/32.).r;}float wb(vec2 p){return wn(p)*.5+wn(p*2.03+7.3)*.27+wn(p*4.1+3.1)*.16;}
vec2 rot(vec2 p){return vec2(p.x*.8-p.y*.6,p.x*.6+p.y*.8);}
vec4 noTile(sampler2D m,vec2 p,out vec2 g){float k=wn(p*.31)*3.,f=fract(k),i=floor(k);vec2 a=h22(vec2(i,3.)),b=h22(vec2(i+1.,3.));vec2 dx=dFdx(p),dy=dFdy(p);vec4 x=textureGrad(m,p+a,dx,dy),y=textureGrad(m,p+b,dx,dy);float w=smoothstep(.2,.8,f-.25*(x.w-y.w));vec4 t=mix(x,y,w);vec2 n=t.xy*2.-1.;g=-n/sqrt(max(1.-dot(n,n),.1));return t;} // 어긋난 두 장을 섞어 되풀이를 없앤다
float th(vec2 u,float k){return mix(textureLod(tN,u,0.).z,textureLod(tN,vec2(-u.x+.37,u.y+.43),0.).z,k)*.08-.035;}
vec4 frag(){
 vec2 p=vP.xz;vec4 a=mskA(p),b=mskB(p),k=mskC(p);float D=length(vP-uCam);vec3 q=texture(tNor,(p-uHG.xy+uHG.z*.5)/(uHG.z*vec2(textureSize(uH,0)))).xyz*2.-1.;vec3 Ng=normalize(vec3(q.x,max(q.y,.05),q.z)),V=normalize(uCam-vP);float sh=shadow(vP,Ng);
 float n1=wn(p*.37),n2=wn(p*1.7),n3=wb(p*.9+7.);vec2 g;vec4 t=noTile(tG,p*.5,g);float fa=smoothstep(60.,12.,D);
 // 풀밭 바닥: 풀이 성글어져도 맨땅이나 플라스틱처럼 보이지 않게, 멀리서는 풀잎 색으로 이어진다
 float lm=t.w*2.;vec3 grs=mix(vec3(.070,.105,.016),vec3(.150,.170,.028),clamp(n3*1.1+lm*.35-.35,0.,1.)),soil=mix(vec3(.050,.036,.022),vec3(.105,.074,.044),clamp(lm*.55+n2*.3-.1,0.,1.));
 float gr=smoothstep(.22,.55,a.g*.75+n2*.22+lm*.12);float far=smoothstep(14.,55.,D);vec3 c=mix(soil,grs*mix(.62,1.05,far),gr*mix(.72,1.,far))*mix(.62,1.2,lm*.5);float cav=mix(t.z,1.,.25),r=.94;vec2 G=g*mix(.35,.9,fa);
 float vis=b.r,mic=1.;
 // 밭: 길과 나란한 두둑(0.7m)
 if(k.b>.01){float d=vS.y/.7,ro=.5+.5*cos(d*6.2832),far2=smoothstep(130.,20.,D)*smoothstep(.55,.2,fwidth(d)),lf=smoothstep(.25,.75,ro+(n2-.5)*.7+(lm-1.)*.5);vec3 f=mix(vec3(.055,.038,.024),mix(vec3(.050,.105,.018),vec3(.105,.170,.030),n1*.6+lm*.25),mix(.72,lf,far2));c=mix(c,f*mix(.7,1.15,lm*.5),k.b);G=mix(G,G+vS.zw*sin(d*6.2832)*.55*far2,k.b);cav*=mix(1.,mix(.55,1.,ro),k.b*far2);}
 // 바위 밑바닥과 바다 밑: 검은 돌
 float ro=smoothstep(.15,.6,a.a+(t.w-.5)*.4);if(ro>.01){vec4 l=texture(tL,p*.42);vec3 bc=mix(vec3(.018,.017,.017),vec3(.042,.037,.031),l.w)*mix(.4,1.,l.z);bc=mix(bc,vec3(.028,.022,.013),smoothstep(.0,-3.,vP.y)*.6);c=mix(c,bc,ro);vec2 n=l.xy*2.-1.;G=mix(G,-n*1.2,ro);cav=mix(cav,l.z,ro);}
 // 찻길 가장자리: 흙먼지 앉은 갓길과 낮은 풀
 c=mix(c,mix(vec3(.150,.128,.098)*mix(.55,1.25,lm*.5),${NP ? 'vec3(.205,.195,.178)*mix(.6,1.2,lm*.5)' : 'grs*mix(.8,1.1,far)'},smoothstep(.30,.62,n2*.45+n1*.25+lm*.22)),k.g*.95);
 // 흙길
 float e=a.r;if(e>.01){
  float s=vS.x,d=vS.y,ed=e+(n2-.5)*.30+(wn(p*5.3)-.5)*.22;vec2 u=vec2(d/3.+.5+.07*sin(s*.21),s/3.);float kk=smoothstep(.42,.58,wn(vec2(s*.23,d*.35+3.)));vec2 ux=dFdx(u),uy=dFdy(u);float hB=0.,h0;
  ${lo ? '' : `float pn=smoothstep(9.,6.,D);if(pn>0.&&!clay()){vec3 T=normalize(vec3(-vS.w,0.,vS.z)),B=vec3(vS.z,0.,vS.w);vec2 vd=vec2(dot(V,T),dot(V,B))/max(V.y,.22)*.080*pn/3.;float pz=1.,z=1.,ph=1.;vec2 U0=u+vd*.56;const int n=10;for(int i=0;i<n;i++){float y=1.-(float(i)+.5)/float(n);float h=(th(U0-vd*(1.-y),kk)+.035)/.08;if(h>=y){float dA=h-y,dB=pz-ph;y=mix(y,pz,dA/max(dA+dB,1e-4));z=y;break;}pz=y;ph=h;z=y;}u=U0-vd*(1.-z);
   vec2 L=vec2(dot(uSun,T),dot(uSun,B))/3.;h0=th(u,kk);float oc=0.;for(int i=1;i<=8;i++){float l=(float(i)-.4)*.0165;oc=max(oc,(th(u+L*l,kk)-h0-uSun.y*l-.0012)/(l*.25+.003));}mic=mix(1.,1.-clamp(oc,0.,1.),pn);}`}
  vec2 u2=vec2(-u.x+.37,u.y+.43);vec4 x=mix(textureGrad(tN,u,ux,uy),textureGrad(tN,u2,vec2(-ux.x,ux.y),vec2(-uy.x,uy.y))*vec4(-1.,1.,1.,1.)+vec4(1.,0.,0.,0.),kk);vec3 tc=mix(textureGrad(tT,u,ux,uy).rgb,textureGrad(tT,u2,vec2(-ux.x,ux.y),vec2(-uy.x,uy.y)).rgb,kk);
  float mid=smoothstep(1.,.2,abs(d)),dmp=smoothstep(.55,.75,wb(p*.23+31.));tc*=mix(vec3(.80,.77,.74),vec3(1.10,1.07,1.03),mid*.7+.3*n1)*mix(1.,.72,dmp)*1.02;vec2 n=x.xy*2.-1.;n/=sqrt(max(1.-dot(n,n),.1));vec2 tg=-(vec2(-vS.w,vS.z)*n.x+vS.zw*n.y);
  float w=smoothstep(.36,.60,ed+(x.z-.42)*.55-(lm-1.)*.12);vec3 bd=mix(vec3(.060,.043,.027),vec3(.120,.086,.053),lm*.5);c=mix(c,bd,smoothstep(.02,.35,ed)*.85);c=mix(c,tc,w);G=mix(G,tg*1.25,w);cav=mix(cav,x.w,w);mic=mix(1.,mic,w);r=mix(r,mix(.96,.80,dmp),w);vis*=mix(1.,mix(.72,1.,smoothstep(.3,.95,e)),w);}
${NP ? `{float px=length(fwidth(p))*.7,sa=smoothstep(.25,.62,k.r+(n2-.5)*.25);if(sa>.01){float wl=smoothstep(1.05,.30,vP.y+(n1-.5)*.35+.12*sin(uT*.5+p.y*.09));vec2 sg;vec3 sc=sandy(p,px,n1,n2,wl,sg);c=mix(c,sc,sa);G=mix(G,sg*(1.-.8*wl),sa);cav=mix(cav,1.,sa);r=mix(r,mix(.95,.22,wl),sa);gr*=1.-sa;}
 float S=vS.x-100.;if(abs(vS.z)+abs(vS.w)>.6)for(int i=0;i<${NP};i++){vec4 q=uPs[i];if(S<q.x-1.||S>q.y+1.)continue;float en=smoothstep(q.x-.05,q.x+.05,S)*smoothstep(q.y+.05,q.y-.05,S);
  if(q.z>3.5&&q.z<4.5){float w=smoothstep(q.x-1.,q.x+1.,S)*smoothstep(q.y+1.,q.y-1.,S)*smoothstep(1.45,1.05,abs(vS.y)/q.w+(n2-.5)*.4);vec2 u=vec2(vS.y/3.+.5,S/3.);vec4 x=texture(tN,u);vec2 n=(x.xy*2.-1.)*1.2,z0;vec3 sc=sandy(p,px,n1,n2,0.,z0)*mix(.62,.98,x.w);c=mix(c,sc,w);r=mix(r,.95,w);gr*=1.-w;G+=-(vec2(-vS.w,vS.z)*n.x+vS.zw*n.y)*w;continue;} // 밟혀 다져진 모래
  float w=en*smoothstep(px*.7+.004,-px*.7,abs(vS.y)-q.w);if(w<.004)continue;vec3 o=c;vec2 g2;float cv,rr;pave(int(q.z+.5),S,vS.y,D,px,n1,n2,t,o,g2,cv,rr);vec2 gw=vS.zw*g2.x+vec2(-vS.w,vS.z)*g2.y;c=mix(c,o,w);G=mix(G,gw,w);cav=mix(cav,cv,w);r=mix(r,rr,w);mic=mix(mic,1.,w);vis=mix(vis,max(vis,.8),w);gr*=1.-w;}}` : ''}
 vec3 N=normalize(Ng-vec3(G.x,0.,G.y)*Ng.y);vec3 W=vP;float wt=wetAt(W)*ro;c*=mix(1.,.45,wt);r=mix(r,.25,wt);
 float grass=(1.-smoothstep(.2,.7,e))*(1.-ro)*(1.-k.g)*a.g*(1.-k.b)${NP ? '*gr' : ''};vis*=mix(1.,.62,grass*(1.-far)); // 풀잎 사이로 들어오는 빛은 적다
 return vec4(lit(c,N,vP,r,vis*cav,sh*mic*mix(1.,smoothstep(.05,.7,cav),.6),0.,.035),1.);}
`;
// 높이판 칸(8m)마다 가장 낮은 곳과 높은 곳. 보이지 않는 조각을 빨리 버린다
function bounds(F) { const n = [F.J.hw / 16, F.J.hh / 16], L = []; let a = new Float32Array(n[0] * n[1] * 2), w = n[0], h = n[1]; const { hw, hh } = F.J; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let lo_ = 1e9, hi = -1e9; for (let y = j * 16; y <= Math.min(hh - 1, j * 16 + 16); y++) for (let x = i * 16; x <= Math.min(hw - 1, i * 16 + 16); x++) { const q = F.H[y * hw + x]; if (q < lo_) lo_ = q; if (q > hi) hi = q; } a[(j * w + i) * 2] = lo_ - 1.4; a[(j * w + i) * 2 + 1] = hi + .2; } L.push({ a, w, h }); while (L.length < 8) { const b = L.at(-1), W = Math.ceil(b.w / 2), H = Math.ceil(b.h / 2), c = new Float32Array(W * H * 2); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let l = 1e9, m = -1e9; for (let q = 0; q < 4; q++) { const x = i * 2 + (q & 1), y = j * 2 + (q >> 1); if (x >= b.w || y >= b.h) continue; l = Math.min(l, b.a[(y * b.w + x) * 2]); m = Math.max(m, b.a[(y * b.w + x) * 2 + 1]); } c[(j * W + i) * 2] = l; c[(j * W + i) * 2 + 1] = m; } L.push({ a: c, w: W, h: H }); } return L; }
export async function makeWorld(F) {
  const R = window.RUN.S.R, g = new T.Group(), stones = n => pack(DIR + n + '.bin?v=' + V, 'place', { F: () => ({ H: F.H, hw: F.J.hw, hh: F.J.hh, hc: F.J.hc, x0: F.x0, z0: F.z0, lo: F.J.lo }) }), rocks = n => pack(DIR + n + '.bin?v=' + V, 'rocks'), [tL, tF, tG, tN, tT, r1, kb, pb] = await Promise.all([sheet(R, 'lava'), sheet(R, 'frac'), sheet(R, 'turf'), sheet(R, 'trail_n'), again(() => tex(`assets/ground/trail_s.webp?v=${V}`, { srgb: true })), rocks('rock1a'), bin('assets/world/kit.bin?v=' + V), stones('placea')]);
  const { hw, hh, hc, x0, z0 } = F.J;
  // 땅의 방향을 미리 계산해 둔다
  const tNor = quad(R, hw, hh, 'uniform sampler2D h;float f(ivec2 p){return texelFetch(h,clamp(p,ivec2(0),textureSize(h,0)-1),0).r;}void main(){ivec2 p=ivec2(gl_FragCoord.xy);o=vec4(normalize(vec3(f(p-ivec2(1,0))-f(p+ivec2(1,0)),' + (2 * hc).toFixed(2) + ',f(p-ivec2(0,1))-f(p+ivec2(0,1))))*.5+.5,1.);}', { h: U.uH }, { wrapS: T.ClampToEdgeWrapping, wrapT: T.ClampToEdgeWrapping });
  // 길 좌표: 1m 칸마다 길 위 거리 s, 옆으로 벗어난 거리 d, 길 방향. 발자국과 두둑이 굽은 길을 따라가게 한다
  const { mw, mh, mc } = F.J, SD = new Float32Array(mw * mh * 4), sNear = (() => { const pz = []; for (let s = F.s0; s <= F.s1; s += 2) pz.push(F.path(s).z); return z => { let a = 0, b = pz.length - 1; while (b - a > 1) { const m = a + b >> 1; if (pz[m] > z) a = m; else b = m; } return F.s0 + a * 2; }; })();
  const near = (i, j) => { for (let b = -2; b <= 2; b += 2) for (let a = -2; a <= 2; a += 2) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < mw && y < mh && F.C[(y * mw + x) * 4 + 2] > 2) return true; } return false; };
  { const rd = F.road, rn = rd.length / 4; let hint = 0; for (let j = 0; j < mh; j++) { let hs = null; for (let i = 0; i < mw; i++) { const k = (j * mw + i) * 4, x = x0 + i * mc, z = z0 + j * mc; if (F.C[k + 2] > 2 || near(i, j)) { let b = 1e9, bi = 0; const a0 = hs == null ? 0 : Math.max(0, hs - 12), a1 = hs == null ? rn - 1 : Math.min(rn - 1, hs + 12); for (let q = a0; q <= a1; q++) { const dx = x - rd[q * 4], dz = z - rd[q * 4 + 2], d = dx * dx + dz * dz; if (d < b) b = d, bi = q; } hs = bi; const A = Math.max(0, bi - 2), B = Math.min(rn - 1, bi + 2), tx = rd[B * 4] - rd[A * 4], tz = rd[B * 4 + 2] - rd[A * 4 + 2], l = Math.hypot(tx, tz) || 1; SD[k + 1] = (-(x - rd[bi * 4]) * tz + (z - rd[bi * 4 + 2]) * tx) / l; SD[k + 2] = -tz / l; SD[k + 3] = tx / l; } } } void hint; // 밭
    for (let s = F.s0; s <= F.s1; s += 1) { const p = F.path(s), i0 = Math.round((p.x - x0) / mc), j0 = Math.round((p.z - z0) / mc); for (let j = j0 - 4; j <= j0 + 4; j++) for (let i = i0 - 4; i <= i0 + 4; i++) { if (i < 0 || j < 0 || i >= mw || j >= mh) continue; const k = (j * mw + i) * 4; if (SD[k + 0] || SD[k + 2] && F.C[k + 2] > 2) continue; const n = F.nearest(x0 + i * mc, z0 + j * mc, s); SD[k] = n.s + 100; SD[k + 1] = n.d; SD[k + 2] = n.p.tx; SD[k + 3] = n.p.tz; } } }
  const tS = new T.DataTexture(SD, mw, mh, T.RGBAFormat, T.FloatType); tS.needsUpdate = true;
  const V3 = new Uint8Array(32768), rr = rng(5); for (let i = 0; i < 32768; i++) V3[i] = rr() * 255; const tV = new T.Data3DTexture(V3, 32, 32, 32); tV.format = T.RedFormat; tV.minFilter = tV.magFilter = T.LinearFilter; tV.wrapS = tV.wrapT = tV.wrapR = T.RepeatWrapping; tV.unpackAlignment = 1; tV.needsUpdate = true;
  const BU = { tL: v(tL), tF: v(tF), tV: v(tV) }, B0 = 8, NG = 16, R0 = lo ? 15 : 22;
  const gm = mat({
    name: 'ground', uniforms: { ...BU, ...(NP ? { uPs: v(ST.ps.map(a => new T.Vector4(...a))) } : {}), tT: v(tT), tN: v(tN), tG: v(tG), tNor: v(tNor), tS: v(tS) }, vary: 'vec4 vS;',
    vert: /* glsl */`in vec4 iN;uniform sampler2D tS;void vert(inout vec3 P,inout vec3 N){vec2 q=position.xz;float rg=${R0}.*iN.z/${B0}.,st=2.;for(int i=0;i<4;i++){vec2 w=iN.xy+q*iN.z/${NG}.;float d=length(vec3(w.x,hgt(w),w.y)-uCam),k=clamp((d/rg-.72)/.24,0.,1.);if(i==0)k=max(k,iN.w);q-=fract(q/st)*st*k;if(k<1.)break;rg*=2.;st*=2.;} // 옆 조각과 꼭 같은 자리로 모이게, 다 합쳐진 점은 다음 단계 규칙도 따른다
 P=vec3(iN.x,0.,iN.y)+vec3(q.x,0.,q.y)*iN.z/${NG}.;P.y=hgt(P.xz)-smoothstep(.30,.80,mskA(P.xz).a)*step(-1.3,hgt(P.xz))*1.15;N=vec3(0.,1.,0.);
 vec2 m=(P.xz-uMG.xy)/uMG.z;ivec2 z=textureSize(tS,0)-2,i=clamp(ivec2(floor(m)),ivec2(0),z);vec2 f=clamp(m-vec2(i),0.,1.);vS=mix(mix(texelFetch(tS,i,0),texelFetch(tS,i+ivec2(1,0),0),f.x),mix(texelFetch(tS,i+ivec2(0,1),0),texelFetch(tS,i+ivec2(1,1),0),f.x),f.y);}`,
    frag: (TRI.replace('uniform sampler2D tL,tF;', 'uniform sampler2D tL;').replace(/vec3 slope[\s\S]*?(?=float wetAt)/, 'float wn(vec2 p);') + GROUND.replace('vec4 frag(){', () => PAVE + 'vec4 frag(){')).replace('(vn(W.xz', '(wn(W.xz'), // 그림을 열여섯 장까지만 쓸 수 있어 잡음은 땅의 것(tV)을 함께 쓴다
  });
  const grid = n => { const p = new T.PlaneGeometry(n, n, n, n).rotateX(-Math.PI / 2).translate(n / 2, 0, n / 2); p.deleteAttribute('uv'); return p; }, MX = 900, mkI = () => { const s = grid(NG), i = new T.InstancedBufferGeometry(); i.index = s.index; for (const a in s.attributes) i.setAttribute(a, s.attributes[a]); const t = new T.InstancedBufferAttribute(new Float32Array(MX * 4), 4); t.setUsage(T.DynamicDrawUsage); i.setAttribute('iN', t); i.instanceCount = 0; return i; };
  const gi = mkI(), gs = mkI(), land = new T.Mesh(gi, gm); land.frustumCulled = false; land.renderOrder = 9; /* 땅은 풀과 바위가 거의 다 가리므로 그 뒤에 그린다 */ g.add(land); cast(land, false, true, true, gs); const BD = bounds(F), fr = new T.Frustum(), M4 = new T.Matrix4(), box = new T.Box3(), TOP = F.J.hh > 3072 ? 6 : 5;
  // 카메라에 가까울수록 잘게 나눈 조각을 고른다. 경계에서는 촘촘한 쪽이 서서히 성긴 쪽 모양으로 바뀌어 틈도 튐도 없다
  const pick = (geo, cam, cull) => {
    const A = geo.attributes.iN, C = cam.position; let n = 0; const put = (x, z, s, k) => { if (n < MX) A.setXYZW(n++, x, z, s, k); };
    const hit = (b, r) => { const dx = Math.max(b.min.x - C.x, 0, C.x - b.max.x), dy = Math.max(b.min.y - C.y, 0, C.y - b.max.y), dz = Math.max(b.min.z - C.z, 0, C.z - b.max.z); return dx * dx + dy * dy + dz * dz < r * r; };
    const go = (l, i, j) => { const b = BD[l]; if (i >= b.w || j >= b.h) return true; const s = B0 << l, y0 = b.a[(j * b.w + i) * 2], y1 = b.a[(j * b.w + i) * 2 + 1], x = x0 + i * s, z = z0 + j * s; box.min.set(x, y0, z); box.max.set(x + s, y1, z + s); if (y1 < -4) return true; if (l < TOP && !hit(box, R0 * (1 << l))) return false; if (cull && !fr.intersectsBox(box)) return true; if (l === 0 || !hit(box, R0 * (1 << l - 1))) { put(x, z, s, 0); return true; } for (let q = 0; q < 4; q++) { const u = i * 2 + (q & 1), w = j * 2 + (q >> 1); if (!go(l - 1, u, w)) put(x0 + u * s / 2, z0 + w * s / 2, s / 2, 1); } return true; };
    for (let j = 0; j < BD[TOP].h; j++) for (let i = 0; i < BD[TOP].w; i++) go(TOP, i, j); geo.instanceCount = n; A.needsUpdate = true; return n;
  };
  // 바위
  const rk = mat({ name: 'rock', uniforms: BU, vary: 'vec4 vR;', vert: 'in vec4 ra;void vert(inout vec3 P,inout vec3 N){vR=ra;}', frag: TRI + FACE + 'vec4 frag(){vec3 F,N=face(F);return basalt(vP,vP,N,F,vR.r,vR.g,SHR,wetAt(vP));}' });
  const kit = makeKit(kb, pb, BU, g, F);
  const tl = new Map(), any = new T.Object3D(); g.add(any); const addR = o => { const q = o.g = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(o.P, 3)); q.setAttribute('normal', new T.BufferAttribute(o.N, 4, true)); q.setAttribute('ra', new T.BufferAttribute(o.A, 4, true)); q.setIndex(new T.BufferAttribute(o.ix, 1)); q.boundingBox = new T.Box3(new T.Vector3(...o.lo), new T.Vector3(...o.hi)); q.boundingSphere = q.boundingBox.getBoundingSphere(new T.Sphere()); const k = o.tx + ',' + o.tz; if (!tl.has(k)) tl.set(k, { m: [], b: o.g.boundingBox }); const M = new T.Mesh(o.g, rk); M.visible = false; M.renderOrder = 5.2; M.matrixAutoUpdate = false; g.add(M); tl.get(k).m[o.lod] = M; tl.get(k).b = o.g.boundingBox; M.userData.c = cast(M, true, false, false); if (o.lod === (lo ? 2 : 1)) cast(M, false, true, false).userData.of = any; if (o.lod === 2) cast(M, false, false, true).userData.of = any; M.updateMatrixWorld(); }; r1.forEach(addR);
  const few = async (L, n) => { for (let i = 0; i < L.length; i++) { addR(L[i]); if (i % n === n - 1) await rest(16); } }, swap = (u, t) => { const o = u.value; u.value = t; if (o.userData.rt) o.userData.rt.dispose(); else o.dispose(); };
  const D0 = lo ? -1 : 18, D1 = lo ? 40 : 105, at = new T.Vector3(1e9, 0, 0);
  const o = {
    kit, group: g, tL: BU.tL,
    // 출발선이 준비된 뒤에 받는 것: 멀리 있는 바위와 돌, 그다음 컴퓨터에서는 고화질 그림과 가까이서만 쓰는 정밀한 바위
    async more() { const [p, r] = await Promise.all([stones('placeb'), rocks('rock1b')]); kit.more(p); await few(r, 4); },
    async fine() { if (lo) return; const gl = R.getContext(), U_ = gm.uniforms; for (const [n, u] of [['trail_n', U_.tN], ['lava', BU.tL], ['turf', U_.tG]]) { swap(u, await sheet(R, n, 1)); await idle(gl); } swap(U_.tT, await tex(`assets/ground/trail.webp?v=${V}`, { srgb: true })); await few(await rocks('rock0'), 3); },
    update(cam) {
      cam.updateMatrixWorld(); fr.setFromProjectionMatrix(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); pick(gi, cam, true); if (at.distanceTo(cam.position) > 4) { pick(gs, cam, false); at.copy(cam.position); } kit.update(cam, fr);
      for (const t of tl.values()) { const d = t.b.distanceToPoint(cam.position), l = d < D0 && t.m[0] ? 0 : d < D1 ? 1 : 2; for (let i = 0; i < 3; i++) if (t.m[i]) t.m[i].visible = i === l; }
    },
    // 길에 놓는 현무암 돌 셋(폭 35~48cm, 바닥 가운데가 원점, 아래가 조금 묻힌 모양)
    makeStone(n) { n = (n | 0) % 3; const s = kit.L[[6, 0, 5][n]][lo ? 1 : 0], G = s.clone(), P = G.attributes.position, A = G.attributes.ra; G.computeBoundingBox(); const b = G.boundingBox, k = [.44, .38, .48][n] / Math.max(b.max.x - b.min.x, b.max.z - b.min.z), cut = b.min.y + (b.max.y - b.min.y) * .14, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, hy = (b.max.y - cut) * k; for (let i = 0; i < P.count; i++) { const y = Math.max((P.getY(i) - cut) * k, -.03); P.setXYZ(i, (P.getX(i) - cx) * k, y, (P.getZ(i) - cz) * k); A.setX(i, A.getX(i) * (.5 + .5 * smooth(0, hy * .7, y))); } G.computeBoundingBox(); G.computeBoundingSphere(); return { geometry: G, material: rk }; },
  };
  return o;
}
