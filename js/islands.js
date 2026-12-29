// 형제섬. 윤곽은 사용자가 준 사진 그대로(왼쪽 낮은 섬과 뾰족바위, 오른쪽 큰 바위), 그물은 tools/place/isle.cpp 가 미리 구워 둔다
import { T, U, Q, mat, bin, pack, smooth, lerp } from './core.js';
import { treeMat, quads } from './far.js';
// 구운 그물 읽기: 자리 u16(축별 차이), 방향 i8, 색 u8(하늘 보임, 파임, 덤, 덤), 번호 차이
export function readMesh(b) {
  const D = new DataView(b), nv = D.getUint32(0, true), ni = D.getUint32(4, true), lo = [8, 12, 16].map(i => D.getFloat32(i, true)), sc = [20, 24, 28].map(i => D.getFloat32(i, true)), B = new Uint8Array(b); let o = 32; const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), I = nv < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
  for (let a = 0; a < 3; a++) { let v = 0; for (let k = 0; k < nv; k++) { const z = B[o + k] << 8 | B[o + nv + k]; v = (v + ((z >> 1) ^ -(z & 1))) & 65535; P[k * 3 + a] = lo[a] + v * sc[a]; } o += nv * 2; }
  for (let a = 0; a < 3; a++, o += nv) for (let k = 0; k < nv; k++) N[k * 4 + a] = B[o + k] << 24 >> 24; for (let a = 0; a < 4; a++, o += nv) for (let k = 0; k < nv; k++) C[k * 4 + a] = B[o + k];
  let v = 0; for (let k = 0; k < ni; k++) { const z = B[o + k] | B[o + ni + k] << 8 | B[o + 2 * ni + k] << 16; v += (z >>> 1) ^ -(z & 1); I[k] = v; }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('col', new T.BufferAttribute(C, 4, true)); g.setIndex(new T.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
// 더 줄인 그물(tools/pack/far.cpp). 뒤에서 풀어 온다
export const farMesh = async url => { const { P, N, C, ix } = await pack(url, 'mesh'), g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('col', new T.BufferAttribute(C, 4, true)); g.setIndex(new T.BufferAttribute(ix, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };
// 섬과 산에만 쓰는 그림자 한 장: 해나 섬이 움직였을 때만 다시 그린다(무대의 그림자는 320m 까지만 닿는다)
export class SunMap {
  constructor(n, r, at) { this.n = n; this.r = r; this.at = at; const rt = this.rt = new T.WebGLRenderTarget(n, n), d = rt.depthTexture = new T.DepthTexture(n, n, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; this.c = new T.OrthographicCamera(-r, r, r, -r, 1, r * 4); this.S = new T.Scene(); this.S.matrixWorldAutoUpdate = false; this.L = new T.Vector3(); this.rot = 1e9; this.u = { uIS: { value: d }, uIM: { value: new T.Matrix4() } }; this.v = new T.Vector3(); this.B = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); }
  add(m) { const p = new T.Mesh(m.geometry, m.material.userData.depth); p.matrixAutoUpdate = p.matrixWorldAutoUpdate = false; p.matrixWorld = m.matrixWorld; p.frustumCulled = false; this.S.add(p); }
  // m0 = 섬의 자리 행렬. 그림자는 섬 안의 좌표로 찾아서, 섬이 아주 조금씩 돌아도 어긋나지 않는다
  draw(R, m0, rot, sun = U.uSun.value) { const L = sun; if (L.y < .01 || (this.L.distanceToSquared(L) < 1e-6 && Math.abs(rot - this.rot) < .012)) return; this.L.copy(L); this.rot = rot; const c = this.c, v = this.v.copy(this.at).applyMatrix4(m0); c.up.set(0, 1, 0); c.position.copy(v).addScaledVector(L, this.r * 2); c.lookAt(v); c.updateMatrixWorld(); const o = R.getRenderTarget(); R.setRenderTarget(this.rt); R.clear(); R.render(this.S, c); R.setRenderTarget(o); this.u.uIM.value.multiplyMatrices(this.B, c.projectionMatrix).multiply(c.matrixWorldInverse).multiply(m0); }
}
export const SUNMAP = 'uniform sampler2DShadow uIS;uniform mat4 uIM;float sunMap(vec3 p,vec3 n,float e,float b){vec3 c=(uIM*vec4(p+n*b,1.)).xyz;if(uSun.y<.01)return 0.;return sTap(uIS,c,e,ign(gl_FragCoord.xy)*6.28);}';
// 섬과 산을 비추는 해: 해가 저편 옆에 있을 때는 보는 이 쪽으로 조금 돌려, 바위벽이 통째로 그늘지지 않고 옆빛을 받게 한다(영화 조명). 정말 바로 뒤에 해가 오면 그대로 그늘 윤곽이 된다
export function sideLight(o, cam, x, z, A = 52) { const L = U.uSun.value, b = Math.atan2(cam.position.x - x, -(cam.position.z - z)), a = Math.atan2(L.x, -L.z), d = Math.atan2(Math.sin(a - b), Math.cos(a - b)), q = Math.abs(d) * 57.29578, w = q < A ? q : q < 158 ? A + (q - A) * .16 : lerp(A + (158 - A) * .16, 180, (q - 158) / 22), r = b + Math.sign(d) * w / 57.29578, h = Math.hypot(L.x, L.z); o.set(Math.sin(r) * h, L.y, -Math.cos(r) * h); }
export const relight = m => { m.fragmentShader = m.fragmentShader.replace('L=uSun,H=', 'L=uSunI,H=').replace('uniform vec4 uWind', 'uniform vec3 uSunI;uniform vec4 uWind'); return m; };
export async function makeIslands(F) {
  const g = new T.Group(), [geo, tb] = await Promise.all([farMesh(`assets/place/isle${Q.lo ? '_lo' : ''}.bin?v=9`), bin('assets/place/isle_tree.bin?v=6')]);
  // 자리: 사진처럼 또렷하게 보이도록 더 앞으로 당기고 키웠다. 달리는 동안 섬이 보는 쪽으로 천천히 함께 돌아(실제 시차의 일부만 남긴다) 왼쪽 낮은 섬, 오른쪽 큰 바위의 순서가 끝까지 지켜진다
  const isl = { x: 766, z: -1157, rot: F.isl.rot, k: 1.6 }, sm = new SunMap(Q.lo ? 1024 : 2048, 400, new T.Vector3(10, 15, 0));
  const IL = new T.Vector3(.5, .5, .5);
  const m = mat({
    name: 'isle', uniforms: { ...sm.u, uSunI: { value: IL } }, vary: 'vec3 vL;vec4 vC;vec3 vLN;', vert: 'in vec4 col;void vert(inout vec3 P,inout vec3 N){vL=position;vC=col;vLN=normal;}', frag: `${SUNMAP}
vec4 chip(vec3 q){vec3 i=floor(q-.5),bo=vec3(0),bc=vec3(0);float m=9.,m2=9.;for(int a=0;a<8;a++){vec3 g=i+vec3(a&1,(a>>1)&1,a>>2),o=q-g-.5-.7*(h33(g)-.5);float d=dot(o,o);if(d<m){m2=m;m=d;bo=o;bc=g;}else m2=min(m2,d);}return vec4(h33(bc+vec3(7,3,11))-.5,sqrt(m2)-sqrt(m));}
float rk(vec3 p,float f){vec3 q=p+vec3(vn3(p*.35),0.,vn3(p*.35+7.))*1.2;return vn3(q*vec3(1.1,.12,1.1))*.8+vn3(q*vec3(2.9,.5,2.9)+5.)*.5+f*vn3(q*vec3(7.,3.6,7.))*.34-.9*exp(-sq((2.*vn3(q*vec3(.42,.035,.42)+31.)-1.)/.08));}
vec4 frag(){vec3 N=normalize(vN),p=vL,n0=normalize(vLN);float px=length(fwidth(p)),f1=1.-smoothstep(.5,1.6,px),st=1.-abs(n0.y),big=smoothstep(72.,82.,p.x),pk=smoothstep(8.,16.,p.y-.0*p.x)*(1.-big);
 float a=vn3(p*vec3(.13,.06,.13)),b=vn3(p*vec3(.55,.30,.55)+7.),c=vn3(p*vec3(1.7,1.1,1.7)+3.),e=max(.25,px*.8),h0=rk(p,f1);
 vec3 gr3=vec3(rk(p+vec3(e,0,0),f1)-h0,rk(p+vec3(0,e,0),f1)-h0,rk(p+vec3(0,0,e),f1)-h0)/e;gr3-=n0*dot(gr3,n0);vec4 k1=chip(p*vec3(.62,.36,.62)+a*2.),k2=chip(p*vec3(1.7,1.1,1.7)+b*2.);float ck=mix(1.,smoothstep(.0,.16,k1.w)*mix(1.,smoothstep(0.,.2,k2.w),f1*.8),.8);vec3 ln=normalize(n0-gr3*.30*st+(k1.xyz*.62+k2.xyz*.42*f1)*mix(.55,1.,st));N=normalize(mat3(modelMatrixF)*ln);
 float wy=p.y+.13*p.x+3.*(a-.5),s1=vn(vec2(wy*.42,3.)),s2=vn(vec2(wy*1.6,9.)+a*2.);
 // 햇볕에 바랜 따뜻한 잿빛 벽, 골짜기는 짙고, 쇳물 든 누런 얼룩과 회색 이끼가 섞인다
 vec3 al=mix(vec3(.150,.128,.104),vec3(.520,.455,.360),clamp(.54+(h0-.75)*.70+(s1-.5)*.42+(s2-.5)*.22,0.,1.));al=mix(al,vec3(.330,.215,.120),smoothstep(.56,.80,vn3(p*vec3(.21,.05,.21)+17.))*.55);al=mix(al,vec3(.300,.300,.275),smoothstep(.60,.82,b)*.45);
 al*=mix(.22,1.10,smoothstep(.12,.62,vC.y))*mix(.55,1.,ck)*(1.+.42*k1.x+.30*k2.y*f1);
 float low=1.-smoothstep(5.5,13.+5.*big,p.y+(5.+7.*big)*(a-.5)+3.*(b-.5));al=mix(al,vec3(.062,.056,.050)*(.6+.9*c),low*mix(.75,.92,big)); // 발치는 검은 현무암
 float isle=(1.-big)*(1.-smoothstep(9.,14.,p.y));al=mix(al,mix(vec3(.055,.049,.043),vec3(.175,.150,.120),c*.6+b*.4),isle*.75);
 // 위쪽 풀과 관목
 float gr=smoothstep(.60,.80,n0.y+.30*(b-.5)+.10*(c-.5))*smoothstep(3.6,6.2,p.y+3.*(a-.5));gr=max(gr,smoothstep(.25,.62,n0.y+.35*(b-.5))*smoothstep(28.,42.,p.y)*big);gr=max(gr,smoothstep(.52,.66,vn3(p*vec3(.16,.22,.16)+40.))*smoothstep(.22,.5,n0.y+.4*(c-.5))*smoothstep(10.,18.,p.y)*.9);
 vec3 gc=mix(vec3(.130,.165,.036),vec3(.034,.066,.017),smoothstep(.38,.66,vn3(p*.33)+.25*(c-.5)))*(.62+.7*c);al=mix(al,gc,gr);N=normalize(mix(N,normalize(mat3(modelMatrixF)*(n0+vec3(b-.5,.2,c-.5)*.7)),gr*.6));
 // 물에 젖어 번들거리는 검은 아랫도리와 부서지는 흰 물결
 float y=p.y+1.5*(b-.5)+1.*(a-.5),wet=1.-smoothstep(1.4,3.2,y);al=mix(al,vec3(.016,.017,.017),wet);
 float w1=vn(p.xz*.085+uT*.09),lv=-.75+.9*w1*w1+.8*vn(p.xz*.32-uT*.35)+3.*smoothstep(.62,.84,vn(p.xz*.05+vec2(uT*.16,3.)))*vn(p.xz*.5+uT*.8),ff=smoothstep(.22,.85,px),fo=smoothstep(mix(.5,1.3,ff),mix(-.35,-1.0,ff),p.y-lv+1.3*(c-.5)*(1.-ff))*mix(smoothstep(.18,.55,c*.5+vn3(p*vec3(1.3,2.,1.3)-vec3(0,uT*.6,0))*.6),.35+.75*smoothstep(.30,.75,vn(p.xz*.11-uT*.05)),ff)*mix(1.,.72,ff);
 al=mix(al,vec3(.74,.79,.82)*mix(1.,.72,ff),fo);float ao=vC.x*mix(.5,1.,vC.y)*mix(.6,1.,ck),sh=sunMap(p,n0,.0011,.7);
 return vec4(lit(al,normalize(mix(N,vec3(0,1,0),fo*.6)),vP,mix(mix(.92,.38,wet),.8,fo),mix(ao,1.,fo),mix(sh,1.,fo*.12)*cloudSun(vP),gr*.35,.04),1.);}`.replaceAll('modelMatrixF', 'uMM') });
  m.uniforms.uMM = { value: null };relight(m); m.fragmentShader = m.fragmentShader.replace('uniform sampler2DShadow uIS;', 'uniform mat4 uMM;uniform sampler2DShadow uIS;');
  const o = new T.Mesh(geo, m); o.matrixAutoUpdate = false; o.frustumCulled = false; g.add(o); m.uniforms.uMM.value = o.matrixWorld; sm.add(o);
  // 섬 위 관목과 나무: 카메라를 보는 잎 그림
  const A = new Float32Array(tb), n = A.length / 4, ip = new Float32Array(A), ik = new Float32Array(n); for (let i = 0; i < n; i++) ik[i] = (i * 7919 % 17) < 1 ? i % 4 : 4 + i % 4;
  const tg = quads(ip, ik), tm = await treeMat({ iso: { ...sm.u, uSunI: { value: IL } }, isle: true }); relight(tm); const t = new T.Mesh(tg, tm); t.matrixAutoUpdate = false; t.frustumCulled = false; g.add(t); sm.add(t);
  let a0 = 0; const place = cam => { const dx = isl.x - cam.position.x, dz = isl.z - cam.position.z, D = Math.hypot(dx, dz), az = Math.atan2(dx, -dz), base = 40 * Math.PI / 180, a = base + .36 + .85 * (az - base), k = isl.k = 1.6 * lerp(.86, 1, smooth(700, 1380, D)), s = Math.sin(a), c = Math.cos(a); a0 = a; isl.rot = -a * 180 / Math.PI; o.matrix.set(c * k, 0, s * k, isl.x, 0, k, 0, 0, s * k, 0, -c * k, isl.z, 0, 0, 0, 1); t.matrix.copy(o.matrix); }; // u = 보는 이의 오른쪽 (cos, sin), v = 뒤쪽 (sin, -cos)
  return { group: g, isl, update(cam) { if (Math.abs(cam.position.x) < 1e5) { place(cam); sideLight(IL, cam, isl.x, isl.z); } }, pre(R) { if (!g.visible) return; sm.draw(R, o.matrixWorld, a0, IL); } };
}
