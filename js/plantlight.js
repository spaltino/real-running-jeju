// 풀잎과 나뭇잎이 함께 쓰는 빛. 풀은 겹쳐 그려지는 화소가 많아서 그림자, 하늘빛, 공기를 꼭짓점에서 미리 계산하고 화소에서는 몇 번의 곱셈만 한다
import { T, Q, U, GLSL, SAFE } from './core.js';
import { FullScreenQuad } from '../vendor/postprocessing/Pass.js';
const n = 2;
export const GC = /* glsl */`
// 풀 색(반사율). gold 0 = 짙은 초록, 1 = 금빛 도는 초록 / dry = 마른 잎 / r = 잎마다 다른 난수 둘 / t = 뿌리 0 ~ 끝 1
vec3 grassCol(float gold,float dry,vec2 r,float t){
 vec3 a=mix(vec3(.046,.110,.016),vec3(.086,.160,.022),r.x),b=mix(vec3(.142,.184,.030),vec3(.226,.232,.048),r.x),c=mix(a,b,gold);
 vec3 tip=mix(vec3(.185,.215,.040),vec3(.400,.350,.112),clamp(gold*.75+r.y*.45-.1,0.,1.));c=mix(c,tip,smoothstep(.38,1.,t)*(.45+.45*r.y));
 vec3 st=mix(vec3(.30,.215,.092),vec3(.50,.40,.21),r.y);c=mix(c,st,dry);return c*mix(vec3(.74,.76,.62),vec3(1.),smoothstep(0.,.35,t));}
`;
export const PV = /* glsl */`
vec4 h42(vec2 p){vec4 q=fract(p.xyxy*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
${SAFE ? 'vec2 windT(vec2 p){return vec2(0.);}' : 'uniform sampler2D uWT;vec2 windT(vec2 p){return textureLod(uWT,p/192.,0.).xy;}'} // 바람은 매 프레임 작은 그림 한 장에 미리 계산해 둔다(꼭짓점마다 계산하면 비싸다). SAFE: 꼭짓점에서 바람 그림을 읽지 않는다(윈도우 내장 그래픽 끊김)
float pxAt(float d){return d*2./(projectionMatrix[1][1]*uRes.y);} // 거리 d 에서 화소 하나의 크기(m)
#ifndef DEPTH
${SAFE ? 'float shV(vec3 P,float off,float j){return cloudSun(P);}' : `float sTapV(sampler2DShadow m,vec3 c,float r,float j){float s=0.;for(int i=0;i<${n};i++){float a=(float(i)+j)*2.39996,q=sqrt((float(i)+.5)/${n}.)*r;s+=textureLod(m,vec3(c.xy+vec2(cos(a),sin(a))*q,c.z),0.);}return s/${n}.;}
// 꼭짓점 그림자. off = 해 쪽으로 띄우는 거리(m)
float shV(vec3 P,float off,float j){if(uSOn<.5)return cloudSun(P);j*=6.28;P+=uSun*off;float s=1.;
 vec3 c=(uSM[0]*vec4(P,1.)).xyz;vec2 e=abs(c.xy-.5);float m=max(e.x,e.y),k=smoothstep(.42,.49,m);if(m<.49&&c.z<1.)s=sTapV(uS0,c,.0014,j);else k=1.;
 if(k>0.){vec3 d=(uSM[1]*vec4(P+uSun*.06,1.)).xyz;vec2 f=abs(d.xy-.5);float n=max(f.x,f.y),l=smoothstep(.42,.49,n),t=1.;if(n<.49&&d.z<1.)t=sTapV(uS1,d,.0011,j);else l=1.;
 if(l>0.){vec3 g=(uSM[2]*vec4(P+uSun*.3,1.)).xyz;vec2 h=abs(g.xy-.5);t=mix(t,max(h.x,h.y)<.495&&g.z<1.?sTapV(uS2,g,.0012,j):1.,l);}s=mix(s,t,k);}
 return s*cloudSun(P);}
`}
// 공기: 색 = 색 * ta + ai
void airV(vec3 P,out vec3 ta,out vec3 ai){vec3 d=P-uCam;float l=length(d);d/=max(l,1e-4);float hh=exp(-max(.5*(P.y+uCam.y),0.)/900.);vec3 b=(vec3(5.8,13.5,33.1)*1.25e-6*uFog.y+uFog.x)*hh;ta=exp(-b*l);ai=l<40.?b*l*.35:sky(normalize(vec3(d.x,max(d.y,.012),d.z)))*(1.-ta);}
#endif
// 이차 곡선으로 휜 줄기: d0 = 뿌리 쪽 방향, d1 = 끝 쪽 방향
vec3 arc(vec3 d0,vec3 d1,float t,out vec3 T0){vec3 a=d0*.56,b=d1*.52;T0=normalize(a*(1.-t)+b*t+vec3(0.,1e-4,0.));return a*2.*t*(1.-t)+(a+b)*t*t;}
`;
// 잎 한 장이 받는 빛. c 색, S 그 자리에 닿는 햇빛, A 하늘빛, gl 반들거림, tr 빛이 비쳐 나오는 정도
export const PF = /* glsl */`
vec3 leafLit(vec3 c,vec3 N,vec3 S,vec3 A,float gl,float tr){vec3 V=normalize(uCam-vP);float nl=dot(N,uSun),f=max(dot(V,-uSun),0.);f*=f;f*=f;vec3 H=normalize(V+uSun);float nh=max(dot(N,H),0.),hv=1.-max(dot(H,V),0.);nh*=nh;nh*=nh;nh*=nh;nh*=nh;float h2=hv*hv;
 vec3 k=S*(max(nl,0.)+tr*vec3(1.16,1.06,.42)*(max(-nl,0.)*1.2+f*1.05*(1.-max(nl,0.))));return c*(k/PI+A)+S*nh*max(nl+.12,0.)*gl*(.045+.75*h2*h2*hv);}
`;
// 바람 그림: 카메라 둘레 192m 를 2m 칸으로. 이어 붙는 무늬처럼 써서 카메라가 움직여도 자리가 바뀌지 않는다
export class Wind {
  constructor() { this.rt = new T.WebGLRenderTarget(96, 96, { type: SAFE ? T.UnsignedByteType : T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }); this.u = { value: this.rt.texture }; this.q = new FullScreenQuad(new T.ShaderMaterial({ name: 'wind', glslVersion: T.GLSL3, uniforms: { ...U }, vertexShader: 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: GLSL + 'in vec2 u;layout(location=0)out vec4 o;void main(){vec2 p=u*192.;p+=floor((uCam.xz-p)/192.+.5)*192.;o=vec4(windAt(p),0.,1.);}', depthTest: false, depthWrite: false, toneMapped: false })); }
  update(R) { if (SAFE) return; const o = R.getRenderTarget(); R.setRenderTarget(this.rt); this.q.render(R); R.setRenderTarget(o); }
}
