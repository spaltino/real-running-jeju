// 풀 심는 기계: 카메라 둘레의 네모칸만 골라 한 묶음으로 그린다.
// 칸마다 심을 자리를 한 번만 계산해 두고(표시판과 높이를 읽어서), 보이는 칸을 이어 붙여 그래픽카드로 보낸다.
// 셰이더에서 자리를 찾으면 풀이 없는 곳(길, 바위, 바다)까지 계산해야 해서, 자리 찾기만 여기서 한다
import { T, U, clamp, breath, smooth } from './core.js';
export const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export const noise = (x, y, s = 0) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return (a + (b - a) * f) * (1 - g) + (c + (d - c) * f) * g; };
export const fbm2 = (x, y, s = 0) => noise(x, y, s) * .6 + noise(x * 2.3 + 7, y * 2.3 - 3, s + 1) * .4;
// 자리 정보: 길까지, 찻길까지 거리를 1m 칸으로 미리 구해 둔다(바다 쪽 +)
export class Site {
  constructor(F) {
    this.F = F; const { mw, mh, mc, x0, z0, path, road } = F.J, N = mw * mh; Object.assign(this, { mw, mh, mc, x0, z0, x1: x0 + (mw - 1) * mc, z1: z0 + (mh - 1) * mc }); this.dp = new Float32Array(N).fill(99); this.dr = new Float32Array(N).fill(-999); this.ss = new Float32Array(N); this.sp = new Float32Array(N).fill(-999); this.wp = new Float32Array(N).fill(1.3);
    this.o = { path: 0, grass: 0, tall: 0, rock: 0, vis: 0, sea: 0, tree: 0, vary: 0, sand: 0, road: 0, field: 0, rough: 0, dp: 0, dr: 0, s: 0, sp: 0, w: 0 };
  }
  async fill() {
    const { F, mw, mh, mc, x0, z0 } = this, { path, road } = F.J, N = mw * mh, splat = async (P, st, R, D, f) => { const n = P.length / 4, best = new Float32Array(N).fill(1e9); for (let k = 0; k < n; k += st) { if (k % 8 === 0) await breath(); const a = Math.max(0, k - 1) * 4, b = Math.min(n - 1, k + 1) * 4, x = P[k * 4], z = P[k * 4 + 2]; let tx = P[b] - P[a], tz = P[b + 2] - P[a + 2]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const i0 = clamp(Math.ceil((x - R - x0) / mc), 0, mw - 1), i1 = clamp(Math.floor((x + R - x0) / mc), 0, mw - 1), j0 = clamp(Math.ceil((z - R - z0) / mc), 0, mh - 1), j1 = clamp(Math.floor((z + R - z0) / mc), 0, mh - 1); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = x0 + i * mc - x, dz = z0 + j * mc - z, q = dx * dx + dz * dz, m = j * mw + i; if (q < best[m]) { best[m] = q; D[m] = -dx * tz + dz * tx; if (Math.abs(D[m]) < Math.sqrt(q) * .7) D[m] = Math.sign(D[m] || 1) * Math.sqrt(q); f(m, k, dx * tx + dz * tz); } } } };
    await splat(path, 1, 40, this.dp, (m, k, a) => { this.sp[m] = F.J.s0 + k + a; this.wp[m] = path[k * 4 + 3]; }); await splat(road, 3, 110, this.dr, (m, k, a) => { this.ss[m] = road[k * 4 + 3] + a; }); return this;
  }
  // path 길, grass 풀, tall 억새, rock 바위, vis 하늘 보임, sea 물가 거리(물 쪽 +), tree 나무, field 밭, dp 흙길에서 벗어난 거리, dr 찻길에서 벗어난 거리, sp 흙길 위 거리, w 흙길 반너비
  at(x, z) { const { F, mw, mh, o } = this, u = clamp((x - this.x0) / this.mc, 0, mw - 1.001), v = clamp((z - this.z0) / this.mc, 0, mh - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * mw + i, a = (1 - f) * (1 - g), b = f * (1 - g), c = (1 - f) * g, d = f * g, K = k * 4, W = mw * 4, m = (M, h) => (M[K + h] * a + M[K + 4 + h] * b + M[K + W + h] * c + M[K + W + 4 + h] * d) / 255, l = D => D[k] * a + D[k + 1] * b + D[k + mw] * c + D[k + mw + 1] * d; const { A, B, C } = F; o.path = m(A, 0); o.grass = m(A, 1); o.tall = m(A, 2); o.rock = m(A, 3); o.vis = m(B, 0); o.sea = m(B, 1) * 128 - 32; o.tree = m(B, 2); o.vary = m(B, 3); o.sand = m(C, 0); o.road = m(C, 1); o.field = m(C, 2); o.rough = m(C, 3); o.dp = l(this.dp); o.dr = l(this.dr); o.s = this.ss[k]; o.sp = this.sp[k]; o.w = this.wp[k]; return o; }
}
const G1 = .7548776662, G2 = .5698402910, ST = 12;
// 한 종류의 식물이 심긴 자리들. gen(x, z, k, put, r1, r2, pre) 이 한 후보 자리를 보고 심을지 정한다. pre(i, j) 는 칸마다 한 번만 하는 준비
export class Field {
  constructor(o) { Object.assign(this, { T: 3, den: 20, keep: 900 }, o); this.map = new Map(); this.n = Math.max(1, Math.round(this.den * this.T * this.T)); this.made = 0; }
  // 후보 자리는 앞에서부터 몇 개를 잘라 써도 고르게 퍼지는 수열이라, 멀리서는 앞쪽만 그리면 된다
  tile(i, j, make) {
    const key = i * 65536 + j; let t = this.map.get(key); if (t) return t; if (!make) return null; const { T: S, n, gen } = this, P = this.pre ? this.pre(i, j) : 0; let c = 0, lo = 1e9, hi = -1e9;
    if (P === null) { t = { n: 0 }; this.map.set(key, t); return t; } // 심을 것이 하나도 없는 칸(바다, 길 한가운데)
    const a = new Float32Array(n * 4), b = new Uint8Array(n * ST), ox = hash(i, j, 11), oz = hash(i, j, 12), rk = 1 / n;
    const put = (x, y, z, seed, v) => { const q = c * 4, w = c * ST; a[q] = x; a[q + 1] = y; a[q + 2] = z; a[q + 3] = seed; for (let e = 0; e < ST; e++) b[w + e] = clamp(v[e], 0, 1) * 255 + .5; c++; if (y < lo) lo = y; if (y > hi) hi = y; };
    for (let k = 0; k < n; k++) { const u = (ox + (k + 1) * G1) % 1, v = (oz + (k + 1) * G2) % 1, r1 = hash(i * 131 + k, j, 13), r2 = hash(i, j * 131 + k, 14), x = (i + u) * S + (r1 - .5) * S / Math.sqrt(n), z = (j + v) * S + (r2 - .5) * S / Math.sqrt(n); gen(x, z, k * rk, put, hash(i * 7 + k, j * 13 - k, 15), hash(i - k, j + k * 3, 16), P); }
    t = { n: c, a: a.slice(0, c * 4), b: b.slice(0, c * ST), y: c ? (lo + hi) / 2 : 0, h: c ? (hi - lo) / 2 : 0 }; this.map.set(key, t); this.made++; if (this.map.size > this.keep) { let d = this.map.size - this.keep * .8 | 0; for (const k of this.map.keys()) { if (d-- <= 0) break; this.map.delete(k); } } return t;
  }
}
const FR = new T.Frustum(), M4 = new T.Matrix4(), SP = new T.Sphere(), V = new T.Vector3();
// 심긴 자리를 어떤 모양(geo)으로 r0~r1 거리에 그릴지. keep(d) = 그 거리에서 남길 비율(같은 식이 셰이더에도 있어 하나씩 자라며 나타난다)
export class View {
  constructor(field, geo, o) {
    Object.assign(this, { r0: 0, r1: 20, max: 4000, hgt: 1, light: false, thin: 1 }, o); this.f = field; const g = this.g = new T.InstancedBufferGeometry(); g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    this.a = new T.InstancedBufferAttribute(new Float32Array(this.max * 4), 4); this.i8 = new T.InstancedInterleavedBuffer(new Uint8Array(this.max * ST), ST, 1); this.a.usage = this.i8.usage = T.DynamicDrawUsage; g.setAttribute('iA', this.a); g.setAttribute('iB', new T.InterleavedBufferAttribute(this.i8, 4, 0, true)); g.setAttribute('iC', new T.InterleavedBufferAttribute(this.i8, 4, 4, true)); g.setAttribute('iD', new T.InterleavedBufferAttribute(this.i8, 4, 8, true)); g.instanceCount = 0; this.L = [];
  }
  // 돌려주는 값: 아직 만들지 못한 칸이 있으면 true
  fill(cx, cy, cz, fr, budget) {
    const { f, r0, r1, L } = this, S = f.T, R = Math.ceil(r1 / S) + 1, ci = Math.floor(cx / S), cj = Math.floor(cz / S), sd = S * .72; L.length = 0; let miss = false;
    for (let j = cj - R; j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) {
      const dx = Math.max(i * S - cx, 0, cx - (i + 1) * S), dz = Math.max(j * S - cz, 0, cz - (j + 1) * S), d = Math.sqrt(dx * dx + dz * dz); if (d >= r1 || d < r0 || (r0 && d === 0)) continue; // 한 칸은 가장 가까운 모서리 거리로 딱 한 모양에만 들어간다
      const key = i * 65536 + j; let t = f.map.get(key); if (t && !t.n) continue;
      if (fr) { SP.center.set((i + .5) * S, t ? t.y + this.hgt * .5 : cy - 2, (j + .5) * S); SP.radius = t ? sd + t.h + this.hgt * .6 + .5 : sd + 8 + d * .06; if (this.light) { const u = U.uSun.value, l = Math.min(12, this.hgt / Math.max(u.y, .08)) * .5; SP.center.addScaledVector(u, -l); SP.radius += l; } if (!fr.intersectsSphere(SP)) continue; } // 그림자용은 그림자가 드리우는 곳까지 넣어서 본다
      if (!t) { if (budget.n <= 0) { miss = true; continue; } t = f.tile(i, j, true); budget.n--; if (!t.n) continue; } L.push(t, d);
    }
    // 가까운 칸부터 그리면 뒤에 가려진 풀은 색을 칠하지 않아도 된다
    const n = L.length / 2, ord = this.ord ||= []; ord.length = n; for (let k = 0; k < n; k++) ord[k] = k; ord.sort((p, q) => L[p * 2 + 1] - L[q * 2 + 1]); let c = 0; const A = this.a.array, B = this.i8.array; this.over = false;
    for (const k of ord) { const t = L[k * 2], d = L[k * 2 + 1]; let m = Math.min(t.n, Math.ceil(t.n * Math.min(1, (this.keep ? this.keep(d) : 1) * this.thin))); if (m > this.max - c) { m = this.max - c; this.over = true; } if (m <= 0) continue; A.set(m === t.n ? t.a : t.a.subarray(0, m * 4), c * 4); B.set(m === t.n ? t.b : t.b.subarray(0, m * ST), c * ST); c += m; }
    this.g.instanceCount = c; this.g.setDrawRange(0, c ? Infinity : 0); this.a.clearUpdateRanges(); this.i8.clearUpdateRanges(); if (c) { this.a.addUpdateRange(0, c * 4); this.i8.addUpdateRange(0, c * ST); this.a.needsUpdate = true; this.i8.needsUpdate = true; } return miss;
  }
}
// 모든 View 를 함께 돌본다. 카메라가 조금 움직였을 때만 다시 고른다
export class Planter {
  constructor() { this.v = []; this.at = new T.Vector3(1e9, 0, 0); this.dir = new T.Vector3(); this.miss = false; this.q = []; this.pv = 0; this.D = new T.Vector3(); this.k = 0; }
  add(...v) { this.v.push(...v); return v[0]; }
  update(cam) {
    cam.updateMatrixWorld(); const p = V.setFromMatrixPosition(cam.matrixWorld), d = cam.getWorldDirection(this.D), mv = p.distanceTo(this.at), pv = cam.projectionMatrix.elements[0] + cam.projectionMatrix.elements[5] * 10, turn = 1 - d.dot(this.dir), jump = mv > 6 || turn > .02 || pv !== this.pv;
    if (!this.q.length && (this.miss || mv > .4 || turn > .0004 || jump)) { this.at.copy(p); this.dir.copy(d); this.miss = false; this.q = this.v.slice(); } if (!this.q.length) return; if (jump) { this.at.copy(p); this.dir.copy(d); this.pv = pv; this.q = this.v.slice(); this.miss = false; }
    M4.multiplyMatrices(cam.projectionMatrix, M4.copy(cam.matrixWorld).invert()); FR.setFromProjectionMatrix(M4); const far = mv > 6, b = { n: far ? 1e9 : 5 }; let k = jump ? 99 : 6; // 한 프레임에 여섯 묶음씩만 고쳐서 끊김이 없게 한다
    while (k-- > 0 && this.q.length) { const v = this.q.shift(); let x = p.x, z = p.z; if (v.light) { const l = Math.hypot(d.x, d.z) || 1; x += d.x / l * v.ahead; z += d.z / l * v.ahead; } if (v.fill(x, p.y, z, FR, b)) this.miss = true; }
  }
}
