// 해와 하늘: 대기를 지나는 햇빛을 실제 공기 산란식으로 계산한다. 해를 옮기면 하늘색, 그늘색, 바다색이 함께 바뀐다
import { T, U, Q, CAST, clamp, smooth, SAFE } from './core.js';
import { ST, lin } from './stages.js';
import { FullScreenQuad } from '../vendor/postprocessing/Pass.js';
const RG = 6360, RT = 6460, BR = [5.802e-3, 13.558e-3, 33.1e-3], BM = 3.996e-3, BMe = 4.44e-3, BO = [.650e-3, 1.881e-3, .085e-3], E0 = [13.2, 12.9, 12.4];
const VS = 'out vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fsq = (fs, un) => new FullScreenQuad(new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: un, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false }));
const SKYFS = `precision highp float;in vec2 u;out vec4 o;uniform float el,hz;${ST.pal ? 'uniform vec3 cz,cm,ch,cg;uniform float ck;' : ''}const float PI=3.14159265,RG=6360.,RT=6460.;const vec3 BR=vec3(5.802e-3,13.558e-3,33.1e-3),BO=vec3(.650e-3,1.881e-3,.085e-3),E=vec3(${E0.map(x => x.toFixed(2)).join(',')});
float edge(vec3 p,vec3 d){float b=dot(p,d),c=dot(p,p)-RT*RT;return -b+sqrt(max(b*b-c,0.));}
vec3 den(float h){return vec3(exp(-h/8.),exp(-h/1.2)*hz,max(0.,1.-abs(h-25.)/15.));}
vec3 ext(vec3 d){return BR*d.x+4.44e-3*d.y+BO*d.z;}
vec3 trans(vec3 p,vec3 d){float b=dot(p,d),c=dot(p,p)-RG*RG,q=b*b-c;float sh=b<0.?smoothstep(-.6,.6,(length(p)*length(p)-b*b)>0.?sqrt(length(p)*length(p)-b*b)-RG:-1.):1.;float L=edge(p,d);vec3 s=vec3(0.);float a=0.;for(int i=0;i<10;i++){float t=float(i+1)/10.;t=t*t*L;float m=(a+t)*.5;s+=den(length(p+d*m)-RG)*(t-a);a=t;}return exp(-ext(s))*sh;}
void main(){float ph=(u.x-.01)/.98*PI,v=(u.y-.5)*2./.995,e=sign(v)*v*v*.5*PI;ph=clamp(ph,0.,PI);vec3 d=vec3(cos(e)*cos(ph),sin(e),cos(e)*sin(ph)),S=vec3(cos(el),sin(el),0.);bool dn=d.y<0.;d.y=max(d.y,.0012);d=normalize(d);
vec3 p=vec3(0.,RG+.03,0.);float L=edge(p,d),mu=dot(d,S),g=.80;float pr=3./(16.*PI)*(1.+mu*mu),pm=3./(8.*PI)*((1.-g*g)*(1.+mu*mu))/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));
vec3 c=vec3(0.),od=vec3(0.);float a=0.;for(int i=0;i<28;i++){float t=float(i+1)/28.;t=t*t*L;float dt=t-a,m=(a+t)*.5;vec3 q=p+d*m;vec3 n=den(length(q)-RG);vec3 tv=exp(-ext(od+n*dt*.5)),ts=trans(q,S);
vec3 msT=trans(q,normalize(S+vec3(0.,.22,0.)));vec3 ms=(BR*n.x+3.996e-3*n.y)*msT*vec3(.030,.036,.043)*smoothstep(-.10,.25,S.y+.06);c+=E*tv*((BR*n.x*pr+3.996e-3*n.y*pm)*ts+ms)*dt;od+=n*dt;a=t;}
${ST.pal ? 'float se=max(sin(e),0.);vec3 pl=mix(mix(ch,cm,smoothstep(.02,.34,se)),cz,smoothstep(.22,.85,se));pl=mix(pl,cg,pow(max(mu,0.),22.)*.8);const vec3 W=vec3(.2126,.7152,.0722);c=mix(c,pl/max(dot(pl,W),1e-3)*dot(c,W),ck);c*=float(' + (ST.gain || 1) + ');c/=1.+dot(c,W)*float(' + (ST.sq || 0) + ');' : ''}o=vec4(c,1.);}`;
const PRFS = `precision highp float;in vec2 u;out vec4 o;uniform sampler2D s;const float PI=3.14159265;void main(){float e=(u.y-.5)*PI,ph=u.x*PI;vec4 c=vec4(0.);for(int i=0;i<4;i++){float ee=clamp(e+(float(i)-1.5)*.012,-1.57,1.57)/(.5*PI);c+=texture(s,vec2(ph/PI*.98+.01,.5+.5*sign(ee)*sqrt(abs(ee))*.995));}o=c*.25;}`;
// 안전 모드의 노출: 코스마다 원래 화면에서 잰 [하늘빛 밝기, 눈의 밝기]. 하늘빛이 변하면 거꾸로 따라간다
const EXPO = [[.742, .86], [.417, 1.51], [.345, 1.93], [1.14, .385]];
export class Light {
  constructor(R) {
    this.R = R; this.haze = 1; this.az = 160; this.el = 38;
    this.sky = new T.WebGLRenderTarget(192, 256, { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); U.uSky.value = this.sky.texture;
    this.pr = new T.WebGLRenderTarget(16, 16, { type: T.FloatType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); this.buf = new Float32Array(16 * 16 * 4);
    this.qS = fsq(SKYFS, { el: { value: 0 }, hz: { value: 1 }, ...(ST.pal ? { cz: { value: lin(ST.pal[0]) }, cm: { value: lin(ST.pal[1]) }, ch: { value: lin(ST.pal[2]) }, cg: { value: lin(ST.pal[3]) }, ck: { value: ST.pk } } : {}) }); this.qP = fsq(PRFS, { s: { value: this.sky.texture } });
    // 그림자 3단: 가까이 / 중간 / 멀리
    this.size = SAFE ? [512, 768, 768] : Q.min ? [768, 768, 768] : Q.lo ? [1024, 1024, 1024] : [2048, 2048, 2048]; this.rad = Q.lo ? [11, 48, 260] : [15, 64, 330];
    this.cas = this.size.map((n, i) => { const rt = new T.WebGLRenderTarget(n, n, { depthBuffer: true, format: T.RedFormat }); /* 색은 쓰지 않으니 가장 작은 형식으로 */ const d = rt.depthTexture = new T.DepthTexture(n, n, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; U['uS' + i].value = d; const c = new T.OrthographicCamera(-1, 1, 1, -1, .5, 900); c.matrixAutoUpdate = true; return { rt, c, n, at: new T.Vector3(1e9, 0, 0), k: 0 }; });
    U.uSTx.value.set(...this.rad.map((r, i) => 2 * r / this.size[i])); this.B = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.dirty = true; this.v = new T.Vector3(); this.f = new T.Vector3(); this.m = new T.Matrix4();
    // 안전 모드는 가까운 그림자 한 단만 켜고 시작한다. 나머지는 비워 두면(깊이 1) 그늘이 없는 것으로 읽힌다. wake() 가 2초, 3초 뒤에 하나씩 켠다
    this.lit = SAFE ? 1 : 3; if (SAFE) { const old = R.getRenderTarget(); for (const C of this.cas) { R.setRenderTarget(C.rt); R.clear(); } R.setRenderTarget(old); }
  }
  // 가까운 그림자의 넓이(반지름 m)를 바꾼다. 사람만 크게 비출 때 좁히면 얼굴 그림자가 또렷하다. 값을 주지 않으면 처음대로
  near(r = Q.lo ? 11 : 15) { this.rad[0] = r; U.uSTx.value.x = 2 * r / this.size[0]; this.dirty = true; }
  // az: 해 방위(북 0, 동 90, 남 180). 게임의 -z 가 북쪽이다. el: 해 높이(도)
  sun(az, el, haze = this.haze, soft = false) { // soft = 달리는 동안 해가 저절로 조금 움직일 때. 그림자와 구름을 한꺼번에 다시 그리지 않아 끊기지 않는다
    if (this.az === az && this.el === el && this.haze === haze && !this.dirty) return; this.az = az; this.el = el; this.haze = haze; const a = az * Math.PI / 180, e = el * Math.PI / 180; U.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
    // 대기를 지나며 붉어지고 약해진 햇빛
    let o = [0, 0, 0]; const L = (() => { const b = (RG + .03) * Math.sin(e), c = (RG + .03) ** 2 - RT * RT; return -b + Math.sqrt(b * b - c); })(); let p = 0; for (let i = 1; i <= 40; i++) { const t = (i / 40) ** 2 * L, m = (p + t) / 2, h = Math.hypot(m * Math.cos(e), RG + .03 + m * Math.sin(e)) - RG; o[0] += Math.exp(-h / 8) * (t - p); o[1] += Math.exp(-h / 1.2) * haze * (t - p); o[2] += Math.max(0, 1 - Math.abs(h - 25) / 15) * (t - p); p = t; }
    const tr = E0.map((x, i) => x * Math.exp(-(BR[i] * o[0] + BMe * o[1] + BO[i] * o[2])) * smooth(-1.2, 1.2, el)); U.uSunC.value.setRGB(...tr);
    const { R } = this, rt = R.getRenderTarget(); this.qS.material.uniforms.el.value = e; this.qS.material.uniforms.hz.value = haze; R.setRenderTarget(this.sky); this.qS.render(R); R.setRenderTarget(this.pr); this.qP.render(R); R.readRenderTargetPixels(this.pr, 0, 0, 16, 16, this.buf); R.setRenderTarget(rt); this.sh(); if (SAFE) { const [u0, e0] = EXPO[ST.id] || EXPO[0], u = .25 * this.up[0] + .65 * this.up[1] + .10 * this.up[2]; U.uEx.value = Math.min(8, e0 * u0 / Math.max(u, 1e-3)) * (ST.expo || 1) * 1.35; } this.soft = soft; if (!soft) this.dirty = true;
  }
  // 하늘 전체를 모아 그늘빛(구면조화 9개)으로 바꾼다. 아래쪽 반은 햇빛을 되쏘는 풀밭과 흙
  sh() {
    const s = U.uSun.value, c = U.uSunC.value, B = this.buf, H = U.uSH.value, S = Array.from({ length: 9 }, () => [0, 0, 0]), hs = Math.hypot(s.x, s.z) || 1e-6, cx = s.x / hs, cz = s.z / hs, up = [0, 0, 0], K = [.0795775, .159155, .159155, .159155, .298416, .298416, .0248680, .298416, .0746038], N = 16;
    const each = f => { for (let j = 0; j < N; j++) { const e = ((j + .5) / N - .5) * Math.PI, w = Math.cos(e) * (Math.PI / N) * (Math.PI / N); for (let i = 0; i < N; i++) { const ph = (i + .5) / N * Math.PI, k = (j * N + i) * 4; for (const g of [1, -1]) { const a = Math.cos(ph), b = Math.sin(ph) * g; f([Math.cos(e) * (a * cx - b * cz), Math.sin(e), Math.cos(e) * (a * cz + b * cx)], [B[k], B[k + 1], B[k + 2]], w); } } } };
    each((d, L, w) => { if (d[1] > 0) for (let i = 0; i < 3; i++) up[i] += L[i] * d[1] * w; });
    const am = ST.amb || 1, al = [.105, .115, .055], g = [c.r, c.g, c.b].map((x, i) => al[i] * (x * Math.max(s.y, 0) * .8 + up[i]) / Math.PI); this.up = up;
    each((d, L, w) => { const [x, y, z] = d, l = y > 0 ? L : g, P = [1, y, z, x, x * y, y * z, 3 * z * z - 1, x * z, x * x - y * y]; for (let n = 0; n < 9; n++) for (let i = 0; i < 3; i++) S[n][i] += l[i] * P[n] * w; });
    // 앞의 계수: 기저 상수의 제곱 x 코사인 모으기(1, 2/3, 1/4)
    S.forEach((a, n) => { const q = ST.gray || 0, m = (a[0] + a[1] + a[2]) / 3 * q, k = K[n] * am; H[n].set((a[0] * (1 - q) + m) * k, (a[1] * (1 - q) + m) * k, (a[2] * (1 - q) + m) * k); });
  }
  wake() { if (this.lit > 2) return; this.t0 ??= performance.now(); if (performance.now() - this.t0 > 1000 * (this.lit + 1)) this.lit++; }
  // 그림자 그리기. foc: 가까운 그림자의 가운데(달리는 사람 앞)
  shadows(cam, foc) {
    const { R, v, f } = this, L = U.uSun.value; cam.getWorldDirection(f); CAST.children.forEach(p => { let o = p.userData.of, s = true; while (o) { if (!o.visible) { s = false; break; } o = o.parent; } p.userData.v = s; });
    const old = R.getRenderTarget(), au = R.autoClear; R.autoClear = true; this.busy = false; // 중간과 먼 그림자는 한 프레임에 하나씩만 새로 그려 끊김을 막는다
    this.cas.forEach((C, i) => {
      if (i >= this.lit) return;
      const r = this.rad[i]; v.copy(cam.position).addScaledVector(f, r * (i ? .82 : .55)); if (i === 0 && foc) v.lerp(foc, .5); const mv = v.distanceTo(C.at); C.k++;
      if (!this.dirty && i === 1 && C.k % (Q.lo ? 2 : 3) && mv < 5) return; if (!this.dirty && i === 2 && (mv < 14 && C.k % 90 || mv < 60 && this.busy)) return; if (i === 1) this.busy = true; C.at.copy(v);
      const c = C.c; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = i < 2 ? 260 : 900; const D = i < 2 ? 160 : 520; c.up.set(0, Math.abs(L.y) > .99 ? 0 : 1, Math.abs(L.y) > .99 ? 1 : 0); c.position.copy(v).addScaledVector(L, D); c.lookAt(v); c.updateMatrixWorld();
      // 한 칸 단위로만 움직여 그림자 가장자리가 떨리지 않게 한다
      const tx = 2 * r / C.n, x = v.set(C.at.x, C.at.y, C.at.z).applyMatrix4(c.matrixWorldInverse.copy(c.matrixWorld).invert()), org = new T.Vector3(0, 0, 0).applyMatrix4(c.matrixWorldInverse), dx = org.x - Math.round(org.x / tx) * tx, dy = org.y - Math.round(org.y / tx) * tx; c.left += dx; c.right += dx; c.top += dy; c.bottom += dy; c.updateProjectionMatrix();
      CAST.children.forEach(p => p.visible = p.userData.v && p.userData.c[i]); R.setRenderTarget(C.rt); R.clear(); R.render(CAST, c); U.uSM.value[i].multiplyMatrices(this.B, this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    }); this.dirty = false; R.setRenderTarget(old); R.autoClear = au;
  }
}
