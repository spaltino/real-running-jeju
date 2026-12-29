// 길 위의 사람들: 코스마다 열 명. 자리는 늘 같고, 달리기와 같은 시계로 움직인다. 몸은 js/crowd.js 가 그린다(약속: tools/PEOPLE.md)
// 그리는 쪽이 알 것: y 는 늘 땅 높이(jump 0~1 동안 몸을 띄우는 일은 crowd.js 몫), look0 + 는 그 사람의 오른쪽, v 는 0 까지 내려간다(돌 앞이나 멈춘 나를 기다릴 때 서 있기), update 의 dt 는 게임 속 시간이라 멈춤 중에는 0
import { clamp, lerp, smooth, rng } from './core.js';
import { ST } from './stages.js';
// 앞뒤로 만날 때 어색하지 않게 고른 순서: 뛰는 사람 앞에는 되도록 서 있거나 마주 오는 사람이 온다
const ORDER = [['walker', 'jogger', 'photo', 'family', 'crew', 'oncoming', 'power'], ['family', 'crew', 'oncoming', 'walker', 'jogger', 'photo', 'power'], ['photo', 'walker', 'power', 'jogger', 'oncoming', 'family', 'crew'], ['power', 'jogger', 'photo', 'crew', 'oncoming', 'walker', 'family']];
// v 빠르기, base 길 반너비에 견준 자리, look 몸, side 옆으로 옮기는 빠르기(m/s)
const KIND = {
  walker: { v: 1.2, base: .52, act: 'walk', look: ['woman_walk'], m: .42 }, power: { v: 1.8, base: .48, act: 'power', look: ['man_power'], m: .5 }, jogger: { v: 2.8, base: .42, act: 'jog', look: ['man_jog'], m: .7 }, oncoming: { v: 3, base: .66, act: 'jog', look: ['woman_run'], m: .7, dir: -1 },
  family: { v: 1, base: .50, act: 'walk', look: ['dad', 'girl'], m: .34 }, crew: { v: 3, base: .42, act: 'jog', look: ['crew_a', 'crew_b', 'crew_c'], m: .7 }, photo: { v: 0, base: 1, act: 'photo', look: ['man_photo'], m: 0 },
};
export const BODY = .26, CHILD = .18, ME = .20; // 몸 반지름(m): 어른, 아이, 달리는 나
const HAND = .52, GAP = 1.95, SEE = 125, NEAR = 75, HOLD = 12, GONE = -9, JT = .64; // 손잡은 둘 사이, 크루 앞뒤 사이, 보이기 시작, 제 빠르기로 움직이기, 자리를 바꾸지 않는 거리, 숨기는 거리, 나무 넘는 시간(초)
export class People {
  constructor(F, items) {
    this.F = F; this.L = F.L; this.rand = rng(4100 + ST.id * 97); this.logs = items.filter(o => o.t === 'log'); this.obs = items.filter(o => o.t === 'stone').map(o => ({ s: o.s, d: o.d, r: o.r })); this.w = s => F.path(s, this.q ??= {}).w; this.dt = 0;
    this.list = []; this.units = []; const homes = this.homes(ORDER[ST.id] || ORDER[0]); homes.forEach((h, g) => this.make(h, g)); for (const u of this.units) if (u.kind !== 'photo') u.lane = u.lead ? u.lead.lane : this.lane(u); this.reset();
  }
  // 묶음 자리 고르기: 코스를 일곱 칸으로 나눠 칸마다 하나. 나무는 45m 안에 없고, 서로 80m 넘게 떨어진다
  homes(order) {
    const r = this.rand, a = 108, b = this.L - 66, n = order.length, W = (b - a) / n, o = []; let on = r() < .5 ? -1 : 1;
    const side = order.map((k, i) => k === 'photo' ? 1 : k === 'oncoming' ? on : order.indexOf('oncoming') - i > 0 ? -on : r() < .5 ? -1 : 1);
    order.forEach((kind, i) => { const lo = Math.max(a + W * i, i ? o[i - 1].s + 82 : 0), hi = Math.min(b, a + W * (i + 1) - (kind === 'crew' || kind === 'jogger' ? W * .45 : 0)); let best = null, bs = -1e9;
      for (let t = 0; t < 90; t++) { const s = lerp(lo, Math.max(lo, hi), r()), dir = KIND[kind].dir || 1; let log = 99, st = 9; for (const l of this.logs) { const e = (l.s - s) * dir; log = Math.min(log, kind === 'photo' ? Math.abs(e) : e < -6 ? 99 : Math.abs(e)); } for (const q of this.obs) st = Math.min(st, Math.abs(q.s - s)); const c = Math.min(log, 47) * 3 + (kind === 'photo' ? Math.min(st, 5) * 9 : Math.min(st, 4)) + r() * 4; if (c > bs) { bs = c; best = s; } }
      o.push({ kind, s: best, side: side[i] }); });
    return o;
  }
  make(h, g) {
    const K = KIND[h.kind], dir = K.dir || 1, wide = h.kind === 'family'; let lead = null;
    const add = (u, look, od, r) => { const p = { i: this.list.length, look, kind: h.kind, g, s: 0, d: 0, v: 0, dir, x: 0, y: 0, z: 0, yaw: 0, act: K.act, ph0: this.rand(), jump: -1, hit: -1, hs: 1, hold: -1, hside: 0, look0: 0, on: false, od, r }; this.list.push(p); u.p.push(p); return p; };
    const mk = () => { const u = { kind: h.kind, g, home: h.s, side: h.side, dir, base: K.v, k: K.base, m: K.m, hw: wide ? (HAND + BODY + CHILD) / 2 : BODY, p: [], lead }; this.units.push(u); return u; };
    if (wide) { // 아이는 길 바깥쪽, 아빠가 안쪽에서 손을 잡는다
      const u = mk(), c = (BODY - CHILD) / 2, a = add(u, K.look[0], -h.side * (HAND / 2 - c), BODY), b = add(u, K.look[1], h.side * (HAND / 2 + c), CHILD); a.hold = b.i; b.hold = a.i; a.hside = h.side * dir; b.hside = -a.hside; return; }
    K.look.forEach((n, i) => { const u = mk(); add(u, n, 0, BODY); u.home -= i * GAP; lead = u; });
    if (h.kind === 'photo') { const u = this.units.at(-1); this.obs.push({ s: u.home, d: this.photo(u), r: BODY, who: u }); this.obs.sort((a, b) => a.s - b.s); }
  }
  photo(u) { return this.w(u.home) + (ST.id ? -.06 : .18); }
  room(u, s) { return this.w(s) + .05 - (u.hw - BODY); } // 몸 가운데가 갈 수 있는 끝
  // 돌을 멀리서부터 부드럽게 비켜 가는 길 d(s). 미리 한 번 셈해 두므로 늘 같다
  lane(u) {
    const H = .5, M = .09, N = Math.ceil((this.L + 60) / H), C = 41, mid = 20, INF = 1e9, from = [], keep = u.dir < 0; let cost = new Float64Array(C).fill(0), k = 0; const obs = this.obs;
    for (let i = 0; i < N; i++) { const s = i * H, w = this.w(s), rm = this.room(u, s), b = u.side * Math.min(w * u.k, rm), nx = new Float64Array(C).fill(INF), fr = new Uint8Array(C); while (k < obs.length && obs[k].s < s - 1.4) k++;
      for (let c = 0; c < C; c++) { const d = (c - mid) * M; let e = (d - b) ** 2 * .35; if (Math.abs(d) > rm + .02) e += 60; if (keep && d * u.side < w * .38) e += 60; for (let j = k; j < obs.length && obs[j].s < s + 1.4; j++) { const o = obs[j]; if (Math.abs(o.d - d) < o.r + u.hw + .08) e += 400; } for (let q = -1; q <= 1; q++) if (cost[c + q] < INF) { const t = cost[c + q] + Math.abs(q) * .10 + e; if (t < nx[c]) { nx[c] = t; fr[c] = c + q; } } }
      from.push(fr); cost = nx; }
    let D = new Float32Array(N), c = cost.indexOf(Math.min(...cost)); for (let i = N - 1; i >= 0; i--) { D[i] = (c - mid) * M; c = from[i][c]; }
    for (let t = 0; t < 5; t++) { const E = D.slice(); for (let i = 1; i < N - 1; i++) E[i] = (D[i - 1] + 2 * D[i] + D[i + 1]) / 4; D = E; }
    return s => { const q = clamp(s / H, 0, N - 1.001), i = q | 0; return lerp(D[i], D[i + 1], q - i); };
  }
  reset() { this.dt = 0; for (const u of this.units) { Object.assign(u, { s: u.home, d: 0, dv: 0, v: 0, on: false, done: false, hold: null, pass: null, jt: -1, hit: -1, ks: 0, kd: 0, a1: null, b1: null, gap: 1e3, yaw: null }); u.d = u.lane ? u.lane(u.s) : this.photo(u); for (const p of u.p) { p.on = false; p.met = 0; p.v = 0; p.jump = p.hit = -1; p.look0 = 0; } } }
  // R = 달리는 나(js/game.js). 자리 s, d 와 빠르기 v 만 읽는다
  step(dt, R) {
    this.dt += dt; for (const u of this.units) { if (u.done) continue; const gap = u.s - R.s; if (!u.on) { if (gap < 55) { u.done = true; continue; } /* 갑자기 눈앞에 나타나지 않는다 */ if (gap > SEE) continue; u.on = true; } if (gap < GONE || u.s > this.L + 45) { u.done = true; u.on = false; for (const p of u.p) p.on = false; continue; } u.gap = gap; this.move(u, dt, R, gap); }
    for (const u of this.units) if (u.on) this.put(u, dt, R);
  }
  move(u, dt, R, gap) {
    if (u.hit >= 0) { u.hit += dt; if (u.hit > 1.5) u.hit = -1; } const kf = Math.exp(-dt * 6); u.s += u.ks * dt; u.d += u.kd * dt; u.ks *= kf; u.kd *= kf; if (u.kind === 'photo') { if (u.hit < 0) u.d += (this.photo(u) - u.d) * (1 - Math.exp(-dt * 1.2)); return; }
    const { dir } = u, w = this.w(u.s), rm = this.room(u, u.s), near = Math.abs(gap) < HOLD && (dir < 0 ? gap > -1 : gap > -2), still = R.v < .9; let vt = u.base * (gap > SEE ? lerp(.25, 0, clamp((gap - SEE) / 15, 0, 1)) : lerp(1, .25, clamp((gap - NEAR) / (SEE - NEAR), 0, 1))), max = 9, tgt = u.lane(u.s + dir * u.v * .45);
    if (u.lead && u.lead.on) { const e = u.lead.s - GAP - u.s; vt = clamp(u.lead.v + e * .9, 0, u.base * 1.22); } // 크루는 앞사람과 사이를 지킨다
    // 앞의 다른 묶음: 내가 멀리 있을 때만 옆으로 앞지르고, 가까이 있으면 뒤에서 기다린다
    if (u.pass && (!u.pass.on || (u.s - u.pass.s) * dir > 3.2)) u.pass = null;
    for (const q of this.units) { if (q === u || !q.on || q.g === u.g || q.kind === 'photo') continue; const e = (q.s - u.s) * dir; if (e <= 0 || dir < 0) continue; const clash = Math.abs(q.d - (u.pass === q ? u.d : tgt)) < q.hw + u.hw + .16; if (q.dir < 0) { if (e < 18 && clash) u.pass = q; } else if (e < 11) { if (gap > 34 && q.v < u.base * .8 && !u.lead) u.pass = q; if (e < 9 && (u.pass !== q || Math.abs(q.d - u.d) < q.hw + u.hw + .1)) max = Math.min(max, Math.max(0, q.v + (e - 6) * .5)); } }
    if (u.pass) tgt = -Math.sign(u.pass.d || u.side) * Math.min(w * .72, rm); else if (u.lead?.pass) tgt = u.lead.d;
    // 달리는 내가 가까우면 자리를 지킨다. 돌을 만나면 나에게서 먼 쪽으로만 비키고, 비킬 곳이 없으면 잠깐 선다
    if (near) u.hold ??= clamp(lerp(u.d, tgt, .6), -rm, rm); else u.hold = null; const off = near || u.pass || u.lead?.pass || Math.abs(u.d - tgt) > .16; if (near) tgt = u.hold;
    if (off) for (const o of this.obs) { const e = (o.s - u.s) * dir; if (e < -.7 || e > 1.6 + u.v * 2.1) continue; const c = o.r + u.hw + .06; if (Math.abs(o.d - tgt) >= c) { if (e > .3 && Math.abs(o.d - u.d) < o.r + u.hw - .04) max = Math.min(max, Math.max(0, (e - .72) * 1.3)); continue; } const a = near ? Math.sign(u.d - R.d) || u.side : Math.sign(u.d - o.d) || u.side, one = o.d + a * c, two = o.d - a * c; if (Math.abs(one) <= rm + .06) tgt = one; else if (!near || u.hw <= BODY) tgt = two; else if (e > 0) max = Math.min(max, Math.max(0, (e - .9) * .8)); if (near && tgt !== two) u.hold = tgt; if (e > .3 && Math.abs(o.d - u.d) < o.r + u.hw - .04) max = Math.min(max, Math.max(0, (e - .72) * 1.3)); /* 다 비키기 전에는 돌 앞에서 늦춘다 */ }
    // 앞에 선(또는 느린) 나를 부딪치지 않고 돌아간다
    { const e = -gap * dir, c = u.hw + ME + .16; if (e > -.6 && e < 6.5 && (still || dir > 0)) { if (Math.abs(tgt - R.d) < c) { const a = Math.sign(u.d - R.d) || -Math.sign(R.d) || 1, one = R.d + a * c; tgt = Math.abs(one) <= rm + .1 ? one : R.d - a * c; tgt = clamp(tgt, -rm - .1, rm + .1); u.hold = near ? tgt : null; } if (e > 0 && Math.abs(u.d - R.d) < c - .07) max = Math.min(max, Math.max(0, R.v + (e - 1.05) * .9)); } }
    if (u.hit >= 0 && u.hit < .75) max = Math.min(max, u.base * .12); vt = Math.min(vt, max);
    const jog = u.base > 2; u.v += clamp(vt - u.v, -(jog ? 4.2 : 3) * dt, (jog ? 2.2 : 1.6) * dt); let sp = u.v;
    // 쓰러진 나무는 뛰어넘는다
    if (u.jt >= 0) { u.jt += dt / JT; sp = Math.max(sp, 1.7); if (u.jt >= 1) u.jt = -1; } else if (u.v > .2) { const jl = Math.max(u.v, 1.7) * JT * .5; for (const l of this.logs) { const e = (l.s - u.s) * dir; if (e > 0 && e < jl + .06) { u.jt = 0; break; } } }
    const m = u.m * (.3 + .7 * clamp(u.v / u.base, 0, 1)); u.dv += (clamp((tgt - u.d) * 2.4, -m, m) - u.dv) * (1 - Math.exp(-dt * 7)); u.s += sp * dir * dt; u.d += u.dv * dt; u.sp = sp;
  }
  put(u, dt, R) {
    const { F } = this, p = F.path(u.s, this.q2 ??= {}), a = u.kind === 'photo', fx = p.tx * u.dir, fz = p.tz * u.dir, vv = Math.max(u.v, .9), k = (u.dv || 0) * .85, yw = a ? Math.atan2(-p.tz + p.tx * .30, p.tx + p.tz * .30) : Math.atan2(fx * vv - p.tz * k, fz * vv + p.tx * k); if (u.yaw == null) u.yaw = yw; else { const e = yw - u.yaw; u.yaw += Math.atan2(Math.sin(e), Math.cos(e)) * (1 - Math.exp(-dt * 8)); }
    for (const q of u.p) { const d = u.d + q.od, x = p.x - p.tz * d, z = p.z + p.tx * d; q.s = u.s; q.d = d; q.v = u.sp ?? u.v; if (a) q.v = 0; q.x = x; q.z = z; q.y = F.height(x, z); q.yaw = u.yaw; q.jump = u.jt; if (q.hit >= 0) { q.hit += dt; if (q.hit > 1.5) q.hit = -1; } q.on = true;
      // 가까이 지나가는 나를 슬쩍 본다(+ 는 그 사람의 오른쪽)
      const rs = (R.s - u.s), rd = R.d - d, l = Math.hypot(rs, rd), sn = Math.sin(u.yaw), cs = Math.cos(u.yaw), dx = p.tx * rs - p.tz * rd, dz = p.tz * rs + p.tx * rd, an = Math.atan2(-dx * cs + dz * sn, dx * sn + dz * cs), g = Math.abs(an) < 2.2 || q.hit >= 0 ? smooth(5.5, 2.2, l) : 0; q.look0 = lerp(q.look0, clamp(an, -1.15, 1.15) * g, 1 - Math.exp(-dt * 6)); }
  }
  // 나와 닿았는지. 한 걸음 사이에 지나쳐 버리지 않게, 서로 움직인 길을 잘게 나눠 본다. 앞뒤와 옆을 함께 재고, 잡은 손은 벽 하나로 친다
  touch(R, s0, d0) {
    let r = null; for (const u of this.units) { if (!u.on) continue; const a1 = u.s - R.s, b1 = u.d - R.d, a0 = u.a0 == null || Math.abs(u.a0 - a1) > 3 ? a1 : u.a0, b0 = u.b0 == null || Math.abs(u.b0 - b1) > 2 ? b1 : u.b0; u.a0 = a1; u.b0 = b1; if (r || Math.min(Math.abs(a0), Math.abs(a1)) > 1 && a0 * a1 > 0) continue;
      const n = Math.max(1, Math.ceil(Math.hypot(a1 - a0, b1 - b0) / .05)), hw = u.p.length > 1 ? u.hw : 0; for (let i = 0; i <= n && !r; i++) { const t = i / n, a = lerp(a0, a1, t), b = lerp(b0, b1, t); let who = null, near = 9; for (const p of u.p) { const e = Math.hypot(a, b + p.od) - p.r; if (e < near) { near = e; who = p; } } if (hw) { const x = u.p[0].od, y = u.p[1].od, m = clamp(-b, Math.min(x, y), Math.max(x, y)); near = Math.min(near, Math.hypot(a, b + m) - .12); } if (near < ME) r = { u, p: who, a, b }; }
      if (!r && a0 * a1 < 0 && Math.abs(b1) < u.hw + .75) this.near = { u, d: b1, v: Math.abs(R.v - u.v * u.dir) }; }
    return r;
  }
  // 밀고 지나가는 현무: 이번 걸음에 새로 닿은 사람 모두. 같은 사람은 한 번만
  brush(R) {
    const o = []; for (const u of this.units) { if (!u.on) { u.a1 = null; continue; } const a = u.s - R.s, b = u.d - R.d, a0 = u.a1 == null || Math.abs(u.a1 - a) > 3 ? a : u.a1, b0 = u.a1 == null || Math.abs(u.b1 - b) > 2 ? b : u.b1; u.a1 = a; u.b1 = b; if (Math.min(Math.abs(a0), Math.abs(a)) > 1 && a0 * a > 0) continue; const n = Math.max(1, Math.ceil(Math.hypot(a - a0, b - b0) / .05));
      for (const p of u.p) { if (p.met) continue; for (let i = 0; i <= n; i++) { const x = lerp(a0, a, i / n), y = lerp(b0, b, i / n) + p.od; if (Math.hypot(x, y) < ME + p.r) { p.met = 1; o.push({ u, p, a: x, b: y }); break; } } } } return o;
  }
  // 옆으로 비켜 세운다. 손잡은 둘은 함께 비키고, 아이는 휘청하지 않는다. 내가 밀려난 쪽(+ 바다)을 돌려준다
  shove(c, R) {
    const { u, p } = c, lim = this.w(u.s) + .5, k = u.p.length > 1; let a = Math.sign(c.b) || -Math.sign(R.d) || 1; if (k) a = Math.sign(u.d - R.d) || a; const need = u.hw + ME + .14; if (Math.abs(R.d + a * need) > lim) a = -a; const go = Math.max(.12, need - a * (u.d - R.d)); u.kd = a * Math.min(6.5, go * 9); u.ks = u.kind === 'photo' ? 0 : clamp((R.v - u.v * u.dir) * .12, 0, .8); u.hit = 0; u.v *= .35; u.hold = null; u.pass = null;
    for (const q of u.p) if (q.r > CHILD) { q.hit = 0; q.hs = u.kind === 'photo' ? 1 : a * u.dir; } return -a;
  }
  // 부딪힘: 상대는 밀려 휘청했다가 다시 제 갈 길을 간다. 나를 어느 쪽으로 얼마나 비켜 세울지 돌려준다
  knock(c, R, lim) {
    const { u } = c, l = Math.hypot(c.a, c.b) || 1, hard = clamp((Math.abs(R.v - u.v * u.dir)) / 6, .35, 1.2); u.hit = 0; u.ks = (u.kind === 'photo' ? .5 : 1.7) * hard * clamp(c.a / l, -1, 1); let a = Math.sign(-c.b) || (R.d > 0 ? -1 : 1); const need = u.hw + ME + .15; if (Math.abs(u.d + a * need) > lim) a = -a; u.kd = -a * .9 * hard * (u.kind === 'photo' ? .3 : 1); u.v *= .3; u.hold = null; for (const p of u.p) { p.hit = u.p.length > 1 && p !== c.p ? p.hit : 0; p.hs = p === c.p || u.p.length < 2 ? (Math.sign(-(c.b + p.od)) || 1) * u.dir * (u.kind === 'photo' ? 1 : 1) : p.hs; }
    if (u.kind === 'photo') c.p.hs = c.a > 0 ? 1 : -1; /* 바다를 보고 서 있으니 뒤에서 온 나는 오른쪽 */ return { side: a, d: Math.max(0, need - a * (R.d - u.d)) * a, back: .10 + .28 * Math.abs(c.a / l) };
  }
}
