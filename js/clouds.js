// 구름이 빛에 주는 영향. 하늘 부품(sky.js)이 채우고, 모든 재질이 함께 쓴다.
// 그림 한 장(uClM, 가로 2 : 세로 1)에 두 가지가 들어 있다. 왼쪽 = 둥글게 편 하늘(rgb 구름이 내는 빛, a 뒤가 비치는 정도), 오른쪽 = 땅에 지는 구름 그늘(a).
// 모든 화소에서 부르므로 한 번에 그림을 한 번만 읽는다
import * as T from 'three';
const none = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); none.needsUpdate = true; // 하늘 부품이 없을 때: 구름 없음
export const CLU = {
  uCl: { value: null }, // vec4: x 구름 양(0~1), yz 구름이 흘러간 거리(m), w 해가 구름에 가린 정도(0~1)
  uClM: { value: none }, uClO: { value: new T.Vector4(0, 0, 1e-4, 1) }, uClA: { value: new T.Vector4(0, 0, 0, 0) }, // O = 그늘 그림의 가운데 xz, 1/크기, 그림 밖의 평균 햇빛 / A = 구름이 주는 그늘빛 rgb, 하늘을 덮은 정도
};
export const CLOUD = /* glsl */`uniform vec4 uCl,uClO,uClA;uniform sampler2D uClM;
// 그 자리에 닿는 햇빛 (1 = 구름 그늘 없음)
float cloudSun(vec3 P){vec2 q=(P.xz-uSun.xz/max(uSun.y,.06)*P.y-uClO.xy)*uClO.z,e=abs(q);return mix(textureLod(uClM,vec2(.75+clamp(q.x,-.49,.49)*.5,.5+clamp(q.y,-.49,.49)),0.).a,uClO.w,smoothstep(.36,.49,max(e.x,e.y)));}
// 반사와 먼 공기에 쓰는 하늘색. c = 맑은 하늘색, d = 방향
// 맑은 하늘색 다듬기: 계산한 하늘은 초록이 조금 많다. 기준 그림처럼 위는 짙은 남색, 수평선은 우윳빛 파랑으로(해가 낮으면 노을빛을 그대로 둔다)
vec3 skyTone(vec3 c,vec3 d){return c*mix(vec3(1.),mix(vec3(1.02,.875,1.03),vec3(1.05,.955,1.14),exp(-abs(d.y)*7.)),smoothstep(.06,.34,uSun.y));}
vec3 cloudSky(vec3 c,vec3 d){c=skyTone(c,d);vec4 e=textureLod(uClM,vec2(.25,.5)+d.xz/(1.+abs(d.y))*vec2(.245,.49),0.);e=mix(e,vec4(0.,0.,0.,1.),smoothstep(.34,.14,d.y)*(1.-smoothstep(.3,.65,uCl.x)));return c*e.a+e.rgb;} // 맑은 날 낮은 쪽 구름은 뺀다: 먼 산의 공기에 구름이 비쳐 허연 세로 기둥이 섰다
// 그늘빛. c = 맑은 날 그늘빛, n = 면의 방향
vec3 cloudAmb(vec3 c,vec3 n){return c*(1.-uClA.w)+uClA.rgb*(.62+.38*n.y);}
`;
// 이어 붙여도 티 나지 않는 무늬를 만드는 함수들(처음 한 번 재료를 그릴 때만 쓴다). p 는 0~주기, n = 주기(칸 수), s = 씨앗
export const TILE = /* glsl */`
uint pcg(uint v){v=v*747796405u+2891336453u;v=((v>>((v>>28u)+4u))^v)*277803737u;return (v>>22u)^v;}
uint hsh(ivec3 p,int s){return pcg(uint(p.x)+pcg(uint(p.y)+pcg(uint(p.z)+pcg(uint(s)))));}
float hf(uint h){return float(h&0xffffffu)/16777216.;}
ivec2 wr(ivec2 p,int n){return ((p%n)+n)%n;}ivec3 wr(ivec3 p,int n){return ((p%n)+n)%n;}
float gd(ivec3 i,vec3 f,int s){uint h=hsh(i,s);float a=hf(h)*6.2831853,z=hf(pcg(h))*2.-1.,r=sqrt(1.-z*z);return dot(vec3(r*cos(a),r*sin(a),z),f);}
float per2(vec2 p,int n,int s){ivec2 i=ivec2(floor(p));vec2 f=p-vec2(i),u=f*f*f*(f*(f*6.-15.)+10.);float v[4];for(int k=0;k<4;k++){ivec2 o=ivec2(k&1,k>>1);uint h=hsh(ivec3(wr(i+o,n),7),s);float a=hf(h)*6.2831853;v[k]=dot(vec2(cos(a),sin(a)),f-vec2(o));}return mix(mix(v[0],v[1],u.x),mix(v[2],v[3],u.x),u.y)*1.41;}
float per3(vec3 p,int n,int s){ivec3 i=ivec3(floor(p));vec3 f=p-vec3(i),u=f*f*f*(f*(f*6.-15.)+10.);float v[8];for(int k=0;k<8;k++){ivec3 o=ivec3(k&1,(k>>1)&1,k>>2);v[k]=gd(wr(i+o,n),f-vec3(o),s);}return mix(mix(mix(v[0],v[1],u.x),mix(v[2],v[3],u.x),u.y),mix(mix(v[4],v[5],u.x),mix(v[6],v[7],u.x),u.y),u.z)*1.2;}
float fb2(vec2 u,int n,int o,int s){float a=.5,r=0.;for(int i=0;i<o;i++){r+=a*per2(u*float(n),n,s+i);a*=.5;n*=2;}return r;}
float wor3(vec3 p,int n,int s){ivec3 i=ivec3(floor(p));vec3 f=p-vec3(i);float d=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec3 o=ivec3(x,y,z);uint h=hsh(wr(i+o,n),s);vec3 q=vec3(o)+vec3(hf(h),hf(pcg(h)),hf(pcg(h+77u)))-f;d=min(d,dot(q,q));}return 1.-min(sqrt(d),1.);}
`;
