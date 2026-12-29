// 무대: 그리는 순서를 맡는다. 그림자 -> 장면 -> 마무리
import { T, U, Q, GL, CAST, idle, rest } from './core.js';
import { Light } from './light.js';
import { Post } from './post.js';
export class Stage {
  constructor(canvas) {
    if (!GL || GL.isContextLost()) throw Error('WebGL2 를 켜지 못함'); const R = this.R = new T.WebGLRenderer({ canvas, context: GL, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!Q.arg.get('shot') }); R.debug.checkShaderErrors = !!Q.arg.get('shot'); /* 오류 확인은 그래픽을 기다리게 한다. 사진 시험에서만 켠다 */ R.autoClear = false; R.info.autoReset = false; R.setPixelRatio(1); R.setClearColor(0, 1); this.gl = R.getContext();
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(50, 1, .12, 9000); this.light = new Light(R); this.post = new Post(R); this.mods = []; this.foc = new T.Vector3(); this.size(innerWidth, innerHeight, 1);
  }
  size(w, h, pr) { this.w = w; this.h = h; this.pr = pr; const W = Math.max(16, Math.round(w * pr)), H = Math.max(16, Math.round(h * pr)); this.R.setSize(W, H, false); this.post.size(W, H); U.uRes.value.set(W, H); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  add(m) { if (m?.group) this.scene.add(m.group); if (m) this.mods.push(m); return m; }
  remove(m) { if (m?.group) this.scene.remove(m.group); const i = this.mods.indexOf(m); if (i >= 0) this.mods.splice(i, 1); }
  // 그래픽 코드를 넷씩 나눠 미리 준비한다. 한꺼번에 맡기면 윈도우의 약한 그래픽이 몇 초씩 멈춘다
  async ready(...roots) {
    const { R, cam } = this, seen = this.seen ??= new Set(); for (const [root, rt] of roots) { const L = []; root.traverse(o => { if (o.material && !seen.has(o.material)) { seen.add(o.material); L.push(o); } });
      for (let i = 0; i < L.length; i += 4) { const old = R.getRenderTarget(); R.setRenderTarget(rt); const mm = L.slice(i, i + 4).map(o => { const k = o.children; o.children = []; try { R.compile(o, cam, root); } finally { o.children = k; } return o.material; }); R.setRenderTarget(old); const t = performance.now(); while (performance.now() - t < 20000 && mm.some(m => { const p = R.properties.get(m).currentProgram; return p && !p.isReady(); })) await new Promise(r => setTimeout(r, 4)); if (R.getContext().isContextLost()) return; } }
  }
  // 나중에 온 부품을 무대에 올린다: 숨긴 채 그래픽 코드를 준비하고, 한 번에 조금씩(약 300KB) 드러낸다
  async grow(m) {
    const gl = this.gl, L = []; m.group.traverse(o => { if (o.material) L.push(o); }); const s = new Map(L.map(o => [o, []])); for (const p of CAST.children) s.get(p.userData.src)?.push(p); const on = (o, k) => { o.layers.mask = k; for (const p of s.get(o)) p.layers.mask = k; }; for (const o of L) on(o, 0);
    this.scene.add(m.group); m.group.updateMatrixWorld(true); await this.ready([this.scene, this.post.rt], [CAST, this.light.cas[0].rt]); if (gl.isContextLost()) return m; this.mods.push(m); let n = 0;
    for (const o of L) { on(o, 1); const g = o.geometry; if (g) { for (const k in g.attributes) n += g.attributes[k].array?.byteLength || 0; n += g.index?.array.byteLength || 0; } n += 4e4; if (n > 3e5) { n = 0; await rest(20); await idle(gl); if (gl.isContextLost()) return m; } } return m;
  }
  // 첫 장면을 조금씩 나눠 그려 둔다: 코드 준비 -> 부품 하나씩 -> 그림자 -> 화면
  async prime() {
    const { R, cam } = this, gl = this.gl; this.scene.updateMatrixWorld(); const p = this.post, qs = (...q) => { const s = new T.Scene(); s.children = q.map(k => k._mesh); return s; }; await this.ready([this.scene, p.rt], [CAST, this.light.cas[0].rt], [qs(p.qA, p.qB, p.qD, p.qU, p.qE), p.ha], [qs(p.qF), null]);
    for (const m of [...this.mods]) { if (gl.isContextLost()) return; if (m.warm) await m.warm(cam, this); m.update?.(cam, 1 / 60, this); await idle(gl); }
    this.light.shadows(cam, this.foc); await idle(gl);
  }
  frame(dt, o = {}) {
    const { R, cam } = this; U.uT.value += dt; U.uDt.value = dt; U.uWind.value.w += dt * (.6 + .5 * U.uWind.value.z); cam.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(cam.matrixWorld); R.info.reset();
    for (const m of this.mods) m.update?.(cam, dt, this); this.scene.updateMatrixWorld(); this.light.shadows(cam, this.foc); for (const m of this.mods) m.pre?.(R, this.scene, cam, this); this.post.render(this.scene, cam, dt, o);
  }
}
