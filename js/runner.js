// 달리는 사람: 사람의 실제 움직임 기록으로 뼈를 움직이고, 미리 셈해 둔 옷 주름을 얹는다. 모양과 기록은 tools/runner 가 만든다
import { T, U, Q, CAST as SHADE, mat, cast, bin, tex, clamp, lerp, smooth } from './core.js';
import { CAST, WHO, whoOf } from './cast.js';
import { wearOf } from './wear.js';
const ROOT = new URL('../assets/runner/', import.meta.url).href, V = 13, HEADS = new Set(['baram', 'hyunmu', 'pado', 'oreum']), G2 = Math.PI / 180, XLA = 31, XLF = 32, XRA = 33, XRF = 34, XT = 35, NT = 4, NB = XT + NT; // XT 부터 넷은 묶은 머리의 마디
// ---- 사원수 셈 (배열 [x,y,z,w] 를 o 번째 칸부터 읽고 쓴다)
const qmul = (o, i, a, j, b, k) => { const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]; o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz; };
const qrot = (o, i, q, j, x, y, z) => { const a = q[j], b = q[j + 1], c = q[j + 2], w = q[j + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); o[i] = x + w * tx + b * tz - c * ty; o[i + 1] = y + w * ty + c * tx - a * tz; o[i + 2] = z + w * tz + a * ty - b * tx; };
const axis = (o, x, y, z, a) => { const s = Math.sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = Math.cos(a / 2); return o; };
const from = (o, ax, ay, az, bx, by, bz) => { const la = Math.hypot(ax, ay, az) || 1, lb = Math.hypot(bx, by, bz) || 1; ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb; let w = 1 + ax * bx + ay * by + az * bz, x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; const l = Math.hypot(x, y, z, w) || 1; o[0] = x / l; o[1] = y / l; o[2] = z / l; o[3] = w / l; return o; };
const T0 = new Float32Array(4), T1 = new Float32Array(4), T2 = new Float32Array(4), V0 = new Float32Array(3), V1 = new Float32Array(3);
// ---- 걸음 규칙 (tools/runner/gait.hpp 와 같은 식)
const cadence = v => v < 2.2 ? .88 * Math.sqrt(Math.max(.05, v / 1.17)) : lerp(.88 * Math.sqrt(v / 1.17), 1.36 + (v - 3.3) * .079 + Math.max(0, v - 6.5) * .09, smooth(2.2, 3.2, v));
const warp = (p, c, c1) => { p -= Math.floor(p); let o = 0; if (p >= .5) p -= .5, o = .5; const s0 = c1 / c, s1 = (.5 - c1) / (.5 - c), m = 2 * s0 * s1 / (s0 + s1), H = (t, h, a, b) => { const t2 = t * t, t3 = t2 * t; return (-2 * t3 + 3 * t2) * b + (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * h * m + (t3 - t2) * h * m; }; return o + (p < c ? H(p / c, c, 0, c1) : H((p - c) / (.5 - c), .5 - c, c1, .5)); };
// ---- 파일 풀기
// 사람마다 한 번만 받아 풀어 둔다. 쓰는 곳이 하나도 없으면 그래픽 메모리에서만 내리고, 다시 쓰면 받지 않고 바로 올린다
const BOX = new Map();
const take = async id => { let e = BOX.get(id); if (!e) BOX.set(id, e = { n: 0, p: load(id) }); e.n++; try { return await e.p; } catch (x) { BOX.delete(id); throw x; } };
const give = async id => { const e = BOX.get(id); if (!e || --e.n > 0) return; const D = await e.p; if (e.n > 0) return; for (const k in D.geo) for (const l in D.geo[k]) D.geo[k][l].dispose(); for (const t of [D.vat, D.skin, D.hair, D.eye, D.HD?.tex]) t?.dispose(); };
// 얼굴과 머리카락이 한 덩어리인 머리(tools/tripo/build.sh 가 만든다): 점, 삼각형, 몸 살결에서 남길 삼각형, 살색 맞춤, 묶은 꼬리를 옮길 거리
function headOf(b, geo, tail) {
  const [n, hi, lo, bh, bl] = new Uint32Array(b, 0, 5), F = new Float32Array(b, 20, 10); let o = 60; const at = (A, k, w, nm) => { const a = new T.BufferAttribute(new A(b, o, n * k), k, nm); o += n * w; return a; };
  const att = { position: at(Float32Array, 3, 12), uv: at(Float32Array, 2, 8), normal: at(Int8Array, 4, 4, true), bi: at(Uint8Array, 4, 4), bw: at(Uint8Array, 4, 4, true), ac: at(Uint8Array, 4, 4, true), ae: at(Uint8Array, 4, 4) }, ix = c => { const a = new Uint32Array(b, o, c); o += c * 4; return a; };
  const mk = (A, i) => { const g = new T.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new T.BufferAttribute(i, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, .95, 0), 1.6); return g; };
  geo.head = { hi: mk(att, ix(hi)), lo: mk(att, ix(lo)) }; const S = geo.skin.hi.attributes; for (const k of ['hi', 'lo']) geo.skin[k].dispose(); geo.skin = { hi: mk(S, Uint16Array.from(ix(bh))), lo: mk(S, Uint16Array.from(ix(bl))) };
  if (tail.length) { // 묶은 꼬리만 남겨 새 머리의 묶은 자리로 옮긴다
    const h = geo.hair, p = h.hi.attributes.position, e = h.hi.attributes.ae.array, w = h.hi.attributes.bw.array, q = h.hi.attributes.bi.array, on = i => { if (e[i * 4] === 9 || e[i * 4] === 5) return true; let s = 0; for (let k = 0; k < 4; k++) if (q[i * 4 + k] >= XT) s += w[i * 4 + k]; return s > 200; };
    for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) p.array[i * 3 + k] += F[4 + k]; for (const t of tail) for (let k = 0; k < 3; k++) t[k] += F[4 + k]; for (const l in h) { const s = h[l].index.array, a = []; for (let i = 0; i < s.length; i += 3) if (on(s[i]) && on(s[i + 1]) && on(s[i + 2])) a.push(s[i], s[i + 1], s[i + 2]); h[l].setIndex(a); }
  } else { for (const l in geo.hair) geo.hair[l].dispose(); delete geo.hair; } for (const l in geo.eye) geo.eye[l].dispose(); delete geo.eye;
  const g = [F[0], F[1], F[2]]; return { hue: [F[7], F[8], F[9]], body: g.map(x => F[3] / x), tone: [F[3], F[3], F[3]] };
}
async function load(id) {
  const DIR = ROOT + id + '/';
  const hp = HEADS.has(id) ? Promise.all([bin(DIR + 'head.bin?v=' + V), tex(DIR + 'head.webp?v=' + V, { srgb: true })]) : null, pics = Promise.all([tex(DIR + 'skin.webp?v=' + V, { srgb: true }), tex(DIR + 'hair.webp?v=' + V, { repeat: false }), tex(DIR + 'eye.webp?v=' + V, { srgb: true })]); hp?.catch(() => { }); pics.catch(() => { }); // 네 묶음을 한꺼번에 받는다
  const buf = await bin(DIR + 'runner.bin?v=' + V), jl = new Uint32Array(buf, 0, 1)[0], J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl))), B0 = 4 + jl, u8 = new Uint8Array(buf);
  const [skin, hair, eye] = await pics;
  const geo = {}; for (const g of J.groups) {
    // 바이트 자리끼리 모아 둔 것을 다시 점마다 묶는다
    const n = g.nv, pick = (a, b) => { const o = new Uint8Array(n * (b - a)), w = b - a; for (let k = a; k < b; k++) { const s = B0 + g.v + k * n; for (let i = 0; i < n; i++) o[i * w + k - a] = u8[s + i]; } return o; };
    const att = { position: new T.BufferAttribute(new Float32Array(pick(0, 12).buffer), 3), normal: new T.BufferAttribute(new Int8Array(pick(12, 16).buffer), 4, true), uv: new T.BufferAttribute(new Float32Array(pick(16, 24).buffer), 2), bi: new T.BufferAttribute(pick(24, 28), 4, false), bw: new T.BufferAttribute(pick(28, 32), 4, true), ac: new T.BufferAttribute(pick(32, 36), 4, true), ae: new T.BufferAttribute(pick(36, 40), 4, false) };
    const mk = l => { const q = new T.BufferGeometry(); for (const k in att) q.setAttribute(k, att[k]); q.setIndex(new T.BufferAttribute(new Uint16Array(buf.slice(B0 + g[l][0], B0 + g[l][0] + g[l][1] * 2)), 1)); q.boundingSphere = new T.Sphere(new T.Vector3(0, .95, 0), 1.6); return q; }; geo[g.n] = { hi: mk('hi'), lo: mk('lo') }; if (g.n === 'hair') { const e = att.ae.array, s = geo.hair.lo.index.array, a = []; for (let i = 0; i < s.length; i += 3) if (!e[s[i] * 4] || e[s[i] * 4] > 3) a.push(s[i], s[i + 1], s[i + 2]); const q = geo.hair.sh = geo.hair.lo.clone(); for (const k in att) q.setAttribute(k, att[k]); q.setIndex(a); }
  }
  const clips = {}; for (const c of J.clips) clips[c.n] = { ...c, q: new Int16Array(buf.slice(B0 + c.q, B0 + c.q + c.nf * 31 * 8)), r: new Float32Array(buf.slice(B0 + c.r, B0 + c.r + c.nf * 12)) };
  // 옷 흔들림 기록을 정수 그림 한 장으로. xyz = 벗어난 만큼(12비트, 0.25mm)과 그늘, w = 방향
  const A = J.vat, n = A.n, W = 1024, rows = Math.ceil(n / W), S = n * A.nf, o = B0 + A.o, D = new Uint16Array(W * rows * A.nf * 4), p = new Int16Array(n * 3), q = new Uint8Array(n * 3), p0 = new Int16Array(n * 3), q0 = new Uint8Array(n * 3), nb = new Uint16Array(buf.slice(B0 + J.nb, B0 + J.nb + n * 2)); for (let i = 0; i < n; i++) q[i * 3] = q[i * 3 + 1] = 128, q[i * 3 + 2] = 255;
  for (let f = 0; f < A.nf; f++) { p0.set(p); q0.set(q); for (let i = 0; i < n; i++) { const k = o + f * n + i, r = nb[i] < n ? nb[i] * 3 : -1, d = (f * rows * W + i) * 4; for (let c = 0; c < 3; c++) { const z = u8[k + c * S] | u8[k + (c + 3) * S] << 8; p[i * 3 + c] += (z & 1 ? -(z + 1 >> 1) : z >> 1) + (r < 0 ? 0 : p[r + c] - p0[r + c]); q[i * 3 + c] += u8[k + (c + 6) * S] + (r < 0 ? 0 : q[r + c] - q0[r + c]); } // 이웃 점이 움직인 만큼은 빼고 적혀 있다
    const ao = q[i * 3 + 2]; D[d] = clamp(p[i * 3] + 2048, 0, 4095) | (ao & 15) << 12; D[d + 1] = clamp(p[i * 3 + 1] + 2048, 0, 4095) | (ao >> 4) << 12; D[d + 2] = clamp(p[i * 3 + 2] + 2048, 0, 4095); D[d + 3] = q[i * 3] | q[i * 3 + 1] << 8; } }
  const vat = new T.DataTexture(D, W, rows * A.nf, T.RGBAIntegerFormat, T.UnsignedShortType); vat.internalFormat = 'RGBA16UI'; vat.minFilter = vat.magFilter = T.NearestFilter; vat.generateMipmaps = false; vat.unpackAlignment = 4; vat.needsUpdate = true;
  let HD = null; if (hp) { const [h, t] = await hp; HD = { ...headOf(h, geo, J.tail), tex: t }; }
  return { J, geo, clips, vat, rows, skin, hair, eye, HD };
}
// ---- 셰이더: 이중 사원수(부피 유지)와 보통 방식을 섞어 살을 입힌다
const SK = /* glsl */`
in vec4 bi,bw,ac,ae;uniform vec4 uB[${NB * 2}];
vec3 qr(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
vec3 dt3(vec4 r,vec4 d){return 2.*(r.w*d.xyz-d.w*r.xyz+cross(r.xyz,d.xyz));}
void skin(inout vec3 p,inout vec3 n){vec4 R=vec4(0.),D=vec4(0.),f=uB[int(bi.x+.5)*2];vec3 lp=vec3(0.),ln=vec3(0.);for(int i=0;i<4;i++){float w=bw[i];if(w<=0.)continue;int k=int(bi[i]+.5)*2;vec4 r=uB[k],d=uB[k+1];lp+=(qr(r,p)+dt3(r,d))*w;ln+=qr(r,n)*w;if(dot(f,r)<0.)w=-w;R+=r*w;D+=d*w;}float l=1./length(R);R*=l;D*=l;p=mix(lp,qr(R,p)+dt3(R,D),.65);n=normalize(mix(normalize(ln),qr(R,n),.65));}
void put(vec3 p,vec3 n,out vec3 P,out vec3 N){P=(modelMatrix*vec4(p,1.)).xyz;N=normalize(mat3(modelMatrix)*n);}
`;
const FR = /* glsl */`
// 높이 h 의 기울기로 겉면 방향을 살짝 바꾼다(잔주름, 천의 올)
vec3 bump(vec3 N,vec3 P,float h){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,N),r2=cross(N,a);float det=dot(a,r1);vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*N-g);}
float fade(float w,float px){return 1.-smoothstep(.25,.7,px/w);}
`;
// 가장자리를 따라 도는 부드러운 빛. 천의 보풀과 살결의 솜털이 만든다
const RIM = /* glsl */`
vec3 fuzz(vec3 N,vec3 P,float ao,float sh,float k){if(clay())return vec3(0.);vec3 V=normalize(uCam-P);float nv=clamp(dot(N,V),0.,1.),f=pow(1.-nv,3.2);float nl=dot(N,uSun),b=max(dot(-V,uSun),0.);return k*f*(ambient(N)*ao*.55+uSunC*sh*(max(nl,0.)*.10+smoothstep(-.35,.5,nl)*.05*(1.+2.*b*b)));}
`;
const M = {
  cloth: d => ({
    name: 'runner-cloth', side: T.DoubleSide, uniforms: { ...d.un, ...d.wear.un, uVT: { value: d.D.vat }, uVF: d.vf, uVW: d.vw, uRow: { value: d.D.rows } }, vary: 'vec3 vR;vec4 vC;vec2 vS;float vA;', alpha: null,
    // 티셔츠 아랫자락은 눈 쪽으로 3cm 당겨 깊이를 잰다(보이는 자리는 그대로). 무릎을 들 때 반바지 허리가 비집고 나와 보이지 않게. 반바지 밑단도 3.4cm: 굵은 허벅지에 톱니처럼 잘려 보이지 않게
    post: '{float b=ac.z<.5?.030*smoothstep(uY.y-.14,uY.y-.24,position.y):.034*smoothstep(1.,.5,ac.x);gl_Position=projectionMatrix*viewMatrix*vec4(vP+normalize(uCam-vP)*b,1.);}',
    vert: `${SK}uniform vec4 uY;precision highp usampler2D;uniform usampler2D uVT;uniform vec4 uVF[4];uniform float uVW[4];uniform int uRow;
void grab(int i,float f,float w,inout vec3 o,inout vec3 n,inout float a){uvec4 t=texelFetch(uVT,ivec2(i&1023,int(f+.5)*uRow+(i>>10)),0);o+=w*(vec3(t.xyz&4095u)-2048.)*.00025;a+=w*float((t.x>>12)|((t.y>>12)<<4))/255.;vec2 e=vec2(float(t.w&255u),float(t.w>>8))/127.5-1.;vec3 m=vec3(e,1.-abs(e.x)-abs(e.y));float q=max(-m.z,0.);m.xy+=mix(vec2(q),vec2(-q),greaterThanEqual(m.xy,vec2(0.)));n+=w*normalize(m);}
void vert(inout vec3 P,inout vec3 N){int i=int(uv.x+.5);vec3 o=vec3(0.),n=vec3(0.);float a=0.;for(int k=0;k<4;k++){float w=uVW[k];if(w<=.003)continue;grab(i,uVF[k].x,w*(1.-uVF[k].z),o,n,a);if(uVF[k].z>.003)grab(i,uVF[k].y,w*uVF[k].z,o,n,a);}n=normalize(n);vec3 p=position+o-n*uv.y;if(uv.y>.0022)n=-n;vR=position;vC=vec4(ac.rgb,ae.x);vS=(ae.zw/255.-.5)*.06;vA=uv.y>.0022?a*.75:a;skin(p,n);put(p,n,P,N);}`,
    frag: `${FR}${RIM}uniform vec4 uY;${d.wear.glsl}
float ln(float d,float w){return smoothstep(w,0.,abs(d));}
vec4 frag(){vec3 N=normalize(vN);bool bk=!gl_FrontFacing;float px=length(fwidth(vR))*1000.;if(bk)N=-N;float sho=step(.5,vC.z),hem=vC.x*.06,nk=vC.y*.06;
// 얇은 기능성 천: 1.6mm 간격의 작은 그물눈. 가까이에서만 보인다
vec3 r=vR*1000.;float u=abs(vN.x)>.8?r.z:r.x,k=fade(1.6,px);vec2 g=vec2(u,r.y)/1.6;g.x+=.5*mod(floor(g.y),2.);float eye=smoothstep(.40,.12,length(fract(g)-.5));
// 물결보다 잔 구김: 옷이 접혔던 자국과 바람에 떠는 결
float cr=vn3(vR*vec3(52.,34.,52.))*.00075+vn3(vR*vec3(118.,82.,118.)+7.)*.00026;
// 솔기: 밑단 두 줄, 소매 둘레, 옆선, 등 위쪽을 가로지르는 선
float f3=fade(4.5,px),h1=ln(hem-.0165,.0011),h2=ln(hem-.0200,.0011),pk=ln(nk-.0145,.0012),yk=(1.-sho)*step(vR.z,-.012)*ln(vR.y-uY.x+vR.x*vR.x*1.1,.0014),ss=max((1.-sho)*ln(vS.x,.0014),ln(vS.y,.0013)*step(vR.y,uY.y)),st=max(max(max(h1,h2)*.8*step(hem,.055),(1.-sho)*pk*step(nk,.05)),max(yk,ss));
float h=cr*(sho>.5?.8:1.)-st*.00055*f3-eye*.00010*k;N=bump(N,vP,h);
vec3 alb=dye(vR,sho,step(0.,vS.x),hem,nk,px);alb*=.965+.05*vn3(vR*24.);alb*=1.-.20*eye*k;alb*=1.-.13*st*f3;
// 밝은 천일수록 그늘 안에서 저희끼리 빛을 주고받는다
float a0=vA*(bk?.6:1.),ao=a0/(1.-.45*(1.-a0));float sh=shadow(vP+uSun*${Q.lo ? '.030' : '.010'},N)*mix(.55,1.,smoothstep(.25,.80,a0));vec3 V=normalize(uCam-vP);float nl=dot(N,uSun);vec3 c=lit(alb,N,vP,.70,ao,sh,0.,.035),am=ambient(N);c+=alb*alb*1.58*ao*.42*(dot(am,vec3(.3,.5,.2))*vec3(1.04,1.,.95)-am);
if(!clay()){// 천 너머에서 스며드는 햇빛: 뒤에 몸이 있으면 막히고, 떠 있는 자락과 소매만 따뜻하게 비친다
float q=max(-nl,0.);if(q>.0){float th=cloudSun(vP)*shadowQ(vP+uSun*.034,uSun);c+=alb/PI*uSunC*th*q*vec3(.34,.315,.27)*(1.+.8*pow(max(dot(-V,uSun),0.),4.))*(1.-.45*step(hem,.0165));}
c+=fuzz(N,vP,ao,sh,.05)*(.25+1.2*alb);}return vec4(c,1.);}`,
  }),
  skin: d => ({
    name: 'runner-skin', uniforms: { ...d.un, uTx: { value: d.D.skin }, uTone: { value: new T.Vector3(...(d.D.HD ? d.D.HD.body : [1, 1, 1])) } }, vary: 'vec3 vR;vec4 vC;float vA;vec2 vU;',
    vert: `${SK}void vert(inout vec3 P,inout vec3 N){vec3 p=position,n=normal;vR=p;vC=ac;vA=ae.y/255.;vU=uv;skin(p,n);put(p,n,P,N);}`,
    frag: `${FR}${RIM}uniform sampler2D uTx;uniform vec3 uTone;vec4 frag(){vec3 N=normalize(vN);vec3 t=texture(uTx,vU).rgb*uTone;float px=length(fwidth(vR));float por=vn3(vR*900.)*fade(1.2,px*1000.);N=bump(N,vP,por*.00012+vn3(vR*160.)*.00018*fade(6.,px*1000.));
vec3 alb=mix(vec3(dot(t,vec3(.33))),t,.86)*vec3(.93,.865,.79);float sc=vC.x;
// 머리털 아래 두피와 짧게 깎은 뒷머리
float st=smoothstep(.22,.92,sc+(vn3(vR*vec3(1300.,500.,1300.))-.5)*.55*fade(1.6,px*1000.)+(vn3(vR*90.)-.5)*.16);alb=mix(alb,vec3(.012,.0105,.0098),st*.97);
float ln_=smoothstep(.49,.51,vC.z);alb=mix(alb,vec3(.50,.51,.53),ln_);st=max(st,ln_);/* 그려 넣은 털(눈썹, 깎은 옆머리)은 살처럼 번들거리지 않게 */st=max(st,smoothstep(.085,.025,dot(alb,vec3(.333))));float ao=vA,sh=shadow(vP+uSun*${Q.lo ? '.026' : '.006'},N),cv=vC.y;vec3 V=normalize(uCam-vP);float nl=dot(N,uSun);vec3 c=lit(alb,N,vP,.72,ao,sh,0.,mix(.028,.010,st));
if(!clay()){// 땀이 밴 살갗의 부드러운 반짝임(해만)
vec3 Hh=normalize(V+uSun);c+=uSunC*sh*max(nl,0.)*pow(max(dot(N,Hh),0.),26.)*.030*(1.-st);
// 살 속으로 번지는 빛: 그늘 경계가 붉고 부드럽다
vec3 w=vec3(.20,.10,.07)*(.5+.6*cv),wl=max((nl+w)/((1.+w)*(1.+w)),0.)-max(nl,0.)*vec3(1.);float s2=mix(sh,1.,.12);c+=alb/PI*uSunC*max(wl,vec3(0.))*s2*(1.-st)*.6;c+=alb*vec3(.45,.20,.12)*ambient(N)*(1.-ao)*.35*(1.-st);
c+=fuzz(N,vP,ao,sh,.05)*(1.-st)*vec3(1.,.9,.82);}return vec4(c,1.);}`,
  }),
  // 따로 만든 머리(얼굴과 머리카락이 한 덩어리). 목 아래쪽은 몸의 살색으로 이어진다
  head: d => { const b = M.skin(d); return { ...b, name: 'runner-head', side: T.DoubleSide, vary: b.vary + 'float vF;', vert: b.vert.replace('vU=uv;', 'vU=uv;vF=ae.z/255.;'), uniforms: { ...b.uniforms, uTx: { value: d.D.HD.tex }, uTone: { value: new T.Vector3(...d.D.HD.tone) }, uHue: { value: new T.Vector3(...d.D.HD.hue) }, uBody: { value: new T.Vector3(...d.D.HD.body) } }, frag: b.frag.replace('uniform vec3 uTone;', 'uniform vec3 uTone,uBody,uHue;').replace('texture(uTx,vU).rgb*uTone;', 'texture(uTx,vU).rgb;{float l=dot(t,vec3(.333)),m=.40;/* 그림에 찍힌 푸르스름한 번쩍임을 살색으로 */t=mix(t,l*uHue,smoothstep(.24,.42,l)*.85*vF);t*=l>m?(m+(l-m)*.15)/l:1.;}t*=mix(vec3(1.),uTone,smoothstep(.03,.12,dot(t,vec3(.333))));t=mix(t,pow(vC.rgb,vec3(2.2))*uBody,vC.a);').replace('sc=vC.x', 'sc=0.').replace(/shadow\(vP([^,]*),/, 'shadow(vP$1+uSun*.022,').replace('vC.z', '0.').replace('cv=vC.y', 'cv=.35') }; },
  gear: d => ({
    name: 'runner-gear', side: T.DoubleSide, uniforms: d.un, vary: 'vec3 vR;vec4 vC;vec4 vE;vec2 vU;',
    vert: `${SK}void vert(inout vec3 P,inout vec3 N){vec3 p=position,n=normal;vR=p;vC=ac;vE=vec4(ae.x,ae.yzw/255.);vU=uv;skin(p,n);put(p,n,P,N);}`,
    frag: `${FR}${RIM}vec3 lin(vec3 c){return c*c*(c*.305+.682)+c*.0125;}const vec3 CORAL=vec3(.78,.33,.25);vec4 frag(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;int ty=int(vE.x+.5);vec3 alb=lin(vC.rgb);float ro=vC.a,ao=vE.y,px=length(fwidth(vR))*1000.,h=0.,f0=.04,fz=.02,tr=0.;vec2 m=vU*1000.;
if(ty==0){float s=vU.x/.276,x=(vU.y-.04)/.04,g=max(smoothstep(.40,.47,abs(fract(s*23.+abs(x)*1.3)-.5)),smoothstep(.10,.04,abs(x)*(1.+s)));alb*=1.-.45*g*fade(6.,px);alb=mix(alb,vec3(.23,.185,.13),.34*vn3(vR*60.)+.14);h=-.0010*g*fade(6.,px);}
else if(ty==1){float g=smoothstep(.045,0.,abs(vU.y-.56));alb*=1.-.35*g*fade(3.,px);alb*=.90+.14*vn3(vR*90.);alb=mix(alb,vec3(.26,.215,.155),smoothstep(.45,0.,vU.y)*.55*vn3(vR*45.+3.));fz=.015;}
else if(ty==2){float s=vU.x,a=mod(vU.y,10.);vec2 k=vR.zy*1000.;if(abs(N.y)>.75)k=vR.zx*1000.;float me=.5+.5*sin(k.x*2.*PI/2.6)*sin(k.y*2.*PI/2.6),mf=fade(2.6,px);h=-me*.0004*mf;alb*=mix(.92,.80+.24*(1.-me),mf);
float ov=max(smoothstep(.80,.83,s),max(smoothstep(.17,.14,s)*smoothstep(.95,.9,a),smoothstep(.16,.11,a)*.9));float bd=smoothstep(.02,.0,abs(fract((s-.42+a*.10)*7.)-.5)-.10)*step(.42,s)*step(s,.68)*step(.25,a)*step(a,.80);ov=max(ov,bd);alb=mix(alb,lin(vec3(.80,.812,.825)),ov*.85);ro=mix(ro,.55,ov);float ta=smoothstep(.085,.075,s+.05*sq(max(a-.55,0.)*2.2))*smoothstep(.36,.42,a+s*1.5)*step(a,1.06);alb=mix(alb,CORAL,ta);if(a>1.06)alb=lin(vec3(.70,.715,.73));fz=.03;}
else if(ty==4){h=.0003*sin(m.y*2.*PI/1.6+m.x)*fade(1.6,px);}
else if(ty==5){float rb=sin(vU.x*1000.*2.*PI/2.4);h=rb*.00035*fade(2.4,px);alb*=.9+.1*rb*fade(2.4,px);float bnd=step(.1505,vR.y);alb*=1.-.25*bnd;fz=.05;}
if(h!=0.)N=bump(N,vP,h);float sh=shadow(vP,N);vec3 c=lit(alb,N,vP,ro,ao,sh,tr,f0);c+=fuzz(N,vP,ao,sh,fz);return vec4(c,1.);}`,
  }),
  hair: d => ({
    name: 'runner-hair', side: T.DoubleSide, uniforms: { ...d.un, uHr: { value: d.D.hair }, uTint: { value: d.D.HD ? .42 : 1 }, uHair: { value: new T.Vector4(...d.D.J.hair, d.D.J.cards ? .13 : .42) }, uBrow: { value: new T.Vector4(...d.D.J.brow) } }, vary: 'vec3 vR;vec3 vT;vec4 vE;vec2 vU;',
    vert: `${SK}void vert(inout vec3 P,inout vec3 N){vec3 p=position,n=normal,q=p,m=normalize(ac.xyz*2.-1.);vR=p;vE=vec4(ae.x,ae.yzw/255.);vU=uv;if(ae.x>.5&&ae.x<1.5){float s=vE.w*vE.w;p+=vec3(sin(uT*7.+vE.z*40.),.6*sin(uT*9.+vE.z*70.),-.6)*.0022*s*min(uWind.z,1.6);}if(ae.x>7.5){float s=vE.w*vE.w;p+=vec3(sin(uT*6.+vE.z*50.),.5*sin(uT*8.+vE.z*80.),sin(uT*7.+vE.z*30.))*.0055*s*min(uWind.z+.4,1.6);}skin(p,n);put(p,n,P,N);skin(q,m);vT=normalize(mat3(modelMatrix)*m);}`,
    alpha: `uniform sampler2D uHr;uniform vec4 uBrow;float alpha(){vec4 t=texture(uHr,vU);float a=t.a;int k=int(vE.x+.5);if(k==0||k==4&&vE.w<.6){/* 머리선: 흐린 구멍 모양을 머리카락 결로 갈라 가늘게 끝맺는다 */float b=textureLod(uHr,vU,3.5).a,e=b+(t.r-.5)*.55;return min(mix(e,a,smoothstep(.80,.97,b))*1.05,a*1.6);}if(k==6){/* 두피에 쌓은 짧은 털: 자리마다 한 올, 위 겹일수록 가늘다 */float f=vE.w,dn=vE.z;dn+=(vn3(vec3(vU*620.,4.))-.5)*.40*(1.-dn)*step(.05,dn);float px=length(fwidth(vU))*1000.;vec2 g=vU*900.,i=floor(g);float r=fract(sin(dot(i,vec2(12.989,78.233)))*43758.5453),d=length(fract(g)-.5-(r-.5)*vec2(.4,-.4)),q=dn*1.30-f*.62*(.55+.9*r)-(1.-dn)*r*.9;float n=q+.42-d*.9,m=dn*1.30-f*.62-(1.-dn)*.3+.12;return clamp(mix(n,m,smoothstep(.25,.9,px))*step(.02,dn),0.,1.);}return k==0?a*1.15:k==1?a*(1.-.35*vE.w):k==9?a*1.5*(1.-.25*vE.w*vE.w):k==2?a*uBrow.w:k==3?a*${d.D.J.brow[4].toFixed(3)}:k==4?a*1.3:1.;}`,
    // 종류: 0 짧은 머리 덮개 1 낱장 2 눈썹 3 속눈썹 4 긴 머리 5 머리끈 6 두피에 쌓은 짧은 털 9 묶은 꼬리의 가닥
    frag: `${RIM}uniform float uTint;uniform vec4 uHair,uY;vec4 frag(){vec3 N=normalize(vN);int ty=int(vE.x+.5);if(!gl_FrontFacing&&ty<8)N=-N;vec4 t=texture(uHr,vU);vec3 T=normalize(vT),V=normalize(uCam-vP),L=uSun;bool br=ty==2||ty==3;float v=ty==5?.3:ty==6?.30+.45*vn3(vec3(vU*700.,2.)):t.r,ao=vE.y*mix(.55,1.,v),id=ty==1||ty==6||ty>7?vE.z:v;bool sl_=ty==0;vec3 alb=uHair.rgb*uTint*(.40+1.25*v)*(.8+.5*id)*(sl_?.7:1.);if(ty==6)alb=mix(vec3(.040,.031,.026),uHair.rgb*(.40+1.25*v)*1.05,smoothstep(.45,.88,vE.z))*(uHair.r>.028?.34:1.);/* 낱장이 덮는 밝은 머리는 바닥 털을 더 어둡게 */if(br)alb=ty==3?uBrow.rgb*.18:uBrow.rgb;
float sh=ty==9?mix(.22,1.,shadow(vP+uSun*.058,N)):shadow(vP+uSun*.030,N);if(clay())return vec4(lit(alb,N,vP,.9,ao,sh,0.,.02),1.);
// 머리카락 결을 따라 흐르는 두 겹의 반짝임
float tl=dot(T,L),tv=dot(T,V),sl=sqrt(max(1.-tl*tl,0.)),sv=sqrt(max(1.-tv*tv,0.)),j=(v-.5)*.22+(id-.5)*.10,wr=smoothstep(-.35,.6,dot(N,L));float a1=abs(asin(clamp(tl,-1.,1.))+asin(clamp(tv,-1.,1.))+.10+j),a2=abs(asin(clamp(tl,-1.,1.))+asin(clamp(tv,-1.,1.))-.16+j*1.6);float s1=exp(-a1*a1/.016),s2=exp(-a2*a2/.055),bk=pow(max(dot(-V,L),0.),6.);
vec3 S=uSunC*sh*wr;vec3 c=alb*(S*(ty==6?max(dot(N,L),0.)*.32:sl*.30)+ambient(N)*ao)+S*(s1*.0130+s2*vec3(.0110,.0085,.0070))*mix(.4,1.5,v)*(br||ty==6?.22:1.)+uSunC*sh*bk*pow(1.-abs(dot(N,V)),2.)*vec3(.050,.036,.026)*(.4+v);
vec3 R=normalize(V*-1.+2.*N*dot(N,V)+vec3(0.,.15,0.));c+=ambient(normalize(N+R*.5))*ao*(.020+.045*pow(1.-abs(dot(N,V)),3.))*(.5+v);if(sl_)c*=mix(.5,uHair.w,smoothstep(uY.z,uY.w,vR.y));return vec4(c,1.);}`,
  }),
  eye: d => ({
    name: 'runner-eye', uniforms: { ...d.un, uEy: { value: d.D.eye }, uIris: { value: new T.Vector3(...d.D.J.iris) } }, vary: 'vec2 vU;float vA;',
    vert: `${SK}void vert(inout vec3 P,inout vec3 N){vec3 p=position,n=normal;vU=uv;vA=ae.y/255.;skin(p,n);put(p,n,P,N);}`,
    frag: `uniform sampler2D uEy;uniform vec3 uIris;vec4 frag(){vec3 N=normalize(vN),t=texture(uEy,vU).rgb;t=t.r-t.b>.05?t*uIris:t*vec3(.78,.74,.72);vec3 V=normalize(uCam-vP);float sh=shadow(vP+V*.012+uSun*.010,N);vec3 c=lit(t*.62,N,vP,.75,.62,sh*.75,0.,.02);if(!clay())c+=uSunC*sh*pow(max(dot(N,normalize(V+uSun)),0.),900.)*.8+sky(reflect(-V,N)*vec3(1.,.8,1.)+vec3(0.,.25,0.))*.022;return vec4(c,1.);}`,
  }),
  // 지난 기록의 유령: 옅은 푸른 빛, 가장자리만 또렷하게
  ghost: (d, kind) => { const b = M[kind](d); return { ...b, name: 'runner-ghost-' + kind, transparent: true, depthWrite: kind !== 'hair', side: T.FrontSide, alpha: kind === 'hair' ? b.alpha : null, a2c: false, frag: `vec4 frag(){vec3 N=normalize(vN),V=normalize(uCam-vP);float f=pow(1.-abs(dot(N,V)),1.6),y=.5+.5*sin(vP.y*42.-uT*3.);vec3 c=vec3(.42,.72,1.)*(1.1+2.6*f)*(.92+.08*y);return vec4(c*dot(ambient(vec3(0.,1.,0.)),vec3(.33))*.9,.16+.42*f);}` }; },
};
export async function makeRunner(F, opts = {}) {
  const who = whoOf(opts.who || Q.arg.get('who') || WHO), D = await take(who), mv_ = CAST[who].move || {}, C = D.clips, BN = D.J.bones, nb = 31, id = n => BN.findIndex(b => b[0] === n), PA = BN.map(b => b[1]), H = BN.map(b => [b[2], b[3], b[4]]), TL = BN.map(b => [b[5], b[6], b[7]]), gh = !!opts.ghost, dbg = k => gh ? null : Q.arg.get(k);
  const b = {}; for (const n of ['Hips', 'LowerBack', 'Spine', 'Spine1', 'Neck', 'Neck1', 'Head']) b[n] = id(n); const LG = ['Left', 'Right'].map(s => ({ up: id(s + 'UpLeg'), lo: id(s + 'Leg'), ft: id(s + 'Foot'), to: id(s + 'ToeBase'), sh: id(s + 'Shoulder'), ar: id(s + 'Arm'), fa: id(s + 'ForeArm'), ha: id(s + 'Hand') }));
  const kids = PA.map((_, i) => { const r = [i]; for (let j = i + 1; j < nb; j++) if (r.includes(PA[j])) r.push(j); return r; });
  // 그릴 것 만들기
  const group = new T.Group(); group.name = gh ? 'ghost' : 'runner'; group.visible = false; const uB = { value: Array.from({ length: NB * 2 }, () => new T.Vector4(0, 0, 0, 1)) }, vf = { value: Array.from({ length: 4 }, () => new T.Vector4()) }, vw = { value: [1, 0, 0, 0] }, d = { D, un: { uB, uY: { value: new T.Vector4(...D.J.y) } }, vf, vw, wear: wearOf(opts.wear || CAST[who].wear, D) }, lv = Q.lo || gh ? 'lo' : 'hi';
  const MS = []; for (const k of ['skin', 'cloth', 'gear', 'head', 'hair', 'eye']) { const GE = D.geo[k]; if (!GE || gh && k === 'eye') continue; const o = gh ? M.ghost(d, k) : M[k](d); if (o.alpha == null) delete o.alpha; const m = new T.Mesh(GE[k === 'cloth' && !gh ? 'hi' : lv], mat(o)); if (!gh && k === 'hair') m.material.userData.depth = mat({ ...o, alpha: undefined }).userData.depth; /* 머리 그림자는 구멍 없는 덩어리로 */ m.name = o.name; m.frustumCulled = false; m.renderOrder = gh ? 40 : -6; group.add(m); if (!gh && k !== 'eye') cast(m, true, true, false, GE.sh || GE[k === 'skin' ? lv : 'lo']); MS.push(m); }
  // ---- 자세 셈
  const R = new Float32Array(NB * 4), P = new Float32Array(NB * 3), root = new Float32Array(3), cur = { run: 0, idle: 1, jump: 0, stumble: 0, finish: 0 }; let p = .1, v = 0, t = 0, st = 'idle', jk = 'jump', land = 0, landV = 0, sT = 9, fT = 0, turn = 0, lean = 0, tired = 0, hurt = 0, py = 0, pyV = 0, first = true, base = 0, seed = gh ? 5 : 0; const head = new T.Vector3(), wv = new T.Vector3();
  const add = (c, ph, w) => { // 동작 c 의 위상 ph 자세를 w 만큼 더한다
    const lp = c.n[0] !== 'j' || c.n === 'jog', n = c.nf; let a, e, f; if (n <= 4) a = e = f = 0; else if (lp) { ph -= Math.floor(ph); f = ph * n; a = f | 0; f -= a; a %= n; e = (a + 1) % n; } else { f = clamp(ph, 0, 1) * (n - 1); a = Math.min(f | 0, n - 2); e = a + 1; f -= a; }
    const q = c.q, i0 = a * 124, i1 = e * 124, wa = w * (1 - f) / 32767, wb = w * f / 32767; for (let i = 0; i < 124; i += 4) { const x = q[i0 + i], y = q[i0 + i + 1], z = q[i0 + i + 2], u = q[i0 + i + 3], x1 = q[i1 + i], y1 = q[i1 + i + 1], z1 = q[i1 + i + 2], u1 = q[i1 + i + 3], s = x * R[i] + y * R[i + 1] + z * R[i + 2] + u * R[i + 3] < 0 ? -1 : 1, s1 = (x * x1 + y * y1 + z * z1 + u * u1 < 0 ? -1 : 1) * s; R[i] += x * wa * s + x1 * wb * s1; R[i + 1] += y * wa * s + y1 * wb * s1; R[i + 2] += z * wa * s + z1 * wb * s1; R[i + 3] += u * wa * s + u1 * wb * s1; }
    for (let k = 0; k < 3; k++) root[k] += w * (c.r[a * 3 + k] * (1 - f) + c.r[e * 3 + k] * f); };
  const norm4 = () => { for (let i = 0; i < 124; i += 4) { const l = 1 / (Math.hypot(R[i], R[i + 1], R[i + 2], R[i + 3]) || 1); R[i] *= l; R[i + 1] *= l; R[i + 2] *= l; R[i + 3] *= l; } };
  const rotB = (k, q) => { for (const j of kids[k]) qmul(R, j * 4, q, 0, R, j * 4); }, bend = (k, x, y, z, a) => { if (a) rotB(k, axis(T0, x, y, z, a)); }; // 뼈 k 와 그 아래를 함께 돌린다
  const fk = () => { for (let i = 0; i < nb; i++) { const q = PA[i]; if (q < 0) { P[i * 3] = root[0]; P[i * 3 + 1] = root[1]; P[i * 3 + 2] = root[2]; } else { qrot(V0, 0, R, q * 4, H[i][0] - H[q][0], H[i][1] - H[q][1], H[i][2] - H[q][2]); for (let k = 0; k < 3; k++) P[i * 3 + k] = P[q * 3 + k] + V0[k]; } } };
  // 신발 바닥의 세 점(뒤꿈치, 앞꿈치, 코)에서 가장 낮은 높이
  const SOLE = LG.map(L => { const a = H[L.ft], q = H[L.to], dx = q[0] - a[0], dz = q[2] - a[2], l = Math.hypot(dx, dz), g = D.J.foot, ux = dx / l * g, uz = dz / l * g; return [[L.ft, a[0] - ux * .045, .011, a[2] - uz * .045], [L.ft, q[0], .001, q[2]], [L.to, q[0] + ux * .035, .012, q[2] + uz * .035]]; });
  const sole = (f, o) => { let m = 9; for (const [k, x, y, z] of SOLE[f]) { qrot(V0, 0, R, k * 4, x - H[k][0], y - H[k][1], z - H[k][2]); const h = P[k * 3 + 1] + V0[1]; if (h < m) { m = h; if (o) o[0] = P[k * 3] + V0[0], o[1] = h, o[2] = P[k * 3 + 2] + V0[2]; } } return m; };
  // 두 마디 다리 풀기: 발목을 (x,y,z) 로. 무릎이 향하던 쪽은 지킨다
  const ik = (L, x, y, z) => {
    const a = L.up * 3, k = L.lo * 3, e = L.ft * 3, l1 = Math.hypot(P[k] - P[a], P[k + 1] - P[a + 1], P[k + 2] - P[a + 2]), l2 = Math.hypot(P[e] - P[k], P[e + 1] - P[k + 1], P[e + 2] - P[k + 2]); let gx = x - P[a], gy = y - P[a + 1], gz = z - P[a + 2], g = Math.hypot(gx, gy, gz); const m = Math.min(g, (l1 + l2) * .9985); gx /= g; gy /= g; gz /= g;
    let kx = P[k] - P[a], ky = P[k + 1] - P[a + 1], kz = P[k + 2] - P[a + 2], s = kx * gx + ky * gy + kz * gz; kx -= gx * s; ky -= gy * s; kz -= gz * s; let kl = Math.hypot(kx, ky, kz); if (kl < 1e-4) { kx = 0; ky = 0; kz = 1; kl = 1; } const c = clamp((l1 * l1 + m * m - l2 * l2) / (2 * l1 * m), -1, 1), sn = Math.sqrt(1 - c * c), nx = gx * c * l1 + kx / kl * sn * l1, ny = gy * c * l1 + ky / kl * sn * l1, nz = gz * c * l1 + kz / kl * sn * l1;
    from(T1, P[k] - P[a], P[k + 1] - P[a + 1], P[k + 2] - P[a + 2], nx, ny, nz); from(T2, P[e] - P[k], P[e + 1] - P[k + 1], P[e + 2] - P[k + 2], gx * m - nx, gy * m - ny, gz * m - nz); qmul(R, L.up * 4, T1, 0, R, L.up * 4); qmul(R, L.lo * 4, T2, 0, R, L.lo * 4); };
  const conj = (o, q, i) => { o[0] = -q[i]; o[1] = -q[i + 1]; o[2] = -q[i + 2]; o[3] = q[i + 3]; };
  const twist = (q, a) => { const e = q[0] * a[0] + q[1] * a[1] + q[2] * a[2], w = q[3], l = Math.hypot(e, w) || 1; return 2 * Math.atan2(e / l, w / l); }, nax = B => { const x = TL[B][0] - H[B][0], y = TL[B][1] - H[B][1], z = TL[B][2] - H[B][2], l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }, AX = LG.map(L => ({ a: nax(L.ar), f: nax(L.fa) }));
  const wrap = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };
  const HH = [...H, H[LG[0].ar], H[LG[0].fa], H[LG[1].ar], H[LG[1].fa]], TJ = D.J.tail.length ? D.J.tail : null; for (let i = 0; i < NT; i++) HH[XT + i] = TJ ? TJ[i] : H[b.Head];
  // ---- 묶은 머리: 마디 다섯을 용수철로 이어 흔든다. 몸을 따라가는 좌표에서 셈하므로 자리를 옮겨도 튀지 않는다
  const tp = new Float32Array(15), tv = new Float32Array(15), tw = new Float32Array(3), SL = TJ ? TJ.slice(1).map((q, i) => Math.hypot(q[0] - TJ[i][0], q[1] - TJ[i][1], q[2] - TJ[i][2])) : null, TK = [0, 340, 120, 45, 20]; let gy0 = 0, gv0 = 0, wet = true;
  const push = (i, a, c, r) => { // 점 i 를 뼈 a 와 c 를 잇는 둥근 기둥 밖으로
    const k = i * 3, x = P[a * 3], y = P[a * 3 + 1], z = P[a * 3 + 2], ex = P[c * 3] - x, ey = P[c * 3 + 1] - y, ez = P[c * 3 + 2] - z, u = clamp(((tp[k] - x) * ex + (tp[k + 1] - y) * ey + (tp[k + 2] - z) * ez) / (ex * ex + ey * ey + ez * ez), 0, 1), dx = tp[k] - x - ex * u, dy = tp[k + 1] - y - ey * u, dz = tp[k + 2] - z - ez * u, l = Math.hypot(dx, dy, dz) || 1e-4; if (l < r) { const f = (r - l) / l; tp[k] += dx * f; tp[k + 1] += dy * f; tp[k + 2] += dz * f; } };
  const tail = (dt, sp, gy) => {
    const hd = b.Head * 4; if (!TJ) { for (let i = 0; i < NT; i++) { for (let k = 0; k < 4; k++) R[(XT + i) * 4 + k] = R[hd + k]; for (let k = 0; k < 3; k++) P[(XT + i) * 3 + k] = P[b.Head * 3 + k]; } return; }
    qrot(tw, 0, R, hd, TJ[0][0] - H[b.Head][0], TJ[0][1] - H[b.Head][1], TJ[0][2] - H[b.Head][2]); for (let k = 0; k < 3; k++) tw[k] += P[b.Head * 3 + k]; const n = Math.max(1, Math.min(8, Math.ceil(dt / .008))), h = dt / n, st_ = D.J.stiff, hv = D.J.heavy;
    if (wet) { for (let i = 0; i < 5; i++) { qrot(V0, 0, R, hd, TJ[i][0] - TJ[0][0], TJ[i][1] - TJ[0][1], TJ[i][2] - TJ[0][2]); for (let k = 0; k < 3; k++) tp[i * 3 + k] = tw[k] + V0[k], tv[i * 3 + k] = 0; } gy0 = gy; gv0 = 0; wet = false; }
    if (dt > 0) { let gv = (gy - gy0) / dt; if (Math.abs(gy - gy0) > .5) gv = 0; const kick = clamp(gv - gv0, -4, 4) * .8; gy0 = gy; gv0 = gv; sp = sp < 5 ? sp : 5 + (sp - 5) * .35; const x0 = tp[0], y0 = tp[1], z0 = tp[2]; for (let i = 1; i < 5; i++) tv[i * 3 + 1] -= kick;
      for (let s = 1; s <= n; s++) { const u = s / n; tp[0] = x0 + (tw[0] - x0) * u; tp[1] = y0 + (tw[1] - y0) * u; tp[2] = z0 + (tw[2] - z0) * u;
        for (let i = 1; i < 5; i++) { const k = i * 3; qrot(V0, 0, R, hd, TJ[i][0] - TJ[0][0], TJ[i][1] - TJ[0][1], TJ[i][2] - TJ[0][2]); const ks = TK[i] * st_, c = 3.2 / hv, w = .35 * Math.sin(t * 5.3 + i * .8) + .25 * Math.sin(t * 8.9 + i) + (D.J.swing || 0) * Math.min(1.2, sp / 4.8) * Math.cos(2 * Math.PI * p) * (.4 + i * .2); tv[k] += ((tp[0] + V0[0] - tp[k]) * ks + (w - tv[k]) * c) * h; tv[k + 1] += ((tp[1] + V0[1] - tp[k + 1]) * ks - 9.8 - tv[k + 1] * c) * h; tv[k + 2] += ((tp[2] + V0[2] - tp[k + 2]) * ks + (-sp * .55 - tv[k + 2]) * c) * h; V1[0] = tp[k]; V1[1] = tp[k + 1]; V1[2] = tp[k + 2]; for (let j = 0; j < 3; j++) tp[k + j] += tv[k + j] * h;
          if (i > 1) { const q = k - 3, r = k - 6, dx = tp[q] - tp[r], dy = tp[q + 1] - tp[r + 1], dz = tp[q + 2] - tp[r + 2], f = SL[i - 1] / (Math.hypot(dx, dy, dz) || 1e-4), w = .10; tp[k] += (tp[q] + dx * f - tp[k]) * w; tp[k + 1] += (tp[q + 1] + dy * f - tp[k + 1]) * w; tp[k + 2] += (tp[q + 2] + dz * f - tp[k + 2]) * w; } /* 다발이 꺾이지 않고 부드럽게 휜다 */ push(i, b.Spine1, b.Neck, .118); push(i, b.Neck, b.Head, .078); { const q = (i - 1) * 3, dx = tp[k] - tp[q], dy = tp[k + 1] - tp[q + 1], dz = tp[k + 2] - tp[q + 2], f = SL[i - 1] / (Math.hypot(dx, dy, dz) || 1e-4); tp[k] = tp[q] + dx * f; tp[k + 1] = tp[q + 1] + dy * f; tp[k + 2] = tp[q + 2] + dz * f; } { const m = tp[1] - SL[i - 1] * .42 * (i - 1); if (tp[k + 1] > m) tp[k + 1] = m; } /* 머리 위로 솟지 않게 */ for (let j = 0; j < 3; j++) tv[k + j] = clamp((tp[k + j] - V1[j]) / h, -5, 5); } } }
    for (let i = 0; i < NT; i++) { const k = i * 3; qrot(V0, 0, R, hd, TJ[i + 1][0] - TJ[i][0], TJ[i + 1][1] - TJ[i][1], TJ[i + 1][2] - TJ[i][2]); from(T1, V0[0], V0[1], V0[2], tp[k + 3] - tp[k], tp[k + 4] - tp[k + 1], tp[k + 5] - tp[k + 2]); qmul(R, (XT + i) * 4, T1, 0, R, hd); for (let j = 0; j < 3; j++) P[(XT + i) * 3 + j] = tp[k + j]; } };
  const send = () => { // 비틀림을 나눠 갖는 도우미 뼈를 더해 셰이더로 보낸다
    for (let k = 0; k < 2; k++) { const L = LG[k], xa = k ? XRA : XLA, xf = k ? XRF : XLF; conj(T0, R, L.sh * 4); qmul(T0, 0, T0, 0, R, L.ar * 4); let a = wrap(twist(T0, AX[k].a)); axis(T1, ...AX[k].a, -a * .65); qmul(R, xa * 4, R, L.ar * 4, T1, 0); conj(T0, R, L.fa * 4); qmul(T0, 0, T0, 0, R, L.ha * 4); a = wrap(twist(T0, AX[k].f)); axis(T1, ...AX[k].f, a * .62); qmul(R, xf * 4, R, L.fa * 4, T1, 0); for (let j = 0; j < 3; j++) P[xa * 3 + j] = P[L.ar * 3 + j], P[xf * 3 + j] = P[L.fa * 3 + j]; }
    const U_ = uB.value; for (let i = 0; i < NB; i++) { const h = HH[i]; qrot(V0, 0, R, i * 4, h[0], h[1], h[2]); const x = P[i * 3] - V0[0], y = P[i * 3 + 1] - V0[1], z = P[i * 3 + 2] - V0[2], q0 = R[i * 4], q1 = R[i * 4 + 1], q2 = R[i * 4 + 2], q3 = R[i * 4 + 3]; U_[i * 2].set(q0, q1, q2, q3); U_[i * 2 + 1].set(.5 * (x * q3 + y * q2 - z * q1), .5 * (y * q3 - x * q2 + z * q0), .5 * (z * q3 + x * q1 - y * q0), .5 * (-x * q0 - y * q1 - z * q2)); } };
  const VC = D.J.vat.clips, vs = []; const cloth = (n, ph, w) => { if (w > .004) vs.push([n, ph, w]); };
  const flush = () => { vs.sort((a, b) => b[2] - a[2]); vs.length = Math.min(vs.length, 4); let s = 0; for (const q of vs) s += q[2]; for (let i = 0; i < 4; i++) { const q = vs[i]; vw.value[i] = q ? q[2] / s : 0; if (!q) continue; const [at, n] = VC[q[0]]; let f = 0, a = 0, e = 0; if (n > 1) { if (q[0][0] === 'j') { f = clamp(q[1], 0, 1) * (n - 1); a = Math.min(f | 0, n - 2); e = a + 1; f -= a; } else { f = (q[1] - Math.floor(q[1])) * n; a = f | 0; f -= a; a %= n; e = (a + 1) % n; } } vf.value[i].set(at + a, at + e, f, 0); } vs.length = 0; };
  const nz = x => Math.sin(x) * .6 + Math.sin(x * 1.73 + 1.3) * .4;
  const me = { group, who, onStep: null, head: () => head.clone(), get phase() { return p; } };
  me.set = o => {
    const dt = o.dt ?? 1 / 60; let state = dbg('rstate') || o.state || 'run', jt = dbg('rjump') != null ? +dbg('rjump') : (o.jump || 0), sp = Math.max(0, dbg('rspeed') != null ? +dbg('rspeed') : o.speed || 0); if (dbg('rjump') != null) state = 'jump';
    group.visible = true; group.position.set(o.x, o.y, o.z); group.rotation.y = o.yaw || 0; t += dt; const k = (r, a, b) => first ? b : a + (b - a) * (1 - Math.exp(-dt * r));
    // 상태가 바뀔 때
    if (state !== st || first) { if (state === 'jump') { const q = p - Math.floor(p); jk = q > .72 || q < .30 ? 'jump' : 'jumpR'; if (q >= .22 && q < .5) jk = 'jump'; } if (st === 'jump' && state !== 'jump') { p = jk === 'jump' ? .5 : 0; landV = -1.15; if (!first) step(jk === 'jump' ? 1 : 0, o, sp); } if (state === 'stumble') sT = 0; if (state === 'finish') fT = 0; st = state; }
    if (dbg('rst') != null) sT = +dbg('rst'); else sT += dt; fT += dt;
    v = k(7, v, state === 'idle' || state === 'finish' ? 0 : sp); turn = k(6, turn, clamp(+o.turn || 0, -1, 1)); lean = k(5, lean, clamp(+o.lean || 0, -.3, .3)); tired = k(2.5, tired, +(o.tired || 0) ? 1 : dbg('rtired') ? 1 : 0); hurt = k(12, hurt, clamp(+o.hurt || 0, 0, 1));
    const air = state === 'jump'; cur.jump = air ? (first || dbg('rjump') != null ? 1 : Math.min(1, cur.jump + dt / .09)) : Math.max(0, cur.jump - dt / .13); cur.finish = clamp(cur.finish + (state === 'finish' ? dt / .9 : -dt / .5), 0, 1); if (first && state === 'finish') cur.finish = 1; const fin = smooth(0, 1, cur.finish), J = smooth(0, 1, cur.jump);
    // 걸음 위상. 발이 닿는 순간을 알린다
    const vv = Math.max(v, .35), cad = cadence(vv) * D.J.cad, still = 1 - smooth(.15, .75, v); if (!air && dt > 0) { const p0 = p; p += dt * cad * (v < .12 ? 0 : 1); if (dbg('rphase') != null) p = +dbg('rphase'); else { const q0 = Math.floor(p0 * 2), q1 = Math.floor(p * 2); if (q1 > q0 && still < .8) step(q1 % 2 ? 1 : 0, o, sp); } if (p >= 1) p -= Math.floor(p); }
    // 속도에 맞는 동작 두 개를 섞는다
    R.fill(0); root.fill(0); const g = (1 - fin) * (1 - J), W = [['walk', 1.45], ['jog', 2.3], ['run', 4.8], ['fast', 7.6]]; let i = 0; while (i < 2 && v > W[i + 1][1]) i++; let m = smooth(W[i][1], W[i + 1][1], v); const mv = 1 - still, c0 = C[W[i][0]], c1 = C[W[i + 1][0]], c = clamp(lerp(c0.lc, c1.lc, m) / vv * cad, .12, .62), ps = c => warp(p, cs, c.c1), cs = v < 1.6 ? Math.min(c, .60) : c;
    const f0 = g * mv * (1 - m), f1 = g * mv * m, f2 = g * still; const a0 = ps(c0), a1 = ps(c1); if (f0 > .003) add(c0, a0, f0); if (f1 > .003) add(c1, a1, f1); if (f2 > .003) add(C.idle, 0, f2); if (fin > .003) add(C.rest, 0, fin); if (J * (1 - fin) > .003) add(C[jk], jt, J * (1 - fin)); norm4();
    cloth(c0.n === 'jog' ? 'run' : c0.n, a0, f0); cloth(c1.n === 'jog' ? 'run' : c1.n, a1, f1); cloth('idle', 0, f2); cloth('rest', 0, fin); cloth(jk, jt, J * (1 - fin)); flush();
    // ---- 덧붙이는 움직임: 숨, 기울기, 지침, 휘청거림
    const br = t * 2 * Math.PI * (fin > .3 ? .62 : lerp(.28, .85, clamp(v / 5, 0, 1)) + tired * .15), bs = Math.sin(br), bi_ = (fin * 2.4 + still * (1 - fin) * (.55 + tired) + .35 * (1 - still)) * G2; bend(b.LowerBack, 1, 0, 0, fin * bs * .8 * G2); bend(b.Spine1, 1, 0, 0, -bs * bi_ - bi_ * .4); bend(b.Neck, 1, 0, 0, bs * bi_ * .7); for (let k = 0; k < 2; k++) bend(LG[k].sh, 0, 0, 1, (k ? -1 : 1) * bs * bi_ * .8);
    const ix = still * (1 - fin); if (ix > .01) { root[0] += ix * .014 * nz(t * .42 + seed); root[2] += ix * .006 * nz(t * .31 + 4); bend(b.Neck1, 0, 1, 0, ix * .16 * nz(t * .23 + 2)); bend(b.Head, 1, 0, 0, ix * .04 * nz(t * .37)); bend(b.Spine, 0, 1, 0, ix * .03 * nz(t * .3 + 7)); }
    const go = mv * (1 - fin); bend(b.Spine, 1, 0, 0, go * (clamp(lean, -.12, .25) * .55 + tired * 5 * G2)); bend(b.LowerBack, 1, 0, 0, go * (clamp(lean, -.12, .25) * .35 + tired * 3 * G2)); bend(b.Neck, 1, 0, 0, go * tired * 6 * G2 * (1 + .5 * bs)); bend(b.Head, 0, 0, 1, go * tired * 3 * G2 * Math.sin(p * 2 * Math.PI)); if (turn * go) { bend(b.LowerBack, 0, 0, 1, turn * go * 5 * G2); bend(b.Spine1, 0, 1, 0, -turn * go * 5 * G2); bend(b.Head, 0, 0, 1, -turn * go * 3 * G2); }
    // 사람마다 다른 버릇
    if (go > .01) { const a = Math.cos(2 * Math.PI * (p - .17)) * go; if (mv_.sway) { const s = mv_.sway * a * G2; bend(b.Hips, 0, 0, 1, s); bend(b.LowerBack, 0, 0, 1, -s * 1.15); bend(LG[0].up, 0, 0, 1, -s); bend(LG[1].up, 0, 0, 1, -s); } if (mv_.twist) bend(b.Spine1, 0, 1, 0, mv_.twist * a * G2); if (mv_.lean) bend(b.LowerBack, 1, 0, 0, mv_.lean * go * G2); if (mv_.chin) bend(b.Head, 1, 0, 0, -mv_.chin * go * G2); }
    if (tired * go > .01) for (let k = 0; k < 2; k++) bend(LG[k].fa, 1, 0, 0, tired * go * 12 * G2);
    // 휘청: 걸려서 앞으로 쏠렸다가 팔을 벌려 균형을 잡는다
    if (sT < 1.3 && (st === 'stumble' || st === 'run')) { const e = smooth(0, .16, sT) * (1 - smooth(.45, 1.2, sT)), w = Math.sin(sT * 9) * (1 - smooth(.3, 1.2, sT)); bend(b.LowerBack, 1, 0, 0, e * 17 * G2); bend(b.Spine, 1, 0, 0, e * 11 * G2); bend(b.Spine1, 0, 1, 0, w * 9 * G2); bend(b.LowerBack, 0, 0, 1, w * 6 * G2); bend(b.Neck, 1, 0, 0, -e * 12 * G2); bend(b.Head, 1, 0, 0, -e * 6 * G2); for (let k = 0; k < 2; k++) { const s = k ? -1 : 1; bend(LG[k].ar, 0, 0, 1, s * e * (40 + (k ? 14 : 0)) * G2); bend(LG[k].ar, 1, 0, 0, -e * (18 + 20 * w * s) * G2); bend(LG[k].fa, 1, 0, 0, e * 14 * G2); } root[1] -= e * .035; }
    // 내려앉기: 착지하며 무릎이 접혔다가 펴진다
    { const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { landV += (-land * 210 - landV * 21) * h; land += landV * h; } land = clamp(land, -.12, .05); }
    fk(); const w0 = root[1]; root[1] += land * (1 - J);
    // ---- 발과 땅: 딛는 발은 신발 바닥이 땅에 닿고, 비탈이면 발목도 기운다
    if (land) fk(); const by = air ? 0 : 1, ph = p - Math.floor(p), cy = Math.cos(group.rotation.y), sy = Math.sin(group.rotation.y), N = me.n ??= new T.Vector3(); let dip = 0; const tg = [];
    for (let f = 0; f < 2; f++) { const L = LG[f], q = (ph + f * .5) % 1, on = Math.max(smooth(-.05, .0, q) * (1 - smooth(cs * .86, cs * 1.10, q)), smooth(.95, 1, q)), w = by * Math.max(still, fin, on * mv) * (1 - J), h = sole(f, V1), fx = P[L.ft * 3], fz = P[L.ft * 3 + 2], wx = o.x + V1[0] * cy + V1[2] * sy, wz = o.z - V1[0] * sy + V1[2] * cy, near = by * (1 - smooth(.04, .30, h)) * (1 - J), gy = F && near > .01 ? clamp(F.height(wx, wz) - o.y, -.25, .25) : 0; const up = gy * near - h * w; tg.push([L, fx, P[L.ft * 3 + 1] + up, fz, w, near, wx, wz]); if (w > .3 && up < dip) dip = up; }
    // 내리막 발이 닿지 않으면 골반을 조금 낮춘다
    py = k(14, py, dip); root[1] += py * .7; if (Math.abs(py) > 1e-4) fk();
    for (const [L, x, y, z, w, near, wx, wz] of tg) { ik(L, x, y, z); if (F && near > .02) { F.normal(wx, wz, N, .18); const nx = N.x * cy - N.z * sy, nz_ = N.x * sy + N.z * cy; from(T1, 0, 1, 0, lerp(0, nx, near), 1, lerp(0, nz_, near)); qmul(R, L.ft * 4, T1, 0, R, L.ft * 4); qmul(R, L.to * 4, T1, 0, R, L.to * 4); } }
    fk(); tail(dt, v, o.y); send();
    qrot(V0, 0, R, b.Head * 4, 0, .10, .02); wv.set(P[b.Head * 3] + V0[0], P[b.Head * 3 + 1] + V0[1], P[b.Head * 3 + 2] + V0[2]); head.set(o.x + wv.x * cy + wv.z * sy, o.y + wv.y, o.z - wv.x * sy + wv.z * cy); first = false; };
  const step = (f, o, sp) => { if (!me.onStep) return; const s = f ? -1 : 1, y = o.yaw || 0, x = o.x + Math.cos(y) * .07 * s + Math.sin(y) * .25, z = o.z - Math.sin(y) * .07 * s + Math.cos(y) * .25; me.onStep(f, x, F ? F.height(x, z) : o.y, z, sp); };
  me.update = () => { };
  // 다 쓴 사람 치우기: 그림자 목록과 재질을 지우고, 모양은 아무도 안 쓸 때 그래픽 메모리에서 내린다
  me.dispose = () => { if (me.gone) return; me.gone = true; group.removeFromParent(); for (const c of SHADE.children.filter(c => MS.includes(c.userData.of))) SHADE.remove(c); for (const m of MS) { m.material.userData.depth?.dispose(); m.material.dispose(); } give(who); };
  return me;
}
