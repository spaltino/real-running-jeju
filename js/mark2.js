// 코스 2 의 두 랜드마크: 성산일출봉과 섭지코지. 그물은 tools/marks/seongsan.cpp 가 사진의 윤곽대로 구워 두고, 빛은 형제섬과 같은 방식(SunMap + sideLight)으로 받는다
// 이 코스는 화면이 좌우로 뒤집혀 보인다. 그물의 u(+)가 뒤집힌 뒤의 오른쪽이 되도록 놓는다
import { T, Q, mat, bin, rng } from './core.js';
import { farMesh, SunMap, SUNMAP, sideLight, relight } from './islands.js';
import { treeMat, quads } from './far.js';
import { Mass, K, frame, glows } from './build.js';
const V = 1, lo = Q.lo, D2R = Math.PI / 180;
export const PEAK = { x: 740, z: -1460, a: 31, k: 1.25 }, CAPE = { x: 300, z: -1965, a: 20, k: 1.42 }; // a = 보는 방위(도), k = 실제보다 키운 정도
const seat = (o, p) => { const s = Math.sin(p.a * D2R) * p.k, c = Math.cos(p.a * D2R) * p.k; o.matrixAutoUpdate = false; o.matrix.set(-c, 0, s, p.x, 0, p.k, 0, 0, -s, 0, -c, p.z, 0, 0, 0, 1); o.matrixWorld.copy(o.matrix); return o; };
const ROCK = `${SUNMAP}
uniform mat4 uMM;
float cut(float x){return abs(2.*x-1.);}
// 켜켜이 쌓인 화산재 층: 두께와 굳기가 다른 얇은 띠. 오른쪽 아래에서는 활처럼 휜다
float bed(vec3 p,float a){float y=p.y+.10*p.x+7.*(a-.5)+BEND;return vn(vec2(y*.33,3.))*.50+vn(vec2(y*.95,9.)+a*1.5)*.32+vn(vec2(y*2.6,5.)+a*3.)*.18;}
float rk(vec3 p,float f,float g){vec3 q=p+vec3(vn3(p*.06),0.,vn3(p*.06+7.))*7.;return .95*cut(vn3(q*vec3(.075,.014,.075)))+.55*cut(vn3(q*vec3(.21,.045,.21)+5.))+g*(.42*cut(vn3(q*vec3(.62,.16,.62)+3.))+f*.26*vn3(q*vec3(1.9,.8,1.9)));}
vec4 frag(){vec3 N=normalize(vN),p=vL,n0=normalize(vLN);float px=length(fwidth(p)),f1=1.-smoothstep(.5,1.7,px),f2=1.-smoothstep(1.6,5.,px),st=1.-abs(n0.y);
 float a=vn3(p*vec3(.045,.03,.045)),b=vn3(p*vec3(.17,.12,.17)+7.),c=vn3(p*vec3(.62,.5,.62)+3.),d=vn3(p*vec3(1.9,1.5,1.9)+11.),e=max(.6,px*.9),h0=rk(p,f1,f2);
 vec3 gd=vec3(rk(p+vec3(e,0,0),f1,f2)-h0,rk(p+vec3(0,e,0),f1,f2)-h0,rk(p+vec3(0,0,e),f1,f2)-h0)/e;gd-=n0*dot(gd,n0);float bd=bed(p,a),be=bed(p+vec3(0,e,0),a)-bd;
 float bare=clamp(vC.z+.9*(b-.5)+.35*(c-.5)*f2,0.,1.);bare=smoothstep(.38,.62,bare)*smoothstep(.93,.75,n0.y+.25*(c-.5));
 vec3 ln=normalize(n0-(gd*2.6*GR+vec3(0.,be/e*1.6*f2,0.)*st)*mix(.45,1.,bare));
 // 벼랑: 잿빛 도는 갈색 응회암. 밝은 층과 어두운 층, 골을 타고 흘러내린 검은 물자국과 누런 얼룩
 vec3 al=mix(DARK,LITE,clamp(.10+.62*smoothstep(.28,.72,bd)+.55*(h0-.62)+.30*(c-.5)*f2,0.,1.));al=mix(al,RUST,smoothstep(.54,.76,vn3(p*vec3(.05,.022,.05)+17.))*.55);
 float str=smoothstep(.56,.80,vn3(p*vec3(.24,.018,.24)+23.));al*=mix(1.,.50,str*st*.8);al=mix(al,vec3(.235,.232,.205),smoothstep(.62,.84,vn3(p*vec3(.32,.25,.32)+41.))*.40*f2);
 al*=mix(.30,1.12,smoothstep(.10,.60,vC.y))*mix(.80,1.12,d*f1+.5*(1.-f1));
 float base=1.-smoothstep(LOWB,p.y+6.*(a-.5)+4.*(b-.5));al=mix(al,vec3(.050,.046,.043)*(.6+.9*c),base*.88); // 발치의 검은 현무암
 // 풀과 떨기나무: 짙은 숲, 억새 섞인 누런 풀밭, 등성이의 마른 풀
 float fo=smoothstep(.34,.62,vC.w+.55*(b-.5)+.40*(c-.5)),dry=smoothstep(.42,.70,vn3(p*vec3(.028,.03,.028)+60.));vec3 gr=mix(vec3(.105,.142,.030),vec3(.160,.158,.062),dry*.75)*(.70+.62*c);gr=mix(gr,mix(vec3(.026,.050,.014),vec3(.062,.092,.022),c)*(.55+.9*mix(.5,d,f1)),fo*FO);gr*=mix(.50,1.05,smoothstep(.12,.62,vC.y));
 al=mix(gr,al,max(bare,base*.9));vec3 gn=normalize(n0-gd*.9*GR+(vec3(c,b,vn3(p*vec3(.62,.5,.62)+33.))-.5)*vec3(1.1,.5,1.1)*mix(.4,1.,fo)*max(f2,.35));N=normalize(mat3(uMM)*normalize(mix(gn,ln,max(bare,base))));float gm=1.-max(bare,base);
 // 물에 젖은 아랫도리와 부서지는 흰 물결
 float y=p.y+1.7*(b-.5)+1.*(c-.5),wet=1.-smoothstep(1.4,3.6,y);al=mix(al,vec3(.017,.018,.018),wet);float w1=vn(p.xz*.045+uT*.07),lv=-.7+1.3*w1*w1+1.*vn(p.xz*.17-uT*.28)+2.4*smoothstep(.64,.86,vn(p.xz*.035+vec2(uT*.13,3.)))*vn(p.xz*.3+uT*.6),ff=smoothstep(.22,.9,px),foam=smoothstep(mix(.5,1.3,ff),mix(-.35,-1.,ff),p.y-lv+1.3*(d-.5)*(1.-ff))*mix(smoothstep(.2,.55,c),.30+.75*smoothstep(.30,.75,vn(p.xz*.09-uT*.05)),ff)*mix(1.,.72,ff);
 al=mix(al,vec3(.74,.79,.82)*mix(1.,.72,ff),foam);float ao=vC.x*mix(.55,1.,vC.y)*mix(.72,1.,smoothstep(.1,.8,h0*.6)),sh=sunMap(p,n0,.0012,SB);
 return vec4(lit(al,normalize(mix(N,vec3(0,1,0),foam*.6)),vP,mix(mix(.94,.38,wet),.8,foam),mix(ao,1.,foam),mix(sh,1.,foam*.12)*cloudSun(vP),gm*.30,.03),1.);}`;
const rock = (name, sm, L, mm, o) => relight(mat({ name, uniforms: { ...sm.u, uSunI: { value: L }, uMM: { value: mm } }, defines: o, vary: 'vec3 vL;vec4 vC;vec3 vLN;', vert: 'in vec4 col;void vert(inout vec3 P,inout vec3 N){vL=position;vC=col;vLN=normal;}', frag: ROCK }));
const mark = async (g, file, name, at, r, c, o) => { const sm = new SunMap(lo ? 1024 : 2048, r, new T.Vector3(...c)), L = new T.Vector3(.5, .5, .5), m = seat(new T.Mesh(await farMesh(`assets/mark2/${file}${lo ? '_lo' : ''}.bin?v=${V}`)), at); m.material = rock(name, sm, L, m.matrixWorld, o); m.frustumCulled = false; g.add(m); sm.add(m); return { m, sm, L, at }; };
// 성산일출봉과 목 위의 마을
export async function makePeak() {
  const g = new T.Group(), [k, tb] = await Promise.all([mark(g, 'ilchul', 'isle', PEAK, 800, [-230, 70, 0], { DARK: 'vec3(.098,.090,.078)', LITE: 'vec3(.375,.345,.292)', RUST: 'vec3(.250,.200,.135)', BEND: '(-.0011*sq(p.x-210.)*step(-60.,p.x))', LOWB: '3.,8.', GR: '1.', FO: '.92', SB: '1.6' }), bin(`assets/mark2/tree.bin?v=${V}`)]);
  const B = new Int16Array(tb), nt = B[0], nh = B[1], n = nt + nh, at = i => [0, 1, 2, 3].map(a => B[2 + a * n + i]), st = lo ? 3 : 1, cn = Math.ceil(nt / st), ip = new Float32Array(cn * 4), ik = new Float32Array(cn);
  for (let i = 0, j = 0; i < nt; i += st, j++) { const [x, y, z, h] = at(i); ip.set([x / 16, y / 16, z / 16, h / 256 * (lo ? 1.35 : 1)], j * 4); ik[j] = i * 7919 % 5 < 3 ? 4 + i % 4 : i % 4; }
  const tm = relight(await treeMat({ iso: { ...k.sm.u, uSunI: { value: k.L } }, isle: true })), t = seat(new T.Mesh(quads(ip, ik), tm), PEAK); t.frustumCulled = false; g.add(t);
  // 마을: 낮은 집과 지붕, 새벽 불빛
  const M = new Mass(1e6), GL = [], r = rng(41), v = new T.Vector3(); for (let i = nt; i < n; i++) { const [x, y, z] = at(i); v.set(x / 16, y / 16, z / 16).applyMatrix4(k.m.matrixWorld); const a = PEAK.a * D2R + (r() - .5) * .9, f = frame(v.x, v.y, v.z, Math.cos(a), Math.sin(a)), w = 5 + 4 * r(), h = 3.2 * (1 + (r() * 2.6 | 0)); M.box(f, 0, h / 2 - 1.5, 0, w, h / 2 + 1.5, 4.5, K.far, ['#e9e4da', '#dfe3e2', '#e8dcc8', '#d5d9d6', '#efe9de'][r() * 5 | 0], r() * 40, '-y'); if (r() < .7) M.hip(f, 0, h, 0, w, 4.5, 2.4, K.roof, ['#b5502c', '#35608f', '#8d3a2b', '#4c5560'][r() * 4 | 0]); if (r() < .4) GL.push([...f.p(0, 3.4, 6), 2.6, 1.5, .95, .42]); }
  M.mesh(g, null); g.add(glows(GL).o);
  return { group: g, update(cam) { sideLight(k.L, cam, PEAK.x, PEAK.z); }, pre(R) { if (g.visible) k.sm.draw(R, k.m.matrixWorld, 0, k.L); } };
}
// 섭지코지 곶, 선돌, 꼭대기의 하얀 등대
export async function makeCape(tower) {
  const g = new T.Group(), k = await mark(g, 'cape', 'cape', CAPE, 600, [30, 20, 0], { DARK: 'vec3(.060,.052,.046)', LITE: 'vec3(.170,.145,.122)', RUST: 'vec3(.150,.074,.044)', BEND: '0.', LOWB: '3.,11.', GR: '.8', FO: '.55', SB: '.9' });
  const M = new Mass(1e6), GL = [], v = new T.Vector3(-78, tower, -8).applyMatrix4(k.m.matrixWorld), f = frame(v.x, v.y, v.z, 1, 0); const S = 1.9, q = (a, b, c) => [a * S, b * S, c * S], cy = (a, b, r0, r1, n, kk, c, s = 0, cap = true) => M.cyl(f, q(...a), q(...b), r0 * S, r1 * S, n, kk, c, s, cap);
  cy([0, -3, 0], [0, 1.2, 0], 5.2, 5, 20, K.stone, '#555555', 3); cy([0, 1.2, 0], [0, 12.2, 0], 2.05, 1.5, 26, K.wall, '#f2f1ea', 1, false); cy([0, 12.2, 0], [0, 12.55, 0], 2.5, 2.5, 26, K.conc, '#f2f1ea'); cy([0, 13.55, 0], [0, 13.66, 0], 2.42, 2.42, 26, K.metal, '#e8e8e2', 0, false); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, c = Math.cos(a) * 2.35, s = Math.sin(a) * 2.35; cy([c, 12.5, s], [c, 13.6, s], .05, .05, 5, K.metal, '#e8e8e2'); } cy([0, 12.5, 0], [0, 14.9, 0], 1.1, 1.1, 16, K.glass, '#111', .05); cy([0, 14.9, 0], [0, 16.2, 0], 1.45, .1, 18, K.metal, '#f2f1ea'); cy([0, 16.1, 0], [0, 17.4, 0], .05, .04, 5, K.metal, '#cccccc'); GL.push([...f.p(0, 13.7 * S, 0), 9, 2.6, 2.3, 1.5, 1.05]);
  M.mesh(g, null); g.add(glows(GL).o); return { group: g, update(cam) { sideLight(k.L, cam, CAPE.x, CAPE.z); }, pre(R) { if (g.visible) k.sm.draw(R, k.m.matrixWorld, 0, k.L); } };
}
