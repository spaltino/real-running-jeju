// 초가을 사계리의 풀과 나무: 바람에 눕는 긴 풀, 억새, 잎 넓은 풀과 바닷가 덤불, 들꽃, 밭의 채소, 곰솔
import { T, U, Q, SAFE, mat, cast, CAST, rng, clamp, breath, lerp, smooth, tex } from './core.js';
import { ST } from './stages.js';
import { Site, Field, View, Planter, hash, noise, fbm2 } from './scatter.js';
import { PV, PF, GC, Wind } from './plantlight.js';
import { Pines } from './trees.js';
const lo = Q.lo;
// 풀과 억새를 장면에 넣지 않는다: 윈도우 내장 그래픽은 풀을 처음 그릴 때 그래픽이 끊긴다. ?nograss=1 은 어디서나 끄고, ?nograss=0 은 다시 켠다
const NG = Q.arg.get('nograss') === '1' || SAFE && Q.arg.get('nograss') !== '0';
// 풀잎 띠 하나 = 세로 마디 S 개. position = (몇 번째 잎, 뿌리에서 끝까지 0~1, 왼쪽 -1 / 오른쪽 1)
export function blades(n, S) { const p = [], ix = []; for (let b = 0; b < n; b++) { const o = p.length / 3; for (let i = 0; i < S; i++) { const t = i / S; p.push(b, t, -1, b, t, 1); } p.push(b, 1, 0); for (let i = 0; i < S - 1; i++) { const k = o + i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } const k = o + (S - 1) * 2; ix.push(k, k + 1, k + 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }
// 네모 카드 n 장, 세로 마디 S 개
export function cards(n, S) { const p = [], ix = []; for (let b = 0; b < n; b++) { const o = p.length / 3; for (let i = 0; i <= S; i++) p.push(b, i / S, -1, b, i / S, 1); for (let i = 0; i < S; i++) { const k = o + i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; }
// 심은 자리마다 담는 값: iA = 자리, 난수 / iB = 키(/1.6m), 마른 정도, 밝기, 순번 / iC = 땅의 기울기, 하늘 보임, 금빛 / iD = 풀밭 겉면의 기울기, 눕는 방향, 눕는 정도
const ATT = /* glsl */`in vec4 iA,iB,iC,iD;uniform vec4 uK;uniform vec2 uI; // uK = 성겨지기 시작하는 거리, 지수, 사라지기 시작, 다 사라짐 / uI = 나타나기 시작, 다 나타남
float keepAt(float D){return min(1.,pow(uK.x/max(D,.1),uK.y))*(1.-smoothstep(uK.z,uK.w,D))*KIN;}`;
// 풀밭 전체에 겹쳐 쓰는 빛: 덩어리마다 밝은 쪽과 그늘진 쪽, 뿌리로 갈수록 짙은 그늘
const CANOPY = /* glsl */`
const vec3 MS=vec3(.062,.070,.020); // 잎 사이를 여러 번 튀어 다니는 햇빛: 그늘 속 풀도 노르스름한 초록으로 밝다
void canopy(vec3 up,out vec3 cn,out float lump){cn=normalize(vec3(iD.x*2.-1.,.55,iD.y*2.-1.));lump=clamp(.5+.5*dot(normalize(cn+up*.6),uSun)/max(uSun.y*.5+.5,.4),0.,1.2);}
// 해가 풀밭을 지나는 길이(m). 해를 바라보는 비탈은 짧고, 키 큰 풀은 성기게 서 있어 키만큼 다 어두워지지는 않는다
float pathLen(vec3 up,float H){return H/(1.+.9*H)*.95/max(dot(up,uSun),.30);}
void lean(vec3 O,float gust,out vec2 comb,out vec2 w){comb=vec2(cos(iD.z*6.2832),sin(iD.z*6.2832))*iD.w;w=windT(O.xz)*gust;}
`;
// 풀포기: 잎마다 뿌리 자리, 방향, 길이, 휘는 정도가 다르고 심긴 자리마다 또 달라서 똑같은 포기가 없다
const BLADE = /* glsl */`${ATT}uniform vec4 uN; // 포기당 잎 수(가까이), 줄기 시작하는 거리, 가장 적은 수, 잎 폭 배율
${GC}${PV}${CANOPY}
#ifdef DEPTH
#define NOV
#else
#define NOV vC=vec3(0.);vS=vC;vA=vC;vI=vC;vU=vec2(0.)
#endif
void vert(inout vec3 P,inout vec3 N){float id=position.x,t=position.y,sd=position.z,seed=iA.w;vec3 O=iA.xyz;float D=distance(O,uCam);
 vec4 r=h42(vec2(id*1.37+seed*.731,seed*1.913+id*.219)),q=h42(vec2(seed*2.17-id*.633,id*1.71+seed*.377));
 float nb=max(uN.x*min(1.,uN.y/max(D,.1)),uN.z),fd=clamp((keepAt(D)*1.12-iB.w)/.12,0.,1.)*clamp(nb-id,0.,1.);
 if(fd<=0.){P=vec3(0.,-1e4,0.);NOV;return;}
 float H=iB.x*HS,old=step(.93-iB.y*.34,r.w)*OLD,yaw=r.x*6.2832,L=H*mix(.55,1.12,r.y)*(1.+.35*step(.93,q.x))*mix(1.,.75,old);
 vec2 dir=vec2(cos(yaw),sin(yaw)),comb,w;lean(O,1.,comb,w);float R=(.03+.11*sqrt(q.w))*SPREAD,of=yaw+(r.z-.5)*2.2;vec2 off=vec2(cos(of),sin(of))*R;
 vec3 up=normalize(vec3(iC.x*2.-1.,1.,iC.y*2.-1.));vec3 B=O+vec3(off.x,-dot(off,up.xz)/up.y-.015,off.y);
 // 밖으로 벌어지며 솟았다가 끝은 제 무게와 바람에 눕는다
 float gu=length(w),a0=.10+.42*q.y+.35*old,a1=a0+BEND+1.45*q.z+.25*old;
 vec2 h0=dir*sin(a0)+comb*.38+w*.10,h1=dir*sin(min(a1,1.55))*1.1+comb*1.05+w*(.42+.25*q.x);
 float fl=sin(uT*(4.+4.*r.y)+id*2.1+O.x*3.)*(.03+.07*gu)*(.4+q.x);h1+=vec2(-dir.y,dir.x)*fl;
 vec2 rd=B.xz-uRun.xz;float rl=length(rd),pu=smoothstep(uRun.w*2.4,uRun.w*.6,rl)*step(abs(uRun.y-O.y),1.);h0+=rd/max(rl,.05)*pu*1.3;h1+=rd/max(rl,.05)*pu*2.2; // 달리는 사람이 지나가면 옆으로 눕는다
 vec3 d0=normalize(vec3(h0.x,cos(a0),h0.y)+up*vec3(.6,.25,.6)),d1=normalize(vec3(h1.x,cos(a1)*.9-gu*.10-pu*.5,h1.y)+vec3(up.x,0.,up.z)*.5),T0;
 vec3 q1=arc(d0,d1,t,T0)*L*fd;q1*=smoothstep(.22,.6,distance(B+q1,uCam)); // 카메라에 닿을 듯한 잎은 치운다
 vec3 sv=normalize(vec3(-dir.y,0.,dir.x)+vec3(0.,(q.x-.5)*1.0*t,0.)+vec3(dir.x,0.,dir.y)*(q.w-.5)*1.4);sv=normalize(sv-T0*dot(sv,T0));vec3 F=normalize(cross(T0,sv));
 float wd=mix(.0028,.0058,q.z)*(.65+.7*H)*smoothstep(-.05,.22,H)*WD*(t<.3?mix(.7,1.,t/.3):1.-pow((t-.3)/.7,2.2))*uN.w;wd=max(wd,pxAt(D)*.52*(1.-.6*t*t));
 wd*=step(.002,fd);P=B+q1+sv*sd*wd;if(dot(F,P-uCam)>0.)F=-F;N=normalize(F+sv*sd*.6);
#ifndef DEPTH
 float hr=max(P.y-O.y,0.),dp=clamp(1.-hr/max(H*.72,.04),0.,1.),dry=max(old*.9,step(1.-iB.y*.35,q.w)*.8),lump;vec3 cn;canopy(up,cn,lump);
 vC=grassCol(clamp(iC.w*1.1-.05+(r.y-.5)*.5,0.,1.),dry,vec2(q.x,r.z),t)*(.62+.72*iB.z)*(.86+.28*r.y);
 float thr=exp(-dp*pathLen(up,H)*2.0)*mix(.62,1.2,lump*lump); // 해 쪽으로 풀잎을 몇 겹이나 지나는가
 float sh=shV(B+q1,.05+.30*q.w,q.y); // 바로 옆 풀의 그늘은 위의 식이 맡고, 여기서는 조금 떨어진 것의 그림자만 읽는다
 vS=uSunC*sh*thr;vec3 an=normalize(vec3(N.x*.4+cn.x*.4,1.,N.z*.4+cn.z*.4));vA=ambient(an)*iC.z*mix(1.,.16,dp)*(.75+.25*lump)+MS*uSunC*mix(sh,1.,.3)*exp(-dp*1.9)*(.55+.45*lump);
 vec3 ta,ai;airV(P,ta,ai);vC*=ta;vI=ai;vU=vec2(sd,t);
#endif
}`;
const BLADEF = /* glsl */`${PF}vec4 frag(){vec3 N=normalize(vN);if(clay()){vec3 g=vec3(.40,.37,.34);return vec4(g*(vS*(max(dot(N,uSun),0.)*.8+.15)/PI+vA)+vI,1.);}vec3 c=vC;
#ifdef NEAR
 float u=abs(vU.x),fw=fwidth(vU.x),vis=smoothstep(.5,.12,fw);c*=1.+vis*(.22*smoothstep(.22,.0,u)-.10*smoothstep(.12,.3,abs(fract(vU.x*3.5+.5)-.5))); // 가운데 잎맥과 가는 줄
#endif
 return vec4(leafLit(c,N,vS,vA,.6,1.)+vI,1.);}`;
// 풀 카드: 가까운 풀잎과 똑같은 색과 빛을 쓰고, 잎 모양만 그림에서 읽는다. 그림 r = 잎마다 다른 난수, g = 뿌리~끝, b = 잎의 기운 정도, a = 잎이 있는 곳
const CARD = /* glsl */`${ATT}uniform vec4 uW; // 카드 폭(키의 배수), 키 배율, 포기 퍼짐(m), 그림 되풀이
${PV}${CANOPY}
void vert(inout vec3 P,inout vec3 N){float id=position.x,t=position.y,sd=position.z,seed=iA.w;vec3 O=iA.xyz;float D=distance(O,uCam);vec4 r=h42(vec2(id*1.37+seed*.731,seed*1.913+id*.219));
#ifdef DEPTH
 float fd=1.;
#else
 float fd=clamp((keepAt(D)*1.12-iB.w)/.12,0.,1.);
#endif
 if(fd<=0.){P=vec3(0.,-1e4,0.);return;}
 float H=iB.x*HS*uW.y,in_=smoothstep(uI.x,uI.y,D),L=H*mix(.85,1.25,r.y)*fd*mix(.50,1.,in_)*smoothstep(1.,3.4,D),W=max(H,.16)*uW.x*mix(.85,1.2,r.z)*step(.002,fd);vec2 comb,w;lean(O,1.,comb,w);vec3 up=normalize(vec3(iC.x*2.-1.,1.,iC.y*2.-1.));
 // 카드는 늘 반쯤은 카메라를 본다(옆에서 보면 선처럼 보이므로)
 vec2 v=normalize(O.xz-uCam.xz+vec2(1e-3)),a=vec2(cos(r.x*6.2832),sin(r.x*6.2832)),s;
#ifdef DEPTH
 s=a;v=vec2(-a.y,a.x);
#else
 s=normalize(vec2(-v.y,v.x)+a*.75);
#endif
 vec2 off=(h22(vec2(seed*3.1+id,id*7.7+seed))-.5)*2.*uW.z,lc=comb*.45+w*(.30+.2*r.w),tilt=vec2(-s.y,s.x)*(r.w-.5)*.5;
 vec3 B=O+vec3(off.x,-dot(off,up.xz)/up.y-.03,off.y),S=normalize(vec3(s.x,-dot(s,up.xz)/up.y,s.y)),d0=normalize(vec3(lc.x*.4+tilt.x,1.,lc.y*.4+tilt.y)+up*.3),d1=normalize(vec3(lc.x*1.6+tilt.x,.75-.15*length(w),lc.y*1.6+tilt.y)),T0;
 P=B+S*sd*W*.5+arc(d0,d1,t,T0)*L*1.02;vec3 F=normalize(cross(S,T0));if(dot(F,P-uCam)>0.)F=-F;N=F;
 float fl=r.w<.5?1.:-1.,k=floor(fract(r.z*7.31)*4.);vU=vec2((k+.5+sd*fl*.5*uW.w)*.25,t);
#ifndef DEPTH
 float lump;vec3 cn;canopy(up,cn,lump);vS3=vec4(S*fl,pathLen(up,H)*2.4);
 vG=vec4(iC.w*1.1-.05,iB.y,(.62+.72*iB.z)*(.9+.2*r.y),r.y);vTop=mix(.52,1.12,in_);float sh=shV(B+vec3(0.,H*mix(.35,.8,t)+.05,0.),.03,r.y);
 vS=uSunC*sh*mix(.55,1.15,lump*lump);vA=ambient(normalize(vec3(cn.x*.5,1.,cn.z*.5)))*iC.z*(.75+.25*lump);vM=MS*uSunC*mix(sh,1.,.3)*(.5+.5*lump);vec3 ta,ai;airV(P,ta,ai);vTa=ta;vI=ai;
#endif
}`;
const CARDF = /* glsl */`${GC}${PF}vec4 frag(){vec4 x=texture(uGT,vU);float t=x.g/max(x.a,.02),rr=clamp(x.r/max(x.a,.02),0.,1.),nn=x.b/max(x.a,.02)*2.-1.;vec3 N=normalize(vN+normalize(vS3.xyz)*nn*1.3+vec3(0.,.25,0.));float dp=clamp(1.-vU.y*vTop,0.,1.),thr=exp(-dp*vS3.w);vec3 A=vA*mix(1.,.16,dp)+vM*exp(-dp*1.9);
 if(clay()){vec3 g=vec3(.40,.37,.34);return vec4(g*(vS*thr*(max(dot(N,uSun),0.)*.8+.15)/PI+A)+vI,1.);}
 float r2=fract(rr*7.13+vG.w),dry=step(1.-vG.y*.34,fract(rr*3.7+vG.w*5.))*.85;vec3 c=grassCol(clamp(vG.x+(rr-.5)*.5,0.,1.),dry,vec2(rr,r2),t)*vG.z*(.86+.28*r2);
 return vec4(leafLit(c*vTa,N,vS*thr,A,.25,1.)+vI,1.);}`;
// 억새 이삭: 가는 대 끝에 은빛 털이 달린 카드. position.y 가 음수면 대, 0~1 이면 이삭
const PLUME = /* glsl */`${ATT}uniform float uPN;
${PV}${CANOPY}
void vert(inout vec3 P,inout vec3 N){float id=position.x,t=position.y,sd=position.z,seed=iA.w;vec3 O=iA.xyz;float D=distance(O,uCam);vec4 r=h42(vec2(id*2.37+seed*.531,seed*1.313+id*.419)),q=h42(vec2(seed*1.17-id*.833,id*1.31+seed*.577));
#ifdef DEPTH
 float fd=1.;
#else
 float fd=clamp((keepAt(D)*1.12-iB.w)/.12,0.,1.)*clamp(max(6.*min(1.,26./D),2.)-id,0.,1.)*smoothstep(.55,1.15,distance(O.xz,uCam.xz)); // 카메라 바로 앞의 줄기는 치운다
#endif
 if(fd<=0.){P=vec3(0.,-1e4,0.);return;}
 float H=iB.x*HS,L=H*mix(.92,1.22,r.x)*fd,big=1.+.012*max(D-18.,0.);vec2 comb,w;lean(O,1.25,comb,w);float an=r.y*6.2832;vec2 dir=vec2(cos(an),sin(an)),off=dir*.16*sqrt(r.z);vec3 up=normalize(vec3(iC.x*2.-1.,1.,iC.y*2.-1.));
 float ph=uT*(1.7+.5*q.x)+r.w*6.28+dot(O.xz,vec2(.35,.22));vec2 sw=w*.34+vec2(sin(ph),cos(ph*.83))*.022*(1.+2.*length(w)); // 같은 바람에 함께 일렁인다
 vec3 d0=normalize(vec3(dir*.10+comb*.10+sw*.4,1.).xzy),d1=normalize(vec3(dir*.22+comb*.42+sw*1.5,.95).xzy),T0,B=O+vec3(off.x,-dot(off,up.xz)/up.y-.03,off.y),top=arc(d0,d1,1.,T0)*L;
 vec3 vd=normalize(O-uCam);
#ifdef DEPTH
 vd=normalize(uSun+vec3(0.,.001,0.));
#endif
 if(t<0.){float u=1.+t;P=B+arc(d0,d1,u,T0)*L;if(u>.99){vec2 fl=comb*.55+w*.75+dir*.22;vec3 T1;P+=arc(T0,normalize(vec3(T0.x+fl.x,.72-.25*length(w),T0.z+fl.y)),.13,T1)*mix(.34,.50,q.y)*fd*min(big,1.6);} /* 이삭 그림의 맨 아래는 비어 있어 줄기를 이삭 속까지 잇는다 */ vec3 S=normalize(cross(T0,vd));P+=S*sd*max(.0022*(1.-.6*u),pxAt(D)*.40)*step(.01,fd);vU=vec2(sd,-1.);}
 else{float pl=mix(.34,.50,q.y)*fd*min(big,1.6),pw=pl*.27*min(big,2.2);vec2 fl=comb*.55+w*.75+dir*.22;vec3 e0=T0,e1=normalize(vec3(T0.x+fl.x,.72-.25*length(w),T0.z+fl.y)),T1;P=B+top+arc(e0,e1,t,T1)*pl;vec3 S=normalize(cross(T1,vd));P+=S*sd*pw*.5;float f=dot(S.xz,fl)>0.?1.:-1.;float k=floor(q.z*4.),mir=(k==0.||k==3.)?-1.:1.;vU=vec2((1344.+176.*(k+.5+sd*f*mir*.485))/2048.,1.-(765.-t*700.)/1024.);T0=T1;}
 N=normalize(-vd+T0*.2);
#ifndef DEPTH
 float lump;vec3 cn;canopy(up,cn,lump);float hr=clamp((P.y-O.y)/max(H,.1),0.,1.);vS=uSunC*shV(P,.10+.2*q.w,q.x)*mix(.25,1.,smoothstep(.45,.95,hr));vA=ambient(normalize(vec3(N.x*.5,.9,N.z*.5)))*iC.z*mix(.35,1.,smoothstep(.4,1.,hr))+MS*uSunC*.6;vec3 ta,ai;airV(P,ta,ai);vTa=ta*mix(.62,.92,q.w)*mix(vec3(1.,.93,.77),vec3(.92,.74,.52),step(.7,r.z)*.7);vI=ai;
#endif
}`;
const PLUMEA = `uniform sampler2D uPT;float alpha(){return vU.y<0.?1.:texture(uPT,vU,-.7).a*1.15;}`, PLUMEF = /* glsl */`${PF}vec4 frag(){vec3 c=vU.y<0.?vec3(.30,.27,.10):texture(uPT,vU).rgb,N=normalize(vN);vec3 V=normalize(uCam-vP);if(clay())c=vec3(.45);float nl=dot(N,uSun),f=max(dot(-V,uSun),0.);f=.35*f+1.5*f*f*f*f*f*f;
 vec3 k=vS*(max(nl*.6+.4,0.)*.75+(vU.y<0.?0.:1.)*(.25*max(-nl,0.)+f)*vec3(1.05,1.,.88));return vec4(c*vTa*(k/PI+vA)+vI,1.);}
#define fwidth(x) max(fwidth(x),.75)
`; // 털은 가장자리가 부드럽게 비치도록 구멍을 반투명에 가깝게 뚫는다
const VARY = 'vec3 vC;vec3 vS;vec3 vA;vec3 vI;vec2 vU;', VARL = 'vec3 vS;vec3 vA;vec3 vTa;vec3 vI;vec2 vU;float vGl;', VARP = 'vec3 vS;vec3 vA;vec3 vTa;vec3 vI;vec2 vU;', VARC = 'float vTop;vec3 vM;vec4 vS3;vec4 vG;vec3 vS;vec3 vA;vec3 vTa;vec3 vI;vec2 vU;';
// 카드에 쓸 풀 그림 네 칸을 그린다. 멀리서 작아져도 풀이 성겨 보이지 않게, 작은 그림(밉맵)마다 채워진 넓이를 맞춘다
async function grassTex(W = 1024, H = 256, n = 4) {
  const R = rng(77), w = W / n, D = new Float32Array(W * H * 4); for (let k = 0; k < n; k++) for (let b = 0; b < 72; b++) { await breath();
    const g = R(), x0 = .5 + (R() - .5) * .62, dir = (x0 - .5) * 1.1 + (R() - .5) * .9, len = (.55 + .45 * R()) * (b < 12 ? .8 : 1), bend = dir * (.35 + .75 * R()), dr = R(), sag = Math.abs(bend) * .55, wd = (.0040 + .0050 * R()) * w * (.8 + .4 * len), nx = R() * 2 - 1, N = 260;
    for (let i = 0; i <= N; i++) { const t = i / N, px = clamp((x0 + (dir * .18 * t + bend * .42 * t * t)), .012, .988) * w, py = (len * t * (1 - sag * .45 * t * t)) * (H - 3), r = wd * (t < .25 ? .75 + t : 1 - ((t - .25) / .75) ** 2.4) + .35; for (let y = Math.max(0, Math.floor(py - r - 1)); y <= Math.min(H - 1, Math.ceil(py + r + 1)); y++) for (let x = Math.floor(px - r - 1); x <= Math.ceil(px + r + 1); x++) { if (x < 1 || x >= w - 1) continue; const d = Math.hypot(x + .5 - px, y + .5 - py), a = clamp(r - d + .5, 0, 1); if (a <= 0) continue; const o = (y * W + k * w + x) * 4, u = (x + .5 - px) / Math.max(r, .5), v = [g, t, clamp(.5 + .30 * nx + .28 * u, 0, 1), 1]; for (let c = 0; c < 4; c++) D[o + c] = D[o + c] * (1 - a) + v[c] * a; } } }
  return mips(D, W, H, true);
}
// 채워진 넓이를 지키는 밉맵. 색은 알파를 곱한 채로 두었다가 셰이더에서 나눈다(pre) 또는 여기서 나눠 둔다
export function mips(D, W, H, pre) {
  const cov = (A, n) => { let c = 0; for (let i = 3; i < n; i += 4) if (A[i] >= .5) c++; return c / (n / 4); }, c0 = cov(D, D.length), M = []; let A = D, w = W, h = H;
  for (; ;) { let k = 1; if (M.length) { let a = .2, b = 6; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; let c = 0; for (let j = 3; j < A.length; j += 4) if (A[j] * m >= .5) c++; if (c / (A.length / 4) < c0) a = m; else b = m; } k = (a + b) / 2; } const o = new Uint8Array(w * h * 4); for (let i = 0; i < o.length; i += 4) { const s = pre ? Math.min(k, 1 / Math.max(A[i + 3], 1e-3)) : 1; for (let c = 0; c < 3; c++) o[i + c] = clamp(A[i + c] * s, 0, 1) * 255 + .5; o[i + 3] = clamp(A[i + 3] * k, 0, 1) * 255 + .5; } M.push({ data: o, width: w, height: h }); if (w === 1 && h === 1) break;
    const nw = Math.max(1, w >> 1), nh = Math.max(1, h >> 1), B = new Float32Array(nw * nh * 4); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let c = 0; c < 4; c++) { let s = 0; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) s += A[(Math.min(h - 1, y * 2 + b) * w + Math.min(w - 1, x * 2 + a)) * 4 + c]; B[(y * nw + x) * 4 + c] = s / 4; } A = B; w = nw; h = nh; }
  const t = new T.DataTexture(M[0].data, W, H, T.RGBAFormat, T.UnsignedByteType); t.mipmaps = M; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.wrapT = T.ClampToEdgeWrapping; t.anisotropy = lo ? 2 : 4; t.needsUpdate = true; return t;
}
// ---- 잎 넓은 풀, 고사리, 덤불, 들꽃: 잎 한 장 한 장을 휘고 접어서 붙인 모양 ----
const TILE = (x, y, w, h) => [x / 2048, 1 - (y + h) / 1024, (x + w) / 2048, 1 - y / 1024]; // 그림 속 자리 -> uv(아래, 위)
const DOCK = [0, 1, 3, 4].map(i => TILE(i * 192 + 4, 4, 184, 376)), HEART = [0, 1, 2, 3, 4].map(i => TILE(i * 192 + 4, 388, 184, 216)), GLOSS = [0, 1, 3, 4, 5, 2, 6].map(i => TILE(i * 96 + 4, 612, 88, 216)), FERN = [0, 1].map(i => TILE(960 + i * 192 + 4, 4, 184, 760)), FLOW = [0, 1, 2].map(i => TILE(516 + i * 192, 836, 184, 184)), STEM = [-1, -1, -1, -1];
class Leaves {
  constructor(seed) { this.p = []; this.n = []; this.u = []; this.a = []; this.i = []; this.r = rng(seed); }
  // b 밑동, d 뻗는 방향, f 잎 앞면 방향, L 길이, W 폭, bend 끝이 처지는 정도, fold 가운데를 접는 정도, S 마디 수, ao 안쪽 그늘(0~1), fx 흔들리는 정도, nm 둥근 덩어리의 바깥 방향(빛을 부드럽게 한다)
  leaf(b, d, f, L, W, uv, { bend = .4, fold = .25, S = 2, ao = 1, fx = 1, nm = null, nk = .5, tone = this.r() } = {}) {
    const V3 = T.Vector3, D = d.clone().normalize(), s = new V3().crossVectors(D, f).normalize(), P = b.clone(), g = new V3(0, -1, 0), o = this.p.length / 3; for (let i = 0; i <= S; i++) { const t = i / S, N = new V3().crossVectors(s, D).normalize(), F = nm ? N.clone().multiplyScalar(N.dot(nm) < 0 ? -1 : 1).lerp(nm, nk).normalize() : N; for (let k = -1; k <= 1; k++) { const q = P.clone().addScaledVector(s, k * W * .5).addScaledVector(N, k ? fold * W * .5 : 0), m = F.clone().addScaledVector(s, -k * fold * 1.2).normalize(); this.p.push(q.x, q.y, q.z); this.n.push(m.x, m.y, m.z); this.u.push(uv[0] < 0 ? -1 : uv[0] + (uv[2] - uv[0]) * (k * .5 + .5), uv[0] < 0 ? t : uv[1] + (uv[3] - uv[1]) * t); this.a.push(ao, fx * (.4 + .6 * t), tone); } if (i < S) { P.addScaledVector(D, L / S); D.addScaledVector(g, bend / S * (.5 + t)).normalize(); } }
    for (let i = 0; i < S; i++) for (let k = 0; k < 2; k++) { const a = o + i * 3 + k; this.i.push(a, a + 1, a + 3, a + 3, a + 1, a + 4); } return P; }
  stem(a, b, w, ao = .6, fx = .5) { const d = b.clone().sub(a), L = d.length(), f = new T.Vector3(d.z, 0, -d.x + .01); this.leaf(a, d, f, L, w, STEM, { bend: 0, fold: .5, S: 1, ao, fx, tone: .5 }); }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('aux', new T.Float32BufferAttribute(this.a, 3)); g.setIndex(this.i); return g; }
}
const v3 = (x, y, z) => new T.Vector3(x, y, z), pol = (a, e) => v3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
const SHAPE = {
  dock(k) { const G = new Leaves(k), r = G.r, n = 10 + r() * 4 | 0; for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * .5, q = i / n, e = lerp(.25, 1.2, q), L = lerp(.36, .20, q) * (.8 + .4 * r()), b = v3(Math.cos(a) * .02, .01, Math.sin(a) * .02), d = pol(a, e), m = b.clone().addScaledVector(d, L * .28); G.stem(b, m, .008, .4); G.leaf(m, d, pol(a, e + 1.57), L, L * .44, DOCK[r() * 4 | 0], { bend: 1.1, fold: .22, S: 4, ao: lerp(.65, 1, q) }); } return G.geo(); },
  heart(k, far) { const G = new Leaves(k), r = G.r, n = far ? 5 : 8; for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), R0 = .22 * Math.sqrt(r()), H = .45 + .45 * r(), b = v3(Math.cos(a) * R0, 0, Math.sin(a) * R0), t = b.clone().add(v3(Math.cos(a) * .22 * r(), H, Math.sin(a) * .22 * r())); G.stem(b, t, .008, .3); const m = far ? 4 : Math.ceil(H / .085); for (let j = 1; j <= m; j++) { const q = j / m, p = b.clone().lerp(t, q), L = (far ? 1.7 : 1) * lerp(.145, .06, q * q) * (.8 + .4 * r()); for (const s of [0, 1]) { const y = a + j * 1.57 + s * 3.14 + r() * .4, d = pol(y, .15 + .7 * q * q); G.leaf(p.clone().addScaledVector(d, .02), d, pol(y, 1.72 + .3 * r()), L, L * .84, HEART[r() < .06 ? 4 : r() * 4 | 0], { bend: .8, fold: .18, S: far ? 1 : 2, ao: lerp(.30, 1, q), nm: v3(d.x * .5, 1, d.z * .5).normalize(), nk: .25 }); } } } return G.geo(); },
  fern(k, far) { const G = new Leaves(k), r = G.r, n = far ? 6 : 10; for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * .6, e = lerp(1.25, .55, i / n) + .15 * r(), L = .55 + .38 * r(); G.leaf(v3(Math.cos(a) * .03, -.02, Math.sin(a) * .03), pol(a, e), pol(a, e + 1.57), L, L * .30 * (far ? 1.3 : 1), FERN[r() * 2 | 0], { bend: 1.5 + .5 * r(), fold: .16, S: far ? 3 : 7, ao: .9 }); } return G.geo(); },
  // 둥근 덩어리 여러 개가 겹친 덤불. 가지 끝마다 잎이 꽃처럼 돌려난다(돈나무, 우묵사스레피처럼)
  shrub(k, far) { const G = new Leaves(k), r = G.r, B = []; const nb = 5 + r() * 3 | 0; for (let i = 0; i < nb; i++) { const a = i * 2.4, q = i ? .34 * Math.sqrt(r() * .8 + .2) : 0; B.push([Math.cos(a) * q, .34 + .30 * r() * (1 - q), Math.sin(a) * q, .26 + .14 * r()]); } const n = far > 1 ? 18 : far ? 34 : 86, m = far > 1 ? 3 : far ? 4 : 6; for (let i = 0; i < n; i++) { const b = B[r() * nb | 0], y = 1 - 1.45 * ((i + .5) / n), a = i * 2.39996 + r() * .6, s = Math.sqrt(Math.max(0, 1 - y * y)), o = v3(Math.cos(a) * s, y, Math.sin(a) * s), inn = r() < .22 ? .62 : 1, p = v3(b[0], b[1], b[2]).addScaledVector(o, b[3] * inn * (.86 + .22 * r())); if (p.y < .04) continue; let bury = 1; for (const c of B) { const d = Math.hypot(p.x - c[0], p.y - c[1], p.z - c[2]); bury = Math.min(bury, smooth(c[3] * .55, c[3] * .98, d)); } if (bury < .1) continue;
      const nm = v3(p.x * 1.1, (p.y - .25) * 1.2 + .1, p.z * 1.1).normalize().lerp(o, .55).normalize(), ao = lerp(.12, 1, bury) * lerp(.35, 1, smooth(.0, .55, p.y)), t1 = v3(1, 0, .3).cross(nm).normalize(), t2 = nm.clone().cross(t1), young = r() < .3 && y > .1; for (let j = 0; j < m; j++) { const w = j * 6.2832 / m + r() * .5, d = t1.clone().multiplyScalar(Math.cos(w)).addScaledVector(t2, Math.sin(w)).addScaledVector(nm, .35 + .5 * r()).normalize(), L = (far > 1 ? .26 : far ? .165 : .098) * (.75 + .5 * r()) * (young ? .8 : 1), g = r() < .035 ? 5 + (r() * 2 | 0) : r() * 5 | 0; G.leaf(p, d, nm.clone().addScaledVector(d, -.5).normalize(), L, L * (far ? .60 : .42), GLOSS[g], { bend: .35, fold: .22, S: far ? 1 : 2, ao, nm, nk: .45, fx: .6, tone: young ? 1.6 : r() }); } } for (let i = 0; i < 5; i++) { const a = i * 1.3 + r(); G.stem(v3(0, -.05, 0), v3(Math.cos(a) * .3, .42, Math.sin(a) * .3), .022, .15, .1); } return G.geo(); },
  flower(k, t, far) { const G = new Leaves(k), r = G.r, n = t ? 6 : 11; for (let i = 0; i < n; i++) { const a = i * 2.4 + r(), R0 = .05 + .13 * Math.sqrt(r()), H = (t ? .16 : .26) + .16 * r(), b = v3(Math.cos(a) * R0 * .5, 0, Math.sin(a) * R0 * .5), p = b.clone().add(v3(Math.cos(a) * R0, H, Math.sin(a) * R0)); G.stem(b, p, .004, .5); for (let j = 0; j < (far ? 0 : 4); j++) { const q = .15 + .7 * j / 4, y = a + j * 2.4, d = pol(y, .5); G.leaf(b.clone().lerp(p, q), d, pol(y, 2.07), .055, .020, GLOSS[3], { bend: .5, S: 1, ao: .35 + .5 * q }); } const m = t ? 1 : 3; for (let j = 0; j < m; j++) { const y = r() * 6.28, c = p.clone().add(v3(Math.cos(y) * .035 * (m > 1), (r() - .3) * .04, Math.sin(y) * .035 * (m > 1))), W = (t ? .050 : .026) * (.85 + .3 * r()) * (far ? 1.5 : 1), nn = pol(y, 1.05 + .4 * r()), d = pol(y + 3.14, .4).cross(nn).normalize(); G.leaf(c.addScaledVector(d, -W / 2), d, nn, W, W, FLOW[t], { bend: 0, fold: .12, S: 1, ao: 1, tone: .5 }); } } return G.geo(); },
  // 밭의 채소: 줄지어 심은 둥근 잎 포기
  crop(k, far) { const G = new Leaves(k), r = G.r, n = far ? 5 : 11; for (let i = 0; i < n; i++) { const a = i * 2.4 + r() * .4, q = i / n, e = lerp(.30, 1.25, q), L = lerp(.24, .15, q) * (far ? 1.35 : 1) * (.85 + .3 * r()); G.leaf(v3(Math.cos(a) * .015, .02, Math.sin(a) * .015), pol(a, e), pol(a, e + 1.57), L, L * .62, DOCK[1 + (i % 2) * 2], { bend: .7, fold: .30, S: far ? 1 : 3, ao: lerp(.55, 1, q) }); } return G.geo(); },
};
const PLANT = /* glsl */`${ATT}in vec3 aux;uniform vec4 uTy; // 크기 배율, 바람에 휘는 정도, 반들거림, 빛 투과
${PV}
void vert(inout vec3 P,inout vec3 N){float seed=iA.w;vec3 O=iA.xyz;float D=distance(O,uCam);vec4 r=h42(vec2(seed*.731,seed*1.913));
#ifdef DEPTH
 float fd=1.;
#else
 float fd=clamp((keepAt(D)*1.12-iB.w)/.12,0.,1.);
#endif
 float S=iB.x*uTy.x*fd,a=r.x*6.2832,c=cos(a),s=sin(a);vec3 up=normalize(vec3(iC.x*2.-1.,2.,iC.y*2.-1.)),q=position*vec3(mix(.88,1.14,r.y),1.,mix(.88,1.14,r.z));q=vec3(q.x*c-q.z*s,q.y,q.x*s+q.z*c);vec3 n=vec3(normal.x*c-normal.z*s,normal.y,normal.x*s+normal.z*c);
 vec2 w=windT(O.xz);float h=q.y*q.y+q.y*.3,fl=sin(uT*(5.+3.*aux.z)+aux.z*40.+seed)*.012*(.3+length(w))*aux.y;q.xz+=w*h*uTy.y+vec2(fl,fl*.7);q.y-=dot(w,w)*h*uTy.y*.3;q+=n*fl;
 vec2 rd=O.xz-uRun.xz;float rl=length(rd),pu=smoothstep(uRun.w*2.2,uRun.w*.5,rl)*step(abs(uRun.y-O.y),1.);q.xz+=rd/max(rl,.05)*pu*q.y*.7;q.y*=1.-.4*pu;
 q=q-up.xyz*vec3(1.,0.,1.)*0.+vec3(up.x,0.,up.z)*q.y*.5;P=O+q*S;P.y-=dot(q.xz*S,up.xz)/up.y*step(q.y,.6);N=normalize(n+vec3(up.x,0.,up.z)*.4);
#ifndef DEPTH
 if(dot(N,uCam-P)<0.)N=-N*vec3(1.,.4,1.);vU=uv;float ao=aux.x*iC.z;vS=uSunC*shV(P,.05+.12*r.w,aux.z)*mix(.18,1.,smoothstep(.2,.9,aux.x));vA=ambient(normalize(N+vec3(0.,.4,0.)))*ao+vec3(.020,.024,.008)*uSunC*ao;
 vec3 ta,ai;airV(P,ta,ai);vTa=ta*(.72+.5*iB.z)*(.80+.4*fract(aux.z))*(aux.z>1.?vec3(1.45,1.30,.95):vec3(1.))*mix(vec3(1.),vec3(1.35,1.02,.75),iC.w*.5);vI=ai;vGl=uTy.z;
#endif
}`;
const PLANTA = `uniform sampler2D uPT;float alpha(){return vU.x<0.?1.:texture(uPT,vU).a*1.1;}`, PLANTF = /* glsl */`${PF}uniform vec4 uTy;vec4 frag(){vec3 c=vU.x<0.?vec3(.13,.13,.045):texture(uPT,vU).rgb,N=normalize(vN);if(clay())c=vec3(.40,.37,.34);else c*=vTa;return vec4(leafLit(c,N,vS,vA,vGl,uTy.w)+vI,1.);}`;
export async function makeFlora(F) {
  const group = new T.Group(), site = await new Site(F).fill(), P = new Planter(), wind = new Wind(), trunks = [], add = (geo, m, order = 0) => { const o = new T.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = order; group.add(o); return o; };
  const caster = (v, m, a, b, c) => { const o = new T.Mesh(v.g, m); o.frustumCulled = false; o.updateMatrixWorld(); return cast(o, a, b, c); };
  const nrm = new T.Vector3(), V = (...a) => ({ value: new T.Vector4(...a) }), V2 = (...a) => ({ value: new T.Vector2(...a) }), uWT = wind.u, uGT = { value: await grassTex() };
  // ---- 풀밭의 겉모양: 그 자리에 자랄 풀의 높이(m), 빽빽함, 금빛, 마른 정도, 밝기 ----
  const G = { h: 0, den: 0, gold: 0, dry: 0, val: 0 }, grassAt = (x, z) => {
    const m = site.at(x, z), n0 = noise(x * 1.9, z * 1.9, 3), n1 = noise(x * .62, z * .62, 5), n2 = fbm2(x * .17, z * .17, 7), n3 = noise(x * .06, z * .06, 8), e = Math.abs(m.dp) - m.w, sea = m.dp > 0, re = Math.abs(m.dr) - F.rw;
    let h = sea ? .60 : m.dr > 0 ? .58 : .46; h *= .42 + .58 * smooth(-.1, .7 + .7 * n1, e + (n0 - .5) * .5); h *= .55 + .45 * smooth(.1, 1.8, re); // 길가로 갈수록 짧다
    h *= (.62 + .62 * n0) * (.68 + .58 * n1) * (.78 + .44 * n2); const rk = smooth(.3, .75, m.rock); h *= 1 - .45 * rk;
    let den = smooth(.02, .30, m.grass + .5 * rk * smooth(.55, .7, n0)) * (1 - smooth(.42, .80, m.path + (n0 - .5) * .35)) * (1 - smooth(.10, .5, m.road)) * (1 - .9 * smooth(.2, .7, m.field)) * smooth(0, -2.5, m.sea) * (1 - .55 * m.tree);
    den *= 1 - rk * (1 - smooth(.62, .78, n0) * (1 - smooth(.75, 1, m.rock)) * .8); // 바위틈에도 드문드문
    G.h = clamp(h, .05, 1.1); G.den = den; G.gold = clamp(.42 + 1.3 * (n2 - .5) + .75 * (n3 - .5) + .35 * (n1 - .5) + (sea ? -.05 : .14), 0, 1); G.dry = clamp(.10 + .5 * (n3 - .45) + .25 * (n2 - .5), .02, .5); G.val = clamp(.5 + .55 * (n0 - .5) + .5 * (n1 - .5), 0, 1); G.vis = m.vis; return G; };
  // 칸마다 겉모양을 모눈에 미리 재어 둔다(후보 자리마다 다시 재지 않도록)
  const prep = (S, n, slopeK) => { const w = n + 3, st = S / n, C = 6, buf = new Float32Array(w * w * C), o = { h: 0, den: 0, gold: 0, dry: 0, val: 0, vis: 0, gx: 0, gz: 0 }; return {
    pre(i, j) { const x0 = i * S, z0 = j * S; if (x0 + S < site.x0 || x0 > site.x1 || z0 + S < site.z0 || z0 > site.z1) return null; let any = 0; for (let b = 0, k = 0; b < w; b++) for (let a = 0; a < w; a++, k += C) { const g = grassAt(x0 + (a - 1) * st, z0 + (b - 1) * st); buf[k] = g.h * Math.min(1, g.den * 1.5); buf[k + 1] = g.den; buf[k + 2] = g.gold; buf[k + 3] = g.dry; buf[k + 4] = g.val; buf[k + 5] = g.vis; if (g.den > .02) any++; } if (!any) return null; this.x0 = x0; this.z0 = z0; return this; },
    at(x, z) { const u = clamp((x - this.x0) / st + 1, .01, w - 1.01), v = clamp((z - this.z0) / st + 1, .01, w - 1.01), i = u | 0, j = v | 0, f = u - i, g = v - j, k = (j * w + i) * C, a = (1 - f) * (1 - g), b = f * (1 - g), c = (1 - f) * g, d = f * g, W = w * C, m = e => buf[k + e] * a + buf[k + C + e] * b + buf[k + W + e] * c + buf[k + W + C + e] * d; o.h = m(0); o.den = m(1); o.gold = m(2); o.dry = m(3); o.val = m(4); o.vis = m(5); const h00 = buf[k], h10 = buf[k + C], h01 = buf[k + W], h11 = buf[k + W + C]; o.gx = ((h10 - h00) * (1 - g) + (h11 - h01) * g) / st * slopeK; o.gz = ((h01 - h00) * (1 - f) + (h11 - h10) * f) / st * slopeK; return o; } }; };
  const W0 = Math.atan2(U.uWind.value.y, U.uWind.value.x) / (2 * Math.PI) + 1;
  const grassGen = (PR, clump) => ({ pre: (i, j) => PR.pre(i, j), gen(x, z, k, put, r1, r2, C) {
    if (clump) { const cx = Math.floor(x / .5), cz = Math.floor(z / .5), pl = .36 * hash(cx, cz, 43); x += ((cx + .2 + .6 * hash(cx, cz, 41)) * .5 - x) * pl; z += ((cz + .2 + .6 * hash(cx, cz, 42)) * .5 - z) * pl; } // 포기끼리 뭉치도록 가까운 뭉치 가운데로 조금 끌어당긴다
    const g = C.at(x, z); if (r1 > g.den * 1.15 || g.h < .07) return; F.normal(x, z, nrm, .4); const an = W0 + (noise(x * .33, z * .33, 51) - .5) * .55 + (noise(x * 1.7, z * 1.7, 52) - .5) * .5;
    const ls = .25 + .6 * noise(x * .5, z * .5, 53), lx = Math.cos(an * 6.2832) * ls - g.gx * .75, lz = Math.sin(an * 6.2832) * ls - g.gz * .75; // 바람 쪽으로, 그리고 트인 쪽(길, 벼랑)으로 넘어진다
    put(x, F.height(x, z), z, r1 * 511 + r2 * 97 + k * 31, [g.h * (.78 + .44 * r2) / 1.6, g.dry, g.val + .22 * (r1 - .5), k, nrm.x * .5 + .5, nrm.z * .5 + .5, g.vis, g.gold, .5 - g.gx * .5, .5 - g.gz * .5, (Math.atan2(lz, lx) / 6.2832 + 1) % 1, Math.min(1, Math.hypot(lx, lz))]); } });
  // 세 겹: 가까운 풀(잎 하나하나) -> 중간(풀 그림 카드) -> 먼 풀(큰 카드)
  const tuft = new Field({ T: 1.6, den: lo ? 13 : 25, keep: 1600, ...grassGen(prep(1.6, 7, .55), true) }), mid = new Field({ T: 4, den: lo ? 4.5 : 6.5, keep: 2200, ...grassGen(prep(4, 12, .6), true) }), far = new Field({ T: 14, den: lo ? .6 : 1.1, keep: 1200, ...grassGen(prep(14, 14, .8), false) });
  const KN = lo ? [9, 1, 7, 10] : [6.5, 1.15, 9, 13], N = lo ? [14, 4, 5, 1.3] : [22, 3.0, 4, 1.2], KM = lo ? [14, 1.1, 34, 46] : [18, 1.0, 38, 52], IM = lo ? [5.5, 9] : [7.5, 12.5], KF = lo ? [60, 1.1, 150, 190] : [80, 1.0, 205, 235], IF = lo ? [30, 44] : [33, 49];
  const bm = (name, def, k = KN, n = N, i = [-2, -1]) => mat({ name, side: T.DoubleSide, noAir: true, shadow: false, defines: { KIN: '1.', HS: '1.6', OLD: '1.', SPREAD: '1.', BEND: '.55', WD: '1.', ...def }, uniforms: { uK: V(...k), uN: V(...n), uI: V2(...i), uWT }, vary: VARY, vert: BLADE, frag: BLADEF });
  const cm = (name, k, i, w, thr = .5, KIN = '1.', HS = '1.6') => mat({ name, defines: { KIN, HS }, side: T.DoubleSide, noAir: true, uniforms: { uK: V(...k), uI: V2(...i), uW: V(...w), uWT, uGT }, vary: VARC, vert: CARD, alpha: `uniform sampler2D uGT;float alpha(){return texture(uGT,vU).a*${(.5 / thr).toFixed(2)};}`, frag: CARDF });
  const mN = bm('grassN', { NEAR: 1 }), mM = bm('grassM'), mC = cm('grassC', KM, IM, [1.55, 1.12, .16, 1], .42), mF = cm('grassF', KF, IF, [4.2, 1.15, .7, 1], .42, 'smoothstep(uI.x,uI.y,D)'), mS = cm('grassS', KM, [-2, -1], [1.2, 1., .05, 1]);
  const nb = d => Math.max(N[2], Math.ceil(N[0] * Math.min(1, N[1] / Math.max(d, .1)))), kp = k => d => 1.12 * Math.min(1, Math.pow(k[0] / Math.max(d, .1), k[1])) * (1 - smooth(k[2], k[3], d));
  const RR = lo ? [0, 3, 6, 10] : [0, 2.4, 3.8, 5.4, 7.4, 9.8, 13], SG = lo ? [5, 3, 2] : [6, 4, 3, 3, 2, 2], MX = [2400, 3000, 4000, 5000, 6000, 8000].map(m => SAFE ? m / 2 : m); // SAFE(윈도우 내장 그래픽 등): 풀 장수를 줄이고 먼 풀과 풀 그림자는 뺀다
  if (!NG) { for (let i = 0; i + 1 < RR.length; i++) { const v = P.add(new View(tuft, blades(nb(RR[i]), SG[i]), { r0: RR[i], r1: RR[i + 1], max: MX[i], hgt: .8, keep: kp(KN) })); add(v.g, i ? mM : mN, i); } }
  if (!NG) { const vC = P.add(new View(mid, cards(2, 2), { r0: 0, r1: KM[3], max: SAFE ? 3500 : 16000, hgt: .8, keep: kp(KM) })); vC.g.boundingSphere = null; add(vC.g, mC, 6); }
  if (!SAFE && !NG) { const vF = P.add(new View(far, cards(2, 1), { r0: 0, r1: KF[3], max: 26000, hgt: .8, keep: kp(KF) })); add(vF.g, mF, 8); }
  if (!SAFE && !NG) { const vS = P.add(new View(tuft, cards(2, 2), { r1: lo ? 7 : 13, max: 14000, light: true, hgt: .7, ahead: lo ? 6 : 8, keep: () => .5 })); caster(vS, mS, true, false, false); }
  // ---- 억새 ----
  const uPT = { value: await tex(`assets/flora/plants${lo ? '_s' : ''}.webp`, { srgb: true, repeat: false, flip: true }) }, PQ = {};
  const reed = new Field({ T: 4, den: lo ? 1.1 : 1.9, keep: 1500, gen(x, z, k, put, r1, r2) {
    const m = site.at(x, z); if (m.tall < .12 || m.path > .12 || m.road > .1) return; const n = noise(x * .42, z * .42, 61), cl = smooth(.30, .62, n * .55 + m.tall * .5); if (r1 > cl) return; const sea = m.dp > 0, y = F.height(x, z); let h = (1.12 + .62 * r2) * (.72 + .36 * m.tall) * (.80 + .3 * n) * smooth(-.6, 1.6, Math.abs(m.dp) - m.w);
    if (sea) { F.path(m.sp, PQ); h = Math.min(h * .84, PQ.y + 1.28 - y); if (h < .6 || m.dp < m.w + 1.6 || m.rock > .5) return; } // 바다 쪽 억새는 눈높이보다 낮게: 형제섬을 가리지 않는다
    F.normal(x, z, nrm, .5); const an = W0 + (noise(x * .2, z * .2, 63) - .5) * .4; put(x, y, z, r1 * 511 + r2 * 97 + k * 31, [h / 2.4, .25, .35 + .4 * n, k, nrm.x * .5 + .5, nrm.z * .5 + .5, m.vis, .35 + .5 * r2, .5, .5, an % 1, .35 + .35 * n]); } });
  const TALL = { HS: '2.4', OLD: '.35', SPREAD: '1.5', BEND: '.75', WD: '1.25' }, KR = lo ? [16, 1, 60, 80] : [26, .8, 130, 165], pg = (np, S) => { const p = [], ix = []; for (let b = 0; b < np; b++) { let o = p.length / 3; for (let i = 0; i <= S; i++) p.push(b, i / S - 1.0001, -1, b, i / S - 1.0001, 1); for (let i = 0; i < S; i++) { const k = o + i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } o = p.length / 3; for (let i = 0; i <= S; i++) p.push(b, i / S, -1, b, i / S, 1); for (let i = 0; i < S; i++) { const k = o + i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
  const NR = lo ? [10, 6, 6, 1.4] : [18, 8, 7, 1.1], KL = lo ? [16, 1, 10, 14] : [40, 1, 16, 22], mR = bm('reed', { ...TALL, NEAR: 1 }, KL, NR), mRc = cm('reedC', KR, lo ? [9, 13] : [15, 21], [.95, .95, .12, 1], .45, 'smoothstep(uI.x,uI.y,D)', '2.4'), mP = mat({ name: 'plume', side: T.DoubleSide, noAir: true, defines: { KIN: '1.', HS: '2.4' }, uniforms: { uK: V(...KR), uI: V2(-2, -1), uPN: { value: 6 }, uWT, uPT }, vary: VARP, vert: PLUME, alpha: PLUMEA, frag: PLUMEF });
  if (!NG) { add(P.add(new View(reed, blades(NR[0], lo ? 3 : 5), { r0: 0, r1: KL[3], max: SAFE ? 750 : 3000, hgt: 2, keep: kp(KL) })).g, mR, 2); add(P.add(new View(reed, cards(3, 2), { r0: 0, r1: KR[3], max: SAFE ? 2000 : 9000, hgt: 2, keep: kp(KR) })).g, mRc, 6); add(P.add(new View(reed, pg(6, 3), { r0: 0, r1: 38, max: SAFE ? 1000 : 4000, hgt: 2.4, keep: kp(KR) })).g, mP, 7); add(P.add(new View(reed, pg(5, 2), { r0: 38, r1: KR[3], max: SAFE ? 1500 : 8000, hgt: 2.4, keep: kp(KR) })).g, mP, 7); }
  if (!SAFE && !NG) { const vRs = P.add(new View(reed, cards(3, 2), { r1: lo ? 20 : 46, max: 7000, light: true, hgt: 2, ahead: lo ? 8 : 20, keep: d => d < 16 ? 1 : .6 })), mRs = cm('reedS', KR, [-2, -1], [.8, .95, .1, 1], .5, '1.', '2.4'); caster(vRs, mRs, true, true, false); const vPs = P.add(new View(reed, pg(6, 2), { r1: lo ? 8 : 15, max: 3000, light: true, hgt: 2, ahead: 8 })); caster(vPs, mP, true, false, false); }
  // ---- 낮은 식물들 ----
  // ty = [크기 배율, 바람, 반들거림, 투과], R = 모양이 바뀌는 거리들, k = 사라지는 거리
  const plant = (name, geos, o) => { const f = new Field({ T: o.T || 6, den: o.den * (lo ? .6 : 1), keep: 900, gen: o.gen }), k = o.k.map((x, i) => i !== 1 && lo ? x * .6 : x), u = () => ({ uK: V(...k), uI: V2(-2, -1), uTy: V(...o.ty), uWT, uPT }), m = mat({ name, side: T.DoubleSide, noAir: true, defines: { KIN: '1.' }, uniforms: u(), vary: VARL, vert: PLANT, alpha: PLANTA, frag: PLANTF }), R = [0, ...o.R.map(x => lo ? x * .55 : x), k[3]];
    geos.forEach((g, i) => { if (R[i + 1] > R[i]) add(P.add(new View(f, g, { r0: R[i], r1: R[i + 1], max: o.max || 1500, hgt: o.hgt || 1, keep: kp(k) })).g, m, 3); }); if (o.cast && !NG) { const v = P.add(new View(f, geos[geos.length - 1], { r1: o.cast[1] ? (lo ? 20 : 40) : (lo ? 8 : 13), max: o.max || 1500, light: true, hgt: o.hgt || 1, keep: o.cast[1] ? d => d < 14 ? 1 : .7 : null, ahead: o.cast[1] ? (lo ? 9 : 18) : 8 })); caster(v, m, true, o.cast[1], false); } return m; };
  const drop = (x, z, k, put, r1, r2, h, val, warm, m) => { F.normal(x, z, nrm, .5); put(x, F.height(x, z), z, r1 * 511 + r2 * 97 + k * 31, [h, 0, val, k, nrm.x * .5 + .5, nrm.z * .5 + .5, m.vis, warm, .5, .5, 0, 0]); }, open = m => m.path < .30 && m.road < .05 && m.field < .1 && m.sea < -2 && !(ST.id && m.sand > .25);
  plant('dock', [SHAPE.dock(3)], { den: .9, R: [], k: [14, 1, 26, 36], ty: [1.6, .25, .5, .7], cast: null, hgt: .5, gen(x, z, k, put, r1, r2) { const m = site.at(x, z), e = Math.abs(m.dp) - m.w; if (!open(m) || m.rock > .4 || e < .15 || e > 7) return; const n = smooth(.54, .74, noise(x * .5, z * .5, 71)); if (r1 > n * .75) return; drop(x, z, k, put, r1, r2, (.55 + .5 * r2) / 1.6 * smooth(-.4, 1.2, e), .5 + .5 * r2, r2 * .3, m); } });
  plant('ramie', [SHAPE.heart(5), SHAPE.heart(6, 1)], { den: .9, R: [7], k: [24, 1, 60, 80], ty: [1.6, .30, .3, 1.], cast: [1, 0], gen(x, z, k, put, r1, r2) { const m = site.at(x, z), e = Math.abs(m.dp) - m.w; if (!open(m) || m.rock > .5 || e < .7) return; const n = smooth(.58, .76, fbm2(x * .21, z * .21, 73) + (m.dp < 0 ? .06 : -.07)); if (r1 > n * .8) return; drop(x, z, k, put, r1, r2, (.55 + .5 * r2) / 1.6 * (m.dp > 0 ? .75 : 1.1) * smooth(.2, 2.5, e), .4 + .5 * r2, r1 * .4, m); } });
  plant('fern', [SHAPE.fern(7), SHAPE.fern(8, 1)], { den: .8, R: [12], k: [24, 1, 60, 80], ty: [1.6, .30, .25, .95], cast: null, gen(x, z, k, put, r1, r2) { const m = site.at(x, z), e = Math.abs(m.dp) - m.w; if (!open(m) || m.rock > .5 || e < .5) return; const n = smooth(.55, .72, fbm2(x * .24, z * .24, 77) + .30 * smooth(0, .3, m.tree) + (m.dp < 0 ? .03 : -.10)); if (r1 > n * .8) return; drop(x, z, k, put, r1, r2, (.7 + .5 * r2) / 1.6 * smooth(-.2, 1.5, e), .45 + .5 * r2, r1 * .5, m); } });
  plant('shrub', [SHAPE.shrub(11), SHAPE.shrub(12, 1), SHAPE.shrub(12, 2)], { den: .42, R: [9, 34], k: [50, .9, 150, 190], ty: [2.2, .10, .95, .55], cast: [1, 1], hgt: 1.6, max: 2400, gen(x, z, k, put, r1, r2) { const m = site.at(x, z), e = Math.abs(m.dp) - m.w, sea = m.dp > 0; if (!open(m) || e < 2.2 || m.rock > .72) return; const edge = sea ? smooth(.02, .3, m.rock) * .16 : 0, n = smooth(.60, .74, fbm2(x * .13, z * .13, 81) + edge + (sea ? -.03 : .03)); if (r1 > n) return; let h = (.65 + .9 * r2 * r2) * (sea ? .62 : 1.05); if (sea) { F.path(m.sp, PQ); h = Math.min(h, (PQ.y + 1.0 - F.height(x, z)) / .8); if (h < .35) return; } drop(x, z, k, put, r1, r2, h / 2.2 * smooth(1.2, 3.6, e), .25 + .6 * r2, r1 * .35, m); } });
  plant('mumY', [SHAPE.flower(21, 0), SHAPE.flower(22, 0, 1)], { den: 1.1, R: [8], k: [12, 1, 26, 34], ty: [1.6, .3, .2, .8], cast: null, hgt: .5, gen(x, z, k, put, r1, r2) { const m = site.at(x, z), e = Math.abs(m.dp) - m.w; if (!open(m) || m.rock > .6 || e < .2) return; const n = smooth(.66, .80, noise(x * .45, z * .45, 91)); if (r1 > n) return; drop(x, z, k, put, r1, r2, (.75 + .6 * r2) / 1.6 * smooth(-.6, .8, e), .7, 0, m); } });
  plant('aster', [SHAPE.flower(23, 2), SHAPE.flower(24, 2, 1)], { den: .9, R: [8], k: [12, 1, 26, 34], ty: [1.6, .3, .2, .8], cast: null, hgt: .5, gen(x, z, k, put, r1, r2) { const m = site.at(x, z), e = m.dp - m.w; if (!open(m) || e < .4 || m.rock > .85) return; const n = smooth(.60, .74, noise(x * .40, z * .40, 95) + .14 * smooth(.05, .4, m.rock)); if (r1 > n * .7) return; drop(x, z, k, put, r1, r2, (.8 + .7 * r2) / 1.6, .7, 0, m); } });
  plant('daisy', [SHAPE.flower(25, 1), SHAPE.flower(26, 1, 1)], { den: .9, R: [8], k: [12, 1, 26, 34], ty: [1.6, .3, .2, .8], cast: null, hgt: .6, gen(x, z, k, put, r1, r2) { const m = site.at(x, z), e = Math.abs(m.dp) - m.w; if (!open(m) || m.rock > .4 || e < .3) return; const n = smooth(.68, .80, noise(x * .38, z * .38, 97)); if (r1 > n * .8) return; drop(x, z, k, put, r1, r2, (1.1 + .7 * r2) / 1.6, .7, 0, m); } });
  // 밭: 찻길과 나란한 이랑 0.7m 마다 채소 포기. 멀리서는 풀 카드를 이랑에 맞춰 세워 초록 줄로 보인다. 몇 배미는 갈아 놓은 맨흙으로 남긴다
  const rowAt = (x, z, m) => { const R = F.road, n = R.length / 4, k = clamp(Math.round((m.s - R[3]) / (R[7] - R[3])), 1, n - 2) * 4, tx = R[k + 4] - R[k - 4], tz = R[k + 6] - R[k - 2], l = Math.hypot(tx, tz) || 1, q = Math.round(m.dr / .7) * .7 - m.dr; return [x - tz / l * q, z + tx / l * q]; };
  const cropOk = m => m.field > .45 && m.dr > -105 && m.road < .02 && hash(Math.floor(m.s / 46), Math.floor(m.dr / 34), 301) > .22, cropV = m => hash(Math.floor(m.s / 46), Math.floor(m.dr / 34), 302);
  plant('crop', [SHAPE.crop(31), SHAPE.crop(32, 1)], { den: 3.2, R: [16], k: [30, 1, 44, 56], ty: [1.6, .06, .5, .7], cast: null, hgt: .5, max: 6000, gen(x, z, k, put, r1, r2) { const m = site.at(x, z); if (!cropOk(m)) return; const v = cropV(m), [X, Z] = rowAt(x, z, m); drop(X, Z, k, put, r1, r2, (.75 + .3 * r2 + .5 * v) / 1.6, .45 + .5 * v, .2 * v, m); } });
  const rows = new Field({ T: 14, den: lo ? 1.2 : 2.4, keep: 700, gen(x, z, k, put, r1, r2) { const m = site.at(x, z); if (!cropOk(m)) return; const v = cropV(m), vis = m.vis, [X, Z] = rowAt(x, z, m); put(X, F.height(X, Z), Z, r1 * 511 + r2 * 97 + k * 31, [(.20 + .10 * v + .06 * r2) / 1.6, .0, .12 + .25 * r2, k, .5, .5, vis, .0 + .22 * v, .5, .5, 0, .1]); } }), KW = lo ? [40, 1.1, 120, 150] : [52, 1.15, 190, 225];
  if (!NG) { add(P.add(new View(rows, cards(1, 1), { r0: 0, r1: KW[3], max: 14000, hgt: .5, keep: kp(KW) })).g, cm('cropC', KW, lo ? [16, 26] : [36, 50], [2.3, 1., .04, .5], .38, 'smoothstep(uI.x,uI.y,D)'), 8); }
  // ---- 곰솔 ----
  const pines = await (await Pines.make(F, site, uWT, trunks)).load(); group.add(pines.group);
  const dbg = Q.arg.get('fdbg'), off = (Q.arg.get('foff') || '').split(',').filter(Boolean); let fr = 0; if (off.length) { group.traverse(o => { if (o.isMesh && off.some(n => o.material.name.startsWith(n))) o.visible = false; }); if (off.includes('shadow')) CAST.children.filter(o => o.userData.of && /^(grass|reed|plume|dock|ramie|fern|shrub|needle|bark)/.test(o.userData.of.material.name)).forEach(o => CAST.remove(o)); }
  // 느린 기계에서 풀을 줄인다. k = 남길 비율. 돌려주는 함수를 부르면 되돌린다
  const thin = (k = .6) => { const set = x => { for (const v of P.v) if (v.f === tuft || v.f === mid || v.f === far || v.f === reed) v.thin = x; P.at.x = 1e9; }; set(k); return () => set(1); };
  return { group, trunks, thin, update(cam, dt, stage) { P.update(cam); pines.update(cam, stage); wind.update(stage.R); if (dbg && ++fr === 30) console.error('FSTAT ' + P.v.map(v => v.g.instanceCount + '/' + v.max + (v.over ? '!' : '') + ' t' + (v.g.instanceCount * v.g.index.count / 3 | 0)).join(' | ')); } };
}
