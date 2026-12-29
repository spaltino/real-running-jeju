// 옷 무늬: 색과 무늬를 식으로 그린다. 자리는 몸이 가만히 선 자세의 좌표(vR, m)라서 천에 붙어 다니고, 가까이 가도 흐려지지 않는다
import { T, lerp } from './core.js';
const lin = h => { const n = parseInt(h.slice(1), 16), f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return new T.Vector3(f(n >> 16), f(n >> 8 & 255), f(n & 255)); };
// 무늬마다 함수 하나: p 자리(m), q 재는 높이(키 176cm 몸 기준), sl 소매면 1, px 화소 하나의 크기(mm), a 바탕색을 고친다
const PRINT = {
  plain: 'void print_(vec3 p,float q,float sl,float px,inout vec3 a){}',
  // 바람결: 왼쪽 아래에서 오른쪽 위로 비껴 흐르는 가는 줄 다발. 앞뒤가 한 장으로 이어진다
  wind: `void print_(vec3 p,float q,float sl,float px,inout vec3 a){float k=1./uWK.x;vec2 w=vec2(p.x,p.y+.10*p.z)*k;w.y+=.012*sin(w.x*9.+p.z*7.)-w.x*w.x*.45;float u=dot(w,vec2(.77,.64)),c=dot(w,vec2(-.64,.77))+p.z*.55*k,z=p.z*2.2;/* 앞뒤 자리도 섞어 옆과 소매에서도 비스듬히 돈다 */
float on=smoothstep(.42,.68,vn3(vec3(c*9.+9.,u*2.2,z*1.4+20.))),b=vn3(vec3(c*26.+5.,u*2.,z+8.));
a=mix(a,uWC[4],smoothstep(.50,.85,vn3(vec3(c*14.,u*1.6,z+3.)))*.35*smoothstep(1.0,1.2,q));a=mix(a,uWC[3],smoothstep(.50,.92,b)*(.10+.16*on));
/* 끝이 뾰족한 가는 붓자국 세 겹: 굵은 것은 드물고, 가는 것은 빽빽하다 */float e=px*.035,s0=smoothstep(.70-e,.80+e,vn3(vec3(c*120.,u*5.5,z+31.))),s1=smoothstep(.64-e*2.,.78+e*2.,vn3(vec3(c*230.+3.,u*7.,z+47.))),s2=smoothstep(.62,.78,vn3(vec3(c*400.+3.,u*9.,z+13.)))*fade(3.0,px),w0=mix(.16,1.,on);
a=mix(a,mix(uWC[3],uWC[2],.35),s1*w0*.62*uWK.y);a=mix(a,uWC[2],s0*w0*.92*uWK.y);a=mix(a,uWC[2],s2*w0*.40*uWK.y);}`,
  // 현무암 균열: 공간을 나눈 다각형 조각의 경계. 겉면을 따라 잰 거리로 굵기를 고르게 한다. 어깨는 빽빽하고 밑단으로 갈수록 끊긴다
  crack: `vec3 h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
void print_(vec3 p,float q,float sl,float px,inout vec3 a){vec3 n=normalize(cross(dFdx(p),dFdy(p)));float up=smoothstep(.90,1.30,q);if(sl>.5)up=max(up,.8);float br=smoothstep(-.12,.14,up-.95*vn3(p*17.+3.)+.20)*smoothstep(.09,.20,up);if(br<.004)return;
vec3 x=(p+vec3(vn3(p*22.),vn3(p*22.+9.),vn3(p*22.+17.))*.016)/(.047*uWK.x)+40.,i=floor(x),f=x-i,mr=vec3(0.),mg=vec3(0.);float md=9.;
for(int u=-1;u<2;u++)for(int v=-1;v<2;v++)for(int w=-1;w<2;w++){vec3 g=vec3(u,v,w),r=g+.12+.76*h3(i+g)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
float e=9.;for(int u=-1;u<2;u++)for(int v=-1;v<2;v++)for(int w=-1;w<2;w++){vec3 g=vec3(u,v,w),r=g+.12+.76*h3(i+g)-f,b=r-mr;float l=length(b);if(l<.01)continue;b/=l;float t=dot(b,n);e=min(e,dot(.5*(mr+r),b)/max(sqrt(1.-t*t),.35)+.16*smoothstep(.80,.93,abs(t)));/* 겉면과 나란한 벽은 넓게 번지므로 지운다 */}
e*=47.*uWK.x;float id=h3(i+mg+5.).x;a=mix(a,uWC[4],id*.8*smoothstep(0.,.2,br));
float w=mix(1.2,3.1,up)*uWK.y*(.75+.5*vn3(p*40.)),c=smoothstep(w+px*.6,w-px*.6,e)*min(1.,2.*w/px);a=mix(a,uWC[3],smoothstep(w+7.,w,e)*.30*br*up);a=mix(a,uWC[2],c*br);}`,
  // 물결: 끝이 말린 물마루가 줄줄이 겹친다. 몸통은 몸을 한 바퀴 돌며 이어지고, 소매는 팔을 한 바퀴 돈다
  wave: `void print_(vec3 p,float q,float sl,float px,inout vec3 a){float N,u,v,R,fadeT;if(sl>.5){vec3 o=vec3(sign(p.x)*uAr[0].x,uAr[0].yz),d=vec3(sign(p.x)*uAr[1].x,uAr[1].yz),r=p-o;v=dot(r,d);r-=d*v;vec3 e=normalize(cross(d,vec3(0.,0.,1.)));u=atan(dot(r,e),r.z)/(2.*PI);N=3.;R=.115/uWK.x;v=(uWK.z-v);fadeT=smoothstep(.115,.055,v);}else{u=atan(p.x/.18,(p.z+.015)/.115)/(2.*PI);N=6.;R=.140/uWK.x;v=p.y-uY.y;fadeT=smoothstep(1.335,1.245,q+.03*sin(u*12.56+1.));}
if(fadeT<=0.)return;float H=.066/uWK.x,A=.030/uWK.x;vec3 b0=a;float r0=ceil((v+A)/H);vec3 ot=a;float al=0.;
for(int k=0;k<3;k++){float r=r0+1.-float(k),yy=v-(r-1.)*H,ph=.5*r+.11*sin(r*2.4),x=u*N+ph,am=.85+.15*sin(r*1.7);float d=fract(-x),Ak=A*am;/* d: 물마루에서 왼쪽으로 잰 거리(0~1) */
float g=exp(-pow(d/.36,1.7)),hh=Ak*(2.*g-1.)-.010*sin(d*6.283)*step(d,1.),dh=Ak*2.*g*1.7*pow(max(d,.001)/.36,.7)/.36/R,sc=1./sqrt(1.+dh*dh);float dx=(d>.5?1.-d:-d)*R,rr=length(vec2(dx,yy)),th=atan(dx,yy);if(th<0.)th+=2.*PI;
float body=max((hh-yy)*sc,Ak-rr);if(body<-.004)continue;float in_=smoothstep(-px*.0006,px*.0006,body);
float sp=9.;for(int j=0;j<3;j++){float t=th+float(j)*2.*PI;if(t<8.6)sp=min(sp,abs(rr-Ak*(1.-.098*t)));}
float le=abs(hh-yy)*sc,l1=min(d<.93?le:9.,sp),l2=9.;for(int j=1;j<4;j++)l2=min(l2,abs(hh-yy-.0085*float(j)-.006*d*float(j))*sc);l2=rr<Ak*1.06?9.:l2;
float w1=.0017*uWK.y,w2=.0009*uWK.y,pm=px*.0006;vec3 fc=mix(b0,uWC[4],.35*smoothstep(0.,.06,Ak-yy));fc=mix(fc,uWC[3],.22*smoothstep(.040,.0,Ak-yy));
float c1=smoothstep(w1+pm,w1-pm,l1)*min(1.,w1*2000./px),c2=smoothstep(w2+pm,w2-pm,l2)*min(1.,w2*2000./px)*smoothstep(.05,.02,hh-yy);fc=mix(fc,uWC[3],c2*.75);fc=mix(fc,uWC[2],c1);ot=mix(ot,fc,in_);ot=mix(ot,uWC[2],c1*(1.-in_));}
a=mix(a,ot,fadeT);}`,
  // 등고선: 오름을 위에서 본 지도. 부드러운 언덕의 높이를 겉면을 따라 같은 굵기의 선으로
  contour: `void hill(vec3 k,float f,float m,vec3 p,inout float h,inout vec3 g){float t=dot(k,p)+f;h+=m*sin(t);g+=m*cos(t)*k;}void peak(vec3 c,float r,float m,vec3 p,inout float h,inout vec3 g){vec3 d=(p-c)/r;float e=m*exp(-dot(d,d));h+=e;g-=2.*e*d/r;}
void print_(vec3 p,float q,float sl,float px,inout vec3 a){vec3 n=normalize(cross(dFdx(p),dFdy(p))),x=p/uWK.x,g=vec3(0.);float h=0.;x.y-=uY.y;hill(vec3(11.,6.,-7.),1.,.55,x,h,g);hill(vec3(-7.,13.,9.),2.4,.45,x,h,g);hill(vec3(17.,-11.,12.),4.,.24,x,h,g);hill(vec3(-21.,-17.,8.),.7,.15,x,h,g);hill(vec3(9.,31.,-23.),5.1,.08,x,h,g);peak(vec3(.055,.03,.13),.105,1.7,x,h,g);peak(vec3(-.045,.045,-.12),.120,2.0,x,h,g);peak(vec3(.07,-.20,-.10),.09,1.1,x,h,g);peak(vec3(-.07,-.19,.11),.09,1.1,x,h,g);
const float K=11.;g-=n*dot(g,n);float s=h*K,l=max(length(g)*K,8.)*.001/uWK.x,d=abs(fract(s)-.5)/l,s4=s/4.,d4=abs(fract(s4+.125)-.5)/l*4.;d=abs(fract(s-.5)-.5)/l;d4=abs(fract(s4-.5)-.5)*4./l;
a=mix(a,uWC[4],smoothstep(.2,2.6,h)*.42);float w=1.15*uWK.y,w4=2.0*uWK.y,c=smoothstep(w+px*.6,w-px*.6,d)*min(1.,2.*w/px),c4=smoothstep(w4+px*.6,w4-px*.6,d4)*min(1.,2.*w4/px),dn=smoothstep(.55,.25,l*px);a=mix(a,uWC[3],c*.85*dn);a=mix(a,uWC[2],c4*.95*mix(.5,1.,dn));}`,
};
// 옷 하나의 그릴 거리: 색 바꾸는 셰이더 조각과 값
// 반바지 옆선이 있는 앞뒤 자리(위, 밑단): 가장 바깥에 있는 점들의 가운데
function sideZ(D) {
  const p = D.geo.cloth.hi.attributes.position.array, e = D.geo.cloth.hi.attributes.ae.array, P = []; for (let i = 0; i < p.length / 3; i++) if (e[i * 4] === 1) P.push([Math.abs(p[i * 3]), p[i * 3 + 1], p[i * 3 + 2]]);
  let a = 9, b = -9; for (const q of P) a = Math.min(a, q[1]), b = Math.max(b, q[1]); const at = y => { const s = P.filter(q => Math.abs(q[1] - y) < .02), m = Math.max(...s.map(q => q[0])), o = s.filter(q => q[0] > m - .012); return o.reduce((s, q) => s + q[2], 0) / o.length; }; const y0 = a + .03, y1 = lerp(a, b, .7); return new T.Vector4(y0, y1, at(y0), at(y1));
}
export function wearOf(w, D) {
  const t = w.tee, s = w.shorts, B = D.J.bones, b = B.find(b => b[0] === 'LeftArm'), o = new T.Vector3(b[2], b[3], b[4]), d = new T.Vector3(b[5], b[6], b[7]).sub(o), L = d.length(); d.normalize();
  return {
    un: { uWC: { value: [t.top, t.low, ...t.ink, s.base, s.side, s.edge, t.cuff || t.top, t.neck || t.top].map(lin) }, uWK: { value: new T.Vector4(t.size || 1, t.line || 1, L * .60, s.width) }, uWG: { value: new T.Vector4(t.from, t.to, t.cuff ? 1 : 0, t.neck ? 1 : 0) }, uAr: { value: [o, d] }, uWZ: { value: D.sideZ ??= sideZ(D) } },
    glsl: `uniform vec3 uWC[10];uniform vec4 uWK,uWG,uWZ;uniform vec3 uAr[2];\n${PRINT[t.print] || PRINT.plain}
vec3 dye(vec3 p,float sho,float sl,float hem,float nk,float px){float q=1.30+(p.y-uY.y)*.118/(uY.x-uY.y);vec3 a;
if(sho>.5){a=uWC[5];// 바깥 옆의 다른 색 판: 밑단으로 갈수록 넓어진다
float h=clamp((p.y-uWZ.x)/(uWZ.y-uWZ.x),0.,1.3),t=1.-min(h,1.),z=abs(p.z-mix(uWZ.z,uWZ.w,h)),w=uWK.w*(.55+.75*t*t),on=step(.085,abs(p.x)),e=px*.0006;a=mix(a,uWC[7],on*smoothstep(w+.0042+e,w+.0042-e,z));a=mix(a,uWC[6],on*smoothstep(w+e,w-e,z));return a;}
a=mix(uWC[1],uWC[0],smoothstep(uWG.y,uWG.x,sl>.5?max(q,1.27):q));print_(p,q,sl,px,a);float e=px*.0006;if(sl>.5)a=mix(a,uWC[8],uWG.z*smoothstep(.0150+e,.0150-e,hem));a=mix(a,uWC[9]*mix(.80,1.,uWG.w),smoothstep(.0145+e,.0145-e,nk));return a;}`,
  };
}
