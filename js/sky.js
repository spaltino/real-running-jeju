// 하늘: 대기 색 위에 해와 구름을 얹는다. 구름은 진짜 부피로 계산하되(빛이 구름 속을 지나는 만큼 어두워진다) 하늘 그림 한 장에 조금씩 나눠 그려 매 프레임의 일을 줄인다
import { ST } from './stages.js';
import { idle, T, U, Q, D3D, pattern, mat, clamp, lerp, smooth, GLSL } from './core.js';
import { CLU, TILE } from './clouds.js';
import { FullScreenQuad } from '../vendor/postprocessing/Pass.js';
const HF = T.HalfFloatType, v = x => ({ value: x }), lo = Q.lo, W = lo ? 1536 : 4096, H = lo ? 384 : 960, bk = lo || D3D, ND = bk ? 64 : 128, STEP = lo ? 110 : 320;
const VS = 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quad = (fs, un = {}, head = 'precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;') => new FullScreenQuad(new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: un, vertexShader: VS, fragmentShader: `${head}\nin vec2 u;\n${fs}`, depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending }));
// 뭉게구름 덩어리 무늬(3차원): R 큰 덩이, G 큰 덩이를 깎는 무늬, B 잔 덩이, A 풀어진 결
const NOISE = `${TILE}out vec4 o;uniform float z;void main(){vec3 p=vec3(u,z);float pf=0.,a=.5;for(int i=0,n=4;i<4;i++,n*=2){pf+=a*per3(p*float(n),n,20+i);a*=.5;}pf=clamp(.5+pf*.85,0.,1.);float w1=wor3(p*4.,4,1),w2=wor3(p*8.,8,2),w3=wor3(p*16.,16,3),w4=wor3(p*32.,32,4);
float g=w1*.6+w2*.28+w3*.12,b=w2*.5+w3*.32+w4*.18;o=vec4(clamp((pf-(1.-g)*.55)/(1.-(1.-g)*.55)*.9+.12,0.,1.),g,b,clamp(.5+.6*per3(p*16.,16,31)+.35*per3(p*32.,32,32),0.,1.));}`;
// 새털구름 결(평면): 바람을 따라 늘어난 실 같은 줄. R 결, G 뭉친 자리, B 뭉게구름이 모인 자리, A 가는 결
const FIBER = `${TILE}out vec4 o;float seed(vec2 u,int n,int s){vec2 p=u*float(n);ivec2 i=ivec2(floor(p));vec2 f=p-vec2(i);float r=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 k=ivec2(x,y);uint h=hsh(ivec3(wr(i+k,n),3),s);vec2 c=vec2(k)+vec2(hf(h),hf(pcg(h)))-f;float w=hf(pcg(h+3u));r+=w*w*smoothstep(.62,.0,length(c));}return r;}
void main(){float big=fb2(u,3,5,3),a1=0.,a2=0.,ws=0.;vec2 p=u;for(int s=-1;s<=1;s+=2){p=u;for(int i=0;i<34;i++){float an=.42+1.5*fb2(p,2,4,40);vec2 d=vec2(cos(an),sin(an));p+=d*float(s)*.0042;vec2 q=p+vec2(fb2(p,14,2,60),fb2(p,14,2,70))*.010;float w=exp(-float(i*i)/420.)*(s>0?1.:.55);a1+=w*seed(q,64,5);a2+=w*seed(q,150,6);ws+=w;}}
a1/=ws;a2/=ws;float m=clamp(.5+1.15*fb2(u,3,5,3),0.,1.);o=vec4(clamp(a1*2.1-.12,0.,1.),m,clamp(.5+.95*fb2(u,4,5,90),0.,1.),clamp(a2*2.4-.15,0.,1.));}`;
// 구름층의 모양과 빛. 높이 950m 부터 시작하고 구름이 많을수록 두꺼워진다
const CLO = /* glsl */`uniform highp sampler3D nz;uniform sampler2D fb;uniform vec4 cs;uniform vec2 cc;const float RE=6371000.;
float dist(float s,float h){float a=2.*RE*h+h*h,b=s*RE;return a/(b+sqrt(b*b+a));}
float BASE=950.;float THK(){return mix(680.,1050.,smoothstep(.3,.9,cs.x));}
// 그 자리 구름의 크기(x, 0~1)와 키(y, 0~1). 넓은 얼룩이 구름이 모인 자리를, 잔 얼룩이 하나하나의 자리를 정한다. 그래서 큰 것 옆에 부스러기가 붙고 빈 하늘도 생긴다
vec2 cover(vec2 p){vec2 q=p-cs.yz,ua=q/36000.+vec2(.37,.12),ub=q.yx/11300.+.3;float A=textureLod(fb,ua,${bk ? '1.' : '2.'}).b,B=textureLod(fb,ub,${bk ? '2.' : '3.'}).b,C=textureLod(fb,q/3700.+.6,${bk ? '2.' : '3.'}).b,k=cs.x,ka=mix(.50,.42,k),w=A*ka+B*.34+C*.22,r=length(p-vec2(350.,-700.)),th=mix(.765,.375,pow(clamp(k,0.,1.),.82))+.045*smoothstep(7000.,20000.,r)*(1.-smoothstep(.3,.6,k)),c=smoothstep(th,th+mix(.17,.24,k),w)*smoothstep(.02,.12,k);
 // 넓게 뭉갠 값도 함께 높은 곳에만 남긴다: 외톨이 조각구름(세모꼴 부스러기)이 생기지 않는다
 float m=textureLod(fb,ua,${bk ? '4.' : '5.'}).b*ka+textureLod(fb,ub,${bk ? '5.' : '6.'}).b*.34+.11;c*=mix(smoothstep(th-.04,th+.012,m)*smoothstep(.12,.46,c),1.,smoothstep(.35,.6,k));
 c*=mix(1.,smoothstep(3000.,7600.,r),1.-smoothstep(.36,.62,k));return vec2(c,mix(.20,1.,smoothstep(.30,.80,textureLod(fb,q/7900.+.15,${bk ? '4.' : '5.'}).b))*mix(mix(.48,1.,smoothstep(th-.03,th+.05,m)),.8,smoothstep(.22,1.,k)));}
float rm(float x,float a,float b){return clamp((x-a)/(b-a),0.,1.);}
// 밑은 평평하고 위는 뭉게뭉게 솟는다: 둥근 언덕 모양을 덩이 무늬로 부풀리고 깎는다
// w = 한 걸음의 크기(m). 걸음보다 잔 무늬는 미리 뭉개 둔 것을 읽어 먼 구름에 줄무늬가 생기지 않게 한다
float dens(vec3 p,float h,vec2 c,bool fine,float w){float f=(h-BASE)/THK();if(f<-.02||f>1.2||c.x<.01)return 0.;vec2 q=p.xz-cs.yz;vec4 n=textureLod(nz,vec3(q.x,h*1.25,q.y)/2300.,log2(w*${(ND / 2300).toFixed(5)}));f-=(.55-n.g)*.30*smoothstep(.25,.8,cs.x); // 구름이 많은 날은 밑면도 출렁인다
 if(f<-.02)return 0.;
 float ce=1.-pow(1.-c.x,mix(4.6,3.5,smoothstep(.22,.6,cs.x))),g=f/max(c.y*mix(.75,1.,c.x),.05),dome=ce*.92-g*g*.74,s=dome+(n.r-.52)*mix(mix(.62,.84,c.x),.76,smoothstep(.22,.6,cs.x))+(n.g-.5)*.34*smoothstep(0.,.3,g);if(s<=-.22)return 0.;
 if(fine){vec4 e=textureLod(nz,vec3(q.x+h*.2,h*1.1,q.y)/760.,log2(w*${(ND / 760).toFixed(5)}));float d=e.b*.68+e.a*.32;s+=(mix(1.-d,d,clamp(g*4.,0.,1.))-.52)*mix(.95,mix(.80,.42,smoothstep(.22,.6,cs.x)),clamp(c.x*1.3,0.,1.));}
 return smoothstep(.0,mix(mix(.62,.50,clamp(g,0.,1.)),mix(.36,.24,clamp(g,0.,1.)),smoothstep(.22,.6,cs.x)),s)*smoothstep(-.02,.05,f)*smoothstep(1.,.85,f)*mix(.35,1.,smoothstep(0.,.5,c.x));}
`;
const HEADG = `${GLSL}precision highp sampler3D;`;
const MAP = `${CLO}out vec4 o;uniform float fr;float hg(float m,float g){float k=1.+g*g-2.*g*m;return (1.-g*g)/(12.566*k*sqrt(k));}
void main(){float az=u.x*2.*PI,e=.5*PI*pow(u.y,1.6);vec3 d=vec3(cos(e)*cos(az),sin(e),cos(e)*sin(az)),L=uSun;float j=fract(ign(gl_FragCoord.xy)+fr*.618);
 float t0=dist(d.y,BASE),t1=min(dist(d.y,BASE+THK()),t0+24000.);vec2 r=vec2(0.);float T=1.,mu=dot(d,L),wd=0.,dw=0.;
 float p0=mix(hg(mu,.82),hg(mu,-.18),.45),p1=mix(hg(mu,.45),hg(mu,-.1),.5),p2=1./12.566;
 if(t0<52000.){float t=t0,ds=0.,pv=0.;int fn=0;for(int i=0;i<${STEP};i++){
  // 빈 곳은 성큼성큼, 구름 속은 촘촘히 걷는다
  float bs=max(${lo ? '50.' : '20.'},t*${lo ? '.0070' : '.0030'});if(i==0){t+=bs*j*.7;}if(t>t1)break;vec3 p=vec3(cc.x,0.,cc.y)+d*t;float h=d.y*t+t*t*(1.-d.y*d.y)/(2.*RE)+2.;vec2 c=cover(p.xz);if(c.x<.01){pv=fn-->0?bs:bs*3.;t+=pv;continue;}float n=dens(p,h,c,true,bs*1.3);if(n<=.001){pv=fn-->0?bs:bs*1.5;t+=pv;continue;}if(pv>bs*1.01){t-=pv-bs*.5;pv=0.;fn=5;continue;}ds=bs;pv=0.;t+=ds; // 성큼 걷다 구름에 들어섰으면 되돌아가 겉면부터 다시 본다
 
  float ta=0.,l=max(28.,bs*.7),x=0.;for(int k=0;k<${lo ? 4 : 5};k++){x+=l;vec3 q=p+L*x;ta+=dens(q,h+L.y*x,c,k<2,max(bs,l*.8))*l;l*=1.75;}float f=(h-BASE)/THK(),sg=.042*min(1.,24./bs);ta*=.063*min(1.,34./bs);
  float sun=2.6*(exp(-ta)*p0+.55*exp(-ta*.32)*p1+.50*exp(-ta*.07)*p2)*(1.-.55*exp(-n*9.)*smoothstep(.4,-.6,mu)),am=mix(.80,1.15,smoothstep(0.,.6,f)),tr=exp(-n*sg*ds);
  float w=T*(1.-tr);r+=vec2(sun,am)*w;dw+=t*w;wd+=w;T*=tr;if(T<.012)break;}}
 // 먼 구름일수록 공기에 잠긴다
 float a=exp(-(wd>0.?dw/wd:0.)*3.1e-5)*smoothstep(50000.,30000.,t0);r*=a;T=1.-(1.-T)*a;
 // 구름 사이로 내려온 햇빛이 눈길 위 공기를 얼마나 비추는가(빛줄기)
 float vis=1.;if(cs.x>.3){float s=0.,w=0.,e1=min(t0*.96,15000.);for(int i=0;i<${lo ? 20 : 48};i++){float x=(float(i)+.5)/${lo ? 20 : 48}.;x=x*x*e1;float q=exp(-x*7e-5)*(x/e1+.05);vec3 p=vec3(cc.x,2.,cc.y)+d*x;s+=q*cloudSun(p);w+=q;}vis=s/w;}
 o=vec4(r,T,vis);}`;
// 하늘 그림 + 새털구름을 하늘색에 섞는다. 돌려주는 값: 맑은 하늘색에 (a) 를 곱하고 (rgb) 를 더한다
const MIX = `${lo ? '' : ''}uniform sampler2D m0,m1;uniform float mk;uniform vec4 mv;
vec2 muv(vec3 d){float e=asin(clamp(d.y,0.,1.));vec2 p=vec2(fract(atan(d.z,d.x)/(2.*PI)),pow(e/(.5*PI),.625));p.y=clamp(p.y,.5/${H}.,1.-.5/${H}.);return p;}
vec4 tap(sampler2D m,vec2 p){float f=p.x*${W}.-.5,i=floor(f);f-=i;return mix(textureLod(m,vec2((i+.5)/${W}.,p.y),0.),textureLod(m,vec2((i+1.5)/${W}.,p.y),0.),f);}
vec4 cmap(vec3 d){float t=1./dist(max(d.y,0.),BASE+120.);return mix(tap(m0,muv(normalize(d+vec3(mv.x,0.,mv.y)*t))),tap(m1,muv(normalize(d+vec3(mv.z,0.,mv.w)*t))),mk);}
vec4 clouds(vec3 d,bool fine){float up=max(d.y,0.),a=1.;vec2 n0=vec2(0.);vec3 dm=d;if(fine){vec2 p=(d.xz*dist(up,BASE+160.)+cc-cs.yz);vec4 a1=texture(fb,p/1900.),a2=texture(fb,p.yx/610.);n0=vec2(a1.b*.6+a2.b*.4,a1.g*.6+a2.g*.4)-.5;dm=normalize(d+vec3(n0.x*d.z*-1.,n0.y*.8,n0.x*d.x)*.008*smoothstep(.25,.65,d.y));}vec4 m=cmap(dm);vec3 c=vec3(0.);vec3 am=max(uSH[0]+uSH[1],vec3(0.));float mu=dot(d,uSun);
 // 새털구름: 8.5km 높이
 float t=dist(up,8500.);vec2 q=cc+d.xz*t-cs.yz*2.2;float k=cs.x,md=texture(fb,q/61000.+vec2(.08,.31)).g,ci=texture(fb,q/37000.).r*.75+texture(fb,q/14500.+.4).a*.45;ci*=smoothstep(mix(.60,.30,k),mix(.86,.72,k),md);ci=1.-exp(-ci*ci*mix(.55,1.5,smoothstep(0.,.5,k)));ci*=exp(-t*7e-6)*smoothstep(.015,.10,d.y);
 float ph=.42+1.5*pow(max(mu,0.),6.)+3.*pow(max(mu,0.),60.);c+=ci*(uSunC*.085*ph+am*.55);a*=1.-ci*.72;
 if(fine){float n=n0.x,b=1.-m.b,b2=clamp(b+n*2.6*b*(1.-b)*smoothstep(.20,.60,d.y),0.,1.);m.rg*=b2/max(b,1e-3);m.b=1.-b2;}
 float low=exp(-up*4.5),cv=smoothstep(.3,.75,k),sh=mix(1.,mix(.34,1.,m.a),low*cv);
 vec3 ag=mix(vec3(dot(am,vec3(.3,.55,.15))),am,.42)*1.12+uSunC*max(uSun.y,0.)*vec3(.018,.0175,.016);ag*=mix(uSunC/max(dot(uSunC,vec3(.3,.55,.15)),.01),vec3(1.),smoothstep(.05,.30,uSun.y)*.85+.15);c=c*m.b+uSunC*vec3(1.02,1.,.97)*m.r+ag*m.g*mix(vec3(1.),vec3(.76,.79,.84),cv);a*=m.b;c*=mix(1.,sh,.5);a*=sh;
 c+=uSunC*cv*low*(m.a)*.030*(.35+2.2*pow(max(mu,0.),5.));
 return vec4(c,a);}
`;
export async function makeSky(F) {
  let R = null, ready = false; const A = CLU, u = { ...U, nz: v(null), fb: v(null), cs: v(new T.Vector4(.22, 0, 0, 0)), cc: v(new T.Vector2()), fr: v(0), m0: v(null), m1: v(null), mk: v(0), mv: v(new T.Vector4()), z: v(0), pc: v(new T.Vector2()) };
  const LV = { cs: v(new T.Vector4()), cc: v(new T.Vector2()) }; // 화면에 그릴 때 쓰는 지금 값(구름 그림은 그리기 시작한 때의 값을 쓴다)
  const map = Array.from({ length: 3 }, () => new T.WebGLRenderTarget(W, H, { type: HF, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping })), atl = new T.WebGLRenderTarget(256, 128, { type: HF, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }), one = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const CIN = 'uniform highp sampler3D nz;';
  const qm = quad(MAP, u, HEADG);
  // 왼쪽: 둥글게 편 하늘 / 오른쪽: 땅에 지는 구름 그늘
  const qa = quad(`${CLO}${MIX}out vec4 o;void main(){if(u.x<.5){vec2 p=(vec2(u.x*2.,u.y)-.5)/.49*1.0;p*=1.;float r=min(dot(p,p),1.);vec3 d=vec3(2.*p.x,1.-r,2.*p.y)/(1.+r);d=normalize(vec3(d.x,max(d.y,.002),d.z));o=clouds(d,false);return;}discard;}`, u, HEADG);
  const qs = quad(`${CLO}out vec4 o;void main(){vec2 p=uClO.xy+(vec2(u.x*2.-1.,u.y)-.5)/uClO.z;vec3 L=uSun;float ly=max(L.y,.06),t=0.,T=THK();for(int i=0;i<10;i++){float h=BASE+T*(float(i)+.5)/10.;vec3 q=vec3(p.x+L.x/ly*h,h,p.y+L.z/ly*h);t+=dens(q,h,cover(q.xz),false,40.)*T/10.;}t/=max(L.y,.25);o=vec4(0.,0.,0.,mix(mix(.36,.13,smoothstep(.3,.8,cs.x)),1.,exp(-t*.020)));}`, u, HEADG);
  const q1 = quad(`out vec4 o;uniform vec2 pc;void main(){float s=0.;for(int i=0;i<9;i++)s+=cloudSun(vec3(pc.x+float(i%3-1)*45.,3.,pc.y+float(i/3-1)*45.));o=vec4(s/9.);}`, u, HEADG);
  const B = bk ? await Promise.all([pattern('noise', 1), pattern('fiber')]) : null; if (B) { B[1].anisotropy = 8; u.nz.value = B[0]; u.fb.value = B[1]; }
  const init = () => {
    if (B) return;
    const rt = R.getRenderTarget(), n3 = new T.WebGL3DRenderTarget(ND, ND, ND, { depthBuffer: false }), x = n3.texture; x.minFilter = x.magFilter = T.LinearFilter; x.wrapS = x.wrapT = x.wrapR = T.RepeatWrapping; const qn = quad(NOISE, u); for (let i = 0; i < ND; i++) { u.z.value = (i + .5) / ND; R.setRenderTarget(n3, i); qn.render(R); } { const gl = R.getContext(); R.state.bindTexture(gl.TEXTURE_3D, R.properties.get(x).__webglTexture); gl.generateMipmap(gl.TEXTURE_3D); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); R.state.unbindTexture(); } u.nz.value = x;
    const fz = lo ? 512 : 1024, f = new T.WebGLRenderTarget(fz, fz, { depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true }); f.texture.anisotropy = 8; R.setRenderTarget(f); quad(FIBER).render(R); u.fb.value = f.texture; R.setRenderTarget(rt);
  };
  // 하늘 그림 석 장: 두 장을 천천히 섞어 보여 주는 동안 셋째 장을 세로 띠로 나눠 그린다
  let a = 0, b = 1, n = 2, x = 0, cyc = 0, key = '', env = 0, fast = 0, busy = false, cover = 0, t0 = 0; const S = new T.Vector4(), drift = U.uCl.value, sunK = new T.Vector3();
  const strip = (rt, x0, x1) => { rt.scissorTest = true; rt.scissor.set(x0, 0, x1 - x0, H); R.setRenderTarget(rt); qm.render(R); rt.scissorTest = false; };
  const pos = map.map(() => new T.Vector4()); const begin = (cam, i) => { pos[i].set(cam.position.x, cam.position.z, drift.y, drift.z); u.cs.value.set(U.uCl.value.x, drift.y, drift.z, 0); u.cc.value.set(cam.position.x, cam.position.z); u.fr.value = cyc++ % 64; };
  const half = (q, left) => { atl.scissorTest = true; atl.scissor.set(left ? 0 : 128, 0, 128, 128); R.setRenderTarget(atl); q.render(R); atl.scissorTest = false; };
  const shade = () => { U.uClO.value.set(350 + 900, -700, 1 / 9000, lerp(1, .55, smooth(.2, .9, U.uCl.value.x))); u.cs.value.x = U.uCl.value.x; const y = u.cs.value.y, z = u.cs.value.z; u.cs.value.y = drift.y; u.cs.value.z = drift.z; S.set(drift.y, drift.z, 0, 0); half(qs, false); u.cs.value.y = y; u.cs.value.z = z; };
  const m = mat({
    name: 'sky', side: T.BackSide, shadow: false, noAir: true, depthWrite: false, uniforms: { nz: u.nz, fb: u.fb, cs: LV.cs, cc: LV.cc, m0: u.m0, m1: u.m1, mk: u.mk, mv: u.mv }, vary: 'vec3 vD;', vert: 'void vert(inout vec3 P,inout vec3 N){vD=position;P=position*4000.+uCam;}',
    frag: `${CLO}${MIX}vec4 frag(){vec3 d=normalize(vD);if(clay())return vec4(vec3(.055,.062,.075),1.);vec3 c=skyTone(sky0(d),d);vec4 k=clouds(d,true);float s=dot(d,uSun),an=acos(clamp(s,-1.,1.))*57.2958,op=k.a;c=c*k.a+k.rgb;
 // 해: 둥근 원반과 눈부신 둘레 빛. 구름이 가리면 함께 흐려진다
 c+=uSunC*(smoothstep(.34,.27,an)*130.*op*op*op+(1.6*exp(-an*an*.9)+.16*exp(-an*.42))*mix(.10,1.,op));${ST.id === 1 ? 'float nt=smoothstep(.085,.035,uSun.y)*k.a;if(nt>0.&&d.y>.12){vec2 q=vec2(atan(d.x,-d.z)*24.,d.y*30.),i=floor(q),f=fract(q)-.5;float h=h21(i+3.);if(h>.965){vec2 o=(h22(i)-.5)*.7;c+=vec3(1.,.95,.88)*nt*smoothstep(.055,.0,length(f-o))*2.2*(h-.95)*20.*smoothstep(.12,.4,d.y);}}' : ''}return vec4(c,1.);}`,
  });
  const o = new T.Mesh(new T.SphereGeometry(1, 32, 20), m); o.frustumCulled = false; o.renderOrder = 50; const f = new T.Vector3();
  return {
    group: o, cover: () => cover, codes: [qm, qa, qs, q1],
    // 첫 구름 그림 두 장을 좁은 띠로 나눠 그린다. 한 번에 그리면 약한 그래픽이 멈춘 것으로 여겨져 꺼진다
    async warm(cam, stage, say) {
      if (ready) return; R = stage.R; const gl = R.getContext(), old = R.getRenderTarget(), N = lo ? 16 : 48; init(); R.setRenderTarget(old); await stage.calm(); const cl = U.uCl.value; key = cl.x.toFixed(3) + ',' + U.uSun.value.toArray().map(q => q.toFixed(3)).join(); begin(cam, 0); pos[1].copy(pos[0]); shade(); R.setRenderTarget(old); await stage.calm();
      for (const i of [0, 1]) for (let j = 0; j < N; j++) { if (i && stage.late()) { u.m0.value = map[0].texture; u.mk.value = 0; R.setRenderTarget(map[1]); qm.render(R); R.setRenderTarget(old); break; } strip(map[i], Math.round(W * j / N), Math.round(W * (j + 1) / N)); R.setRenderTarget(old); say?.((i * N + j + 1) / (2 * N)); await stage.calm(); if (gl.isContextLost()) return; }
      u.m0.value = map[0].texture; u.m1.value = map[1].texture; u.mk.value = 0; half(qa, true); U.uClM.value = atl.texture; R.setRenderTarget(old); ready = true; await stage.calm();
    },
    update(cam, dt, stage) {
      R = stage.R; const old = R.getRenderTarget(), cl = U.uCl.value, L = U.uSun.value; if (!ready) init();
      drift.y += -.80 * 7 * dt; drift.z += -.60 * 7 * dt; // 구름은 바람을 따라 초속 7m 로 흐른다
      const k = cl.x.toFixed(3) + ',' + L.toArray().map(q => q.toFixed(3)).join(), dirty = k !== key; key = k;
      if (!ready) { shadeFirst(); ready = true; } else {
        if (dirty && !stage.light.soft) { fast = 3; } const N = fast > 0 ? 10 : lo ? 200 : 150; if (x === 0) { begin(cam, n); t0 = N; } const s = W / (fast > 0 ? Math.min(t0, N) : t0) /* 막대를 움직이면 그리던 장도 서둘러 끝낸다 */, x1 = Math.min(W, x + s); strip(map[n], Math.floor(x), Math.floor(x1)); x = x1; u.mk.value = clamp(x / W, 0, 1);
        if (x >= W - .5) { [a, b, n] = [b, n, a]; x = 0; u.m0.value = map[a].texture; u.m1.value = map[b].texture; u.mk.value = 0; if (fast > 0) fast--; }
        env++; if (dirty || env % 40 === 0) shade(); if (dirty || env % 5 === 0) half(qa, true);
      }
      LV.cs.value.set(cl.x, drift.y, drift.z, 0); LV.cc.value.set(cam.position.x, cam.position.z);
      { const P = pos[a], Q2 = pos[b], X = cam.position; u.mv.value.set(X.x - P.x - drift.y + P.z, X.z - P.y - drift.z + P.w, X.x - Q2.x - drift.y + Q2.z, X.z - Q2.y - drift.z + Q2.w); }
      // 그늘 그림은 구름과 함께 매 프레임 조금씩 밀어 부드럽게 흐르게 한다
      U.uClO.value.x = 1250 + drift.y - S.x; U.uClO.value.y = -700 + drift.z - S.y;
      const c = smooth(.28, .95, cl.x), E = U.uSunC.value, am = U.uSH.value, sy = Math.max(L.y, 0), g = i => (E.getComponent ? 0 : [E.r, E.g, E.b][i]) * sy / Math.PI * .34 + Math.max(0, [am[0].x + am[1].x, am[0].y + am[1].y, am[0].z + am[1].z][i]) * .45, w = .72 * c; U.uClA.value.set(g(0) * w, g(1) * w, g(2) * w, w);
      if (!busy && env % 12 === 3) { busy = true; u.pc.value.set(cam.position.x, cam.position.z); R.setRenderTarget(one); q1.render(R); const px = new Uint8Array(4); const pr = R.readRenderTargetPixelsAsync(one, 0, 0, 1, 1, px), gl = R.getContext(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); pr.then(() => { cover = clamp((1 - px[0] / 255) / .8, 0, 1); busy = false; }).catch(() => { }); }
      cl.w += (cover - cl.w) * (1 - Math.exp(-dt * 1.5)); R.setRenderTarget(old);
      function shadeFirst() { begin(cam, 0); pos[1].copy(pos[0]); shade(); strip(map[0], 0, W); u.m0.value = u.m1.value = map[0].texture; u.mk.value = 0; R.setRenderTarget(map[1]); qm.render(R); u.m1.value = map[1].texture; half(qa, true); U.uClM.value = atl.texture; }
    },
  };
}
