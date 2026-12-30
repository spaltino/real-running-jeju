// 화면 마무리: 구석 그늘, 닿는 그림자, 빛줄기, 번짐, 눈의 밝기 적응, 달릴 때의 흔들림 번짐, 색
import { T, U, Q, GPU, weakGPU, SAFE } from './core.js';
import { ST } from './stages.js';
import { FullScreenQuad } from '../vendor/postprocessing/Pass.js';
const VS = 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', HF = T.HalfFloatType, v = x => ({ value: x });
// 화소 하나에 4바이트인 밝은 색 형식. 여덟 바이트짜리의 절반이라 겹쳐 그리는 장면이 그만큼 빨라진다(색 단계는 마지막의 필름 알갱이가 가려 준다)
const RGB = { type: HF, format: T.RGBFormat }, R11 = 'R11F_G11F_B10F';
const quad = (fs, un, def = {}) => new FullScreenQuad(new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: un, defines: def, vertexShader: VS, fragmentShader: 'precision highp float;precision highp int;in vec2 u;out vec4 o;\n' + fs, depthTest: false, depthWrite: false, toneMapped: false }));
const DEP = 'uniform sampler2D dep;uniform vec2 nf,px;uniform mat4 pi,pm,vi,vw;float Z(vec2 p){float z=textureLod(dep,p,0.).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}vec3 VP(vec2 p){vec4 c=pi*vec4(p*2.-1.,1.,1.);vec3 d=c.xyz/c.w;return d/-d.z*Z(p);}float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
export class Post {
  constructor(R) {
    this.R = R; const lo = this.lo = Q.lo, mk = (w = 4, h = 4) => new T.WebGLRenderTarget(w, h, { type: HF, depthBuffer: false });
    // plain = 겹쳐 그리기(MSAA) 없는 RGBA16F. 내장 그래픽과 가벼운 화질은 처음부터 이것을 쓴다. 외장 그래픽의 고화질만 4바이트 형식에 네 번 겹쳐 그린다
    this.plain = lo || weakGPU(GPU);
    const n = lo ? 5 : 6; this.ha = mk(); this.hb = mk(); this.n = n; this.build(); this.ex = [mk(1, 1), mk(1, 1)]; this.ei = 0;
    const X = this.X = { col: v(this.rt.texture), dep: v(this.rt.depthTexture), ha: v(this.hb.texture), blo: v(this.up[0].texture), exT: v(null), nf: v(new T.Vector2()), px: v(new T.Vector2()), pi: v(new T.Matrix4()), pm: v(new T.Matrix4()), vi: v(new T.Matrix4()), vw: v(new T.Matrix4()), pv: v(new T.Matrix4()), sv: v(new T.Vector3()), sp: v(new T.Vector3()), sc: U.uSunC, run: U.uRun, t: v(0), blur: v(0), expo: v(1), sat: v(1), shaft: v(1), vig: v(1), cl: U.uClay, res: U.uRes, hurt: v(0) };
    // 반 크기: r = 구석 그늘, g = 해 쪽으로 짧게 더듬어 찾은 닿는 그림자, b = 빛줄기
    this.qA = quad(`${DEP}uniform vec3 sv,sp;uniform sampler2D col;void main(){float j=ign(gl_FragCoord.xy),z=Z(u),ao=1.,cs=1.,ray=0.;
${lo ? '' : `if(z<160.){vec3 p=VP(u),a=VP(u+vec2(px.x*2.,0.))-p,b=p-VP(u-vec2(px.x*2.,0.)),c=VP(u+vec2(0.,px.y*2.))-p,d=p-VP(u-vec2(0.,px.y*2.));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));float s=0.,rad=min(1.1/z,.12);for(int i=0;i<10;i++){float r=(float(i)+.6)/10.,t=(float(i)+j)*2.39996;vec2 q=u+vec2(cos(t),sin(t)*px.y/px.x)*r*rad;vec3 w=VP(q)-p;float l=dot(w,w);s+=max(dot(w,n)-.02-.002*z,0.)/(l+.05)*smoothstep(3.,.3,l);}ao=mix(1.-clamp(s/10.*1.15,0.,.85),1.,smoothstep(70.,160.,z));}`}
if(z<${lo ? '26.' : '60.'}&&sv.y>-.2){vec3 p=VP(u);p*=.998;float L=.10+z*.035,st=L/${lo ? '7.' : '12.'};float occ=0.;for(int i=0;i<${lo ? 7 : 12};i++){vec3 q=p+sv*(st*(float(i)+.3+j));vec4 c=pm*vec4(q,1.);vec2 w=c.xy/c.w*.5+.5;if(w.x<0.||w.x>1.||w.y<0.||w.y>1.)break;float e=-q.z-Z(w);if(e>.012+z*.0015&&e<.12+z*.03){occ=1.-float(i)/${lo ? '9.' : '15.'};break;}}cs=1.-occ*smoothstep(${lo ? '26.,14.' : '60.,30.'},z);}
if(sp.z>0.){vec2 d=(sp.xy-u)/${lo ? '9.' : '18.'}*.9,q=u+d*j;for(int i=0;i<${lo ? 9 : 18};i++){vec2 k=abs(q-.5);if(max(k.x,k.y)>.5)break;ray+=smoothstep(4000.,6000.,Z(q))*smoothstep(5.,14.,dot(textureLod(col,q,0.).rgb,vec3(.33)))*exp(-length((q-sp.xy)*vec2(px.y/px.x,1.))*2.6);q+=d;}vec2 so=max(abs(sp.xy-.5)-.5,0.);ray*=smoothstep(.30,.0,max(so.x,so.y))*sp.z/${lo ? '9.' : '18.'};}o=vec4(ao,cs,ray,min(z,4000.));}`, X);
    this.qB = quad(`uniform sampler2D s;uniform vec2 q;void main(){vec4 c=texture(s,u);float w=1.;vec3 r=c.rgb;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec4 a=texture(s,u+(vec2(x,y)-.5)*q);float k=1./(1e-3+abs(a.a-c.a)/c.a*12.+.2);r+=a.rgb*k;w+=k;}o=vec4(r/w,c.a);}`, { s: v(this.ha.texture), q: v(new T.Vector2()) });
    this.uD = { s: v(null), q: v(new T.Vector2()), f: v(0) }; this.qD = quad('uniform sampler2D s;uniform vec2 q;uniform float f;vec3 g(vec2 k){vec3 c=min(texture(s,u+k*q).rgb,vec3(60.));return f>0.?c/(1.+max(c.r,max(c.g,c.b))*.12):c;}void main(){vec3 a=g(vec2(-2,-2)),b=g(vec2(0,-2)),c=g(vec2(2,-2)),d=g(vec2(-2,0)),e=g(vec2(0)),h=g(vec2(2,0)),i=g(vec2(-2,2)),j=g(vec2(0,2)),k=g(vec2(2,2)),l=g(vec2(-1,-1)),m=g(vec2(1,-1)),n=g(vec2(-1,1)),p=g(vec2(1,1));o=vec4((l+m+n+p)*.125+e*.125+(a+c+i+k)*.03125+(b+d+h+j)*.0625,1.);}', this.uD);
    this.uU = { s: v(null), a: v(null), q: v(new T.Vector2()) }; this.qU = quad('uniform sampler2D s,a;uniform vec2 q;vec3 f(vec2 k){return texture(s,u+k*q).rgb;}void main(){vec3 c=f(vec2(-1,0))+f(vec2(1,0))+f(vec2(0,1))+f(vec2(0,-1));c=c*2.+f(vec2(-1,1))+f(vec2(1,1))+f(vec2(-1,-1))+f(vec2(1,-1))+f(vec2(0))*4.;o=vec4(mix(texture(a,u).rgb,c/16.,.62),1.);}', this.uU);
    this.uE = { s: v(null), p: v(null), k: v(1), key: v(1) }; this.qE = quad('uniform sampler2D s,p;uniform float k,key;void main(){float l=0.,w=0.;for(int y=0;y<6;y++)for(int x=0;x<6;x++){vec2 q=(vec2(x,y)+.5)/6.;float m=mix(1.,.45,smoothstep(.45,.95,q.y));l+=log(max(dot(texture(s,q).rgb,vec3(.25,.65,.10)),.002))*m;w+=m;}float e=key*.30*pow(exp(l/w),-.80);e=clamp(e,.05,8.);float a=texture(p,vec2(.5)).r;o=vec4(a>0.?mix(a,e,k*(e<a?1.6:.8)):e);}', this.uE);
    this.qF = quad(`${DEP}uniform sampler2D col,ha,blo,exT;uniform vec3 sc,sp;uniform vec2 res;uniform vec4 run;uniform mat4 pv;uniform float t,blur,expo,sat,shaft,vig,cl,hurt;
vec3 aces(vec3 c){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(B*c,0.,1.);}
bool body(vec3 W){vec3 a=W-run.xyz;return a.y>.05&&a.y<2.1&&dot(a.xz,a.xz)<.55;}
void main(){float z=Z(u);vec3 p=VP(u),W=(vi*vec4(p,1.)).xyz;vec3 c=texture(col,u).rgb;float j=ign(gl_FragCoord.xy+t*5.3);bool bd=body(W);
if(blur>0.&&!bd){vec4 q=pv*vec4(W,1.);vec2 d=(u-(q.xy/q.w*.5+.5))*blur;vec3 fo=W-run.xyz;if(fo.y<=.05&&fo.y>-.3)d*=smoothstep(.35,1.3,length(fo.xz));float l=length(d*res);d*=min(1.,46./max(l,1e-3));if(l>1.2){float w=1.;const int N=${lo ? 6 : 12};for(int i=0;i<N;i++){vec2 k=u+d*((float(i)+j)/float(N)-.5);vec3 Q=(vi*vec4(VP(k),1.)).xyz;if(body(Q))continue;c+=min(texture(col,k).rgb,vec3(40.));w+=1.;}c/=w;}}
${lo ? `else{vec3 n=texture(col,u+vec2(px.x,0.)).rgb+texture(col,u-vec2(px.x,0.)).rgb+texture(col,u+vec2(0.,px.y)).rgb+texture(col,u-vec2(0.,px.y)).rgb;c=max(c+(c-n*.25)*.35,c*.6);}` : ''}
vec4 h=texture(ha,u);c*=mix(h.r,1.,.12);c*=mix(1.,mix(.42,1.,h.g),smoothstep(-.02,.1,sc.r));c+=sc*h.b*.055*shaft;vec3 b=texture(blo,u).rgb;c=mix(c,b,.055);
float e=texture(exT,vec2(.5)).r*expo;c*=e;if(gl_FragCoord.x<cl)c*=.9;vec2 k=(u-.5)*vec2(min(1.,res.x/res.y),min(1.,res.y/res.x));c*=mix(1.,1.-smoothstep(.12,.62,length(k))*.55,vig);
c=aces(c*1.35);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(c,c*vec3(.96,1.,1.05),(1.-smoothstep(0.,.35,l))*.6);c=mix(c,c*vec3(1.03,1.,.95),smoothstep(.45,1.,l)*.6);c=mix(c,vec3(l)*vec3(1.05,.80,.76),hurt*.55*smoothstep(.1,.6,length(k)));
c=mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(vec3(.0031308),c));c+=(fract(sin(dot(gl_FragCoord.xy+t*17.,vec2(12.9898,78.233)))*43758.5453)-.5)*(.022*(1.-l*.6));o=vec4(c,1.);}`, X);
    this.pv = new T.Matrix4(); this.v = new T.Vector3(); this.f = new T.Vector3(); this.first = 2;
  }
  // 장면과 번짐을 그릴 곳을 만든다. 형식은 plain 이면 RGBA16F, 그것도 안 되면(byte) RGBA8
  build() {
    for (const r of [this.rt, ...this.dn || [], ...this.up || []]) if (r) { r.depthTexture?.dispose(); r.dispose(); }
    const F = this.plain ? { type: this.byte ? T.UnsignedByteType : HF, format: T.RGBAFormat } : RGB, mc = o => { const r = new T.WebGLRenderTarget(4, 4, { ...F, depthBuffer: false, ...o }); if (!this.plain) r.texture.internalFormat = R11; return r; };
    this.rt = mc({ depthBuffer: true, samples: this.plain ? 0 : 4 }); this.rt.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); this.dn = Array.from({ length: this.n }, () => mc()); this.up = Array.from({ length: this.n - 1 }, () => mc()); this.tested = 0;
    if (this.X) { this.X.col.value = this.rt.texture; this.X.dep.value = this.rt.depthTexture; this.X.blo.value = this.up[0].texture; }
  }
  // 그릴 곳이 온전한지 그래픽에 물어본다. 아니면 한 단계 더 무난한 형식으로 다시 만든다
  check(W, H) {
    if (this.tested) return; this.tested = 1; const { R } = this, gl = R.getContext(), old = R.getRenderTarget(), bad = [this.rt, this.dn[0], this.up[0]].some(r => { R.setRenderTarget(r); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE; }); R.setRenderTarget(old);
    if (!bad || gl.isContextLost() || this.byte) return; if (this.plain) this.byte = 1; this.plain = true; console.info('[준비] 그릴 곳의 형식을 바꿈:', this.byte ? 'RGBA8' : 'RGBA16F'); this.build(); this.size(W, H);
  }
  size(W, H) { if (SAFE) return; this.rt.setSize(W, H); const w = W >> 1, h = H >> 1; this.ha.setSize(w, h); this.hb.setSize(w, h); this.dn.forEach((r, i) => r.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); this.up.forEach((r, i) => r.setSize(Math.max(2, W >> i + 1), Math.max(2, H >> i + 1))); this.X.px.value.set(1 / W, 1 / H); this.qB.material.uniforms.q.value.set(1 / w, 1 / h); this.first = 2; this.check(W, H); }
  // 마무리 셰이더도 처음에는 하나씩 그려 본다
  async warm(calm, say) {
    const { R, X, uD, uU, uE } = this, q = (s, r) => s.value.set(1 / r.width, 1 / r.height); uD.s.value = this.rt.texture; q(uD.q, this.rt); uD.f.value = 1; uU.s.value = this.dn[1].texture; uU.a.value = this.dn[0].texture; q(uU.q, this.dn[1]); uE.s.value = this.dn.at(-1).texture; uE.p.value = this.ex[1].texture; X.exT.value = this.ex[0].texture;
    for (const [k, f, t] of [['그늘', this.qA, this.ha], ['그늘 펴기', this.qB, this.hb], ['줄이기', this.qD, this.dn[0]], ['번짐', this.qU, this.up[0]], ['밝기', this.qE, this.ex[0]], ['색', this.qF, null]]) { say(k); R.setRenderTarget(t); f.render(R); R.setRenderTarget(null); await calm(); if (R.getContext().isContextLost()) return; } this.first = 2;
  }
  render(scene, cam, dt, o = {}) {
    if (SAFE) { const { R } = this; R.setRenderTarget(null); R.clear(); R.render(scene, cam); return; } // 안전 모드: 화면에 바로
    const { R, X } = this; cam.updateMatrixWorld(); X.nf.value.set(cam.near, cam.far); X.pi.value.copy(cam.projectionMatrixInverse); X.pm.value.copy(cam.projectionMatrix); X.vi.value.copy(cam.matrixWorld); X.vw.value.copy(cam.matrixWorldInverse); X.pv.value.copy(this.pv); X.blur.value = this.first > 0 || !o.blur ? 0 : o.blur * Math.min(1.5, (1 / 60) / Math.max(dt, 1e-3)); X.t.value = (X.t.value + 1) % 97; X.expo.value = o.expo ?? ST.expo ?? 1; X.sat.value = o.sat ?? 1.06; X.hurt.value = o.hurt ?? 0;
    this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const S = U.uSun.value; this.v.copy(cam.position).addScaledVector(S, 3000).project(cam); X.sp.value.set(this.v.x * .5 + .5, this.v.y * .5 + .5, Math.min(1, Math.max(0, cam.getWorldDirection(this.f).dot(S) * 2.2 - .5))); if (Math.max(Math.abs(X.sp.value.x - .5), Math.abs(X.sp.value.y - .5)) > .8) X.sp.value.z = 0; /* 해가 화면 밖 멀리 있으면 빛줄기는 0 이니 찾지 않는다 */ X.sv.value.copy(S).transformDirection(cam.matrixWorldInverse);
    R.setRenderTarget(this.rt); R.clear(); R.render(scene, cam); const auto = R.info.autoReset; R.info.autoReset = false;
    R.setRenderTarget(this.ha); this.qA.render(R); R.setRenderTarget(this.hb); this.qB.render(R);
    let s = this.rt; this.dn.forEach((r, i) => { this.uD.s.value = s.texture; this.uD.q.value.set(1 / s.width, 1 / s.height); this.uD.f.value = i ? 0 : 1; R.setRenderTarget(r); this.qD.render(R); s = r; });
    this.uE.s.value = s.texture; this.uE.p.value = this.ex[this.ei].texture; this.uE.k.value = this.first > 0 ? 1 : 1 - Math.exp(-dt * 1.6); this.uE.key.value = 1; this.ei ^= 1; R.setRenderTarget(this.ex[this.ei]); this.qE.render(R); X.exT.value = this.ex[this.ei].texture;
    for (let i = this.up.length - 1; i >= 0; i--) { this.uU.s.value = s.texture; this.uU.a.value = this.dn[i].texture; this.uU.q.value.set(1 / s.width, 1 / s.height); R.setRenderTarget(this.up[i]); this.qU.render(R); s = this.up[i]; }
    R.setRenderTarget(o.to || null); this.qF.render(R); R.info.autoReset = auto; if (this.first > 0) this.first--;
  }
}
