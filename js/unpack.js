// 압축한 모양 파일 풀기(tools/pack 이 만든다). 따로 도는 일꾼(Worker) 안에서 돌아 화면이 멈추지 않는다. 일꾼을 못 쓰면 같은 코드를 그냥 부른다
const uz = z => z & 1 ? -(z + 1 >> 1) : z >> 1;
const open = async b => { const h = new Uint8Array(b, 0, 2); if (h[0] === 0x1f && h[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); const l = new DataView(b).getUint32(0, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))); let p = 4 + l; return { J, S: J.s.map(n => { const a = new Uint8Array(b, p, n); p += n; return { a, p: 0 }; }) }; };
const vi = s => { let x = 0, h = 0, b; do { b = s.a[s.p++]; x |= (b & 127) << h; h += 7; } while (b > 127); return x >>> 0; };
// 연결 풀기. known = 점 번호가 이미 정해진 성긴 그물
function links(nv, nt, known, [C, K, E]) {
  const cap = nt * 3 + 3, v = new Int32Array(cap), nx = new Int32Array(cap), pv = new Int32Array(cap), op = new Int32Array(cap), al = new Uint8Array(cap), sk = new Uint8Array(cap), of = new Int32Array(nv).fill(-1), st = [], T = new Uint32Array(nt * 3), pred = known ? null : new Int32Array(nv * 3).fill(-1); let nn = 0, hi = known ? nv : 0, la = 0, t = 0;
  const node = x => { v[nn] = x; nx[nn] = pv[nn] = op[nn] = -1; al[nn] = 1; return of[x] = nn++; }, link = (a, b, o) => { nx[a] = b; pv[b] = a; op[a] = o; sk[a] = 0; st.push(a); };
  const nw = (a, b, c) => { pred[hi * 3] = a; pred[hi * 3 + 1] = b; pred[hi * 3 + 2] = c; return hi++; }, ex = () => { const x = vi(E); return la = known ? la + uz(x) : hi - 1 - x; };
  while (t < nt) {
    let g = -1; while (st.length) { const q = st.pop(); if (al[q] && !sk[q]) { g = q; break; } } const k = C.a[C.p++], o = t * 3;
    if (g < 0) { const w = []; for (let i = 0; i < 3; i++) w.push(K.a[K.p++] ? ex() : nw(-1, -1, hi - 1)); T[o] = w[0]; T[o + 1] = w[1]; T[o + 2] = w[2]; t++; const a = node(w[0]), b = node(w[1]), c = node(w[2]); link(b, a, w[2]); link(a, c, w[1]); link(c, b, w[0]); continue; }
    if (k === 4) { sk[g] = 1; continue; }
    const h = nx[g], R = nx[h], P = pv[g], x = v[g], y = v[h]; let c; if (k === 0) c = nw(x, y, op[g]); else c = k === 1 ? v[R] : k === 2 ? v[P] : ex(); T[o] = x; T[o + 1] = y; T[o + 2] = c; t++;
    if (k === 0) { const n = node(c); link(n, h, x); link(g, n, y); } else if (k === 1) { al[h] = 0; if (R === P) { if (nx[R] === g) al[g] = al[R] = 0; } else link(g, R, y); } else if (k === 2) { al[g] = 0; link(P, h, x); }
    else { const q = of[c], n = node(c); if (q >= 0 && al[q] && q !== g && q !== h) { const p = pv[q], s = sk[p], u = op[p]; nx[p] = n; pv[n] = p; op[p] = u; sk[p] = s; if (!s) st.push(p); link(n, h, x); link(g, q, y); of[c] = q; } else { link(n, h, x); link(g, n, y); } }
  }
  if (!known) for (let i = hi; i < nv; i++) pred[i * 3 + 2] = i - 1; return { T, pred };
}
// 값 풀기. mode 0 평행사변형 1 평균 2 첫 점, wide 16비트, sg = 부호 있는 8비트
function vals(nv, pred, K, mode, wide, sg, S) {
  const o = new Int32Array(nv * K); for (let k = 0; k < K; k++) { const l = S[wide ? k * 2 : k], h = wide ? S[k * 2 + 1] : null; for (let i = 0; i < nv; i++) { const a = pred[i * 3], b = pred[i * 3 + 1], c = pred[i * 3 + 2], g = a < 0 ? c < 0 ? 0 : o[c * K + k] : mode === 0 ? o[a * K + k] + o[b * K + k] - o[c * K + k] : mode === 1 ? o[a * K + k] + o[b * K + k] >> 1 : o[a * K + k]; o[i * K + k] = wide ? g + uz(l.a[l.p++] | h.a[h.p++] << 8) : sg ? g + (l.a[l.p++] << 24 >> 24) : g + l.a[l.p++] & 255; } } return o;
}
const idx = (T, nv) => nv > 65535 ? T : Uint16Array.from(T);
async function rocks(b) {
  const { J, S } = await open(b); return J.m.map(([tx, tz, lod, nv, nt, qz]) => {
    const { T, pred } = links(nv, nt, false, S), I = vals(nv, pred, 3, 0, 1, 0, S.slice(3, 9)), a = vals(nv, pred, 2, 1, 0, 0, S.slice(9)), q = qz * .001, P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Uint8Array(nv * 4), n8 = new Int8Array(nv * 4), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < nv; i++) { P[i * 3] = I[i * 3] * q + tx * 32; P[i * 3 + 1] = I[i * 3 + 1] * q; P[i * 3 + 2] = I[i * 3 + 2] * q + tz * 32; A[i * 4] = a[i * 2] * 255 / 63 + .5; A[i * 4 + 1] = a[i * 2 + 1] * 255 / 63 + .5; for (let c = 0; c < 3; c++) { const x = P[i * 3 + c]; if (x < lo[c]) lo[c] = x; if (x > hi[c]) hi[c] = x; } }
    for (let i = 0; i < nt * 3; i += 3) { const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz_ = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2], x = uy * wz - uz_ * wy, y = uz_ * wx - ux * wz, z = ux * wy - uy * wx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
    for (let i = 0; i < nv; i++) { const l = 127 / (Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1); for (let c = 0; c < 3; c++) n8[i * 4 + c] = Math.round(N[i * 3 + c] * l); } return { tx, tz, lod, P, N: n8, A, ix: idx(T, nv), lo, hi };
  });
}
let FD = null; export const setField = f => { FD ??= { ...f, H: Int32Array.from(f.H, y => Math.round((y - f.lo) / .005)) }; }; // 돌을 땅에 얹을 때 다시 쓴다
async function field(b, { hw, hh, mw, mh, lo, hc, x0, z0 }) {
  const { S } = await open(b), H = new Int32Array(hw * hh), [st, l, h, ...M] = S, out = new Float32Array(hw * hh), bw = hw / 16;
  for (let j = 0, k = 0; j < hh; j++) for (let i = 0; i < hw; i++, k++) { const A = i ? H[k - 1] : 0, B = j ? H[k - hw] : 0, C = i && j ? H[k - hw - 1] : 0, D = j && i < hw - 1 ? H[k - hw + 1] : B, g = !i ? B : !j ? A : 6 * A + 5 * B - 5 * C + 2 * D >> 3; let z = l.a[k]; if (z === 255) { z = h.a[h.p] | h.a[h.p + 1] << 8; h.p += 2; } H[k] = g + uz(z) * st.a[(j >> 4) * bw + (i >> 4)]; out[k] = lo + H[k] * .005; }
  const V = new Uint8Array(mw * mh), mk = m => { const o = new Uint8Array(mw * mh * 4); for (let q = 0; q < 4; q++) { const s = M[m * 4 + q].a, f = m === 1 && q === 1 ? 1 : m === 1 && q === 3 ? 255 / 31 : 255 / 63; for (let j = 0, k = 0; j < mh; j++) for (let i = 0; i < mw; i++, k++) { const A = i ? V[k - 1] : 0, B = j ? V[k - mw] : 0, C = i && j ? V[k - mw - 1] : 0, g = !i ? B : !j ? A : Math.max(Math.min(A, B), Math.min(Math.max(A, B), A + B - C)); V[k] = g + s[k]; o[k * 4 + q] = V[k] * f + .5; } } return o; };
  FD = { H, hw, hh, hc, x0, z0, lo }; return { H: out, A: mk(0), B: mk(1), C: mk(2) };
}
async function place(b) {
  const { J, S } = await open(b), n = J.n, t = J.t, { H, hw, hh, hc, x0, z0, lo } = FD, O = new Float32Array(n * 8), K = new Uint8Array(n), s = S.map(x => x.a), tiles = [];
  const at = (x, z) => { const u = Math.min(Math.max((x - x0) / hc, 0), hw - 1.001), v = Math.min(Math.max((z - z0) / hc, 0), hh - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * hw + i; return lo + .005 * ((H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + hw] * (1 - f) + H[k + hw + 1] * f) * g); };
  for (let q = 0; q < t.length; q += 3) { const kx = t[q], kz = t[q + 1], a = t[q + 2], e = q + 5 < t.length ? t[q + 5] : n, lo_ = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let pr = 0;
    for (let i = a; i < e; i++) { const x = kx * 32 + (s[0][i] | s[1][i] << 8) / 50, z = kz * 32 + (s[2][i] | s[3][i] << 8) / 50, y = at(x, z) + uz(s[4][i] | s[5][i] << 8) / 100, r = pr += uz(s[6][i] | s[7][i] << 8), j = i * 8, m = s[11][i]; O[j] = x; O[j + 1] = y; O[j + 2] = z; O[j + 3] = r + ((s[13][i] << 3) + 4) / 256; let w = 0, z3 = 8; for (let c = 0; c < 4; c++) if (c !== m) { const f = (s[z3++][i] - 32) / 44; O[j + 4 + c] = f; w += f * f; } O[j + 4 + m] = Math.sqrt(Math.max(.05, 1 - w)); K[i] = s[12][i]; const p = [x, y, z]; for (let c = 0; c < 3; c++) { if (p[c] < lo_[c]) lo_[c] = p[c]; if (p[c] > hi[c]) hi[c] = p[c]; } } tiles.push({ a, b: e, lo: lo_, hi }); }
  return { S: O, K, tiles };
}
// ---------- 달리는 사람 ----------
const W = 1024, KEEP = new Map(); // 나머지 동작을 이어 풀 때 쓰는 것
const TH = [0, .0019, .0035, .0065];
async function runner(b, { id }) {
  const { J: M, S } = await open(b), J = M.J, F = M.F, geo = {}; let p = 0; const take = n => S.slice(p, p += n); let par, ctri, cidx, rest, np = M.np;
  for (const n in M.g) {
    const [nv, th, tl, us] = M.g[n], L = links(nv, th, false, take(3)), cl = n === 'cloth', I = vals(nv, L.pred, 3, 0, 1, 0, take(6)), nr = vals(nv, L.pred, 3, 1, 0, 1, take(3)), uv = cl ? null : vals(nv, L.pred, 2, 0, 1, 0, take(4)), bi = vals(nv, L.pred, 4, 2, 0, 0, take(4)), bw = vals(nv, L.pred, 3, 1, 0, 0, take(3)), ac = vals(nv, L.pred, 4, 1, 0, 0, take(4)), ae = vals(nv, L.pred, 4, 1, 0, 0, take(4)), lo = links(nv, tl, true, take(3));
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), T = new Float32Array(nv * 2), BW = new Uint8Array(nv * 4); for (let i = 0; i < nv * 3; i++) P[i] = I[i] * 1e-4; for (let i = 0; i < nv; i++) { for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(nr[i * 3 + k] * 127 / 63); BW[i * 4 + k] = bw[i * 3 + k]; } BW[i * 4 + 3] = 255 - bw[i * 3] - bw[i * 3 + 1] - bw[i * 3 + 2]; }
    if (cl) { const [ix, tk] = take(2); let m = 0; cidx = new Int32Array(nv); rest = new Int32Array(np * 3); for (let i = 0; i < nv; i++) { const x = vi(ix), q = cidx[i] = x ? m - x : m++; T[i * 2] = q; T[i * 2 + 1] = TH[tk.a[i]]; for (let k = 0; k < 3; k++) rest[q * 3 + k] = I[i * 3 + k]; } const c = []; for (let i = 0; i < L.T.length; i += 3) if (tk.a[L.T[i]] < 2 && tk.a[L.T[i + 1]] < 2 && tk.a[L.T[i + 2]] < 2) c.push(cidx[L.T[i]], cidx[L.T[i + 1]], cidx[L.T[i + 2]]); ctri = Int32Array.from(c); par = new Int32Array(np * 2).fill(-1); const ad = (u, w) => { if (w < u) { const o = u * 2; if (par[o] < 0) par[o] = w; else if (par[o + 1] < 0 && par[o] !== w) par[o + 1] = w; } }; for (let i = 0; i < c.length; i += 3) for (let k = 0; k < 3; k++) { const u = c[i + k], w = c[i + (k + 1) % 3]; ad(u, w); ad(w, u); } }
    else for (let i = 0; i < nv * 2; i++) T[i] = uv[i] / us;
    geo[n] = { position: P, normal: N, uv: T, bi: Uint8Array.from(bi), bw: BW, ac: Uint8Array.from(ac), ae: Uint8Array.from(ae), hi: idx(L.T, nv), lo: idx(lo.T, nv) }; if (n === 'hair') { const e = geo.hair.ae, s = lo.T, a = []; for (let i = 0; i < s.length; i += 3) if (!e[s[i] * 4] || e[s[i] * 4] > 3) a.push(s[i], s[i + 1], s[i + 2]); geo.hair.sh = idx(Uint32Array.from(a), nv); }
  }
  const clips = J.clips.map(c => { const [l, h, r] = take(3), q = new Int16Array(c.nf * 124); let o = 0; for (let k = 0; k < 124; k++) { let x = 0; for (let f = 0; f < c.nf; f++, o++) q[f * 124 + k] = x = x + uz(l.a[o] | h.a[o] << 8) << 16 >> 16; } return { q, r: new Float32Array(r.a.slice().buffer) }; });
  const rows = Math.ceil(np / W), nf = J.vat.nf, D = new Uint16Array(W * rows * nf * 4), k = { np, par, ctri, rest, rows, D, dp: [], da: [] }; frames(k, M.f, take(9)); KEEP.set(id, k);
  // 아직 오지 않은 동작은 비슷한 것으로 채워 둔다: 빨리 달리기는 달리기로, 점프는 가만히 선 옷으로
  const has = new Set(M.f.filter((_, i) => !(i & 1))), V = J.vat.clips, R = rows * W * 4, full = D.slice(); for (const c in V) for (let i = 0; i < V[c][1]; i++) { const f = V[c][0] + i; if (has.has(f)) continue; const g = c === 'fast' ? V.run[0] + i % V.run[1] : V.idle[0]; full.copyWithin(f * R, g * R, g * R + R); }
  return { J, F, geo, clips, rows, D: full };
}
function frames({ np, par, ctri, rest, rows, D, dp, da }, fr, S) {
  const N = new Float64Array(np * 3), X = new Int32Array(np * 3); let o = 0; const s = S.map(x => x.a);
  for (let q = 0; q < fr.length; q += 2) {
    const f = fr[q], ref = fr[q + 1], r = ref < 0 ? null : dp[ref], ra = ref < 0 ? null : da[ref], P = dp[f] = new Int16Array(np * 3), A = da[f] = new Uint8Array(np), o0 = o;
    for (let i = 0; i < np; i++, o++) { const a = par[i * 2], b = par[i * 2 + 1]; for (let c = 0; c < 3; c++) { const j = i * 3 + c; let g = r ? r[j] : 0; if (a >= 0) { const u = a * 3 + c, da_ = P[u] - (r ? r[u] : 0); if (b >= 0) { const w = b * 3 + c; g += da_ + P[w] - (r ? r[w] : 0) >> 1; } else g += da_; } P[j] = g + uz(s[c][o] | s[c + 3][o] << 8); } let g = ra ? ra[i] : 31; if (a >= 0) g += A[a] - (ra ? ra[a] : 31); A[i] = g + s[8][o]; }
    N.fill(0); for (let i = 0; i < np * 3; i++) X[i] = rest[i] + P[i] * 10;
    for (let t = 0; t < ctri.length; t += 3) { const a = ctri[t] * 3, c = ctri[t + 1] * 3, e = ctri[t + 2] * 3, ux = X[c] - X[a], uy = X[c + 1] - X[a + 1], uz_ = X[c + 2] - X[a + 2], wx = X[e] - X[a], wy = X[e + 1] - X[a + 1], wz = X[e + 2] - X[a + 2], x = uy * wz - uz_ * wy, y = uz_ * wx - ux * wz, z = ux * wy - uy * wx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; N[e] += x; N[e + 1] += y; N[e + 2] += z; }
    for (let i = 0; i < np; i++) { let x = N[i * 3], y = N[i * 3 + 1], z = N[i * 3 + 2], l = Math.abs(x) + Math.abs(y) + Math.abs(z); if (l === 0) z = l = 1; x /= l; y /= l; if (z < 0) { const t = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = t; } const u = Math.floor((x * .5 + .5) * 63 + .5) + uz(s[6][o0 + i]) & 63, v = Math.floor((y * .5 + .5) * 63 + .5) + uz(s[7][o0 + i]) & 63, d = (f * rows * W + i) * 4, ao = Math.round(A[i] * 255 / 31), c = k => Math.min(4095, Math.max(0, P[i * 3 + k] * 4 + 2048)); D[d] = c(0) | (ao & 15) << 12; D[d + 1] = c(1) | ao >> 4 << 12; D[d + 2] = c(2); D[d + 3] = Math.round(u * 255 / 63) | Math.round(v * 255 / 63) << 8; }
  }
}
async function runner2(b, { id }) { const { J, S } = await open(b), k = KEEP.get(id); KEEP.delete(id); frames(k, J.f, S); return { D: k.D }; }
// 섬과 산
async function mesh(b) { const { J, S } = await open(b), [nv, nt] = J.m, { T, pred } = links(nv, nt, false, S), I = vals(nv, pred, 3, 0, 1, 0, S.slice(3, 9)), n = vals(nv, pred, 3, 1, 0, 1, S.slice(9, 12)), c = vals(nv, pred, 4, 1, 0, 0, S.slice(12, 16)), P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4); for (let i = 0; i < nv; i++) for (let k = 0; k < 4; k++) { if (k < 3) { P[i * 3 + k] = J.lo[k] + I[i * 3 + k] * J.sc[k]; N[i * 4 + k] = Math.round(n[i * 3 + k] * 127 / 63); } C[i * 4 + k] = c[i * 4 + k] * 255 / 63 + .5; } return { P, N, C, ix: idx(T, nv) }; }
// 소리의 밑감: 하얀 잡음, 분홍 잡음, 옅은 울림(48kHz, 두 귀)
export function noise() {
  const n = 192000, two = f => [0, 1].map(() => { const d = new Float32Array(n), m = 4000; f(d); for (let i = 0; i < m; i++) { const t = i / m; d[i] = d[i] * Math.sqrt(t) + d[n - m + i] * Math.sqrt(1 - t); } return d; });
  return { white: two(d => { for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }), pink: two(d => { let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .99765 * a + w * .099; b = .963 * b + w * .2965; c = .57 * c + w * 1.0527; d[i] = (a + b + c + w * .1848) * .18; } }), ir: [0, 1].map(() => Float32Array.from({ length: 76800 }, (_, i) => (Math.random() * 2 - 1) * Math.pow(1 - i / 76800, 3.2))) };
}
export const JOBS = { noise, mesh, rocks, field, place, runner, runner2 };
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { let q = Promise.resolve(); self.onmessage = ({ data: { n, job, b, o } }) => { q = q.then(async () => { try { const r = await JOBS[job](b, o || {}), T = new Set(), go = x => { if (!x || typeof x !== 'object') return; if (ArrayBuffer.isView(x)) T.add(x.buffer); else for (const k in x) go(x[k]); }; go(r); self.postMessage({ n, r }, [...T]); } catch (e) { self.postMessage({ n, e: String(e?.stack || e) }); } }); }; }
