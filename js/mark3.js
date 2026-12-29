// 월정 앞바다 풍력발전기 군락. 그물은 tools/marks/turbine.cpp 가 미리 구워 둔다(기초와 기둥과 몸통 / 도는 날개). 여러 기를 두 번의 그리기로 끝낸다
import { T, U, Q, mat } from './core.js';
import { farMesh, SunMap, SUNMAP, sideLight, relight } from './islands.js';
// 바람을 마주 보는 방위(모두 같다)와 축의 기울기, 도는 가운데. 달려오는 이에게 앞모습이 비스듬히 보이는 쪽으로 잡았다
const AZ = 168 * Math.PI / 180, TH = Math.PI - AZ, CT = Math.cos(TH), ST_ = Math.sin(TH), TILT = .087, HUB = [0, 82.15, 5.5], f = v => v.toFixed(5);
const BODY = `flat in vec2 vI;uniform vec3 uLs;const vec3 HB=vec3(${HUB.map(f).join(',')});
vec3 toR(vec3 v){return vec3(v.x,v.y*${f(Math.cos(TILT))}-v.z*${f(Math.sin(TILT))},v.z*${f(Math.cos(TILT))}+v.y*${f(Math.sin(TILT))});}
vec3 wN(vec3 n){return vec3(n.x*${f(CT)}+n.z*${f(ST_)},n.y,-n.x*${f(ST_)}+n.z*${f(CT)});}
// 도는 날개가 기둥과 몸통에 던지는 그림자: 해 쪽으로 눈길을 보내 날개가 도는 면과 만나는 자리를 셈으로 찾는다
float bladeSun(vec3 p){vec3 o=toR(p-HB),l=toR(uLs);if(l.z<.02||o.z>-1.)return 1.;float s=-o.z/l.z;vec2 q=o.xy+l.xy*s;float r=length(q),t=r/50.,a=mod(atan(q.y,q.x)-1.5708-vI.x+1.0472,2.0944)-1.0472,c=mix(2.3,4.0*(1.-.93*smoothstep(.12,1.25,t))*(1.-.3*t),smoothstep(.045,.2,t)),e=s*.0052+.05,w=abs(r*sin(a)+.18*c)-c*.46;return max(smoothstep(-e,e,w),smoothstep(50.,50.5,r))*smoothstep(2.1-e,2.1+e,r);}
`;
export async function windFarm(L) { // L = [x, 땅 높이, z, 크기, 뭍이면 1, 멀면 1]
  const get = v => Promise.all(['turbine', 'rotor'].map(q => farMesh(`assets/mark3/${q}${v}.bin?v=1`))), [far, near] = await Promise.all([get('_lo'), Q.lo ? null : get('')]), g = new T.Group(), n = L.length, iP = new Float32Array(n * 4), iR = new Float32Array(n * 2);
  L.forEach(([x, y, z, k, land], i) => { iP.set([x, land ? y - 14.9 * k : 0, z, k], i * 4); iR.set([(i * 2.399) % 6.2832, (.86 + .30 * ((i * .618) % 1)) / Math.sqrt(k)], i * 2); }); // 뭍에 선 것은 기초를 땅에 묻는다. 도는 빠르기와 처음 각도는 저마다 조금씩 다르다
  const sm = new SunMap(Q.lo ? 1024 : 2048, 50, new T.Vector3(0, 43, 0)), IL = new T.Vector3(.5, .5, .5), LS = new T.Vector3(.5, .5, .5), at = new T.Vector2(), uTr = { value: 0 }, un = { ...sm.u, uSunI: { value: IL }, uLs: { value: LS }, uTr };
  const vary = 'vec3 vL;vec4 vC;vec3 vLN;', make = (name, rot, frag) => relight(mat({ name, uniforms: un, vary, vert: `in vec4 col,iP;in vec2 iR;uniform float uTr;flat out vec2 vI;void vert(inout vec3 P,inout vec3 N){float a=mod(iR.x+uTr*iR.y,6.2831853);vI=vec2(a,iR.x);vec3 p=position,n=normal;vC=col;${rot ? `float c=cos(a),s=sin(a);p.xy=mat2(c,s,-s,c)*p.xy;n.xy=mat2(c,s,-s,c)*n.xy;const float C=${f(Math.cos(TILT))},S=${f(Math.sin(TILT))};p=vec3(p.x,p.y*C+p.z*S,p.z*C-p.y*S)+vec3(${HUB.map(f).join(',')});n=vec3(n.x,n.y*C+n.z*S,n.z*C-n.y*S);` : ''}vL=${rot ? 'position' : 'p'};vLN=n;${rot ? 'vW=p;' : ''}
p*=iP.w;P=iP.xyz+vec3(p.x*${f(CT)}+p.z*${f(ST_)},p.y,-p.x*${f(ST_)}+p.z*${f(CT)});N=vec3(n.x*${f(CT)}+n.z*${f(ST_)},n.y,-n.x*${f(ST_)}+n.z*${f(CT)});}`.replace('flat out', rot ? 'out vec3 vW;flat out' : 'flat out'), frag: `${SUNMAP}${rot ? 'in vec3 vW;' : ''}${BODY}\n${frag}` }));
  const mb = make('wind', 0, `vec4 frag(){vec3 p=vL,n=normalize(vLN);int k=int(vC.z*7.97+.5);float px=length(fwidth(p)),sd=vI.y*7.,f1=1.-smoothstep(.03,.14,px),f2=1.-smoothstep(.2,.9,px),r=.42,f0=.045,ao=vC.x*mix(.55,1.,vC.y),R=length(p.xz),an=atan(p.z,p.x),wet=0.;vec3 al,E=vec3(0.);
 bool tw=k==0&&R<2.8&&p.y>16.&&p.y<79.7;if(tw&&abs(n.y)<.3)n=normalize(vec3(p.x/R,.0165,p.z/R));
 vec2 q=tw||R<3.2?vec2(an*2.4,p.y):vec2(p.x+p.z,p.y);float a=vn(q*.31+sd),b=vn(q*1.7+sd),c=vn(q*7.3),d=vn(q*31.),run=vn(vec2(q.x*3.1+sd,q.y*.11))*.6+.4*vn(vec2(q.x*9.7,q.y*.33+3.));
 if(k==0){al=vec3(.860,.862,.850)*(.96+.05*a+.03*(b-.5));
  if(tw){float h=(p.y-15.85)/63.8,w=fract(h*22.),e=abs(w-.5)*2.;al*=1.-.10*smoothstep(1.-.06,1.,e)*f2;al*=.985+.03*step(.5,fract(h*11.+.25)); // 철판을 둥글게 말아 이어 붙인 용접 자리
   for(int i=0;i<2;i++){float t=(i==0?.30:.64)-h,u=smoothstep(0.,.004,t)*exp(-t*13.);al=mix(al,vec3(.40,.33,.25),u*smoothstep(.42,.78,run)*.55);}
   al=mix(al,vec3(.46,.44,.39),smoothstep(.45,.80,run)*(.10+.30*smoothstep(.22,0.,h)+.30*smoothstep(.93,1.,h)));}
  else al=mix(al,vec3(.43,.42,.39),smoothstep(.45,.8,run)*.35*smoothstep(.2,-.5,n.y+.0)+(1.-vC.y)*.35);
  n=normalize(n+vec3(b-.5,0.,vn(q*1.7+40.)-.5)*.016);}
 else if(k==1){al=vec3(.690,.375,.018)*(.84+.20*a+.14*(b-.5));al=mix(al,vec3(.62,.44,.16),smoothstep(.55,.8,a*.5+b*.5)*.35); // 햇볕에 바랜 노란 칠
  float ru=smoothstep(.64,.90,run*.55+c*.22+(1.-vC.y)*.45+.10*smoothstep(6.,1.,p.y));al=mix(al,mix(vec3(.190,.066,.018),vec3(.085,.036,.016),c),ru*.85);r=mix(.46,.85,ru);
  float y=p.y+.9*(b-.5)+.5*(c-.5),al2=smoothstep(3.0,1.5,y);al=mix(al,mix(vec3(.050,.058,.020),vec3(.120,.110,.070),smoothstep(.5,.75,c)),al2*.92);al=mix(al,vec3(.36,.35,.31),smoothstep(.66,.78,d*.5+c*.5)*al2*.55*f1); // 물때와 따개비
  wet=smoothstep(1.5,.5,y);al*=mix(1.,.40,wet);r=mix(mix(r,.88,al2),.16,wet);n=normalize(n+(vec3(c,vn(q*7.3+9.),d)-.5)*.35*max(al2,ru*.4)*f2);
  float lv=-.1+.75*vn(p.xz*.22+uT*.33+sd),fo=smoothstep(.55,-.15,p.y-lv+.5*(c-.5));al=mix(al,vec3(.76,.80,.82),fo);r=mix(r,.85,fo);}
 else if(k==2){al=vec3(.060,.062,.064)*(.8+.4*b);r=.7;if(abs(n.y)>.8&&p.y>14.&&p.y<15.){vec2 g=abs(fract(p.xz*vec2(9.,3.))-.5);al=mix(vec3(.115),mix(vec3(.02),vec3(.26,.265,.27),step(.32,max(g.x,g.y))),f1);}}
 else if(k==3){al=vec3(.34,.35,.355)*(.8+.35*b);al=mix(al,vec3(.17,.07,.025),smoothstep(.6,.85,run)*.5);r=.5;f0=.12;}
 else{al=vec3(.42,.012,.010);r=.2;E=vec3(5.,.12,.06)*pow(.5+.5*sin(uT*2.1+sd),18.);}
 vec3 N=normalize(wN(n));float sh=sunMap(p,normalize(vLN),.0016,.10)*bladeSun(p)*cloudSun(vP);
 // 바다가 되비추는 푸른 빛이 아래쪽 면을 밝힌다
 vec3 o=lit(al,N,vP,r,ao,sh,0.,f0)+E;o+=al*vec3(.16,.36,.46)*uSunC*uSun.y*.040*(.5-.5*n.y)*ao*exp(-max(p.y,0.)*.012);return vec4(o,1.);}`);
  const mr = make('windr', 1, `vec4 frag(){vec3 p=vL,n=normalize(vLN);int k=int(vC.z*7.97+.5);float px=length(fwidth(p)),R=length(p.xy),t=R/50.,sd=vI.y*7.,f2=1.-smoothstep(.2,.9,px),r=.36,ao=vC.x*mix(.6,1.,vC.y);vec2 q=k==5?vec2(vC.w*4.+vC.x,R):vec2(atan(p.y,p.x)*2.,p.z);
 float a=vn(q*vec2(.9,.23)+sd),b=vn(q*vec2(2.3,1.3)+sd),c=vn(q*vec2(9.,5.));vec3 al=vec3(.870,.872,.860)*(.96+.05*a+.03*(b-.5));
 if(k==5){float le=smoothstep(.10,.0,vC.w);al=mix(al,vec3(.42,.41,.38),le*smoothstep(.35,.95,t)*smoothstep(.35,.7,c*.5+b*.5)*.55); // 빗방울에 깎인 앞날
  al=mix(al,vec3(.50,.47,.42),smoothstep(.20,.03,t)*smoothstep(.40,.75,a*.5+b*.5)*.40);al*=1.-.10*smoothstep(.03,.0,abs(vC.w-.42))*step(.10,t)*step(t,.9)*f2*.6;}
 else{al=mix(al,vec3(.44,.42,.38),(1.-vC.y)*.45+.16*smoothstep(.5,.8,b));al*=1.-.35*smoothstep(.05,.0,abs(p.z+.2))*f2;}
 vec3 N=normalize(wN(n));float sh=sunMap(vW,n,.0016,.25)*cloudSun(vP);vec3 o=lit(al,N,vP,r,ao,sh,0.,.045);o+=al*vec3(.16,.36,.46)*uSunC*uSun.y*.040*(.5-.5*n.y)*exp(-max(vW.y,0.)*.012);return vec4(o,1.);}`);
  // 길에서 가까운 것(L 의 여섯째 값이 0)은 촘촘한 그물, 먼 것은 성긴 그물로 그린다
  for (const [G2, on] of near ? [[near, 0], [far, 1]] : [[far, 2]]) { const id = L.map((_, i) => i).filter(i => on === 2 || +!!L[i][5] === on), pick = (A, w) => new T.InstancedBufferAttribute(new Float32Array(id.flatMap(i => [...A.subarray(i * w, i * w + w)])), w); G2.forEach((b, j) => { const e = new T.InstancedBufferGeometry(); for (const k in b.attributes) e.setAttribute(k, b.attributes[k]); e.setIndex(b.index); e.setAttribute('iP', pick(iP, 4)); e.setAttribute('iR', pick(iR, 2)); e.instanceCount = id.length; const o = new T.Mesh(e, j ? mr : mb); o.frustumCulled = false; o.renderOrder = 6; g.add(o); }); }
  const solo = new T.Mesh((near || far)[0], mat({ name: 'windsun', frag: 'vec4 frag(){return vec4(1.);}' })), I4 = new T.Matrix4(); sm.add(solo); // 그림자 그림은 한 기만 그려 모두가 함께 쓴다(모두 같은 쪽을 보므로)
  const W = U.uTw?.value; let cx = 0, cz = 0; const sea = L.filter(q => !q[4]); for (const q of sea) { cx += q[0] / sea.length; cz += q[2] / sea.length; } at.set(cx, cz);
  return { group: g, update(cam, dt) { uTr.value += dt; if (Math.abs(cam.position.x) > 1e5) return; sideLight(IL, cam, at.x, at.y); IL.set(IL.x * 1.5, IL.y * .74, IL.z * 1.5).normalize(); /* 한낮의 해를 조금 눕혀 곧추선 흰 기둥이 환하게 빛을 받게 한다 */ LS.set(IL.x * CT - IL.z * ST_, IL.y, IL.x * ST_ + IL.z * CT); if (W) { const c = cam.position, d = q => (q[0] - c.x) ** 2 + (q[2] - c.z) ** 2, s = sea.slice().sort((a, b) => d(a) - d(b)); W.forEach((w, i) => s[i] && w.set(s[i][0], s[i][2], s[i][3], 1)); } }, pre(R) { sm.draw(R, I4, 0, LS); } };
}
