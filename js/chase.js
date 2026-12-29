// 카메라: 러너 뒤를 따라가며 바다와 형제섬이 화면에 들어오게 살짝 바다 쪽을 본다
import { T, U, clamp, lerp, smooth } from './core.js';
const K = (r, dt) => 1 - Math.exp(-r * dt);
export const VIEWS = ['뒤에서', '낮게', '옆에서'];
export class Chase {
  constructor(S, F) { this.S = S; this.F = F; this.view = 0; this.up = 0; /* 키가 178cm 와 다른 만큼 카메라도 오르내린다(m) */ this.p = new T.Vector3(); this.l = new T.Vector3(); this.q = {}; this.first = 1; this.fov = 50; this.jy = this.jv = 0; this.roll = 0; this.t = 0; }
  cut() { this.first = 1; }
  // 발이 땅에 닿을 때마다 아주 조금 내려앉는다(실제 보폭에서 온다)
  step(v = 4) { this.jv -= .13 * clamp(v / 5, .5, 1.5); }
  bump(k = 1) { this.jv -= .35 * k; }
  put(P, L, fov, dt, r = 7) { const c = this.S.cam, a = this.first ? 1 : K(r, dt); this.first = 0; this.p.lerp(P, a); this.l.lerp(L, a); this.fov = lerp(this.fov, fov, a === 1 ? 1 : K(3, dt)); c.position.copy(this.p); c.up.set(0, 1, 0); const g = this.F.height(c.position.x, c.position.z) + .45; if (c.position.y < g) c.position.y = g; c.lookAt(this.l); c.fov = this.fov; c.updateProjectionMatrix(); }
  // 첫 화면: 사계리 바닷가에 서서 한 바퀴 천천히 둘러본다. 산방산과 형제섬 앞에서는 느리게, 뭍 쪽에서는 조금 빠르게 돈다
  pano(dt, at, tall) {
    this.t += dt; const { F } = this, p = F.path(at.s), t = this.t, x = p.x - p.tz * at.side, z = p.z + p.tx * at.side, w = this.py ?? (tall ? 60 : 50), sea = .5 + .5 * Math.cos((w - 75) / 57.3), k = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 1; this.py = (w + dt * k * lerp(6.4, 3.1, smooth(.15, .75, sea))) % 360;
    const a = this.py / 57.3, dx = p.tx * Math.cos(a) - p.tz * Math.sin(a), dz = p.tz * Math.cos(a) + p.tx * Math.sin(a), P = this.a ??= new T.Vector3(), L = this.b ??= new T.Vector3(); P.set(x, F.height(x, z) + at.up + Math.sin(t * .21) * .05, z); L.set(x + dx * 30, P.y - (tall ? 2.6 : 1.7), z + dz * 30); this.first = 1; this.put(P, L, tall ? 62 : 46, dt); this.roll = 0; this.S.cam.updateMatrixWorld();
  }
  // 고르는 화면 뒤(그림에 가려 있다): 출발 전, 러너 뒤에서 천천히 흔들리며 형제섬을 본다
  title(dt, at, tall) { this.t += dt; const { F } = this, p = F.path(at.s), t = this.t, rx = -p.tz, rz = p.tx, b = tall ? 5.2 : 4.7, sd = (tall ? -.62 : -.28) + Math.sin(t * .13) * (tall ? .16 : .25), P = this.a ??= new T.Vector3(), L = this.b ??= new T.Vector3(); P.set(p.x - p.tx * b + rx * sd, 0, p.z - p.tz * b + rz * sd); P.y = F.height(P.x, P.z) + (tall ? 1.85 : 1.72) + Math.sin(t * .17) * .10; const yaw = (tall ? 12 : 10) * Math.PI / 180, dx = p.tx * Math.cos(yaw) + rx * Math.sin(yaw), dz = p.tz * Math.cos(yaw) + rz * Math.sin(yaw); L.set(P.x + dx * 30, P.y + (tall ? -1.9 : -.6), P.z + dz * 30); this.put(P, L, tall ? 58 : 47, dt, 5); }
  // 완주 뒤: 뒤따르던 자리에서 뭍 쪽 옆으로 부드럽게 돌아, 숨을 고르는 러너와 형제섬을 한 화면에 담는다
  end(dt, R, tall) {
    this.t += dt; const { F } = this, p = R.pos, c = this.S.cam, I = window.RUN?.isl || F.isl, P = this.a ??= new T.Vector3(), L = this.b ??= new T.Vector3(); if (!this.e0) { this.e0 = 1; this.et = 0; const v = new T.Vector3(); c.getWorldDirection(v); const o = this.was || p; this.p0 = c.position.clone().sub(o); this.l0 = c.position.clone().addScaledVector(v, 9).sub(o); this.f0 = c.fov; } this.et += dt;
    const a = Math.atan2(I.x - p.x, -(I.z - p.z)), b = a - (tall ? .12 : .16), d = tall ? 4.5 : 4.7, y = a + (tall ? .02 : .10), k0 = clamp(this.et / 2.3, 0, 1), k = k0 * k0 * (3 - 2 * k0), f = tall ? 66 : 50, q = (tall ? -22 : -8) * Math.PI / 180;
    P.set(p.x - Math.sin(b) * d, 0, p.z + Math.cos(b) * d); P.y = Math.max(F.height(P.x, P.z) + .85, F.height(p.x, p.z) + 1.55) + this.up + Math.sin(this.t * .3) * .04; L.set(P.x + Math.sin(y) * 9 * Math.cos(q), P.y + 9 * Math.sin(q), P.z - Math.cos(y) * 9 * Math.cos(q));
    P.lerp(new T.Vector3().copy(this.p0).add(p), 1 - k); L.lerp(new T.Vector3().copy(this.l0).add(p), 1 - k); this.first = 1; this.put(P, L, lerp(this.f0, f, k), dt); this.roll = 0; c.updateMatrixWorld();
  }
  // 형제섬이 화면 오른쪽 끝에 걸릴 때는 고개를 조금 더 바다 쪽으로 돌려 다 보이게 한다
  isle(dt, P, L) { const I = window.RUN?.isl || this.F.isl, x = L.x - P.x, z = L.z - P.z, a = Math.atan2(I.x - P.x, -(I.z - P.z)) - Math.atan2(x, -z), w = Math.atan2(Math.sin(a), Math.cos(a)) * 57.3, half = Math.atan(Math.tan(this.fov / 114.6) * this.S.cam.aspect) * 57.3, e = Math.max(0, w - half * .66), go = Math.min(e, 7) * (1 - smooth(9, 17, e)); this.iy = this.first ? go : lerp(this.iy || 0, go, K(1.1, dt)); const r = this.iy / 57.3, c = Math.cos(r), s = Math.sin(r); L.x = P.x + x * c - z * s; L.z = P.z + x * s + z * c; }
  run(dt, R, tall) {
    this.t += dt; const { F } = this, v = R.v, fast = clamp((v - 4.8) / 2.4, 0, 1.2), P = this.a ??= new T.Vector3(), L = this.b ??= new T.Vector3(), d = R.d, m = this.view; for (let i = 0, n = Math.ceil(dt * 120); i < n; i++) { const h = dt / n; this.jv += (-this.jy * 240 - this.jv * 22) * h; this.jy += this.jv * h; } this.e0 = 0; this.was = { x: R.pos.x, y: R.pos.y - R.y, z: R.pos.z }; const hand = [Math.sin(this.t * .9) * .012 + Math.sin(this.t * 2.3) * .006, Math.sin(this.t * 1.1 + 2) * .012];
    if (m === 2) { // 옆에서: 반쯤 앞을 보며 달려 다가오는 돌도 보인다. 길섶을 벗어나면 억새가 화면을 가리므로 길 가까이 붙는다
      const go = this.first ? 0 : v / 9 /* 카메라가 늦게 따라오는 만큼 미리 */, p = F.path(R.s + go - 1.15, this.q), rx = -p.tz, rz = p.tx, b = Math.min((tall ? 2.3 : 2.2) - d * .7, 2.75), y = (tall ? 55 : 47) / 57.3, c = Math.cos(y) * 5, s = Math.sin(y) * 5; P.set(p.x - rx * b, 0, p.z - rz * b); P.y = Math.max(F.height(R.pos.x, R.pos.z) + 1.35, F.height(P.x, P.z) + 1.05) + this.up; L.set(P.x + p.tx * c + rx * s, P.y - (tall ? .1 : .5) + R.y * .3, P.z + p.tz * c + rz * s); this.put(P, L, tall ? 84 : 62, dt, 9); }
    else {
      const low = m === 1, b = (low ? 2.8 : 4.05) * (tall ? 1.18 : 1) + fast * .45, h = (low ? .95 : 1.92) + this.up, side = d * .80 + (low ? -.35 : tall ? -.1 : -.42), p = F.path(R.s - b, this.q), px = p.x - p.tz * side, pz = p.z + p.tx * side, py = lerp(F.height(R.pos.x, R.pos.z), F.path(R.s - b).y, .5) + h; P.set(px, py, pz);
      const e = F.path(R.s + 11, this.e ??= {}), f = d * .55 + (tall ? .5 : 1.15); L.set(e.x - e.tz * f, F.path(R.s + 4).y + (low ? 1.12 : 1.18) + this.up, e.z + e.tx * f); this.isle(dt, P, L); this.put(P, L, (tall ? 62 : low ? 56 : 51) + fast * 6, dt, 8);
    }
    const c = this.S.cam; c.position.y += this.jy + hand[0]; c.position.x += hand[1]; this.roll = lerp(this.roll, clamp(R.ld * .006, -.02, .02), K(5, dt)); c.rotateZ(-this.roll); c.updateMatrixWorld();
  }
}
