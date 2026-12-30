// 미리 구워 둔 지형을 읽어 셰이더와 게임이 함께 쓴다
import { ST } from './stages.js';
import { T, U, pack, json, clamp, smooth } from './core.js';
const V = 10;
export async function loadField(base = ST.dir) {
  const jp = json(base + 'world.json?v=' + V), [J, { H, A, B, C }] = await Promise.all([jp, pack(base + 'field.bin?v=' + V, 'field', () => jp)]);
  const { hw, hh, hc, mw, mh, mc, x0, z0 } = J;
  // 새 코스의 집 앞마당: 풀 대신 다져진 자갈땅
  if (ST.town) { const R = J.road; for (let i = 0; i + 4 < R.length; i += 4) { const s = R[i + 3]; if (!ST.town.some(([a, b]) => s > a && s < b)) continue; const dx = R[i + 4] - R[i], dz = R[i + 6] - R[i + 2], l = Math.hypot(dx, dz); for (let o = 3; o < 15; o += mc * .5) for (let e = 0; e < 1; e += .2) { const x = R[i] + dx * e + dz / l * o, z = R[i + 2] + dz * e - dx / l * o, a = Math.round((x - x0) / mc), b = Math.round((z - z0) / mc); if (a < 0 || b < 0 || a >= mw || b >= mh) continue; const k = (b * mw + a) * 4; C[k + 1] = 255; A[k + 1] = A[k + 2] = 0; B[k + 2] = 0; } } }
  // 길 옆 마을의 마당: [길 위 시작, 끝, 옆 거리 시작, 끝]
  if (ST.yard) { const P = J.path; for (const [s0, s1, d0, d1] of ST.yard) for (let s = s0; s < s1; s += mc * .5) { const i = Math.round(s - J.s0) * 4, dx = P[i + 4] - P[i - 4], dz = P[i + 6] - P[i - 2], l = Math.hypot(dx, dz); for (let d = d0; d < d1; d += mc * .5) { const a = Math.round((P[i] - dz / l * d - x0) / mc), b = Math.round((P[i + 2] + dx / l * d - z0) / mc); if (a < 0 || b < 0 || a >= mw || b >= mh) continue; const k = (b * mw + a) * 4; C[k + 1] = 255; A[k + 1] = A[k + 2] = 0; B[k + 2] = 0; } } }
  const tH = new T.DataTexture(H, hw, hh, T.RedFormat, T.FloatType); tH.needsUpdate = true; U.uH.value = tH; U.uHG.value.set(x0, z0, hc, 0);
  const mk = m => { const t = new T.DataTexture(m, mw, mh, T.RGBAFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }; U.uMA.value = mk(A); U.uMB.value = mk(B); U.uMC.value = mk(C); U.uMG.value.set(x0, z0, mc, 0);
  const P = J.path, np = P.length / 4;
  const F = {
    J, L: J.L, s0: J.s0, s1: J.s0 + np - 1, H, A, B, C, x0, z0, x1: x0 + (hw - 1) * hc, z1: z0 + (hh - 1) * hc, isl: J.isl, road: J.road, rw: J.rw, // isl = 형제섬 자리 { x, z, rot, k }, road = 찻길 가운데 [x, y, z, 길 위 거리] 2m 간격, rw = 찻길 반너비
    // 1 = 길이 물가 가까이 낮게 내려가는 구간
    beach(s) { const b = J.beach; return smooth(b[0], b[1], s) * (1 - smooth(b[2], b[3], s)); },
    // 땅 높이(m). 셰이더의 hgt() 와 같은 값
    height(x, z) { const u = clamp((x - x0) / hc, 0, hw - 1.001), v = clamp((z - z0) / hc, 0, hh - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * hw + i; return (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + hw] * (1 - f) + H[k + hw + 1] * f) * g; },
    normal(x, z, o = new T.Vector3(), e = .5) { return o.set(F.height(x - e, z) - F.height(x + e, z), 2 * e, F.height(x, z - e) - F.height(x, z + e)).normalize(); },
    // 표시판 값 0~1. m = F.A(길, 풀, 키 큰 풀, 바위) F.B(하늘 보임, 물가 거리, 나무, 변화), F.C(검은 모래, 찻길, 밭, 거친 현무암)
    mask(m, c, x, z) { const u = clamp((x - x0) / mc, 0, mw - 1.001), v = clamp((z - z0) / mc, 0, mh - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = (j * mw + i) * 4 + c, r = mw * 4; return ((m[k] * (1 - f) + m[k + 4] * f) * (1 - g) + (m[k + r] * (1 - f) + m[k + r + 4] * f) * g) / 255; },
    // 길 위의 점. s = 출발선에서 잰 거리(m, -70~1290). tx, tz = 달리는 방향, 오른쪽(바다 쪽)은 (-tz, tx)
    path(s, o = {}) { const q = clamp(s - J.s0, 0, np - 1.001), i = q | 0, f = q - i, k = i * 4, m = c => P[k + c] * (1 - f) + P[k + 4 + c] * f; o.s = s; o.x = m(0); o.y = m(1); o.z = m(2); o.w = m(3); const t = c => (P[Math.min(np - 1, i + 1) * 4 + c] - P[Math.max(0, i - 1) * 4 + c]) * (1 - f) + (P[Math.min(np - 1, i + 2) * 4 + c] - P[i * 4 + c]) * f, dx = t(0), dz = t(2), l = Math.hypot(dx, dz) || 1; o.tx = dx / l; o.tz = dz / l; return o; },
    // 가장 가까운 길: s 와 옆으로 벗어난 거리 d(바다 쪽 +). 앞서 구한 s 를 넘기면 빠르다
    nearest(x, z, hint) { let best = 1e9, bs = 0; const lo = hint == null ? 0 : clamp(Math.floor(hint - J.s0 - 12), 0, np - 2), hi = hint == null ? np - 2 : clamp(Math.ceil(hint - J.s0 + 12), 0, np - 2); for (let i = lo; i <= hi; i++) { const k = i * 4, ax = P[k], az = P[k + 2], bx = P[k + 4] - ax, bz = P[k + 6] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), 0, 1), dx = x - ax - bx * t, dz = z - az - bz * t, d = dx * dx + dz * dz; if (d < best) { best = d; bs = i + t + J.s0; } } const p = F.path(bs); return { s: bs, d: -(x - p.x) * p.tz + (z - p.z) * p.tx, p }; },
  };
  return F;
}
