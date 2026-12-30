// 바다: 바람이 만드는 파도를 크기별로 나눠 계산하고(푸리에 변환, GPU), 물가에서는 바위에 부서지는 흰 파도를 얹는다
import { T, U, Q, mat, clamp, breath, smooth, rng, D3D, pattern } from './core.js';
import { TILE } from './clouds.js';
import { ST } from './stages.js';
import { FullScreenQuad } from '../vendor/postprocessing/Pass.js';
const HF = T.HalfFloatType, v = x => ({ value: x }), lo = Q.lo;
const VS = 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', HEAD = 'precision highp float;precision highp int;precision highp sampler2D;in vec2 u;\n';
const quad = (fs, un = {}) => new FullScreenQuad(new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: un, vertexShader: VS, fragmentShader: HEAD + fs, depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending }));
// ---- 파도 계산 ----
// 한 장으로는 큰 너울과 잔물결을 함께 담을 수 없어 크기가 다른 무늬 석 장(휴대폰 두 장)을 겹친다. 크기가 서로 나누어떨어지지 않아 되풀이가 눈에 띄지 않는다
const N = lo ? 128 : 256, LS = lo ? [233, 23.7] : [617, 97, 15.3], C = LS.length, CUT = lo ? [0, 1.15, 1e9] : [0, .55, 3.1, 1e9];
const WIND = 8.2, FETCH = 34e3, CHOP = 1.12, G = 9.81;
function spectrum() {
  const r = rng(20), gs = () => { const a = Math.sqrt(-2 * Math.log(1 - r())), b = 6.2831853 * r(); return [a * Math.cos(b), a * Math.sin(b)]; };
  const wx = U.uWind.value.x, wz = U.uWind.value.y, wa = Math.atan2(wz, wx), wp = 22 * Math.cbrt(G * G / (WIND * FETCH)), al = .076 * (WIND * WIND / (FETCH * G)) ** .22, d = new Float32Array(C * N * N * 4), h = new Float32Array(N * N * 2);
  // 파도가 퍼지는 방향: 긴 파도는 바람을 따라 모이고 잔물결은 사방으로 흩어진다
  const nor = s => { let q = 0; for (let i = 0; i < 64; i++) q += Math.cos((i + .5) / 64 * Math.PI - Math.PI / 2) ** 0 * Math.abs(Math.cos(((i + .5) / 64 * 2 - 1) * Math.PI / 2)) ** (2 * s) * Math.PI / 32; return 1 / q; }, SP = Array.from({ length: 40 }, (_, i) => nor(.5 + i * .5));
  const psi = (kx, kz) => { const k = Math.hypot(kx, kz); if (k < 1e-6) return 0; const w = Math.sqrt(G * k), a = Math.atan2(kz, kx), dw = G / (2 * w); const sg = w < wp ? .07 : .09, ga = 3.3 ** Math.exp(-((w - wp) ** 2) / (2 * sg * sg * wp * wp)); let S = al * G * G / w ** 5 * Math.exp(-1.25 * (wp / w) ** 4) * ga; const s = clamp(w < wp ? 9 * (w / wp) ** 5 : 9 * (w / wp) ** -1.7, 1.1, 19), i = Math.round((s - .5) * 2), D = SP[i] * Math.abs(Math.cos((a - wa) / 2)) ** (2 * (.5 + i * .5));
    // 먼바다에서 밀려오는 낮고 긴 너울(남동쪽에서)
    const ws = .82, b = a - (wa + .62), sw = .012 * Math.exp(-((w - ws) ** 2) / (2 * .06 * .06)) * Math.exp(-(Math.atan2(Math.sin(b), Math.cos(b)) ** 2) / .06) * 2.2; return (S * D + sw) * dw / k; };
  for (let c = 0; c < C; c++) {
    const dk = 6.2831853 / LS[c]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const kx = (i < N / 2 ? i : i - N) * dk, kz = (j < N / 2 ? j : j - N) * dk, k = Math.hypot(kx, kz), g = gs(), a = k >= CUT[c] && k < CUT[c + 1] && i !== N / 2 && j !== N / 2 ? .5 * Math.sqrt(psi(kx, kz)) * dk : 0, o = (j * N + i) * 2; h[o] = g[0] * a; h[o + 1] = g[1] * a; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 2, m = (((N - j) % N) * N + (N - i) % N) * 2, q = (j * C * N + c * N + i) * 4; d[q] = h[o]; d[q + 1] = h[o + 1]; d[q + 2] = h[m]; d[q + 3] = -h[m + 1]; }
  }
  const t = new T.DataTexture(d, C * N, N, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t;
}
class Waves {
  constructor(R) {
    this.R = R; const type = true || !R.extensions.has('EXT_color_buffer_float') ? HF : T.FloatType, near = { type, count: 2, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter };
    this.a = new T.WebGLRenderTarget(C * N, N, near); this.b = new T.WebGLRenderTarget(C * N, N, near); this.u = { h: v(spectrum()), a: v(null), b: v(null), S: v(0), ax: v(0), t: v(0), c: v(0), dt: v(0), old: v(null) };
    const D = `const int N=${N};const float TAU=6.28318530718;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;vec2 cis(float a){return vec2(cos(a),sin(a));}vec2 cm(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}\n`;
    this.qs = quad(`${D}uniform sampler2D h;uniform float t;const float L[${C}]=float[${C}](${LS.map(x => x.toFixed(2)).join(',')});void main(){ivec2 p=ivec2(gl_FragCoord.xy);int c=p.x/N;ivec2 n=ivec2(p.x%N,p.y);vec2 k=vec2(n.x<N/2?n.x:n.x-N,n.y<N/2?n.y:n.y-N)*TAU/L[c];float kl=max(length(k),1e-5),w=sqrt(9.81*kl*(1.+kl*kl*7.4e-5));vec4 z=texelFetch(h,p,0);vec2 e=cis(-mod(w*t,TAU)),H=cm(z.xy,e)+cm(z.zw,vec2(e.x,-e.y)),I=vec2(-H.y,H.x);
vec2 dx=I*k.x/kl,dz=I*k.y/kl,xx=-H*k.x*k.x/kl,zz=-H*k.y*k.y/kl,xz=-H*k.x*k.y/kl,sx=I*k.x,sz=I*k.y;o0=vec4(dx+vec2(-dz.y,dz.x),H+vec2(-xz.y,xz.x));o1=vec4(sx+vec2(-sz.y,sz.x),xx+vec2(-zz.y,zz.x));}`, this.u);
    const fft = r4 => quad(`${D}uniform sampler2D a,b;uniform int S,ax;int off;ivec2 P;void tap(int i,vec2 w,inout vec4 r,inout vec4 s){ivec2 q=ax==0?ivec2(off+i,P.y):ivec2(P.x,i);vec4 x=texelFetch(a,q,0),y=texelFetch(b,q,0);r+=vec4(cm(x.xy,w),cm(x.zw,w));s+=vec4(cm(y.xy,w),cm(y.zw,w));}
void main(){P=ivec2(gl_FragCoord.xy);off=P.x/N*N;int x=ax==0?P.x-off:P.y,H=S/2,e=(x/S)*H+x%H,o=e+N/2;vec2 w=cis(TAU*float(x%S)/float(S));o0=o1=vec4(0.);
${r4 ? 'int K=H/2,ee=(e/H)*K+e%K,oo=(o/H)*K+o%K;tap(ee,vec2(1,0),o0,o1);tap(ee+N/2,cis(TAU*float(e%H)/float(H)),o0,o1);tap(oo,w,o0,o1);tap(oo+N/2,cm(w,cis(TAU*float(o%H)/float(H))),o0,o1);' : 'tap(e,vec2(1,0),o0,o1);tap(o,w,o0,o1);'}}`, this.u);
    this.q4 = fft(true); this.q2 = fft(false);
    // 모아서 쓰기 좋게: 밀린 거리 xyz / 기울기 xz + 기울기 제곱(멀리서 뭉개질 때 거칠기로 바뀐다) + 흰 물마루
    this.qo = quad(`${D}uniform sampler2D a,b,old;uniform int c;uniform float dt;void main(){ivec2 p=ivec2(gl_FragCoord.xy),q=p+ivec2(c*N,0);const float K=${CHOP.toFixed(2)};vec4 x=texelFetch(a,q,0),y=texelFetch(b,q,0);float A=1.+K*y.z,B=1.+K*y.w,J=A*B-K*K*x.w*x.w;vec2 s=vec2(y.x/max(A,.25),y.y/max(B,.25));s=clamp(s,-1.6,1.6);float f=texelFetch(old,p,0).a*exp(-dt*${lo ? '.7' : 'float(c==0?.35:.75)'});f=max(f,smoothstep(.62,.18,J));o0=vec4(K*x.x,x.z,K*x.y,f);o1=vec4(s,dot(s,s)*.5,f);}`, this.u);
    const mk = c => { const t = new T.WebGLRenderTarget(N, N, { type: HF, count: 2, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true }); t.textures.forEach(x => { x.anisotropy = c === 1 && !lo ? 2 : 1; }); return t; };
    this.m = LS.map((_, c) => [mk(c), mk(c)]); this.f = 0;
    this.st = []; for (let s = 1; s < N;) { const r4 = s > 1 || Math.log2(N) % 2 === 0; s *= r4 ? 4 : 2; this.st.push([s, r4]); }
  }
  // 가로 계산과 세로 계산을 두 화면에 나눠 한다: 물결은 초에 30번 바뀌고 화면마다 드는 시간은 절반이 된다
  step(t, dt, all) { this.dt = (this.dt || 0) + dt; if (all || !this.half) this.one(t, 0); if (all || this.half) this.one(t, 1); this.half = all ? false : !this.half; }
  one(t, ax) {
    const { R, u } = this, old = R.getRenderTarget(); let [x, y] = ax ? this.xy : [this.a, this.b]; if (!ax) { u.t.value = t; R.setRenderTarget(x); this.qs.render(R); }
    for (const [s, r4] of this.st) { u.a.value = x.textures[0]; u.b.value = x.textures[1]; u.S.value = s; u.ax.value = ax; R.setRenderTarget(y); (r4 ? this.q4 : this.q2).render(R);[x, y] = [y, x]; }
    this.xy = [x, y]; if (ax) { u.dt.value = this.dt; this.dt = 0; u.a.value = x.textures[0]; u.b.value = x.textures[1]; const f = this.f ^= 1; this.m.forEach((m, c) => { u.c.value = c; u.old.value = m[f ^ 1].textures[0]; R.setRenderTarget(m[f]); this.qo.render(R); }); u.old.value = null; } R.setRenderTarget(old);
  }
  tex(c, i) { return this.m[c][this.f].textures[i]; }
}
// ---- 물가 지도 ----
// 지형 높이에서 물가까지의 정확한 거리, 파도 줄이 따라갈 부드러운 거리, 큰 파도를 맞는 정도를 구한다. R 거리(물 +) G 부드러운 거리 B 드러난 정도 A 높이
function edt(f, w, h) { // 제곱 거리 변환(f 에는 시작값의 제곱)
  const n = Math.max(w, h), d = new Float64Array(n), z = new Float64Array(n + 1), p = new Int32Array(n), g = new Float64Array(n);
  const run = m => { let k = 0; p[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < m; q++) { let s; do { const r = p[k]; s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; p[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < m; q++) { while (z[k + 1] < q) k++; d[q] = (q - p[k]) ** 2 + g[p[k]]; } };
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) g[y] = f[y * w + x]; run(h); for (let y = 0; y < h; y++) f[y * w + x] = d[y]; } for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) g[x] = f[y * w + x]; run(w); for (let x = 0; x < w; x++) f[y * w + x] = d[x]; }
}
function blur(a, w, h, r, n = 3) { const b = new Float32Array(a.length), k = 1 / (2 * r + 1), at = (i, m) => i < 0 ? 0 : i >= m ? m - 1 : i; for (; n--;) { for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let i = -r; i <= r; i++) s += a[o + at(i, w)]; for (let x = 0; x < w; x++) { b[o + x] = s * k; s += a[o + at(x + r + 1, w)] - a[o + at(x - r, w)]; } } for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += b[at(i, h) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s * k; s += b[at(y + r + 1, h) * w + x] - b[at(y - r, h) * w + x]; } } } return a; }
const IN = 160, IC = ST.id === 2 ? 9.4 : 3; // 형제섬 둘레: 160칸, 3m (성산일출봉은 훨씬 커서 9.4m)
async function shoreMap(F) {
  const mc = F.J.mc * (lo ? 2 : 1), w = Math.floor(F.J.mw * F.J.mc / mc), h = Math.floor(F.J.mh * F.J.mc / mc), n = w * h, H = new Float32Array(n), D = new Float32Array(n), W = new Float32Array(n);
  for (let j = 0, k = 0; j < h; j++, j % 8 || await breath()) for (let i = 0; i < w; i++, k++) { const x = F.x0 + i * mc, z = F.z0 + j * mc; H[k] = F.height(x, z); W[k] = H[k] < 0 ? 1 : 0; }
  const seed = (H, w, h, c) => { const D = new Float32Array(w * h).fill(1e12); for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { const k = j * w + i, a = H[k]; if (a * H[k + 1] > 0 && a * H[k - 1] > 0 && a * H[k + w] > 0 && a * H[k - w] > 0) continue; const g = Math.hypot(H[k + 1] - H[k - 1], H[k + w] - H[k - w]) / 2; D[k] = Math.min(1, Math.abs(a) / Math.max(g, 1e-3)) ** 2; } edt(D, w, h); for (let k = 0; k < D.length; k++) D[k] = Math.min(200, Math.sqrt(D[k]) * c) * (H[k] < 0 ? 1 : -1); return D; };
  await breath(); D.set(seed(H, w, h, mc)); await breath(); const S = new Float32Array(n); for (let k = 0; k < n; k++) S[k] = clamp(D[k], -14, 90); await breath(); blur(S, w, h, Math.round(4 / mc)); await breath(); blur(W, w, h, Math.round(8 / mc));
  const th = h + IN, A = new Uint16Array(w * th * 4), hf = T.DataUtils.toHalfFloat, ex = Math.round(18 / mc), ez = Math.round(13 / mc);
  for (let j = 0, k = 0; j < h; j++, j % 8 || await breath()) for (let i = 0; i < w; i++, k++) { const d = D[k], s = S[k] + (d - S[k]) * smooth(7, 1, d), q = Math.min(h - 1, j + ez) * w + Math.min(w - 1, i + ex), e = clamp(.22 + 1.0 * smooth(.45, .95, W[q]), 0, 1), o = k * 4; A[o] = hf(d); A[o + 1] = hf(s); A[o + 2] = hf(e); A[o + 3] = hf(H[k]); }
  for (let k = n; k < w * th; k++) { const o = k * 4; A[o] = A[o + 1] = hf(90); A[o + 2] = hf(1); A[o + 3] = hf(-20); }
  const t = new T.DataTexture(A, w, th, T.RGBAFormat, HF); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true;
  const at = (a, x, z) => a[clamp(Math.round((z - F.z0) / mc), 0, h - 1) * w + clamp(Math.round((x - F.x0) / mc), 0, w - 1)];
  return { t, A, w, h, th, mc, D, S, W, seed, sd: (x, z) => at(D, x, z), sm: (x, z) => at(S, x, z) };
}
// 형제섬이 그려진 뒤 그 그물에서 물과 닿는 둘레를 찾아 같은 지도 끝에 붙인다(섬 모양이 바뀌어도 저절로 맞는다)
function isleMap(M, mesh, u) {
  const p = mesh.geometry.attributes.position, m = mesh.matrixWorld, q = new T.Vector3(), H = new Float32Array(IN * IN).fill(-20), b = new T.Box3().setFromBufferAttribute(p).applyMatrix4(m), x0 = (b.min.x + b.max.x) / 2 - IN * IC / 2, z0 = (b.min.z + b.max.z) / 2 - IN * IC / 2;
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(m); if (q.y < .15) continue; const a = Math.floor((q.x - x0) / IC), c = Math.floor((q.z - z0) / IC); if (a > 0 && c > 0 && a < IN - 1 && c < IN - 1) H[c * IN + a] = Math.max(H[c * IN + a], q.y); }
  const D = M.seed(H, IN, IN, IC), S = blur(D.slice(), IN, IN, 2), hf = T.DataUtils.toHalfFloat; for (let j = 0; j < IN; j++) for (let i = 0; i < IN; i++) { const k = j * IN + i, o = ((M.h + j) * M.w + i) * 4; M.A[o] = hf(Math.min(D[k], 90)); M.A[o + 1] = hf(Math.min(S[k], 90)); M.A[o + 2] = hf(1); M.A[o + 3] = hf(H[k] > 0 ? H[k] : -Math.min(20, 1 + D[k] * .35)); }
  M.t.needsUpdate = true; u.value.set(x0, z0, IC, 1); return { b, D, x0, z0 };
}
// ---- 거품 무늬 ----
// 흰 물이 덮인 뒤 여기저기 구멍이 뚫리고 넓어지며 그물만 남는 과정을 그대로 그린다. R = 거품이 사라지는 순서(0 먼저 ~ 1 끝까지 남음), G = 잔방울, B = 큰 얼룩(바람결), A = 바람에 끌린 줄무늬
const FOAM = `${TILE}out vec4 o;
float hole(vec2 u,int n,float st,float sp,int s){vec2 p=u*float(n);ivec2 i=ivec2(floor(p));vec2 f=p-vec2(i);float d=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ivec2 q=ivec2(x,y);uint h=hsh(ivec3(wr(i+q,n),3),s);vec2 c=vec2(q)+vec2(hf(h),hf(pcg(h)))-f;float e=hf(pcg(h+5u)),r=hf(pcg(h+9u));d=min(d,st+e*sp+length(c)*mix(.5,1.05,r));}return d;}
void main(){vec2 w=vec2(fb2(u,6,5,11),fb2(u,6,5,31)),w2=vec2(fb2(u,24,4,51),fb2(u,24,4,71)),q=u+w*.050+w2*.012;
float a=hole(q,7,.02,.62,1),b=hole(q+w2*.006,15,.04,.60,2),c=hole(q+w2*.008,31,.08,.62,3),d=hole(q,66,.14,.75,4),h=min(min(a,b),min(c,d));h=smoothstep(.06,.80,h+fb2(u,40,4,91)*.08);
float bb=0.;{vec2 p=u*150.;ivec2 i=ivec2(floor(p));vec2 f=p-vec2(i);float m=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 k=ivec2(x,y);uint z=hsh(ivec3(wr(i+k,150),5),8);vec2 e=vec2(k)+vec2(hf(z),hf(pcg(z)))-f;m=min(m,length(e)/(.35+.65*hf(pcg(z+3u))));}bb=1.-smoothstep(.2,1.1,m);}
float g=clamp(.5+.9*fb2(u,3,6,131),0.,1.);vec2 k=vec2(u.x*2.,u.y);float st=0.;{float am=.5;int n=5;for(int i=0;i<5;i++){vec2 e=vec2(u.x*float(n*3),u.y*float(n))+w*float(n)*.35;ivec2 ii=ivec2(floor(e));vec2 f=e-vec2(ii),z=f*f*(3.-2.*f);float v[4];for(int j=0;j<4;j++){ivec2 oo=ii+ivec2(j&1,j>>1);oo=ivec2(((oo.x%(n*3))+n*3)%(n*3),((oo.y%n)+n)%n);v[j]=hf(hsh(ivec3(oo,9),200+i));}st+=am*mix(mix(v[0],v[1],z.x),mix(v[2],v[3],z.x),z.y);am*=.5;n*=2;}}
o=vec4(h,bb*.6+.4*clamp(.5+fb2(u,60,3,151),0.,1.),g,clamp((st-.48)*2.2+.5,0.,1.));}`;
export const SURF = { L: 23, T: 6.8 }; // 물가 파도 줄의 간격(m)과 때(초)
const COMMON = /* glsl */`uniform sampler2D uSh,uA0,uA1,uB1${lo ? '' : ',uB0,uC1'};uniform vec4 uSg,uIs;
// 물가 지도 읽기: 거리, 부드러운 거리, 드러난 정도, 높이
vec4 shr(vec2 q){vec2 s=vec2(textureSize(uSh,0)),p=(q-uSg.xy)/uSg.z;vec2 m=vec2(s.x,uSg.w)-1.,e=min(p,m-p);float k=min(e.x,e.y);vec4 far=vec4(90.,90.,1.,-20.);
 if(k>0.)return mix(far,textureLod(uSh,(p+.5)/s,0.),smoothstep(0.,14.,k));p=(q-uIs.xy)/uIs.z;e=min(p,${(IN - 1).toFixed(1)}-p);k=min(e.x,e.y);if(k>0.&&uIs.w>.5)return mix(far,textureLod(uSh,(p+vec2(0.,uSg.w)+.5)/s,0.),smoothstep(0.,8.,k));return far;}
float amp(float i){return .5+.5*sin(i*2.4+2.*sin(i*1.7));}
float sph(vec2 q){return .30*sin(q.y*.021+1.)+.22*sin(q.y*.057+q.x*.031)+.10*sin(q.y*.13-q.x*.11);}
float seg(vec2 q,float i){return .64+.36*sin(q.y*.10+i*1.9+2.*sin(q.y*.043+q.x*.05+i));}
// 물가 파도. g = 부드러운 물가 거리, e = 드러난 정도. x 물 높이(m), y 하얗게 부서지는 앞머리, z 앞머리가 지나간 뒤 남은 거품, w 지나간 뒤의 초
vec4 surf(float g,vec2 q,float e){float p=g/${SURF.L.toFixed(1)}+uT/${SURF.T.toFixed(1)}+sph(q),i=floor(p),f=p-i,m=f*${SURF.L.toFixed(1)},s=f*${SURF.T.toFixed(1)};
 float a=(.42+.58*amp(i))*seg(q,i)*e,b=(.42+.58*amp(i+1.))*seg(q,i+1.)*e,ba=5.+17.*a,bb=5.+17.*b,B=smoothstep(ba+3.,ba-3.,g),B2=smoothstep(bb+3.,bb-3.,g),n=(1.-f)*${SURF.L.toFixed(1)};
 float hg=smoothstep(-3.,9.,g)*smoothstep(34.,18.,g);float h=a*hg*mix(.80*exp(-m*m*.07),1.05*exp(-m*.34),B)+b*hg*mix(.80*exp(-n*n*.13),1.05*exp(-n*n*2.),B2);
 float t0=fract(uT/${SURF.T.toFixed(1)}+sph(q))*${SURF.T.toFixed(1)},r=floor(uT/${SURF.T.toFixed(1)}+sph(q)),u=(.42+.58*amp(r))*seg(q,r)*e;h+=u*.62*exp(-t0*.55)*(1.-exp(-t0*3.5))*exp(-max(g,0.)*.28);
 return vec4(h,a*B*exp(-s*.85)*smoothstep(-6.,0.,g)+b*B2*exp(-n*1.6),a*B,s);}
// 얕은 곳에서 잦아드는 파도: 크기별로 물 깊이 d 에 따라
vec3 calm(float d){d=max(d,0.);return vec3(clamp(d*.16,.06,1.),clamp(.12+d*.42,0.,1.),clamp(.30+d*1.3,0.,1.));}
`;
// 월정 바다(코스 3)만: 물가에서 먼바다까지의 거리로 색 띠를 짓는다. 하얀 모래 위 얕은 물 → 에메랄드 → 짙은 남색 수평선. uTw = 가까운 풍력발전기 [x, z, 크기, 있음]
const S3 = ST.id === 3, NT = lo ? 2 : 4; if (S3) U.uTw = v(Array.from({ length: NT }, () => new T.Vector4()));
export async function makeSea(F, stage) {
  const R = stage.R, W = new Waves(R), M = await shoreMap(F), rt0 = R.getRenderTarget();
  let foam; if (lo || D3D) { foam = { texture: await pattern('foam') }; foam.texture.anisotropy = 2; } else { foam = new T.WebGLRenderTarget(lo ? 512 : 1024, lo ? 512 : 1024, { depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true }); foam.texture.anisotropy = 2; R.setRenderTarget(foam); quad(FOAM).render(R); R.setRenderTarget(rt0); }
  const u = { uSh: v(M.t), uSg: v(new T.Vector4(F.x0, F.z0, M.mc, M.h)), uIs: v(new T.Vector4(0, 0, 1, 0)), uA0: v(null), uA1: v(null), uB1: v(null), uFo: v(foam.texture), uGr: v(new T.Vector4(0, 1, 3, 0)) }; if (!lo) Object.assign(u, { uB0: v(null), uC1: v(null) });
  // 카메라를 둘러싼 부채꼴 그물. 가까울수록 촘촘하고 수평선까지 닿는다
  const NA = lo ? 128 : 256, NR = lo ? 110 : 208, pos = new Float32Array((NA + 1) * (NR + 1) * 3), idx = new Uint32Array(NA * NR * 6); for (let j = 0, k = 0; j <= NR; j++) for (let i = 0; i <= NA; i++, k += 3) { pos[k] = i / NA * 2 - 1; pos[k + 2] = j / NR; } for (let j = 0, k = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; idx.set([a, a + 1, b, b, a + 1, b + 1], k); k += 6; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(new T.BufferAttribute(idx, 1));
  const m = mat({
    name: 'sea', side: T.DoubleSide, shadow: false, transparent: true, uniforms: u, vary: 'vec2 vQ;', vert: `${COMMON}uniform vec4 uGr;uniform sampler2D uFo;
void vert(inout vec3 P,inout vec3 N){float a=uGr.x+position.x*uGr.y,t=position.z,k=.9,r=t<k?uGr.z*pow(700./uGr.z,t/k):700.*pow(12.7,(t-k)/(1.-k)),sp=r*max(log(700./uGr.z)/(k*${NR}.),2.*uGr.y/${NA}.);
 vec2 q=uCam.xz+vec2(sin(a),-cos(a))*r;vQ=q;vec4 s=shr(q);vec3 c=calm(s.x>30.?20.:-hgt(q));vec3 d=textureLod(uA0,q/${LS[0].toFixed(2)},max(log2(sp*${(N / LS[0]).toFixed(4)}),0.)).xyz*c.x;d+=textureLod(${lo ? 'uA0' : 'uB0'},q/${LS[lo ? 0 : 1].toFixed(2)},max(log2(sp*${(N / LS[lo ? 0 : 1]).toFixed(4)}),0.)).xyz*c.y*${lo ? '0.' : '1.'};
 P=vec3(q.x+d.x,d.y,q.y+d.z);if(s.y<36.){float n=(textureLod(uFo,q/31.,1.).b-.5)*5.;vec4 S=surf(s.y+n,q,s.z);P.y+=(S.x+S.y*(textureLod(uFo,q/4.7+uT*.03,2.).b-.45)*1.1)*smoothstep(6.,2.,sp);}N=vec3(0,1,0);}`,
    frag: `${COMMON}uniform sampler2D uFo;${S3 ? `uniform vec4 uTw[${NT}];` : ''}
// 물에 비친 검은 바위와 형제섬: 비친 눈길이 땅에 걸리는지 높이 지도에서 몇 걸음 더듬는다. 물결이 거칠수록(sg) 흐리게 번진다
float mirror(vec2 q,vec3 r,float sg,float sd,float D){float l=max(length(r.xz),.05),o=0.;vec2 d=r.xz/l;float e=r.y/l,sp=.05+sg*.75;
 if(sd<75.&&D<600.){float t=1.6;for(int i=0;i<6;i++){float h=textureLod(uSh,((q+d*t-uSg.xy)/uSg.z+.5)/vec2(textureSize(uSh,0)),0.).w;o=max(o,smoothstep(-sp,sp,h/t-e)*step(.05,h));t*=1.9;}}
 if(uIs.w>.5){vec2 a=(uIs.xy+18.-q)/(d+1e-5),b=(uIs.xy+${(IN * IC - 18).toFixed(1)}-q)/(d+1e-5),n=min(a,b),f=max(a,b);float t0=max(max(n.x,n.y),4.),t1=min(f.x,f.y);if(t1>t0&&${'70.'}/t0>e*.35-sp){for(int i=0;i<9;i++){float t=mix(t0,t1,(float(i)+.5)/9.),h=textureLod(uSh,((q+d*t-uIs.xy)/uIs.z+vec2(0.,uSg.w)+.5)/vec2(textureSize(uSh,0)),1.).w;o=max(o,smoothstep(-sp,sp,h/t-e*.35)*step(.5,h));}}}
 return o*.85;}
vec4 frag(){vec3 V=uCam-vP;float D=length(V);V/=D;vec2 q=vQ;vec4 s=shr(q);float dep=s.x>9.?max(-s.w,.5):-hgt(q),sh=cloudSun(vP);if(D<330.&&s.x<70.)sh*=shadowQ(vP,vec3(0,1,0));
 if(clay())return vec4(vec3(.30,.285,.26)*(uSunC*max(uSun.y,0.)*sh/PI+ambient(vec3(0,1,0))),1.);
 // 바람 얼룩: 넓은 바다가 한 가지 무늬로 보이지 않게 한다
 float g1=texture(uFo,q/vec2(410.,690.)+.13).b,g2=texture(uFo,q.yx/1730.+uT*.0011).b,gust=clamp(.62+1.1*(g1-.5)+1.3*(g2-.5)+.2,.35,1.5);
 vec3 c=calm(dep);c.yz*=mix(.72,1.18,clamp(gust,0.,1.));
 vec4 A=texture(uA1,q/${LS[0].toFixed(2)},-1.);vec2 sl=A.xy*c.x;float var=max(A.z-.5*dot(A.xy,A.xy),0.)*c.x*c.x,w0=A.w,w1=0.;
 ${lo ? `A=texture(uB1,q/${LS[1].toFixed(2)},-.7);sl+=A.xy*c.z;var+=max(A.z-.5*dot(A.xy,A.xy),0.)*c.z*c.z;` : `A=texture(uB1,q/${LS[1].toFixed(2)},-.6);sl+=A.xy*c.y;var+=dot(max(A.zw-A.xy*A.xy,0.),vec2(.5))*c.y*c.y;A=texture(uC1,q/${LS[2].toFixed(2)},-.1);sl+=A.xy*c.z;var+=max(A.z-.5*dot(A.xy,A.xy),0.)*c.z*c.z;`}
 float nz=smoothstep(45.,10.,D);if(nz>0.){vec4 k=texture(${lo ? 'uB1' : 'uC1'},vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6)*${lo ? '.19' : '.273'}+uT*.02);sl+=k.xy*.42*c.z*nz;}
 vec4 S=vec4(0.);if(s.y<36.&&D<900.){vec2 e=vec2(1.6,0.);float n=(texture(uFo,q/31.).b-.5)*5.;S=surf(s.y+n,q,s.z);float h2=surf(s.y+n+.25,q,s.z).x;vec2 gr=vec2(shr(q+e).y-shr(q-e).y,shr(q+e.yx).y-shr(q-e.yx).y)/3.2;sl+=clamp((h2-S.x)*4.,-.9,.9)*gr;}
 var+=mix(.0032+.0045*gust,.0011,nz);float sg=sqrt(var);
 // 빗겨 볼수록 우리 쪽으로 기운 물결 면만 보인다: 그만큼 면을 세워 높은 하늘을 비추게 한다(먼바다가 하늘보다 짙은 까닭)
 vec2 Vh=V.xz/max(length(V.xz),1e-3);float tv=V.y/max(length(V.xz),1e-3);
 // 우리 눈에 등을 돌린 면은 앞 물결에 가려 보이지 않는다: 그 자리는 앞을 보는 면으로 되접는다
 {float tl=-dot(sl,Vh)+tv,t1=sqrt(tl*tl+.09*var+.0004);sl-=Vh*(t1-tl)*smoothstep(12.,70.,D);}vec3 N0=normalize(vec3(-sl.x,1.,-sl.y));float mt=var/(tv+.8*sg);vec3 N=normalize(vec3(-sl+Vh*mt,1.).xzy);float nv=dot(N,V);if(nv<.04)N=normalize(N+V*(.04-nv)*1.2);
 float cv=clamp(dot(N0,V),.0,1.);cv=max(cv,.35*sg);float F=.02+.98*pow(1.-cv,5.*exp(-2.69*sg))/(1.+22.7*sg*sqrt(sg));
 vec3 L=uSun,Rf=reflect(-V,N);Rf.y=abs(Rf.y)+.015;Rf=normalize(Rf);vec3 rc=sky(Rf);${lo ? '' : 'float oc=mirror(q,Rf,sg,s.x,D);rc*=mix(.4,1.,smoothstep(-1.5,3.5,s.x));rc=mix(rc,(uSunC*sh*.10+ambient(vec3(0.,.3,0.))*.55)*vec3(.075,.078,.066),oc);'}
 ${S3 ? `{vec2 rh=normalize(Rf.xz+1e-5);float re=Rf.y/max(length(Rf.xz),.05);for(int i=0;i<${NT};i++){vec4 w=uTw[i];vec2 o=w.xy-q;float l=dot(o,rh);if(l<4.||w.w<.5)continue;float y=l*re,e=abs(o.x*rh.y-o.y*rh.x),b=.4+l*sg*.35,wd=mix(3.4,1.7,clamp(y/80.,0.,1.))*w.z,k=smoothstep(wd+b,max(wd-b,0.)-.01,e)*min(1.,wd/b*1.3)*smoothstep(88.,78.,y);vec3 tc=mix(vec3(.62,.40,.08),vec3(.78,.80,.80),smoothstep(11.,16.,y))*(uSunC*sh*.16+ambient(vec3(0.,.3,0.))*.8);rc=mix(rc,tc,k*.85);}}` : ''}// 해가 비쳐 반짝이는 물비늘: 해를 비추는 기울기를 가진 물결이 화소 안에 얼마나 있는가
 vec3 H=normalize(V+L);vec2 dh=-H.xz/max(H.y,.05)-sl;float gl=exp(-.5*dot(dh,dh)/var)/(6.2832*var)/(4.*pow(max(H.y,.2),4.)*(V.y+.8*sg));float Fh=.02+.98*pow(1.-max(dot(V,H),0.),5.);vec3 sun=uSunC*sh,glint=sun*Fh*min(gl,160.)*.72;
 // 물속: 깊을수록 파랗게 잠기고, 얕으면 바닥이 청록으로 비친다
 vec3 am=ambient(vec3(0,1,0)),E=sun*max(L.y,0.)*.96+am*PI*.9;float iv=1./sqrt(1.-(1.-V.y*V.y)/1.78),il=1./sqrt(1.-(1.-L.y*L.y)/1.78),pth=max(dep*1.25+vP.y*.5+smoothstep(3.,30.,s.x)*8.,0.);${S3 ? `float od=s.x+26.*(g1-.5)+90.*(g2-.5)*smoothstep(20.,120.,s.x);if(D>150.||s.x>80.)od=max(od,q.x-${(F.x1 - 170).toFixed(1)}+.42*max(${F.z0.toFixed(1)}-q.y,0.)+110.*(g2-.5));float navy=smoothstep(110.,330.,od);pth=min(pth,.35+.030*max(od,0.)+.00006*od*od)+navy*14.;` : ''}vec3 Tw=exp(-vec3(.42,.092,.058)*pth*(iv+il)*.5*1.15);
 vec3 bot=vec3(0.);if(pth<18.){float bn=texture(uFo,q/23.).b,bf=texture(uFo,q/4.1).r,bg=texture(uFo,q.yx/1.7).b;bot=mix(${ST.id === 3 ? 'vec3(.045,.060,.050),vec3(.66,.60,.47)' : ST.id === 2 ? 'vec3(.030,.034,.018),vec3(.27,.245,.18)' : 'vec3(.022,.026,.019),vec3(.115,.120,.085)'},smoothstep(${ST.id === 3 ? '.22,.50' : '.42,.70'},bn*.7+bf*.25+bg*.18-.02))*mix(.75,1.2,bg)*smoothstep(18.,9.,pth);}
 vec3 body=E/PI*(${S3 ? 'mix(vec3(.0060,.1080,.1130)*mix(.72,1.12,smoothstep(.36,.60,g1*.6+g2*.4)),vec3(.0022,.0150,.0530),navy)' : 'vec3(.0044,.0285,.0690)'}*(1.-Tw)*mix(.8,1.15,gust*.8)+bot*Tw*.8);
 float cr=clamp(vP.y*.9+.15,0.,1.5);body+=sun*vec3(.002,.030,.034)*cr*cr*pow(max(dot(-V.xz,L.xz)/max(length(L.xz),.1),0.),2.)*(1.-Fh);
 // 거품: 양(cov)을 여러 까닭에서 모은 뒤, 사라지는 차례가 적힌 무늬로 깎아 그물처럼 뚫린 모양을 만든다
 float cov=0.,mist=0.;if(s.y<36.){float n1=texture(uFo,q/43.+uT*.002).b-.5,n2=texture(uFo,q/11.-uT*.004).b-.5,sd=s.x,nr=exp(-max(sd+n2*2.4,0.)*.75),life=exp(-S.w*.42);
  float st=texture(uFo,vec2(q.x*.9+q.y*.25,q.y)/vec2(19.,31.)+uT*vec2(.0021,.0009)).a,far=smoothstep(30.,6.,s.y+n1*14.);
  cov=S.y*1.35+S.z*life*(.40+1.5*n1+.5*n2)+(nr*(.30+1.1*n2+.45*S.z*life+.40*S.y)+far*(.10+.35*max(n1,-.2))+smoothstep(.50,.90,st)*far*.36)*s.z;cov*=smoothstep(36.,24.,s.y)*mix(1.,smoothstep(11.,1.,s.y)*mix(.12,.60,smoothstep(.40,.66,texture(uFo,q/97.+uT*.003).b)),smoothstep(450.,900.,D));mist=clamp(S.y*.6+S.z*life*.55+nr*.3*s.z+far*.12,0.,1.);}
 ${S3 ? `for(int i=0;i<${NT};i++){vec4 w=uTw[i];float r=length(q-w.xy)/max(w.z,.1);if(r<30.&&w.w>.5)cov+=smoothstep(17.,7.,r+7.*(texture(uFo,q/19.+uT*.006).b-.5))*(.16+.55*texture(uFo,q/11.-uT*.011).b);}` : ''}
 cov+=(${lo ? 'w0*.8' : 'w0*.45+w1*.8*smoothstep(-.1,.5,vP.y)'})*smoothstep(.55,1.1,gust)*c.x;
 float lod=log2(max(length(dFdx(q)),length(dFdy(q)))*160.+1.),foam=0.,rel=1.;vec3 Nf=normalize(vec3(-sl.x,${lo ? '1.7' : '1.1'},-sl.y));if(cov>.01){
  vec4 f1=texture(uFo,vec2(q.x,q.y*.72)/6.1+vec2(0.,uT*.004)),f2=texture(uFo,vec2(q.y*.8,-q.x)/2.05),f3=texture(uFo,(q.xy+q.yx*vec2(.4,-.4))/.74);float h=clamp(f1.r*.62+f2.r*.36+f3.r*.09-.05,0.,1.),x=h-1.+min(cov,1.1),wd=mix(.05,.42,smoothstep(2.,7.5,lod));
  float lace=smoothstep(-wd,wd+.03,x),th=smoothstep(0.,.5,x),veil=smoothstep(-.26,.06,x)*.24;foam=max(lace*mix(.62,1.,th),veil)*smoothstep(0.,.10,cov);foam=mix(foam,cov*.8,smoothstep(450.,900.,D));rel=mix(1.,.66+.36*th+.22*(f3.g-.5)+.16*(f2.r-.5),smoothstep(8.,4.,lod));
  // 거품 두께로 면을 울퉁불퉁하게: 해 쪽 바로 옆과 두께를 견주어 해를 받는 쪽은 밝게, 등진 쪽은 어둡게
  vec2 lq=q+normalize(L.xz)*.07;float hb=texture(uFo,vec2(lq.x,lq.y*.72)/6.1+vec2(0.,uT*.004)).r*.62+texture(uFo,vec2(lq.y*.8,-lq.x)/2.05).r*.36;rel*=1.+clamp((f1.r*.62+f2.r*.36-hb)*3.4,-.50,.34)*smoothstep(6.5,3.,lod)*(.35+.65*th);}
 body+=E/PI*vec3(.060,.185,.205)*mist*.62*(1.-.4*foam);
 float nl=dot(Nf,L);vec3 fa=ambient(Nf);fa=mix(vec3(dot(fa,vec3(.3,.55,.15))),fa,.55);vec3 fc=vec3(.70,.73,.745)*rel*(sun/PI*(max(nl,0.)*.86+.14*max(L.y,0.)+.12*pow(max(dot(-V,L),0.),3.))+fa*1.1);
 glint*=(1.-.8*mist)*(1.-foam);vec3 c0=mix(body*(1.-F)+rc*F,fc,foam)+glint;float a=1.-exp(-max(dep+vP.y*.6+.02,0.)*2.4);a=1.-(1.-a)*(1.-F)*(1.-foam)*(1.-mist*.6);
 // 물에 비쳐 보이는 바닥은 이미 그려진 바위를 쓴다: 얕을수록 투명하다
 return vec4(c0,a);}` });
  // ---- 물보라 ----
  // 파도 앞머리가 바위 끝에 닿는 때에 맞춰 튀어 오른다. 자리마다 물보라 하나를 돌려쓰고, 알갱이의 움직임은 그래픽카드가 계산한다
  const EM = [], frc = x => x - Math.floor(x), amp = i => .5 + .5 * Math.sin(i * 2.4 + 2 * Math.sin(i * 1.7)), sph = (x, z) => .30 * Math.sin(z * .021 + 1) + .22 * Math.sin(z * .057 + x * .031) + .10 * Math.sin(z * .13 - x * .11), seg = (x, z, i) => .64 + .36 * Math.sin(z * .10 + i * 1.9 + 2 * Math.sin(z * .043 + x * .05 + i));
  const put = (x, z, k) => { const e = 2, nx = M.sd(x + e, z) - M.sd(x - e, z), nz = M.sd(x, z + e) - M.sd(x, z - e), l = Math.hypot(nx, nz) || 1; EM.push({ x, z, y: .1, nx: nx / l, nz: nz / l, k, g: Math.max(M.sm(x, z), 0) }); };
  for (const s0 of ST.id === 1 ? [40, 84, 150, 240, 330, 430, 540, 660, 770, 880, 990, 1100, 1210] : ST.id === 2 ? [60, 130, 230, 310, 400, 860, 960, 1050, 1130, 1220, 1310, 1400, 1480] : ST.id === 3 ? [280, 350, 430, 510, 600, 690, 780, 860, 940, 1010, 1060, 1420, 1480] : [62, 98, 150, 252, 300, 436, 490, 600, 822, 870, 945, 1096, 1140]) { const c = []; for (let ds = -26; ds <= 26; ds += 4) { const p = F.path(s0 + ds); for (let d = 75; d > 8; d -= .5) { const x = p.x - p.tz * d, z = p.z + p.tx * d; if (F.height(x, z) > .1) { c.push([d, x, z]); break; } } } c.sort((a, b) => b[0] - a[0]); const t = []; for (const q of c) { if (t.length >= (lo ? 1 : 2)) break; if (t.every(r => Math.hypot(r[1] - q[1], r[2] - q[2]) > 7)) t.push(q); } t.forEach((q, i) => put(q[1], q[2], 1 - i * .16)); }
  const NE = EM.length, NP = lo ? 34 : 130, e0 = v(Array.from({ length: NE }, () => new T.Vector4(0, 0, 0, 99))), e1 = v(Array.from({ length: NE }, () => new T.Vector4())), sg = new T.InstancedBufferGeometry(), sr = new Float32Array(NE * NP * 4), rr = rng(5); for (let i = 0; i < NE * NP; i++) { sr[i * 4] = Math.floor(i / NP); sr[i * 4 + 1] = rr(); sr[i * 4 + 2] = rr(); sr[i * 4 + 3] = rr(); }
  sg.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); sg.setAttribute('normal', new T.BufferAttribute(new Float32Array(12), 3)); sg.setAttribute('ir', new T.InstancedBufferAttribute(sr, 4)); sg.setIndex([0, 1, 2, 0, 2, 3]); sg.instanceCount = NE * NP;
  const sm = mat({
    name: 'spray', shadow: false, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uFo: u.uFo, e0, e1 }, vary: 'vec2 vU;vec4 vK;', vert: `in vec4 ir;uniform vec4 e0[${NE}],e1[${NE}];
void vert(inout vec3 P,inout vec3 N){int i=int(ir.x+.5);vec4 a=e0[i],b=e1[i];float s=b.z,r1=ir.y,r2=ir.z,r3=ir.w,r4=fract(r1*17.3+r2*5.7),fine=step(.62,r4),side=(r3-.5)*2.,t=a.w-r1*.55-abs(side)*.28,life=mix(1.1,2.3,r2)*mix(.8,1.2,s)*mix(.85,1.5,fine);vU=position.xy;vK=vec4(0.);P=vec3(0.,-99.,0.);N=vec3(0,1,0);if(t<0.||t>life||s<.05)return;
 vec2 n=b.xy,tg=vec2(-n.y,n.x);vec3 p=vec3(a.x,a.y,a.z)+vec3(tg.x,0.,tg.y)*side*(1.6+3.4*s)+vec3(n.x,0.,n.y)*(r4-.3)*1.8;
 vec3 vel=vec3(0.,mix(3.5,14.5,pow(r2,1.35))*sqrt(s)*(1.-.40*side*side)*mix(1.,.8,fine),0.)+vec3(tg.x,0.,tg.y)*side*3.4*mix(.4,1.3,r1)+vec3(n.x,0.,n.y)*mix(-3.4,1.4,r4*1.6-.2);float k=mix(.8,2.2,fine);vec3 w=vec3(uWind.x,0.,uWind.y)*2.4*uWind.z,vt=w+vec3(0.,-9.8/k*.55,0.);
 float ex=exp(-k*t);p+=(vel-vt)*(1.-ex)/k+vt*t;vec3 cv=(vel-vt)*ex+vt;
 vec3 F=normalize(p-uCam),up=normalize(cv-F*dot(cv,F)+vec3(0.,1e-3,0.)),rt=cross(F,up);float z=mix(.30+.62*t,.55+1.25*t,fine)*mix(.8,1.25,s)*mix(.75,1.3,r1),st=1.+.10*length(cv)*(1.-fine*.5);P=p+(rt*position.x+up*position.y*st)*z;if(P.y<-.4)P.y=-.4;
 float f=t/life;vK=vec4(smoothstep(0.,.05,t)*pow(1.-f,mix(2.2,1.3,fine))*mix(1.,.40,fine)*smoothstep(.05,.3,s),f,r3*7.+float(i),fine);}`,
    frag: `uniform sampler2D uFo;vec4 frag(){float r=length(vU);if(vK.x<.004||r>1.)discard;vec2 q=vU*.085+vec2(vK.z*.37,vK.z*.61);vec4 a=texture(uFo,q),b=texture(uFo,q*2.7+.3);float h=a.r*.5+b.r*.5,k=1.-r*r,e=k*mix(1.25,.8,vK.y);float dr=texture(uFo,q*1.15+.7).g,cl=texture(uFo,q*.55+.2).b;float A=mix(smoothstep(.50,1.0,dr*.55+h*.42+e*.62-.27-.50*vK.y),k*k*.85*smoothstep(.25,.85,h*.55+cl*.6),vK.w)*k*vK.x;
 if(clay())return vec4(vec3(.8),A*.5);vec3 V=normalize(uCam-vP);float mu=max(dot(-V,uSun),0.);vec3 c=vec3(.93,.95,.97)*(uSunC*cloudSun(vP)/PI*(.55+1.3*pow(mu,5.))*(.75+.4*h)+ambient(vec3(0.,.6,0.))*1.05);return vec4(c,A);}` });
  const so = new T.Mesh(sg, sm); so.frustumCulled = false; so.renderOrder = 70;
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 60; const f = new T.Vector3(), group = new T.Group(); group.add(o, so); let isle = null, tries = 0;
  return {
    group,
    // 지금 물 높이(m): 물가에서 밀려 올라오는 만큼만(소리와 발밑 물기용)
    level(x, z) { const p = U.uT.value / SURF.T + sph(x, z), t = frc(p) * SURF.T, i = Math.floor(p); return (.42 + .58 * amp(i)) * seg(x, z, i) * .62 * Math.exp(-t * .55) * (1 - Math.exp(-t * 3.5)) * Math.exp(-Math.max(M.sm(x, z), 0) * .28); },
    update(cam, dt) {
      W.step(U.uT.value, dt, !W.xy); u.uA0.value = W.tex(0, 0); u.uA1.value = W.tex(0, 1); u.uB1.value = W.tex(1, 1); if (!lo) { u.uB0.value = W.tex(1, 0); u.uC1.value = W.tex(2, 1); }
      // 보이는 쪽만 덮는다: 화면 네 귀퉁이의 눈길에서 좌우 각도를 구한다
      cam.getWorldDirection(f); const yaw = Math.atan2(f.x, -f.z), tv = Math.tan(cam.fov * Math.PI / 360), th = tv * cam.aspect; let half = 0, down = false; for (const sy of [-1, 1]) { f.set(th, sy * tv, -1).applyQuaternion(cam.quaternion); let a = Math.atan2(f.x, -f.z) - yaw; a = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); half = Math.max(half, a); } f.set(0, -tv, -1).applyQuaternion(cam.quaternion).normalize(); const nad = f.y < -.75; if (nad) half = Math.PI; const pr = nad ? .7 : f.y < -.01 ? Math.max(cam.position.y - 1.2, .4) * Math.sqrt(1 - f.y * f.y) / -f.y : 30; u.uGr.value.set(yaw, Math.min(Math.PI, half * 1.08 + .06), clamp(pr * .8, .6, 60), 0);
    },
    pre(R, scene) {
      EM.forEach((E, i) => { const p = E.g / SURF.L + U.uT.value / SURF.T + sph(E.x, E.z), n = Math.floor(p), a = (.42 + .58 * amp(n)) * seg(E.x, E.z, n) * E.k; e0.value[i].set(E.x, E.y, E.z, frc(p) * SURF.T); e1.value[i].set(E.nx, E.nz, smooth(.26, .60, a), 0); });
      if (!isle && tries++ < 4000 && tries % 5 === 1) scene.traverse(x => { if (!isle && x.isMesh && x.material?.name === 'isle') isle = isleMap(M, x, u.uIs); }); },
  };
}
