// 공통 바탕: 모든 재질이 같은 해, 같은 하늘빛, 같은 그림자, 같은 공기를 쓰도록 묶는다
import * as T from 'three';
import { CLOUD, CLU } from './clouds.js';
export { T };
const q = new URLSearchParams(location.search), phone = /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
// 화질: hi = 컴퓨터, lo = 휴대폰. 주소에 ?q=lo 를 붙이면 컴퓨터에서도 휴대폰 화질을 볼 수 있다
// 3D 를 켜고 그래픽 이름을 본다. 내장 그래픽이나 지난번에 끊긴 기계는 컴퓨터라도 가벼운 화질로 연다(?q=hi 로 이길 수 있다)
// 크롬은 그래픽이 거듭 끊긴 사이트에 2분쯤 3D 를 내주지 않는다. 그때는 포기하지 않고 기다리며 다시 청한다. 까닭은 why 에 남겨 안내문에 보여 준다
export const gl0 = { why: '', held: 0, last: '' };
// 지금 그래픽에 무엇을 맡겼는지 적어 둔다. 그래픽이 끊기면 다음에 열 때 그 자리를 보여 준다
const AT = 'real-running-jeju-at'; try { gl0.last = localStorage.getItem(AT) || ''; } catch { } export const trace = n => { gl0.at = n; try { n ? localStorage.setItem(AT, n + (gl0.slow ? ' · 밀린 작업 ' + gl0.slow : '')) : localStorage.removeItem(AT); } catch { } };
let GL0 = await (async () => {
  const c = document.getElementById('c'); if (!c) return null; c.addEventListener('webglcontextcreationerror', e => { gl0.why = e.statusMessage || gl0.why; });
  const ask = i => { try { return c.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, ...(i % 2 ? {} : { powerPreference: 'high-performance' }), preserveDrawingBuffer: !!q.get('shot') }); } catch { return null; } };
  let g = ask(0) || ask(1); if (g || q.get('shot')) return g;
  // 기다리게 하지 않는다: 바로 푸는 법과 지난번에 끊긴 곳을 보여 주고, 뒤에서 조용히 다시 청해 풀리면 이어 간다
  const chrome = /Chrome\//.test(navigator.userAgent) && !phone, edge = /Edg\//.test(navigator.userAgent), cmd = edge ? 'edge://restart' : 'chrome://restart', off = /disabled|not supported|unsupported/i.test(gl0.why) && !/block/i.test(gl0.why), mk = (t, x) => { const e = document.createElement(t); e.textContent = x; return e; };
  const d = mk('div', ''), k = mk('button', cmd + ' 복사'), last = gl0.last ? ' · 지난번 멈춘 곳: ' + gl0.last : ''; d.className = 'fail'; k.className = 'go'; k.onclick = () => navigator.clipboard?.writeText(cmd).then(() => { k.textContent = '복사했어요. 주소창에 붙여 넣으세요'; });
  d.append(mk('h1', off ? '그래픽 가속이 꺼져 있어요' : '브라우저가 3D를 막아 두었어요'), mk('p', off ? '브라우저 설정의 시스템에서 그래픽 가속을 켠 뒤 다시 열어 주세요.' : chrome ? `새 탭 주소창에 ${cmd} 를 넣으면 브라우저가 바로 다시 켜지며 풀려요. 쓰던 글은 먼저 저장해 주세요.` : '브라우저를 완전히 껐다 켠 뒤 다시 열어 주세요.')); if (chrome && !off) d.append(k); const w = mk('p', (gl0.why || '이유를 알려 주지 않음') + last); w.style.fontSize = '13px'; d.append(w);
  document.body.append(d); window.GWAIT = 1; gl0.held = 1; for (let i = 2; !g; i++) { await new Promise(r => setTimeout(r, 3000)); g = ask(i); }
  d.remove(); window.GWAIT = 0; return g;
})();
export const GPU = (() => { try { const e = GL0?.getExtension('WEBGL_debug_renderer_info'); return GL0 ? String(GL0.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : GL0.RENDERER)) : ''; } catch { return ''; } })();
export const weakGPU = n => /Intel/i.test(n) && !/Arc(\(TM\))? [AB]\d{3}/i.test(n) || /Radeon.*Graphics/i.test(n) && (!/ RX |Radeon Pro/i.test(n) || /RX Vega (3|6|8|10|11)\b/i.test(n)) || /GeForce (MX|GT |[89]\d\dM|9[1-4]0)|Adreno|Qualcomm|Mali|Basic Render|SwiftShader|llvmpipe|WARP/i.test(n);
// 윈도우(Direct3D)는 반복문이 여러 겹인 셰이더를 옮기다 그래픽째 굳을 수 있다. 거기서는 늘 같은 무늬를 셰이더로 그리지 않고 미리 구운 그림을 쓴다
export const D3D = /Direct3D|D3D/i.test(GPU);
// 그래픽이 끊긴 적이 있는지. n 끊긴 횟수, at 마지막 때, open 여는 중(다 열리거나 화면을 떠나면 지운다. 남아 있으면 여는 도중에 죽은 것이다). 30일이 지나면 잊는다
const GK = 'real-running-jeju-gfx', rd = () => { try { const g = JSON.parse(localStorage.getItem(GK)); return g && Date.now() - g.at < 2592e6 ? g : { n: 0 }; } catch { return { n: 0 }; } }, wr = g => { try { localStorage.setItem(GK, JSON.stringify({ ...g, at: Date.now() })); } catch { } };
export const gfx = { lost() { const g = rd(); wr({ n: g.n + 1 }); }, open() { wr({ ...rd(), open: 1 }); }, done() { trace(''); const g = rd(); if (g.open) wr({ n: g.n }); } };
{ const g = rd(); if (g.open || gl0.held) wr({ n: Math.max(g.n + 1, gl0.held && GL0 ? 2 : 0) }); } const cuts = rd().n;
// 안전 모드: 내장 그래픽이거나 끊긴 적이 있는 기계는 마무리(그늘, 빛줄기, 번짐, 흔들림)를 모두 건너뛰고 장면을 화면에 바로 그린다. 외장 그래픽과 애플 기기(맥, 아이폰, 아이패드)는 저절로 켜지지 않는다
// ?safe=1 은 어디서나 억지로 켜고 ?safe=0 은 끈다
const apple = /Mac|iPhone|iPad|iPod/i.test(navigator.userAgent), solid = /NVIDIA|GeForce|Quadro|Radeon (RX|Pro)|Arc(\(TM\))? [AB]\d{3}/i.test(GPU);
export const SAFE = q.get('safe') === '1' || q.get('safe') !== '0' && !apple && (weakGPU(GPU) || cuts > 0 && !solid);
// 화면에 바로 그리려면 깊이 버퍼가 있어야 한다. 여는 방식은 나중에 못 바꾸니, 안전 모드일 때만 캔버스를 새것으로 갈아 다시 연다
if (SAFE && GL0 && !GL0.getContextAttributes()?.depth) {
  const c = document.getElementById('c'), n = c.cloneNode(false), old = GL0; let g = null; n.addEventListener('webglcontextcreationerror', e => { gl0.why = e.statusMessage || gl0.why; });
  for (const p of ['default', 'high-performance']) { try { g ??= n.getContext('webgl2', { antialias: false, alpha: false, depth: true, stencil: false, powerPreference: p, preserveDrawingBuffer: !!q.get('shot') }); } catch { } } c.replaceWith(n); old.getExtension('WEBGL_lose_context')?.loseContext(); GL0 = g;
}
export const GL = GL0;
export const Q = { lo: SAFE || (q.get('q') || (phone || cuts || weakGPU(GPU) ? 'lo' : 'hi')) === 'lo', min: q.get('q') === 'lo' || cuts > 0 && q.get('q') !== 'hi', tiny: cuts > 1 && q.get('q') !== 'hi', phone, arg: q };
// 그래픽에 맡긴 일이 끝날 때까지 화면을 막지 않고 기다린다. 무거운 일을 한꺼번에 몰아 맡기지 않으려고 쓴다
// 한 번에 1.5초까지만 기다린다. 윈도우(D3D11)에서는 끝났다는 신호가 늦거나 안 올 수 있다. 화면이 가려져도 멈추지 않게 한 프레임은 시간으로도 센다
export const beat = () => new Promise(r => { let k = 0; const f = () => { if (!k) { k = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 40); });
export const idle = async (gl, max = 1500) => { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t = performance.now(); gl.flush(); await beat(); if (!s) return; while (!gl.isContextLost() && performance.now() - t < max) { if (gl.clientWaitSync(s, 0, 0) !== gl.TIMEOUT_EXPIRED) break; await new Promise(r => setTimeout(r, 3)); } if (performance.now() - t >= max) gl0.slow = (gl0.slow || 0) + 1; gl.deleteSync(s); };
const v = x => ({ value: x });
// 잡음 재료: 칸마다 난수를 담은 그림. 화소마다 난수를 여덟 번씩 셈하는 대신 그림을 한 번 읽는다(먼 섬과 산, 바위 색이 이것으로 훨씬 가벼워졌다)
const noiseTex = () => { let s = 7; const r = () => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; let t = Math.imul(s ^ s >>> 13, 0x297a2d39); return (t ^ t >>> 16) >>> 0; }, fill = n => { const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = r(); return new Uint8Array(a.buffer); }, set = t => { t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.needsUpdate = true; return t; }; return [set(new T.DataTexture(fill(65536), 256, 256)), set(new T.Data3DTexture(fill(262144), 64, 64, 64))]; }, [N2, N3] = noiseTex();
CLU.uCl.value ??= new T.Vector4(.22, 12000, 9000, 0); // yz: 여러 자리를 견주어 고른 하늘. 첫 화면부터 결과까지 둥근 뭉게구름이 산과 섬 위에 놓인다
export const U = {
  ...CLU,
  uT: v(0), uDt: v(1 / 60), uCam: v(new T.Vector3()), uRes: v(new T.Vector2(1, 1)),
  uSun: v(new T.Vector3(.5, .5, .5).normalize()), uSunC: v(new T.Color(9, 8, 7)), // 해 방향, 땅에 닿는 햇빛 세기(대기를 지난 뒤)
  uSH: v(Array.from({ length: 9 }, () => new T.Vector3())), uSky: v(null), // 하늘빛(구면조화), 하늘 그림(LUT)
  uS0: v(null), uS1: v(null), uS2: v(null), uSM: v([new T.Matrix4(), new T.Matrix4(), new T.Matrix4()]), uSTx: v(new T.Vector3()), uSOn: v(1),
  uWind: v(new T.Vector4(-.80, -.60, 1, 0)), // xy = 바람이 부는 쪽(xz), z = 세기(0~2), w = 바람 위상(바람 세기를 시간에 따라 더한 값)
  uEx: v(1), // 안전 모드의 노출
  uFog: v(new T.Vector4(2.2e-5, 1, 0, 0)), // x = 안개 짙기(1/m), y = 푸른 공기 배율
  uN2: v(N2), uN3: v(N3),
  uClay: v(-1), // 이 가로 화소보다 왼쪽은 색 없는 점토 화면으로 그린다(영상의 왼쪽 화면). -1 = 끔
  uRun: v(new T.Vector4(0, -99, 0, .45)), // 달리는 사람 발밑 위치와 풀을 밀치는 반지름
  uH: v(null), uMA: v(null), uMB: v(null), uMC: v(null), uHG: v(new T.Vector4(0, 0, 1, 1)), uMG: v(new T.Vector4(0, 0, 1, 1)), // 지형 높이와 표시판. G = (x0, z0, 칸 크기, 0)
};
// 모든 셰이더 앞에 붙는 함수들
export const GLSL = /* glsl */`
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;precision highp sampler2DArray;precision highp sampler3D;
#define PI 3.14159265
uniform float uT,uClay,uSOn,uDt;uniform vec3 uCam,uSun,uSunC,uSTx;uniform vec2 uRes;uniform vec3 uSH[9];uniform sampler3D uN3;uniform sampler2D uN2,uSky,uH,uMA,uMB,uMC;uniform sampler2DShadow uS0,uS1,uS2;uniform mat4 uSM[3];uniform vec4 uWind,uFog,uRun,uHG,uMG;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float vn(vec2 p){vec2 i=floor(p),f=p-i;return textureLod(uN2,(i+f*f*(3.-2.*f)+.5)/256.,0.).r;}
float vn3(vec3 p){vec3 i=floor(p),f=p-i;return textureLod(uN3,(i+f*f*(3.-2.*f)+.5)/64.,0.).r;}
vec3 h33(vec3 i){return textureLod(uN3,(i+.5)/64.,0.).gba;} // 정수 자리마다 난수 셋
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+17.3;a*=.5;}return s;}
float sq(float x){return x*x;}
// 지형: 높이(m), 길·풀 표시판. A = 길, 풀 짙기, 키 큰 풀(억새), 바위 / B = 하늘이 보이는 정도, 물가까지 거리, 나무, 변화 / C = 검은 모래, 찻길, 밭, 거친 현무암(0이면 층층이 깎인 너럭바위)
float hgt(vec2 p){vec2 q=(p-uHG.xy)/uHG.z;ivec2 s=textureSize(uH,0)-2,i=clamp(ivec2(floor(q)),ivec2(0),s);vec2 f=clamp(q-vec2(i),0.,1.);return mix(mix(texelFetch(uH,i,0).r,texelFetch(uH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uH,i+ivec2(0,1),0).r,texelFetch(uH,i+ivec2(1,1),0).r,f.x),f.y);}
vec3 hnor(vec2 p,float e){return normalize(vec3(hgt(p-vec2(e,0))-hgt(p+vec2(e,0)),2.*e,hgt(p-vec2(0,e))-hgt(p+vec2(0,e))));}
vec4 mskA(vec2 p){return textureLod(uMA,((p-uMG.xy)/uMG.z+.5)/vec2(textureSize(uMA,0)),0.);}
vec4 mskB(vec2 p){return textureLod(uMB,((p-uMG.xy)/uMG.z+.5)/vec2(textureSize(uMB,0)),0.);}
vec4 mskC(vec2 p){return textureLod(uMC,((p-uMG.xy)/uMG.z+.5)/vec2(textureSize(uMC,0)),0.);}
float shoreDist(float g){return g*128.-32.;} // B.g -> 물가까지 거리(m). 물 쪽이 +, 땅 쪽이 -
${CLOUD}
// 맑은 하늘 색(해 원반과 구름은 빼고)
vec3 sky0(vec3 d){float e=asin(clamp(d.y,-1.,1.))/(.5*PI),c=dot(normalize(d.xz+1e-6),normalize(uSun.xz+1e-6));return texture(uSky,vec2(acos(clamp(c,-1.,1.))/PI*.98+.01,.5+.5*sign(e)*sqrt(abs(e))*.995)).rgb;}
vec3 sky(vec3 d){return cloudSky(sky0(d),d);} // 반사와 공기에 쓰는 하늘색
// 방향 N 쪽 하늘과 땅에서 오는 부드러운 빛
vec3 ambient(vec3 n){return cloudAmb(max(uSH[0]+uSH[1]*n.y+uSH[2]*n.z+uSH[3]*n.x+uSH[4]*(n.x*n.y)+uSH[5]*(n.y*n.z)+uSH[6]*(3.*n.z*n.z-1.)+uSH[7]*(n.x*n.z)+uSH[8]*(n.x*n.x-n.y*n.y),vec3(0.)),n);}
// 바람: 큰 물결 + 잔떨림. 돌려주는 값은 xz 방향으로 밀리는 정도(대략 0~1.5)
vec2 windAt(vec2 p){vec2 d=uWind.xy;float a=vn((p-d*uWind.w*3.2)*.055),b=vn((p-d*uWind.w*5.5)*.19+9.),g=smoothstep(.25,.85,a)*.95+b*.45;return d*g*uWind.z+vec2(-d.y,d.x)*(vn(p*.23+uWind.w*.9)-.5)*.4*uWind.z;}
`;
// 색을 칠하는 셰이더에서만 쓰는 함수
const TAP = Q.lo ? 5 : 10;
export const FRAG = /* glsl */`
bool clay(){return gl_FragCoord.x<uClay;}
// 그림자: 1 = 햇빛, 0 = 그늘
// 절반만 먼저 재어 모두 볕이거나 모두 그늘이면 거기서 끝낸다. 나머지 절반은 그림자 가장자리에서만 잰다
// 도는 횟수를 상수로 못 박은 단순한 고리여야 한다. 횟수를 변수로 주거나 중간에 빠져나가면 애플 그래픽카드에서 바위가 6ms 나 느려졌다
float sTap(sampler2DShadow m,vec3 c,float r,float j){float s=0.;vec2 d=vec2(cos(j),sin(j))*r;const mat2 B=mat2(-.73737,.67549,-.67549,-.73737);for(int i=0;i<${TAP};i++){s+=textureLod(m,vec3(c.xy+d*sqrt((float(i)+.5)/${TAP}.),c.z),0.);d=B*d;}return s/${TAP}.;}
// 세 단 가운데 한 단만 골라 읽는다. 단이 바뀌는 띠에서는 화소마다 섞어 고른다(두 단을 다 읽어 섞는 것보다 훨씬 가볍다)
float sFit(vec3 c){vec2 e=abs(c.xy-.5);return c.z<1.?max(e.x,e.y):1.;}
float shadowQ(vec3 P,vec3 N){if(uSOn<.5)return 1.;float g=ign(gl_FragCoord.xy),j=g*6.28,b=1.+2.*(1.-max(dot(N,uSun),0.)),w=.49-.05*fract(g*7.13);int m=0;float r=.0011;
 vec3 c=(uSM[0]*vec4(P+N*uSTx.x*b+uSun*.012,1.)).xyz;if(sFit(c)>w){m=1;r=.0009;c=(uSM[1]*vec4(P+N*uSTx.y*b+uSun*.05,1.)).xyz;if(sFit(c)>w){m=2;r=.0011;c=(uSM[2]*vec4(P+N*uSTx.z*b+uSun*.3,1.)).xyz;if(sFit(c)>.495)return 1.;}}
 return m==0?sTap(uS0,c,r,j):m==1?sTap(uS1,c,r,j):sTap(uS2,c,r,j);}
float shadow(vec3 P,vec3 N){return cloudSun(P)*shadowQ(P,N);}
// 공기: 먼 곳일수록 하늘빛에 잠긴다
vec3 air(vec3 c,vec3 P){vec3 d=P-uCam;float l=length(d);d/=max(l,1e-4);float hh=exp(-max(.5*(P.y+uCam.y),0.)/900.);vec3 b=(vec3(5.8,13.5,33.1)*1.25e-6*uFog.y+uFog.x)*hh,t=exp(-b*l);if(l<40.)return c*t+b*l*.35;/* 가까이서는 섞이는 공기가 0.3% 도 안 된다 */return c*t+sky(normalize(vec3(d.x,max(d.y,.012),d.z)))*(1.-t);}
// 빛 받기. alb 색, rough 거칠기(0~1), ao 하늘이 보이는 정도, sh 그림자, tr 빛 투과(잎), f0 정면 반사율(보통 .04)
vec3 lit(vec3 alb,vec3 N,vec3 P,float rough,float ao,float sh,float tr,float f0){
 if(clay()){alb=vec3(.42,.39,.36);rough=.95;tr=0.;f0=.02;}
 vec3 V=normalize(uCam-P),L=uSun,H=normalize(V+L);float nl=dot(N,L),nv=max(dot(N,V),1e-3),nh=max(dot(N,H),0.),lh=max(dot(L,H),0.),a=max(rough*rough,.003),a2=a*a;
 vec3 S=uSunC*sh,c=alb/PI*S*max(nl,0.);
 if(tr>0.){float b=max(-nl,0.)*.65+pow(max(dot(-V,L),0.),5.)*.75*(1.-max(nl,0.));c+=alb*vec3(1.12,1.10,.55)/PI*S*b*tr*1.6;}
 float D=a2/(PI*sq(nh*nh*(a2-1.)+1.)),k=a*.5,G=.25/max((nv*(1.-k)+k)*(max(nl,0.)*(1.-k)+k),1e-3),F=f0+(1.-f0)*pow(1.-lh,5.);c+=S*max(nl,0.)*min(D*G,40.)*F;
 c+=alb*ambient(N)*ao;vec3 R=reflect(-V,N);float Fr=(f0+(max(1.-rough,f0)-f0)*pow(1.-nv,5.))*(1.-.6*rough),so=clamp(ao*ao*1.4-.2,0.,1.);float ro=smoothstep(.2,.7,rough),fk=Fr*so*step(-.35,R.y);if(ro>=1.)c+=ambient(R)*fk;else c+=mix(sky(normalize(vec3(R.x,max(R.y,.03),R.z))),ambient(R),ro)*fk;
 return c;}
`;
// 재질 만들기.
// vary: 'vec2 vUv;' 처럼 넘길 값 / vert: 'void vert(inout vec3 P,inout vec3 N){...}' 세계 좌표와 방향을 바꾼다(기본값이 이미 들어 있다)
// frag: 'vec4 frag(){...}' 빛까지 계산한 색(공기 제외)과 알파 / alpha: 'float alpha(){...}' 구멍 뚫린 잎처럼 버릴 곳이 있을 때 0~1
// frag 와 alpha 안에서는 vP(세계 좌표), vN(방향), gl_FrontFacing 을 쓸 수 있다. o.noAir 이면 공기를 섞지 않는다
// 안전 모드에서 재질이 스스로 하는 마무리: ACES 필름 톤과 sRGB
const FILM = `uniform float uEx;vec3 film(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*(c*uEx);c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);c=clamp(B*c,0.,1.);return mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c));}\n`;
export function mat(o) {
  const vary = (o.vary || '').trim(), io = d => vary.split(';').map(s => s.trim()).filter(Boolean).map(s => (s.startsWith('flat') ? 'flat ' + d + ' ' + s.slice(5) : d + ' ' + s) + ';').join('');
  const make = depth => {
    const m = new T.ShaderMaterial({
      name: o.name, glslVersion: T.GLSL3, side: o.side ?? T.FrontSide, defines: { ...(o.defines || {}), ...(depth ? { DEPTH: 1 } : {}) }, uniforms: { ...U, ...(o.uniforms || {}) },
      vertexShader: `${GLSL}out vec3 vP,vN;${io('out')}\n${o.vert || 'void vert(inout vec3 P,inout vec3 N){}'}\nvoid main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=normalize(mat3(modelMatrix)*normal);vert(vP,vN);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);${o.post && !depth ? o.post : ''}}`,
      fragmentShader: `${GLSL}${FRAG}${SAFE && !depth ? FILM : ''}in vec3 vP,vN;${io('in')}layout(location=0)out vec4 oC;\n${o.alpha || ''}\n${depth ? `void main(){${o.alpha ? 'if(alpha()<.5)discard;' : ''}oC=vec4(1.);}` : `${o.frag}\nvoid main(){${o.alpha ? `float A=alpha();${o.a2c === false ? 'if(A<.5)discard;A=1.;' : 'A=clamp((A-.5)/max(fwidth(A),1e-4)+.5,0.,1.);if(A<.02)discard;'}` : 'float A=1.;'}vec4 c=frag();c.rgb=max(c.rgb,vec3(0.));${o.noAir ? '' : 'c.rgb=air(c.rgb,vP);'}oC=vec4(${SAFE ? 'film(min(c.rgb,vec3(600.)))' : 'min(c.rgb,vec3(600.))'},${o.transparent ? 'c.a' : 'A'});}`}`,
      transparent: !!o.transparent, depthWrite: o.depthWrite ?? true, depthTest: o.depthTest ?? true, alphaToCoverage: !depth && !!o.alpha && o.a2c !== false, toneMapped: false, polygonOffset: !!o.po, polygonOffsetFactor: o.po || 0, polygonOffsetUnits: o.po || 0,
    });
    if (depth) m.colorWrite = false; return m;
  };
  const m = make(false); if (o.shadow !== false && !o.transparent) m.userData.depth = make(true); return m;
}
// 그림자를 드리우는 물체 등록. near(16m) mid(70m) far(320m) 가운데 어디에 그릴지 고른다
export const CAST = new T.Scene(); CAST.matrixWorldAutoUpdate = false;
export function cast(mesh, near = true, mid = true, far = true, geometry = null) {
  const p = new T.Mesh(geometry || mesh.geometry, mesh.material.userData.depth); p.matrixAutoUpdate = p.matrixWorldAutoUpdate = false; p.matrixWorld = mesh.matrixWorld; p.frustumCulled = mesh.frustumCulled; p.userData = { c: [near, mid, far], of: mesh, src: mesh }; CAST.add(p); return p;
}
// 파일 읽기. .bin 은 gzip 으로 묶여 있고 자동으로 푼다
// 휴대폰 통신에서는 가끔 한 번씩 실패한다. 조금 쉬었다가 두 번 더 받아 본다
export async function retry(f, n = 2, wait = 350) { for (let i = 0; ; i++) try { return await f(i); } catch (e) { if (i >= n) throw e; await new Promise(r => setTimeout(r, wait * (1 + 2 * i))); } }
// 코드 조각 부르기. 60초 동안 답이 없으면 다시 부른다
export const mod = f => retry(i => Promise.race([f(i ? '?r=' + i : ''), new Promise((_, no) => setTimeout(() => no(Error('코드를 받는 데 너무 오래 걸림')), 60000))]));
const again = (url, i) => i ? url + (url.includes('?') ? '&' : '?') + 'r=' + i : url; // 실패한 답이 저장돼 있어도 새로 받는다
// 받은 양을 센다. got 지금까지 받은 바이트, run 달리는 사람 파일만 따로 [받은, 전체], on 늘어날 때마다 부르는 것
export const NETS = { got: 0, run: [0, 0], at: 0, on: null }; const live = new Set();
// 어느 파일도 20초 동안 한 바이트도 오지 않으면 끊긴 것으로 보고 다시 받는다. 느리지만 오고 있으면 끝까지 기다린다
let tk = 0; setInterval(() => { const now = performance.now(), late = now - tk > 5000; tk = now; if (late || document.hidden || !live.size) { NETS.at = performance.now(); return; } if (performance.now() - NETS.at > 20000) { NETS.at = performance.now(); for (const c of live) c.abort(); } }, 1000);
document.addEventListener('visibilitychange', () => { NETS.at = performance.now(); }); // 다른 앱에 다녀온 시간은 세지 않는다
const get = (url, how) => retry(async i => {
  const c = new AbortController(), rn = /\/runner\/(?!.*runner2)/.test(url); let n = 0, all = 0; if (!live.size) NETS.at = performance.now(); live.add(c);
  const put = d => { n += d; NETS.got += d; if (rn) NETS.run[0] += d; NETS.at = performance.now(); NETS.on?.(); };
  try {
    const r = await fetch(again(url, i), { signal: c.signal }); if (!r.ok) throw Error(url + ' ' + r.status); all = +r.headers.get('content-length') || 0; if (rn) NETS.run[1] += all; put(0);
    if (!r.body?.getReader) { const b = await r.arrayBuffer(); put(b.byteLength); return how === 'json' ? JSON.parse(new TextDecoder().decode(b)) : how === 'blob' ? new Blob([b], { type: r.headers.get('content-type') || '' }) : b; }
    const rd = r.body.getReader(), L = []; for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); put(value.length); } const b = new Blob(L, { type: r.headers.get('content-type') || '' }); return how === 'blob' ? b : how === 'json' ? JSON.parse(await b.text()) : b.arrayBuffer();
  } catch (e) { NETS.got -= n; if (rn) { NETS.run[0] -= n; NETS.run[1] -= all; } throw e; } finally { live.delete(c); }
});
export async function bin(url) {
  const b = await get(url, 'arrayBuffer'), h = new Uint8Array(b, 0, 2);
  return h[0] === 0x1f && h[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b;
}
// 압축한 모양 파일을 받아 일꾼에게 풀게 한다. 일꾼이 없거나 죽으면 이 자리에서 푼다
let wk = null, wn = 0, here = null; const wait = new Map(), slow = (job, b, o) => (here ??= import('./unpack.js')).then(m => { if (job === 'place') m.setField(o.F()); return m.JOBS[job](b, o || {}); });
const off = () => { if (!wk) return; wk.terminate(); wk = 0; const L = [...wait.values()]; wait.clear(); (async () => { for (const w of L) await slow(w.job, w.b, w.o).then(w.ok, w.no); })(); };
export const work = (job, b, o) => { if (wk === null) try { wk = new Worker(new URL('./unpack.js', import.meta.url), { type: 'module' }); wk.onmessage = ({ data: { n, r, e } }) => { const w = wait.get(n); if (!w) return; wait.delete(n); w.done = 1; e ? w.no(Error(e)) : w.ok(r); }; wk.onerror = e => { e.preventDefault?.(); off(); }; } catch { wk = 0; } if (!wk) return slow(job, b, o); return new Promise((ok, no) => { const n = ++wn; wait.set(n, { job, b, o, ok, no }); wk.postMessage({ n, job, b, o: o && { ...o, F: undefined } }); }); };
export const pack = async (url, job, o) => work(job, await get(url, 'arrayBuffer'), typeof o === 'function' ? await o() : o);
export const json = url => get(url, 'json');
// 나중에 받아도 되는 것들의 줄. 출발선이 준비된 뒤(open) 하나씩 차례로 받아 조금씩 올린다. first = 줄 맨 앞에
export const later = (() => { const L = []; let on = 0, busy = null; const go = () => { if (on && !busy && L.length) busy = (async () => { while (L.length) { try { await L.shift()(); } catch (e) { console.warn('나중에 받는 것 하나를 건너뜀: ' + (e?.message || e)); } } busy = null; })(); }; return { add(f, first) { first ? L.unshift(f) : L.push(f); go(); }, open() { on = 1; go(); }, async all() { on = 1; go(); while (busy) await busy; }, get left() { return L.length + (busy ? 1 : 0); } }; })();
export const rest = ms => new Promise(r => setTimeout(r, ms));
// 오래 걸리는 셈 사이사이에 부른다. 24ms 넘게 붙들고 있었으면 화면에 차례를 넘긴다
let bt = performance.now(); export const breath = async () => { if (performance.now() - bt < 24) return; await rest(0); bt = performance.now(); };
const TL = new T.TextureLoader();
// 미리 구운 무늬(tools/bake/pattern.py): 회색 넷이 2x2 로 붙은 512 그림을 RGBA 로 푼다. three = 64 칸짜리 3차원 무늬
export async function pattern(n, three) {
  const im = await createImageBitmap(await get(`assets/sky/${n}.webp?v=1`, 'blob'), { colorSpaceConversion: 'none' }), c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); im.close?.(); const s = x.getImageData(0, 0, 1024, 1024).data, o = new Uint8Array(512 * 512 * 4);
  for (let y = 0, i = 0; y < 512; y++) for (let X = 0; X < 512; X++, i++) { const j = (three ? (((y >> 6) * 8 + (X >> 6)) * 64 + (y & 63)) * 64 + (X & 63) : i) * 4; o[j] = s[(y * 1024 + X) * 4]; o[j + 1] = s[(y * 1024 + X + 512) * 4]; o[j + 2] = s[((y + 512) * 1024 + X) * 4]; o[j + 3] = s[((y + 512) * 1024 + X + 512) * 4]; }
  const t = three ? new T.Data3DTexture(o, 64, 64, 64) : new T.DataTexture(o, 512, 512); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export async function tex(url, { srgb = false, repeat = true, aniso = Q.lo ? 4 : 8, flip = false, mip = true } = {}) {
  const bl = await get(url, 'blob'); let t = null; // 그림 풀기도 뒤에서 한다. 이 방법을 모르는 브라우저는 예전대로
  try { const im = await createImageBitmap(bl, { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t = new T.Texture(im); flip = false; } catch { }
  if (!t) { const u = URL.createObjectURL(bl); t = await TL.loadAsync(u).catch(() => retry(i => TL.loadAsync(again(url, i)))).catch(() => { throw Error('그림을 받지 못함: ' + url); }); URL.revokeObjectURL(u); }
  t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping; t.anisotropy = aniso; t.flipY = flip; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.needsUpdate = true; return t;
}
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(s = 1) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
