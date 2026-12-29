// 무대: 그리는 순서를 맡는다. 그림자 -> 장면 -> 마무리
import { T, U, Q } from './core.js';
import { Light } from './light.js';
import { Post } from './post.js';
export class Stage {
  constructor(canvas) {
    const R = this.R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!Q.arg.get('shot') }); R.autoClear = false; R.info.autoReset = false; R.setPixelRatio(1); R.setClearColor(0, 1); this.gl = R.getContext();
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(50, 1, .12, 9000); this.light = new Light(R); this.post = new Post(R); this.mods = []; this.foc = new T.Vector3(); this.size(innerWidth, innerHeight, 1);
  }
  size(w, h, pr) { this.w = w; this.h = h; this.pr = pr; const W = Math.max(16, Math.round(w * pr)), H = Math.max(16, Math.round(h * pr)); this.R.setSize(W, H, false); this.post.size(W, H); U.uRes.value.set(W, H); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  add(m) { if (m?.group) this.scene.add(m.group); if (m) this.mods.push(m); return m; }
  remove(m) { if (m?.group) this.scene.remove(m.group); const i = this.mods.indexOf(m); if (i >= 0) this.mods.splice(i, 1); }
  frame(dt, o = {}) {
    const { R, cam } = this; U.uT.value += dt; U.uDt.value = dt; U.uWind.value.w += dt * (.6 + .5 * U.uWind.value.z); cam.updateMatrixWorld(); U.uCam.value.setFromMatrixPosition(cam.matrixWorld); R.info.reset();
    for (const m of this.mods) m.update?.(cam, dt, this); this.scene.updateMatrixWorld(); this.light.shadows(cam, this.foc); for (const m of this.mods) m.pre?.(R, this.scene, cam, this); this.post.render(this.scene, cam, dt, o);
  }
}
