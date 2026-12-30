// 무대: 그리는 순서를 맡는다. 그림자 -> 장면 -> 마무리
import { T, U, Q, GL, CAST, idle, beat, rest, trace, SAFE } from './core.js';
import { Light } from './light.js';
import { Post } from './post.js';
export class Stage {
  constructor(canvas) {
    if (!GL || GL.isContextLost()) throw Error('WebGL2 를 켜지 못함'); const R = this.R = new T.WebGLRenderer({ canvas, context: GL, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!Q.arg.get('shot') }); R.debug.checkShaderErrors = !!Q.arg.get('shot'); /* 오류 확인은 그래픽을 기다리게 한다. 사진 시험에서만 켠다 */ R.autoClear = false; R.info.autoReset = false; R.setPixelRatio(1); R.setClearColor(0, 1); this.gl = R.getContext();
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(50, 1, .12, 9000); this.light = new Light(R); this.post = new Post(R); this.mods = []; this.foc = new T.Vector3(); this.size(innerWidth, innerHeight, 1);
  }
  size(w, h, pr) { this.w = w; this.h = h; this.pr = pr; const W = Math.max(16, Math.round(w * pr)), H = Math.max(16, Math.round(h * pr)); this.R.setSize(W, H, false); this.post.size(W, H); U.uRes.value.set(W, H); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  get out() { return SAFE ? null : this.post.rt; } // 장면을 그리는 곳. 안전 모드는 화면에 바로
  add(m) { if (m?.group) this.scene.add(m.group); if (m) this.mods.push(m); return m; }
  remove(m) { if (m?.group) this.scene.remove(m.group); const i = this.mods.indexOf(m); if (i >= 0) this.mods.splice(i, 1); }
  // 그래픽 코드를 넷씩 나눠 미리 준비한다. 한꺼번에 맡기면 윈도우의 약한 그래픽이 몇 초씩 멈춘다
  async ready(...roots) {
    const { R, cam } = this, seen = this.seen ??= new Set(), all = [], say = typeof roots[0] === 'function' ? roots.shift() : null, slow = m => { const p = R.properties.get(m).currentProgram; return p && !p.isReady(); }, wait = async (mm, ms) => { const t = performance.now(); while (performance.now() - t < ms && !this.late() && mm.some(slow)) await new Promise(r => setTimeout(r, 4)); };
    for (const [root, rt] of roots) { const L = []; root.traverse(o => { if (o.material && !seen.has(o.material)) { seen.add(o.material); L.push(o); } }); for (let i = 0; i < L.length; i += 4) all.push([root, rt, L.slice(i, i + 4)]); }
    // 한 묶음에 2초까지만 기다리고 넘어간다. 덜 된 것은 뒤에서 계속 만들어지니 끝에 한 번 더 모아 기다린다
    const left = []; for (const [i, [root, rt, L]] of all.entries()) { say?.(i / all.length); if (say) trace('셰이더 ' + L.map(o => o.material.name || 'quad').join(', ')); const old = R.getRenderTarget(); R.setRenderTarget(rt); const mm = L.map(o => { const k = o.children; o.children = []; try { R.compile(o, cam, root); } finally { o.children = k; } return o.material; }); R.setRenderTarget(old); await wait(mm, this.skipped ? 200 : 2000); left.push(...mm.filter(slow)); await beat(); if (R.getContext().isContextLost()) return; }
    if (left.length) { console.info('[준비] 늦는 셰이더', left.length); await wait(left, this.skipped ? 1000 : 6000); }
  }
  // 나중에 온 부품을 무대에 올린다: 숨긴 채 그래픽 코드를 준비하고, 한 번에 조금씩(약 300KB) 드러낸다
  async grow(m) {
    const gl = this.gl, L = []; m.group.traverse(o => { if (o.material) L.push(o); }); const s = new Map(L.map(o => [o, []])); for (const p of CAST.children) s.get(p.userData.src)?.push(p); const on = (o, k) => { o.layers.mask = k; for (const p of s.get(o)) p.layers.mask = k; }; for (const o of L) on(o, 0);
    this.scene.add(m.group); m.group.updateMatrixWorld(true); await this.ready([this.scene, this.out], [CAST, this.light.cas[0].rt]); if (gl.isContextLost()) return m; this.mods.push(m); let n = 0;
    for (const o of L) { on(o, 1); const g = o.geometry; if (g) { for (const k in g.attributes) n += g.attributes[k].array?.byteLength || 0; n += g.index?.array.byteLength || 0; } n += 4e4; if (n > 3e5) { n = 0; await rest(20); await idle(gl); if (gl.isContextLost()) return m; } } return m;
  }
  // 준비가 정한 시간(end)을 넘겼는지. 넘기면 남은 기다림을 건너뛴다
  late() { return performance.now() > (this.end ?? Infinity); }
  calm() { return idle(this.gl, this.late() ? 0 : this.skipped ? 200 : 1500); }
  // 첫 장면을 조금씩 나눠 그려 둔다: 코드 준비 -> 부품 하나씩 -> 그림자 -> 화면
  // say(단계 이름, 0~1), ms = 다 합쳐 쓸 시간, quit = 시간을 넘기면 그만두고 false 를 돌려준다(가벼운 화질로 다시 열기)
  async prime({ say = () => { }, ms = 20000, quit = false } = {}) {
    const { cam, gl } = this; this.end = performance.now() + ms; const over = () => gl.isContextLost() || quit && this.late(); try {
      this.scene.updateMatrixWorld(); const p = this.post, qs = (...q) => { const s = new T.Scene(); s.children = q.map(k => k._mesh); return s; }; await this.ready(k => say('셰이더 준비 중', k * .5), [this.scene, this.out], [CAST, this.light.cas[0].rt], ...(SAFE ? [] : [[qs(p.qA, p.qB, p.qD, p.qU, p.qE), p.ha], [qs(p.qF), null]]), [qs(...this.mods.flatMap(m => m.codes || [])), p.ha]);
      const M = [...this.mods]; for (const [i, m] of M.entries()) { if (over()) return false; const t = k => say(m.warm ? '하늘 그리는 중' : '바닷길 그리는 중', .5 + .4 * (i + k) / M.length); t(0); trace('부품 ' + (m.warm ? '하늘' : m.group?.name || i)); if (m.warm) await m.warm(cam, this, t); m.update?.(cam, 1 / 60, this); await this.calm(); }
      if (over()) return false; say('그림자 그리는 중', .92); trace('그림자'); this.light.shadows(cam, this.foc); await this.calm(); return !over();
    } finally { this.skipped = this.late(); this.end = undefined; }
  }
  // 첫 장면을 나눠 그린다. 윈도우(D3D11)는 물건을 처음 그릴 때 셰이더를 한 번 더 옮기고 모양 자료를 올린다. 수백 개를 한 번에 맡기면 그래픽이 굳어 끊긴다
  // 처음 보는 재질은 하나씩, 나머지는 약 1MB 씩 모아 그리고 그때마다 끝나기를 기다린다
  async first() {
    const { R, cam, gl, scene } = this, p = this.post, L = [], seen = new Set(); cam.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    for (const m of this.mods) m.update?.(cam, 1 / 60, this); scene.updateMatrixWorld(); await this.calm(); trace('첫 장면: 그림자'); this.light.shadows(cam, this.foc); await this.calm(); for (const m of this.mods) if (m.pre) { trace('첫 장면: 미리 그리기 ' + (m.group?.name || '')); m.pre(R, scene, cam, this); await this.calm(); }
    scene.traverseVisible(o => { if (o.material && o.layers.mask) L.push([o, o.layers.mask]); }); for (const [o] of L) o.layers.mask = 0; let on = [], n = 0, most = 0; const name = o => o.material.name || o.name || o.type;
    const draw = async () => { if (!on.length) return; trace('첫 장면: ' + [...new Set(on.map(([o]) => name(o)))].join(', ')); for (const [o, k] of on) o.layers.mask = k; R.setRenderTarget(this.out); R.render(scene, cam); R.setRenderTarget(null); for (const [o] of on) o.layers.mask = 0; most = Math.max(most, on.length); on = []; n = 0; await this.calm(); };
    try { R.setRenderTarget(this.out); R.clear(); for (const e of L) { const o = e[0], g = o.geometry, fresh = !seen.has(o.material); let b = 2e4; if (g) { for (const k in g.attributes) b += g.attributes[k].array?.byteLength || 0; b += g.index?.array?.byteLength || 0; } if (fresh || n + b > 1e6) await draw(); if (gl.isContextLost()) return; seen.add(o.material); on.push(e); n += b; if (fresh) await draw(); } await draw(); } finally { for (const [o, k] of L) o.layers.mask = k; }
    if (gl.isContextLost()) return; if (!SAFE) await p.warm(() => this.calm(), k => trace('첫 장면: 마무리 ' + k)); console.info('[준비] 첫 장면을 나눠 그림:', L.length, '개, 한 번에 많아야', most); trace('첫 장면: 다 함께');
  }
  frame(dt, o = {}) {
    const { R, cam } = this; U.uT.value += dt; U.uDt.value = dt; U.uWind.value.w += dt * (.6 + .5 * U.uWind.value.z); cam.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(cam.matrixWorld); R.info.reset();
    for (const m of this.mods) m.update?.(cam, dt, this); this.scene.updateMatrixWorld(); this.light.wake(); this.light.shadows(cam, this.foc); for (const m of this.mods) m.pre?.(R, this.scene, cam, this); this.post.render(this.scene, cam, dt, o);
  }
}
