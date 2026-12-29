// 1코스 전용 랜드마크: 출발 직후 오른쪽 해안의 용두암, 결승점 뒤로 솟은 도두봉. 그물은 tools/marks/yongduam.cpp, dodubong.cpp 가 미리 구워 둔다
import { T, U, Q, mat, bin, cast } from './core.js';
import { treeMat, quads } from './far.js';
import { farMesh, SunMap, SUNMAP, sideLight, relight } from './islands.js';
const A = 'assets/mark1/', V = '?v=1', lo = Q.lo ? '_lo' : '';
// 용의 머리는 해를 거의 등지고 선다. 온통 검은 그림자가 되지 않게, 보는 이의 자리를 돌려 sideLight 에 넘겨 늘 왼쪽에서 비껴 드는 노을빛을 받게 한다
const eye = { position: new T.Vector3() }, glow = (o, cam, x, z, m = 148) => { const L = U.uSun.value, a = Math.atan2(L.x, -L.z), b = Math.atan2(cam.position.x - x, -(cam.position.z - z)); let d = Math.atan2(Math.sin(a - b), Math.cos(a - b)) * 57.29578; if (d < -90) d += 360; const q = a - Math.min(d, m) / 57.29578; eye.position.set(x + Math.sin(q) * 50, 0, z - Math.cos(q) * 50); sideLight(o, eye, x, z); o.applyAxisAngle(UP, b - q); }, UP = new T.Vector3(0, -1, 0);
// 용두암은 출발하자마자 보이므로 땅과 함께 받는다(main.js)
export async function makeYong() {
  const g = new T.Group(), geo = await farMesh(A + 'yong' + lo + '.bin' + V), X = 51.8, Z = -95, a = 38.5 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), sm = new SunMap(Q.lo ? 512 : 1024, 24, new T.Vector3(5, 7, 0)), IL = new T.Vector3(.5, .5, .5);
  const m = mat({
    name: 'yong', uniforms: { ...sm.u, uSunI: { value: IL }, uMM: { value: null } }, vary: 'vec3 vL;vec4 vC;vec3 vLN;', vert: 'in vec4 col;void vert(inout vec3 P,inout vec3 N){vL=position;vC=col;vLN=normal;}', frag: `uniform mat4 uMM;${SUNMAP}
vec4 chip(vec3 q){vec3 i=floor(q-.5),bo=vec3(0),bc=vec3(0);float m=9.,m2=9.;for(int a=0;a<8;a++){vec3 g=i+vec3(a&1,(a>>1)&1,a>>2),o=q-g-.5-.7*(h33(g)-.5);float d=dot(o,o);if(d<m){m2=m;m=d;bo=o;bc=g;}else m2=min(m2,d);}return vec4(h33(bc+vec3(7,3,11))-.5,sqrt(m2)-sqrt(m));}
float fold(vec3 p){vec3 q=p+(vec3(vn3(p*.7),vn3(p*.7+9.),vn3(p*.7+5.))-.5)*1.5;return dot(q,vec3(.80,.60,.25));}
// 용암이 흘러내리다 굳은 주름과 구멍 숭숭한 겉
float rk(vec3 p,float f){float w=fold(p);vec3 q=vec3(w*2.1,dot(p,vec3(-.6,.8,0.))*.35,p.z*.8);return (1.-abs(2.*vn3(q)-1.))*.55+(1.-abs(2.*vn3(q*vec3(2.7,2.1,2.4)+5.)-1.))*.34+vn3(p*3.1)*.34+f*(vn3(p*8.3)*.26-.55*smoothstep(.66,.84,vn3(p*5.3+3.)));}
vec4 frag(){vec3 p=vL,n0=normalize(vLN);float px=length(fwidth(p)),f1=1.-smoothstep(.06,.22,px),up=n0.y,rock=smoothstep(.15,.6,vC.w);
 float a=vn3(p*.33),b=vn3(p*1.15+7.),c=vn3(p*3.4+3.),e=max(.05,px*.8),h0=rk(p,f1);vec3 gr=vec3(rk(p+vec3(e,0,0),f1)-h0,rk(p+vec3(0,e,0),f1)-h0,rk(p+vec3(0,0,e),f1)-h0)/e;gr-=n0*dot(gr,n0);
 vec4 k1=chip(p*1.25+a*2.),k2=chip(p*3.6+b*2.);float ck=mix(1.,smoothstep(0.,.15,k1.w)*mix(1.,smoothstep(0.,.2,k2.w),f1*.7),.72);vec3 ln=normalize(n0-gr*.15+k1.xyz*.36+k2.xyz*.32*f1),N=normalize(mat3(uMM)*ln);
 // 검은 현무암 바탕에 붉은 송이와 햇볕에 바랜 누런 잿빛이 결을 따라 섞인다
 float ex=smoothstep(.30,.62,vC.z),cv=smoothstep(.10,.60,vC.y),bl=clamp(.42+(h0-.62)*.75+(a-.5)*.9+.35*(ex-.4),0.,1.);vec3 al=mix(vec3(.052,.045,.042),vec3(.300,.215,.150),bl);
 al=mix(al,vec3(.215,.118,.078)*(.6+.8*c),smoothstep(.42,.78,vn3(p*vec3(.22,.5,.22)+17.)+.16*(b-.5))*.50);al=mix(al,vec3(.045,.042,.043)*(.7+.8*c),(1.-rock)*.72);
 al*=mix(.30,1.12,cv)*mix(.45,1.,ck)*(1.+.40*k1.x+.35*k2.y*f1);
 // 바닷새가 앉던 꼭대기의 흰 얼룩, 이끼, 틈에 붙은 풀
 float wh=smoothstep(.52,.72,vn3(p*vec3(1.1,.35,1.1)+31.)+.22*(c-.5))*smoothstep(.35,.8,up+.3*(b-.5))*smoothstep(8.,11.,p.y)*smoothstep(8.,12.,p.x);al=mix(al,vec3(.40,.38,.35),wh*.7);al=mix(al,vec3(.135,.130,.075),smoothstep(.60,.78,b*.6+c*.4)*smoothstep(-.1,.6,up)*.40);
 float gs=smoothstep(.50,.62,vn3(p*vec3(.55,.3,.55)+40.))*smoothstep(.55,.82,up+.25*(c-.5))*(1.-smoothstep(8.6,10.,p.y))*smoothstep(3.2,4.6,p.y);al=mix(al,mix(vec3(.075,.105,.022),vec3(.190,.165,.060),b)*(.5+c),gs*.85);
 float wet=1.-smoothstep(.5,1.7,p.y+.8*(b-.5));al=mix(al,vec3(.016),wet*.85);
 float ao=vC.x*mix(.42,1.,vC.y)*mix(.55,1.,ck),sh=sunMap(p,n0,.0017,.07),cl=cloudSun(vP);vec3 col=lit(al,N,vP,mix(.80,.32,wet),ao,sh*cl*1.7,gs*.4,.04);
 // 해를 등지고 서도 테두리가 노을빛으로 살아난다: 진짜 해 쪽으로 비낀 가장자리와 능선에 금빛 테
 vec3 Vv=normalize(uCam-vP),ng=normalize(mat3(uMM)*n0);float bk=smoothstep(.1,.9,dot(-Vv,uSun)),rm=pow(1.-clamp(dot(ng,Vv),0.,1.),2.6)*smoothstep(-.25,.45,dot(N,uSun))*mix(.35,1.,ex);col+=uSunC*(al*.55+.030)*rm*bk*cl*mix(.5,1.,ao)*3.2;
 return vec4(col,1.);}` });
  relight(m); const o = new T.Mesh(geo, m); o.matrixAutoUpdate = false; o.renderOrder = 5; o.matrix.set(c, 0, s, X, 0, 1, 0, 0, s, 0, -c, Z, 0, 0, 0, 1); o.updateMatrixWorld(true); m.uniforms.uMM.value = o.matrixWorld; g.add(o); sm.add(o); cast(o, false, true, true);
  return { group: g, update(cam) { if (o.visible = cam.position.z > Z - 260) glow(IL, cam, X, Z); }, pre(R) { if (o.visible) sm.draw(R, o.matrixWorld, 0, IL); } };
}
// 도두봉: 나중에 받는 먼 풍경(scene.js). 코스가 오르는 언덕 위로 솟은 곳만 있는 그물과 솔숲
export async function makeDodu() {
  const g = new T.Group(), [geo, tb] = await Promise.all([farMesh(A + 'dodu' + lo + '.bin' + V), bin(A + 'dodu_tree.bin' + V)]), X = -92, Z = -1712, sm = new SunMap(Q.lo ? 512 : 1024, 330, new T.Vector3(X, 25, Z)), IL = new T.Vector3(.5, .5, .5);
  const m = mat({
    name: 'dodu', uniforms: { ...sm.u, uSunI: { value: IL } }, vary: 'vec4 vC;', vert: 'in vec4 col;void vert(inout vec3 P,inout vec3 N){vC=col;}', frag: `${SUNMAP}
vec4 frag(){vec3 N=normalize(vN),p=vP;float px=length(fwidth(p.xz))*.7,f1=1.-smoothstep(.5,2.,px),a=fbm(p.xz/47.),b=vn(p.xz/9.),c=vn(p.xz/2.6),d=vn(p.xz*vec2(1.9,.7));
 vec3 mead=mix(vec3(.128,.142,.036),vec3(.066,.100,.022),smoothstep(.32,.68,a*.7+b*.35)),dry=vec3(.230,.185,.085);vec3 al=mix(mead,dry,smoothstep(.46,.72,b*.45+a*.7+.004*(p.y-30.))*.55)*(.66+.42*c+.26*d*f1);
 float wd=smoothstep(.46,.60,a+.18*(b-.5)+.22*(1.-smoothstep(20.,52.,p.y)));al=mix(al,mix(vec3(.024,.046,.012),vec3(.052,.078,.020),b*.6+c*.5)*(.55+.7*c),wd*.88);al*=mix(.55,1.1,smoothstep(.25,.65,vC.y));if(p.y<3.)al=mix(vec3(.034,.032,.030),al,smoothstep(1.2,3.,p.y));
 N=normalize(N+vec3(b-.5,0.,vn(p.xz/9.+9.)-.5)*.55*wd+vec3(c-.5,0.,d-.5)*.35*f1);return vec4(lit(al,N,p,.95,vC.x,sunMap(p,vec3(0,1,0),.0014,1.8)*cloudSun(p),.25*(1.-wd),.02),1.);}` });
  relight(m); const o = new T.Mesh(geo, m); o.renderOrder = 8; g.add(o); sm.add(o);
  const P = new Float32Array(tb), n = Q.lo ? 1000 : P.length / 4, ik = new Float32Array(n); for (let i = 0; i < n; i++) ik[i] = i % 10 < 7 ? i % 4 : 4 + i % 4; const tm = await treeMat({ iso: { ...sm.u, uSunI: { value: IL } }, isle: true }); relight(tm); const t = new T.Mesh(quads(P.slice(0, n * 4), ik), tm); t.frustumCulled = false; t.renderOrder = 16; g.add(t); sm.add(t);
  return { group: g, update(cam) { g.visible = cam.position.z < -420; glow(IL, cam, X, Z); }, pre(R) { if (g.visible) sm.draw(R, o.matrixWorld, 0, IL); } };
}
