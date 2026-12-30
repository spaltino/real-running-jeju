// 길 위의 사람들: 코스마다 스무 명(열네 묶음)과 골든리트리버 한 마리. 자리는 늘 같고, 달리기와 같은 시계로 움직인다. 몸은 js/crowd.js, 개는 js/dog.js 가 그린다(약속: tools/PEOPLE20.md, 그 바탕은 tools/PEOPLE.md)
// 그리는 쪽이 알 것: y 는 늘 땅 높이(jump 0~1 동안 몸을 띄우는 일은 그리는 쪽 몫), look0 + 는 그 사람의 오른쪽, v 는 0 까지 내려간다(돌 앞이나 멈춘 나를 기다릴 때 서 있기), update 의 dt 는 게임 속 시간이라 멈춤 중에는 0
// 길을 막지 않는 방법: 같은 쪽으로 가는 사람은 길의 한쪽, 마주 오는 사람은 다른 쪽을 쓴다. 둘이 엇갈릴 때는 저마다 제 쪽 가장자리로 비켜서(가운데가 늘 열린다), 돌이 없는 자리에서 만나도록 미리 걸음을 조금 늦춘다. 시험: tools/out/v13_tests/sim.py
import { clamp, lerp, smooth, rng } from './core.js';
import { ST } from './stages.js';
// 앞뒤로 만날 때 어색하지 않게 고른 순서: 뛰는 사람 앞 두 칸에는 느리게 가는 사람이 오지 않고, 마주 오는 사람과 같은 쪽 사람이 번갈아 온다
const ORDER = [
  ['walker', 'couple', 'jogger', 'duo', 'photo', 'family', 'dogwalk', 'crew', 'oncoming', 'stretch', 'friends', 'power', 'jogger2', 'stroll'],
  ['family', 'duo', 'walker', 'dogwalk', 'power', 'stretch', 'couple', 'friends', 'stroll', 'crew', 'photo', 'jogger2', 'jogger', 'oncoming'],
  ['friends', 'oncoming', 'power', 'couple', 'stretch', 'walker', 'duo', 'jogger', 'dogwalk', 'photo', 'family', 'jogger2', 'crew', 'stroll'],
  ['power', 'dogwalk', 'stretch', 'family', 'duo', 'walker', 'couple', 'crew', 'photo', 'stroll', 'friends', 'jogger2', 'jogger', 'oncoming'],
];
const WAY = [1, -1, 1, -1]; // 같은 쪽으로 가는 사람이 쓰는 쪽(바다 쪽 +). 마주 오는 사람은 반대쪽
// v 빠르기, base 길 반너비에 견준 자리, look 몸, m 옆으로 옮기는 빠르기(m/s), wide 둘이 나란히(HAND 손잡음, SIDE 그냥), fix 길 가장자리에 서 있는 사람과 그 쪽
const KIND = {
  walker: { v: 1.2, base: .52, act: 'walk', look: ['woman_walk'], m: .42 }, power: { v: 1.8, base: .40, act: 'power', look: ['man_power'], m: .5 }, jogger: { v: 2.8, base: .36, act: 'jog', look: ['man_jog'], m: .7 }, oncoming: { v: 3, base: .56, act: 'jog', look: ['woman_run'], m: .7, dir: -1 },
  family: { v: 1, base: .40, act: 'walk', look: ['dad', 'girl'], m: .36 }, crew: { v: 3, base: .38, act: 'jog', look: ['crew_a', 'crew_b', 'crew_c'], m: .7 }, photo: { v: 0, base: 1, act: 'photo', look: ['man_photo'], m: 0, fix: 1 },
  couple: { v: .85, base: .38, act: 'walk', look: ['grandpa', 'grandma'], m: .34, dir: -1 }, dogwalk: { v: 1.15, base: .40, act: 'walk', look: ['man_dog'], m: .42, dir: -1 }, duo: { v: 3.1, base: .40, act: 'jog', look: ['duo_a', 'duo_b'], m: .7, dir: -1 },
  friends: { v: 1.05, base: .34, act: 'walk', look: ['friend_a', 'friend_b'], m: .42 }, jogger2: { v: 2.5, base: .30, act: 'jog', look: ['woman_jog'], m: .65 }, stroll: { v: 1.25, base: .36, act: 'walk', look: ['man_stroll'], m: .42, dir: -1 }, stretch: { v: 0, base: 1, act: 'stretch', look: ['man_stretch'], m: 0, fix: -1 },
};
const NUM = Object.keys(KIND).flatMap(k => KIND[k].look); // 사람 번호 i 는 코스와 상관없이 늘 같다(앞 10명, 뒤 10명)
export const BODY = .26, CHILD = .18, ME = .20, DOG = .20, DOGL = .28; // 몸 반지름(m): 어른, 아이, 달리는 나, 개. DOGL 개의 앞뒤 길이 절반에서 반지름을 뺀 것
const HAND = .52, SIDE = .66, LEASH = .55, AHEAD = .25, GAP = 1.95, SEE = 125, NEAR = 75, HOLD = 12, GONE = -9, JT = .64, OUT = .35; // 손잡은 둘 사이, 나란히 걷는 둘 사이, 주인과 개 사이(옆, 앞), 크루 앞뒤 사이, 보이기 시작, 제 빠르기로 움직이기, 자리를 바꾸지 않는 거리, 숨기는 거리, 나무 넘는 시간(초), 길 끝에서 내 몸이 닿는 곳까지
export class People {
  constructor(F, items) {
    this.F = F; this.L = F.L; this.rand = rng(4100 + ST.id * 97); this.logs = items.filter(o => o.t === 'log'); this.obs = items.filter(o => o.t === 'stone').map(o => ({ s: o.s, d: o.d, r: o.r })); this.w = s => F.path(s, this.q ??= {}).w; this.dt = 0; this.way = WAY[ST.id] || 1; this.meet = new Map();
    this.list = []; this.units = []; this.dog = null; const homes = this.homes(ORDER[ST.id] || ORDER[0]); homes.forEach((h, g) => this.make(h, g)); this.list.sort((a, b) => a.i - b.i); this.obs.sort((a, b) => a.s - b.s);
    for (const u of this.units) this.plan(u); this.reset();
  }
  // 비켜 가는 길(가운데 쪽 lane, 가장자리 edge)은 처음 쓸 때 셈한다. 한꺼번에 하면 화면이 멈칫하므로 play.js 가 warm 으로 조금씩 미리 해 둔다
  plan(u) { if (u.fix) return; const lazy = (k, get) => { let f = null; u[k] = s => (f ??= get())(s); }; if (u.lead) { u.lane = s => u.lead.lane(s); u.edge = s => u.lead.edge(s); } else { lazy('lane', () => this.lane(u, u.k)); lazy('edge', () => this.lane(u, 9)); } u.clr = null; }
  async warm(rest) { for (const u of this.units) if (!u.fix && !u.lead) { u.lane(0); await rest(); u.edge(0); await rest(); } }
  // 묶음 자리 고르기: 코스를 묶음 수만큼 나눠 칸마다 하나. 칸은 서 있는 자리가 아니라 내가 보통 빠르기(6m/s)로 달릴 때 만나는 자리로 나눈다(같은 쪽으로 뛰는 사람은 훨씬 뒤에서야 따라잡는다)
  // 가는 쪽으로 나무가 45m(천천히 걷는 사람은 60m) 안에 없는 곳을 고른다
  homes(order) {
    const r = this.rand, a = 128, b = this.L - 45, n = order.length, W = (b - a) / n, o = [];
    order.forEach((kind, i) => { const K = KIND[kind], dir = K.dir || 1, far = K.v && K.v < 1.5 ? 60 : 47, late = K.v * dir * NEAR / (6 - K.v * dir), lo = Math.max(a + W * i, i ? o[i - 1].m + W * .72 : 0), hi = Math.max(lo + 4, a + W * (i + 1) - W * .08); let best = null, bs = -1e9, bm = 0;
      for (let t = 0; t < 90; t++) { const m = lerp(lo, hi, r()), s = Math.max(100, m - late); let log = 99, st = 9, by = 99; for (const l of this.logs) { const e = (l.s - s) * dir; log = Math.min(log, K.fix ? Math.abs(e) : e < -6 ? 99 : Math.abs(e)); } for (const q of this.obs) st = Math.min(st, Math.abs(q.s - s)); for (const q of o) by = Math.min(by, Math.abs(q.s - s)); const c = Math.min(log, far) * 3 + (K.fix ? Math.min(st, 6) * 12 : Math.min(st, 4)) - Math.abs(m - (a + W * (i + .5))) * 1.2 - Math.max(0, 14 - by) * 20 + r() * 4; if (c > bs) { bs = c; best = s; bm = m; } }
      o.push({ kind, s: best, m: bm, side: K.fix || (dir > 0 ? this.way : -this.way) }); });
    return o;
  }
  // od 옆 자리(바다 쪽 +), os 가는 쪽으로 앞선 만큼. hw, hl 묶음의 반너비와 앞뒤 반길이(몸 반지름 포함)
  make(h, g) {
    const K = KIND[h.kind], dir = K.dir || 1, L = K.look, o = h.side; let lead = null;
    const add = (u, look, od, r, os = 0) => { const p = { i: NUM.indexOf(look), look, kind: h.kind, g, s: 0, d: 0, v: 0, dir, x: 0, y: 0, z: 0, yaw: 0, act: K.act, ph0: this.rand(), jump: -1, hit: -1, hs: 1, hold: -1, hside: 0, pal: -1, pside: 0, look0: 0, on: false, od, os, r }; this.list.push(p); u.p.push(p); u.sh.push({ p, od, os, r }); return p; };
    const mk = (hw, hl = BODY) => { const u = { kind: h.kind, g, home: h.s, side: o, dir, base: K.v, k: K.base, m: K.m, fix: !!K.fix, hw, hl, p: [], sh: [], bar: null, lead, tail: hl }; this.units.push(u); return u; };
    if (h.kind === 'family' || h.kind === 'couple') { // 손잡은 둘. 아이와 할머니는 길 바깥쪽
      const rb = h.kind === 'family' ? CHILD : BODY, u = mk((HAND + BODY + rb) / 2), c = (BODY - rb) / 2, a = add(u, L[0], -o * (HAND / 2 - c), BODY), b = add(u, L[1], o * (HAND / 2 + c), rb); a.hold = b.i; b.hold = a.i; a.hside = o * dir; b.hside = -a.hside; u.bar = [a.od, b.od, 0, 0]; return; }
    if (h.kind === 'friends') { const u = mk(SIDE / 2 + BODY), a = add(u, L[0], -o * SIDE / 2, BODY), b = add(u, L[1], o * SIDE / 2, BODY); a.pal = b.i; b.pal = a.i; a.pside = o * dir; b.pside = -a.pside; u.bar = [a.od, b.od, 0, 0]; return; }
    if (h.kind === 'duo') { const u = mk(.23 + BODY, .6 + BODY); add(u, L[0], -o * .23, BODY, .6); add(u, L[1], o * .23, BODY, -.6); return; }
    if (h.kind === 'dogwalk') { // 개는 길 바깥쪽, 아저씨가 안쪽에서 개 쪽 손으로 목줄을 잡는다
      const u = mk((BODY + LEASH + DOG) / 2, AHEAD + DOGL + DOG), a = add(u, L[0], -o * (u.hw - BODY), BODY), od = a.od + o * LEASH; this.dog = { owner: a.i, x: 0, y: 0, z: 0, yaw: 0, v: 0, dir, ph0: this.rand(), jump: -1, hit: -1, hs: 1, look0: 0, on: false, side: o * dir, r: DOG, s: 0, d: 0, od, os: AHEAD, met: 0, hx: 0, hz: 0 }; for (const k of [-1, 0, 1]) u.sh.push({ p: a, dog: 1, od, os: AHEAD + k * DOGL, r: DOG }); u.bar = [a.od, od, 0, AHEAD]; return; }
    L.forEach((n, i) => { const u = mk(BODY); add(u, n, 0, BODY); u.home -= i * GAP; if (lead) lead.tail += GAP; else if (L.length > 1) u.head = 1; lead ??= u; if (i) { u.front = this.units.at(-2); u.lead = lead; } });
    if (K.fix) { const u = this.units.at(-1); this.obs.push({ s: u.home, d: this.stand(u), r: BODY, who: u }); }
  }
  // 개 그림을 못 받았을 때: 아저씨 혼자 걷는다. 보이지 않는 개와는 부딪히지 않는다
  loseDog() { const u = this.units.find(x => x.kind === 'dogwalk'); if (this.dog) this.dog.on = false; this.dog = null; if (!u) return; u.sh = u.sh.filter(q => !q.dog); u.bar = null; const p = u.p[0]; if (u.d != null) u.d += p.od; p.od = 0; u.sh[0].od = 0; u.hw = u.hl = u.tail = BODY; this.meet.clear(); for (const q of this.units) if (q.clr) q.clr[u.g] = null; this.plan(u); }
  stand(u) { return u.side * (this.w(u.home) + (ST.id || u.side < 0 ? -.06 : .18)); }
  room(u, s) { return this.w(s) + .05 - (u.hw - BODY); } // 몸 가운데가 갈 수 있는 끝
  // 돌을 멀리서부터 부드럽게 비켜 가는 길 d(s). 미리 한 번 셈해 두므로 늘 같다. k 가 크면 가장자리에 붙어 간다
  lane(u, k0) {
    const H = .5, M = .09, N = Math.ceil((this.L + 60) / H), C = 41, mid = 20, INF = 1e9, keep = k0 < 5 || u.dir < 0, W = this.wide ??= Float32Array.from({ length: N }, (_, i) => this.w(i * H)), from = new Uint8Array(N * C), obs = this.obs, X = u.hl - BODY; let cost = new Float64Array(C), nx = new Float64Array(C), k = 0;
    for (let i = 0; i < N; i++) { const s = i * H, w = W[i], rm = w + .05 - (u.hw - BODY), b = u.side * Math.min(w * k0, rm); nx.fill(INF); while (k < obs.length && obs[k].s < s - 1.4 - X) k++; let z = k; while (z < obs.length && obs[z].s < s + 1.4 + X) z++;
      for (let c = 0; c < C; c++) { const d = (c - mid) * M; if (Math.abs(d) > rm + .2) continue; let e = (d - b) ** 2 * .35; if (Math.abs(d) > rm + .02) e += 60; if (keep && d * u.side < 0) e += 30 * Math.min(1, -d * u.side); for (let j = k; j < z; j++) if (Math.abs(obs[j].d - d) < obs[j].r + u.hw + .08) e += 400; const l = c ? cost[c - 1] + .10 : INF, m = cost[c], r = c < C - 1 ? cost[c + 1] + .10 : INF; if (l < m && l <= r) { nx[c] = l + e; from[i * C + c] = c - 1; } else if (m <= r) { nx[c] = m + e; from[i * C + c] = c; } else { nx[c] = r + e; from[i * C + c] = c + 1; } }
      const t = cost; cost = nx; nx = t; }
    let D = new Float32Array(N), c = cost.indexOf(Math.min(...cost)); for (let i = N - 1; i >= 0; i--) { D[i] = (c - mid) * M; c = from[i * C + c]; }
    for (let t = 0; t < 5; t++) { let a = D[0]; for (let i = 1; i < N - 1; i++) { const b = D[i]; D[i] = (a + 2 * b + D[i + 1]) / 4; a = b; } }
    return s => { const q = clamp(s / H, 0, N - 1.001), i = q | 0; return lerp(D[i], D[i + 1], q - i); };
  }
  reset() { this.dt = 0; this.near = null; this.meet.clear(); for (const u of this.units) { Object.assign(u, { s: u.home, d: 0, dv: 0, v: 0, vw: 0, cap: 99, hg: 0, on: false, done: false, hold: null, pass: null, jt: -1, hit: -1, ks: 0, kd: 0, a0: null, b0: null, a1: null, b1: null, gap: 1e3, yaw: null, sp: 0 }); u.d = u.fix ? this.stand(u) : null; for (const p of u.p) { p.on = false; p.met = 0; p.v = 0; p.jump = p.hit = -1; p.look0 = 0; } } if (this.dog) Object.assign(this.dog, { on: false, v: 0, jump: -1, hit: -1, look0: 0, hx: 0, hz: 0 }); }
  // R = 달리는 나(js/game.js). 자리 s, d 와 빠르기 v 만 읽는다
  step(dt, R) {
    this.dt += dt; for (const u of this.units) { if (u.done) continue; const gap = u.s - R.s; if (!u.on) { if (u.lead) { if (u.lead.done) { u.done = true; continue; } if (!u.lead.on) continue; } /* 크루는 함께 나타난다 */ else if (gap < 55) { u.done = true; continue; } /* 갑자기 눈앞에 나타나지 않는다 */ else if (gap > SEE) continue; u.on = true; u.d ??= u.lane(u.s); } if (gap < GONE || u.s > this.L + 45) { u.done = true; u.on = false; for (const p of u.p) p.on = false; if (this.dog && u.kind === 'dogwalk') this.dog.on = false; continue; } u.gap = gap; u.cap = 99; u.hg = 0; u.vw = u.base * (gap > SEE ? lerp(.25, 0, clamp((gap - SEE) / 15, 0, 1)) : lerp(1, .25, clamp((gap - NEAR) / (SEE - NEAR), 0, 1))); }
    for (const a of this.units) if (a.on && a.dir > 0 && !a.fix && !a.lead) for (const b of this.units) if (b.on && b.dir < 0) this.cross(a, b, R);
    for (const u of this.units) if (u.on) { if (u.lead) { u.cap = Math.min(u.cap, 99); u.hg = u.lead.hg; } this.move(u, dt, R, u.gap); }
    for (const u of this.units) if (u.on) this.put(u, dt, R);
  }
  // 둘이 s 에서 나란할 때(저마다 제 쪽 가장자리) 내가 지나갈 가장 넓은 틈의 한쪽 여유(m). 앞뒤 2.5m 안의 돌과 서 있는 사람까지 한 줄로 겹쳐 본다
  clear(a, b, s) {
    const t = a.clr ??= {}, A = t[b.g] ??= new Float32Array(Math.ceil(this.L / .5) + 200).fill(NaN), i = clamp(Math.round(s / .5), 0, A.length - 1); if (A[i] === A[i]) return A[i]; s = i * .5; const lim = this.w(s) + OUT, I = [[a.edge(s) - a.hw, a.edge(s) + a.hw], [b.edge(s) - b.hw, b.edge(s) + b.hw]]; for (const o of this.obs) if (Math.abs(o.s - s) < 2.5) I.push([o.d - o.r, o.d + o.r]);
    I.sort((p, q) => p[0] - q[0]); let x = -lim, g = 0; for (const [p, q] of I) { g = Math.max(g, p - x); x = Math.max(x, q); } g = Math.max(g, lim - x); return A[i] = g / 2 - ME;
  }
  // 엇갈림: a 같은 쪽(크루는 맨 앞사람), b 마주 오는 묶음. 만날 자리를 미리 정하고, 먼저 닿을 쪽이 걸음을 늦춘다
  cross(a, b, R) {
    const D = b.s - a.s, key = a.g * 32 + b.g; if (D > 80 || D < -(a.tail + b.tail + .8)) { if (D < 0) this.meet.delete(key); return; } const va = a.vw, vb = b.vw, sum = va + vb; if (sum < .1) return; const T = D / sum; if (T < 6 || D < 14) a.hg = b.hg = 1; if (T > 11 && D > 22 || D < .4) return;
    const p = a.s + D * va / sum, still = R.v < .9, bad = c => still && c > R.s - 5 && c < R.s + 5, back = a.tail * vb / sum; let c = this.meet.get(key); if (c == null || c < a.s || c > b.s || bad(c)) { let bs = -1e9; c = p; for (let i = 0; i <= 64; i++) { const e = (i & 1 ? 1 : -1) * (i + 1 >> 1) * .5, x = p + e; if (x < a.s + .2 || x > b.s - .2) continue; let m = 9; for (let y = x - back; y < x + .3; y += .5) m = Math.min(m, this.clear(a, b, y)); m = Math.min(m, .32) * 40 - Math.abs(e) * .12 - (bad(x) ? 20 : 0); if (m > bs) { bs = m; c = x; } } this.meet.set(key, c); }
    const ta = (c - a.s) / Math.max(va, .05), tb = (b.s - c) / Math.max(vb, .05); if (ta < tb) a.cap = Math.min(a.cap, Math.max(va * .22, (c - a.s) / tb)); else b.cap = Math.min(b.cap, Math.max(vb * .22, (b.s - c) / ta));
  }
  // 앞의 느린 사람을 앞질러도 되는지: 나와 마주 오는 사람이 모두 멀 때만
  free(u, gap, R) { if (gap < 45 || gap / Math.max(.5, Math.max(R.v, 4.8) - u.v * u.dir) < 6) return false; for (const q of this.units) if (q.on && !q.fix && q.dir !== u.dir) { const e = (q.s - u.s) * u.dir; if (e > -4 && e < (u.base + q.base) * 7 + 8) return false; } return true; }
  move(u, dt, R, gap) {
    if (u.hit >= 0) { u.hit += dt; if (u.hit > 1.5) u.hit = -1; } const d0 = u.d, s0 = u.s, kf = Math.exp(-dt * 6); u.s += u.ks * dt; u.d += u.kd * dt; u.ks *= kf; u.kd *= kf; if (u.fix) { if (u.hit < 0) { const k = 1 - Math.exp(-dt * 1.2); u.d += (this.stand(u) - u.d) * k; u.s += (u.home - u.s) * k; } return; }
    const { dir, side } = u, w = this.w(u.s), rm = this.room(u, u.s), cl = Math.max(0, R.v - u.v * dir), still = R.v < .9, near = Math.abs(gap) < (still ? 3.5 : Math.max(HOLD, cl * 1.7)) && (dir < 0 ? gap > -1 : gap > -2), at = u.s + dir * u.v * .45, edge = u.edge(at); let vt = u.vw, max = u.cap, tgt = u.hg ? edge : u.lane(at);
    if (u.front?.on) { const e = u.front.s - GAP - u.s; vt = clamp(u.front.v + e * .9, 0, u.base * 1.22); } // 크루는 앞사람과 사이를 지킨다
    // 앞의 다른 묶음: 내가 멀리 있을 때만 옆으로 앞지르고, 가까이 있으면 뒤에서 기다린다
    if (u.lead?.pass && u.pass !== u.lead.pass && (u.s - u.lead.pass.s) * dir < 0) u.pass = u.lead.pass; if (u.pass) { const e = (u.pass.s - u.s) * dir; if (!u.pass.on || e < -3.2 || !u.lead && e > 2.4 && !this.free(u, gap, R)) u.pass = null; }
    for (const q of this.units) { if (q === u || !q.on || q.g === u.g || q.fix) continue; const e = (q.s - u.s) * dir; if (e <= 0 || e > 15) continue; const ln = u.hl + q.hl - 2 * BODY, c = q.hw + u.hw + .12;
      if (q.dir !== dir) { // 마주 오는 사람이 내 앞을 막고 있으면, 제 쪽에 더 가까이 있는 쪽이 기다린다
        if (e < 11 + ln && Math.abs(q.d - u.d) < c - .04) { if (u.d * side - u.hw * .5 > q.d * q.side - q.hw * .5) { if (Math.abs(q.d - (u.hg ? edge : tgt)) < c - .04) max = Math.min(max, Math.max(0, (e - ln - 3) * .6)); } else { u.pass = null; max = Math.min(max, Math.max(0, (e - ln - 1.2) * .7)); } } }
      else { if (!u.lead && !u.pass && !u.hg && !q.pass && q.v < u.base * .8 && e < 13 && e > 3 && Math.abs(q.d - tgt) < c && this.free(u, gap, R)) u.pass = q; if (u.pass === q) q.hg = 1; if (e < 10 + ln && (u.pass !== q ? Math.abs(q.d - tgt) < c || Math.abs(q.d - u.d) < c : Math.abs(q.d - u.d) < c - .04)) max = Math.min(max, Math.max(0, q.v + (e - ln - (u.pass === q ? 3 : 5)) * .5)); } }
    if (u.pass) tgt = -side * Math.min(w * .8, rm);
    // 달리는 내가 가까우면 자리를 지킨다(가장자리로 비켜 주는 것은 내가 그쪽에 없을 때만). 돌을 만나면 나에게서 먼 쪽으로만 비키고, 비킬 곳이 없으면 잠깐 선다
    if (near) { u.hold ??= clamp(lerp(u.d, tgt, .6), -rm, rm); if (u.hg && (edge - u.hold) * side > 0 && !((R.d - u.d) * side > 0 && Math.abs(gap) < Math.max(7, cl * 2))) u.hold = edge; } else u.hold = null; if (near) tgt = u.hold;
    // 앞에 선(또는 느린) 나를 부딪치지 않고 돌아간다. 남의 쪽으로 돌아야 하면 마주 오는 사람을 먼저 보낸다
    { const e = -gap * dir - u.hl + BODY, c = u.hw + ME + .16; if (e > -.6 - 2 * (u.hl - BODY) && e < 6.5 && (still || dir > 0 && R.v < u.v + (e < 2 ? .5 : .1))) { if (Math.abs(tgt - R.d) < c) { const a = Math.sign(u.d - R.d) || -Math.sign(R.d) || 1, own = R.d + side * c, ok = x => Math.abs(x) <= rm + .1 && !this.obs.some(o => Math.abs(o.s - R.s) < o.r + u.hl + .6 && Math.abs(o.d - x) < o.r + u.hw), one = Math.abs(own) <= rm + .1 ? own : R.d + a * c; tgt = ok(own) ? own : ok(R.d - side * c) ? R.d - side * c : Math.abs(one) <= rm + .1 ? one : R.d - a * c; tgt = clamp(tgt, -rm - .1, rm + .1); u.hold = near ? tgt : null;
        if (e > .7 && tgt * side < u.hw - .2) for (const q of this.units) if (q.on && !q.fix && q.dir !== dir) { const f = (q.s - u.s) * dir; if (f > -2 && f < 14 && Math.abs(q.d - tgt) < q.hw + u.hw + .1) { max = Math.min(max, Math.max(0, (e - 1.6) * .9)); tgt = side * rm; break; } } } if (e > 0 && Math.abs(u.d - R.d) < c - .07) max = Math.min(max, Math.max(0, R.v + (e - 1.05) * .9)); } }
    const off = near || u.pass || Math.abs(u.d - tgt) > .16; if (off) for (const o of this.obs) { const e = (o.s - u.s) * dir - u.hl + BODY; if (e < -.7 - 2 * (u.hl - BODY) || e > 1.6 + u.v * 2.1) continue; const c = o.r + u.hw + .06; if ((o.d - u.d) * (o.d - tgt) < 0 && Math.abs(o.d - u.d) > o.r + u.hw - .04 && e < .9 + u.v * 1.3) tgt = o.d + Math.sign(u.d - o.d) * c; /* 돌 옆을 지나는 동안에는 그쪽 그대로 */ if (Math.abs(o.d - tgt) >= c - .001) { if (e > .3 && Math.abs(o.d - u.d) < o.r + u.hw - .04) max = Math.min(max, Math.max(0, (e - .72) * 1.3)); continue; } const a = near ? Math.sign(u.d - R.d) || side : Math.sign(u.d - o.d) || side, one = o.d + a * c, two = o.d - a * c; if (Math.abs(one) <= rm + .06) tgt = one; else if (!near || u.hw <= BODY) tgt = two; else if (e > 0) max = Math.min(max, Math.max(0, (e - .9) * .8)); if (near && tgt !== two) u.hold = tgt; if (e > .3 && Math.abs(o.d - u.d) < o.r + u.hw - .04) max = Math.min(max, Math.max(0, (e - .72) * 1.3)); /* 다 비키기 전에는 돌 앞에서 늦춘다 */ }
    if (u.hit >= 0 && u.hit < .75) max = Math.min(max, u.base * .12); vt = Math.min(vt, max);
    const jog = u.base > 2; u.v += clamp(vt - u.v, -(jog ? 4.2 : 3) * dt, (jog ? 2.2 : 1.6) * dt); let sp = u.v;
    // 쓰러진 나무는 뛰어넘는다
    if (u.jt >= 0) { u.jt += dt / JT; sp = Math.max(sp, 1.7); if (u.jt >= 1) u.jt = -1; } else if (u.v > .2) { const jl = Math.max(u.v, 1.7) * JT * .5; for (const l of this.logs) { const e = (l.s - u.s) * dir; if (e > 0 && e < jl + .06) { u.jt = 0; break; } } }
    const m = u.m * (.3 + .7 * clamp(u.v / u.base, 0, 1)); u.dv += (clamp((tgt - u.d) * 2.4, -m, m) - u.dv) * (1 - Math.exp(-dt * 7)); u.s += sp * dir * dt; u.d += u.dv * dt; u.sp = sp;
    // 돌 바로 옆에서는 돌 쪽으로 다가서지 않고, 돌 앞에서는 다 비킬 때까지 더 나아가지 않는다
    if (u.jt < 0) for (const o of this.obs) if (Math.abs(o.s - u.s) < o.r + u.hl + .05) { const c = o.r + u.hw, a = Math.abs(d0 - o.d), b = Math.abs(u.d - o.d); if (b >= c) continue; if (a > b) { u.d = a >= c ? o.d + Math.sign(d0 - o.d) * c : d0; u.dv = 0; } if (a < c - .01 && (o.s - s0) * dir > .1) { u.s = s0; u.v = Math.min(u.v, .3); } }
    // 사람끼리도 마찬가지: 나란히 있는 동안 옆으로 파고들지 않고, 바로 앞이 막혀 있으면 나아가지 않는다
    for (const q of this.units) if (q !== u && q.on && !q.fix && Math.abs(q.s - u.s) < 2.5 && q.g !== u.g) { const c = q.hw + u.hw + .03, a = Math.abs(d0 - q.d), b = Math.abs(u.d - q.d), l = u.hl + q.hl + .1; if (b >= c || Math.abs(q.s - u.s) >= l) continue; if (a > b) { u.d = a >= c ? q.d + Math.sign(d0 - q.d) * c : d0; u.dv = 0; } if (a < c - .01 && (q.s - s0) * dir > 0) { u.s = s0; u.v = Math.min(u.v, q.dir === dir ? q.v : .3); } }
  }
  put(u, dt, R) {
    const { F } = this, p = F.path(u.s, this.q2 ??= {}), a = u.fix, fx = p.tx * u.dir, fz = p.tz * u.dir, vv = Math.max(u.v, .9), k = (u.dv || 0) * .85, yw = a ? (u.kind === 'photo' ? Math.atan2(-p.tz + p.tx * .30, p.tx + p.tz * .30) : Math.atan2(p.tz * u.side - p.tx * .75, -p.tx * u.side - p.tz * .75)) /* 사진 찍는 사람은 바다를, 다리 푸는 사람은 길과 다가오는 나를 비스듬히 본다 */ : Math.atan2(fx * vv - p.tz * k, fz * vv + p.tx * k), kd = 1 - Math.exp(-dt * 8), ky = 1 - Math.exp(-dt * 6), turn = (y, e) => { e -= y; return y + Math.atan2(Math.sin(e), Math.cos(e)) * kd; }; if (u.yaw == null) u.yaw = yw; else u.yaw = turn(u.yaw, yw);
    // 가까이 지나가는 나를 슬쩍 본다(+ 는 그 사람의 오른쪽)
    const sn = Math.sin(u.yaw), cs = Math.cos(u.yaw), see = (q, d) => { const rs = R.s - u.s, rd = R.d - d, l = Math.hypot(rs, rd), dx = p.tx * rs - p.tz * rd, dz = p.tz * rs + p.tx * rd, an = Math.atan2(-dx * cs + dz * sn, dx * sn + dz * cs), g = Math.abs(an) < 2.2 || q.hit >= 0 ? smooth(5.5, 2.2, l) : 0; q.look0 = lerp(q.look0, clamp(an, -1.15, 1.15) * g, ky); };
    for (const q of u.p) { const s = u.s + q.os * u.dir, d = u.d + q.od, o = q.os ? F.path(s, this.q3 ??= {}) : p, x = o.x - o.tz * d, z = o.z + o.tx * d; q.s = s; q.d = d; q.v = a ? 0 : u.sp ?? u.v; q.x = x; q.z = z; q.y = F.height(x, z); q.yaw = u.yaw; q.jump = u.jt; if (q.hit >= 0) { q.hit += dt; if (q.hit > 1.5) q.hit = -1; } q.on = true; see(q, d); }
    if (this.dog && u.kind === 'dogwalk') { // 부딪히면 옆이나 앞으로 한 걸음 폴짝 비켰다 돌아온다
      const g = this.dog; let k = 0; if (g.hit >= 0) { g.hit += dt; k = smooth(0, .34, g.hit) * (1 - smooth(.9, 1.8, g.hit)); g.jump = g.hit < .36 ? g.hit / .36 : -1; if (g.hit > 1.8) g.hit = -1; } else g.jump = u.jt; if (u.jt >= 0) g.jump = u.jt; const s = u.s + (g.os + g.hz * k) * u.dir, d = u.d + g.od + g.hx * k, o = F.path(s, this.q3 ??= {}), x = o.x - o.tz * d, z = o.z + o.tx * d; g.s = s; g.d = d; g.v = u.sp ?? u.v; g.x = x; g.z = z; g.y = F.height(x, z); g.yaw = u.yaw; g.on = true; see(g, d); }
  }
  hop(u, R) { const g = this.dog; if (!g || u.kind !== 'dogwalk') return; const out = Math.sign(g.od), in_ = (R.d - u.d) * out > .3; g.hit = 0; g.hs = Math.sign(R.d - (u.d + g.od)) * u.dir || 1; /* 내가 개 바깥쪽에 있으면 앞으로, 아니면 바깥으로 */ g.hx = in_ ? 0 : out * .34; g.hz = in_ ? .45 : .12; }
  // 나와 닿았는지. 한 걸음 사이에 지나쳐 버리지 않게, 서로 움직인 길을 잘게 나눠 본다. 앞뒤와 옆을 함께 재고, 잡은 손과 목줄은 벽 하나로 친다
  touch(R) {
    let r = null; for (const u of this.units) { if (!u.on) continue; const a1 = u.s - R.s, b1 = u.d - R.d, a0 = u.a0 == null || Math.abs(u.a0 - a1) > 3 ? a1 : u.a0, b0 = u.b0 == null || Math.abs(u.b0 - b1) > 2 ? b1 : u.b0; u.a0 = a1; u.b0 = b1; if (r || Math.min(Math.abs(a0), Math.abs(a1)) > u.hl + .75 && a0 * a1 > 0) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(a1 - a0, b1 - b0) / .05)); for (let i = 0; i <= n && !r; i++) { const t = i / n, a = lerp(a0, a1, t), b = lerp(b0, b1, t); let who = null, near = 9, od = 0; for (const p of u.sh) { const e = Math.hypot(a + p.os * u.dir, b + p.od) - p.r; if (e < near) { near = e; who = p.p; od = p.od; } } if (u.bar) near = Math.min(near, this.rope(u, a, b)); if (near < ME) r = { u, p: who, a, b, od }; }
      if (!r && a0 * a1 < 0 && Math.abs(b1) < u.hw + .75) this.near = { u, d: b1, v: Math.abs(R.v - u.v * u.dir) }; }
    return r;
  }
  rope(u, a, b) { const [x, y, p, q] = u.bar, ex = y - x, ey = (q - p) * u.dir, px = -b - x, py = -a - p * u.dir, t = clamp((px * ex + py * ey) / (ex * ex + ey * ey), 0, 1); return Math.hypot(px - ex * t, py - ey * t) - .12; } // 두 손(목줄) 사이 선분까지의 거리
  // 밀고 지나가는 현무: 이번 걸음에 새로 닿은 사람 모두. 같은 사람은 한 번만. 개와 목줄에 닿은 것은 아저씨 한 명으로 친다
  brush(R) {
    const o = []; for (const u of this.units) { if (!u.on) { u.a1 = null; continue; } const a = u.s - R.s, b = u.d - R.d, a0 = u.a1 == null || Math.abs(u.a1 - a) > 3 ? a : u.a1, b0 = u.a1 == null || Math.abs(u.b1 - b) > 2 ? b : u.b1; u.a1 = a; u.b1 = b; if (Math.min(Math.abs(a0), Math.abs(a)) > u.hl + .75 && a0 * a > 0) continue; const n = Math.max(1, Math.ceil(Math.hypot(a - a0, b - b0) / .05)), leash = u.kind === 'dogwalk' && u.bar;
      for (const h of u.sh) { const p = h.p; if (p.met) continue; for (let i = 0; i <= n; i++) { const x = lerp(a0, a, i / n), y = lerp(b0, b, i / n); if (Math.hypot(x + h.os * u.dir, y + h.od) < ME + h.r || leash && this.rope(u, x, y) < ME) { p.met = 1; o.push({ u, p, a: x, b: y + h.od }); break; } } }
      if (!o.some(c => c.u === u) && a0 * a < 0 && Math.abs(b) < u.hw + .75) this.near = { u, d: b, v: Math.abs(R.v - u.v * u.dir) }; } return o;
  }
  // 옆으로 비켜 세운다. 나란한 둘은 함께 비키고, 아이는 휘청하지 않는다. 내가 밀려난 쪽(+ 바다)을 돌려준다
  shove(c, R) {
    const { u, p } = c, lim = this.w(u.s) + .5, k = u.sh.length > 1; let a = Math.sign(c.b) || -Math.sign(R.d) || 1; if (k) a = Math.sign(u.d - R.d) || a; const need = u.hw + ME + .14; if (Math.abs(R.d + a * need) > lim) a = -a; const go = Math.max(.12, need - a * (u.d - R.d)); u.kd = a * Math.min(6.5, go * 9); u.ks = u.fix ? 0 : clamp((R.v - u.v * u.dir) * .12, 0, .8); u.hit = 0; u.v *= .35; u.hold = null; u.pass = null;
    for (const q of u.p) if (q.r > CHILD) { q.hit = 0; q.hs = u.fix ? 1 : a * u.dir; } this.hop(u, R); return -a;
  }
  // 부딪힘: 상대는 밀려 휘청했다가 다시 제 갈 길을 간다. 나를 어느 쪽으로 얼마나 비켜 세울지 돌려준다
  knock(c, R, lim) {
    const { u } = c, l = Math.hypot(c.a, c.b) || 1, hard = clamp((Math.abs(R.v - u.v * u.dir)) / 6, .35, 1.2); u.hit = 0; u.ks = (u.fix ? .5 : 1.7) * hard * clamp(c.a / l, -1, 1); let a = Math.sign(-c.b) || (R.d > 0 ? -1 : 1); const need = u.hw + ME + .15; if (Math.abs(u.d + a * need) > lim) a = -a; u.kd = -a * .9 * hard * (u.fix ? .3 : 1); u.v *= .3; u.hold = null; for (const p of u.p) if (p === c.p) { p.hit = 0; p.hs = (Math.sign(-(c.b + p.od)) || 1) * u.dir; }
    if (u.fix) c.p.hs = c.a > 0 ? 1 : -1; /* 바다 쪽을 보고 서 있으니 뒤에서 온 나는 오른쪽 */ this.hop(u, R); return { side: a, d: Math.max(0, need - a * (R.d - u.d)) * a, back: .10 + .28 * Math.abs(c.a / l) };
  }
}
