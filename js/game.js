// 달리기 규칙: 속도, 숨, 점프, 돌부리, 감귤, 기록
import { T, U, Q, clamp, lerp, smooth, rng } from './core.js';
import { CAST, WHO, whoOf } from './cast.js';
import { ST } from './stages.js';
// 네 단계 달리기: 0 멈춤(출발 전, 숨을 고른 뒤) 1 걷기 2 슬로우 3 노멀 4 패스트. 5 = 숨 고르기, 6 = 사람과 부딪혀 잠깐 멈춤
// 슬로우는 노멀의 1/2, 패스트는 노멀의 1.5배에서 시작해 연타할 때마다 0.1배씩 그 사람의 최고 배수까지. 사람마다 다른 값은 js/cast.js 의 stat
const WALK = 1.4;
export const REST = 5, REST_GAIN = 50, TAP = .6; // 숨 고르는 시간(초)과 돌아오는 숨(%), 패스트를 지키려면 이 시간 안에 또 눌러야 한다
export const STOP = 1, REEL = .35, SAFE = 2.5; // 사람과 부딪혔을 때 모두 멈추는 시간, 그 가운데 휘청하는 시간, 그 뒤 다시 부딪히지 않는 시간(초)
export const FAST = 1.5, BOOST = .1; // 패스트의 첫 배수, 연타 한 번에 더하는 배수(마지막 한 번은 최고 배수에서 멈춘다)
const KEY = 'real-running-jeju-best-4-' + (ST.id ? 's' + ST.id + '-' : ''); // 뒤에 사람 id 를 붙인다. 규칙이 바뀌어 옛 기록과는 따로 센다
export const bestTime = id => { try { const b = JSON.parse(localStorage.getItem(KEY + id)); return b && b.t > 0 ? b.t : null; } catch { return null; } };
export class Run {
  constructor(F) { this.F = F; this.on = {}; this.k = { l: 0, r: 0 }; this.ax = 0; this.items = this.course(); this.bests = {}; this.setWho(WHO); this.reset(); }
  // 달리는 사람 바꾸기: 규칙과 최고 기록이 함께 바뀐다. 달리는 중에는 부르지 않는다
  setWho(id) { const w = this.who = whoOf(id), c = this.c = CAST[w].stat; this.speed = [0, WALK, c.n / 2, c.n, c.n * FAST, 0, 0]; this.air = [0, c.wr, 0, -c.dn, -c.df, 0, 0]; this.top = c.top; this.tops = Math.ceil((c.top - FAST) / BOOST - 1e-6); this.best = this.bestOf(w); return w; }
  // 그 사람의 최고 기록 { t, tr, who } 또는 null
  bestOf(id) { id = whoOf(id); if (this.bests[id] === undefined) { let b = null; try { b = JSON.parse(localStorage.getItem(KEY + id)); } catch { } this.bests[id] = b && b.t > 0 ? b : null; } return this.bests[id]; }
  // 돌, 쓰러진 나뭇가지, 감귤 놓기. 늘 같은 자리라서 연습할수록 빨라진다
  course() {
    const { F } = this, r = rng(77 + ST.id * 13), o = []; let s = 46, last = '';
    while (s < F.L - 34) {
      const w = F.path(s).w, kinds = s < 90 ? ['one', 'fruit'] : ['one', 'one', 'two', 'log', 'fruit', 'fruit']; let k = kinds[r() * kinds.length | 0]; if (k === last && k !== 'one') k = 'one'; last = k; const side = r() < .5 ? -1 : 1;
      if (k === 'one') { const d = side * w * (.15 + .45 * r()); o.push({ t: 'stone', s, d, r: .20 + .07 * r(), h: .30, v: r() * 3 | 0, a: r() * 6.3 }); if (r() < .6) for (let i = 0; i < 3; i++) o.push({ t: 'fruit', s: s - 2.4 + i * 2.4, d: -side * w * .5, y: .85 }); }
      if (k === 'two') { o.push({ t: 'stone', s, d: side * w * .62, r: .23, h: .30, v: r() * 3 | 0, a: r() * 6.3 }, { t: 'stone', s: s + 5.5, d: -side * w * .55, r: .22, h: .30, v: r() * 3 | 0, a: r() * 6.3 }); }
      if (k === 'log') { o.push({ t: 'log', s, d: 0, r: .14, h: .30, w: w + .7, v: r() * 2 | 0, a: (r() - .5) * .3 }); for (let i = 0; i < 3; i++) o.push({ t: 'fruit', s: s - 1.5 + i * 1.5, d: 0, y: 1.05 + (i === 1 ? .38 : 0) }); }
      if (k === 'fruit') for (let i = 0; i < 5; i++) o.push({ t: 'fruit', s: s + i * 2.2, d: side * w * .55 * Math.cos(i / 4 * Math.PI), y: .85 });
      s += (k === 'fruit' ? 24 : 17) + 9 * r();
    }
    return o.sort((a, b) => a.s - b.s);
  }
  reset() { Object.assign(this, { mode: 'title', s: 0, d: 0, v: 0, ld: 0, y: 0, t: 0, breath: 100, gear: 0, rest: 0, tap: 0, boost: 0, pre: 0, rests: 0, reeled: -1, stop: 0, shove: -1, spent: 0, free: 0, bumps: 0, kick: null, tired: false, jt: -1, stum: 0, safe: 0, hurt: 0, want: 0, fruit: 0, hits: 0, km: 0, at: 0, endT: 0, count: 0, trace: [], turn: 0, grade: 0, dist: 0 }); this.items.forEach(i => { i.got = 0; i.hit = 0; }); this.people?.reset(); this.sync(0); }
  emit(n, ...a) { this.on[n]?.(...a); }
  ready() { this.reset(); this.mode = 'count'; this.count = 3.2; }
  shift(g) { if (g === this.gear) return; const from = this.gear; this.gear = g; this.emit('gear', g, from); }
  // ↑ 를 한 번 누를 때마다 한 단계씩 빨라진다. 패스트에서는 계속 눌러야 유지된다. 출발 신호 전에 누른 것은 신호와 함께 쓴다
  up() { if (this.mode === 'count') { this.pre = 1; return; } if (this.mode !== 'run' || this.gear > 4) return; if (this.gear < 4) { this.boost = 0; this.shift(this.gear + 1); } else if (this.boost < this.tops) { this.boost++; this.emit('boost', this.boost); } if (this.gear === 4) this.tap = TAP; }
  // ↓ 를 누르면 한 단계 느려진다. 걷기보다 아래로는 내려가지 않는다
  down() { if (this.mode === 'count') { this.pre = 0; return; } if (this.mode === 'run' && this.gear > 1 && this.gear < 5) this.shift(this.gear - 1); }
  get times() { return Math.min(this.top, FAST + BOOST * this.boost); }
  // 조금 일찍 누른 점프도 기억했다가 땅에 닿는 순간 뛴다
  jump() { if (this.mode !== 'run' || this.gear === 0 || this.gear > 4) return; if (this.breath <= 0 && this.gear > 2) { this.want = 0; return; } if (this.jt >= 0 || this.stum > .3) { this.want = .22; return; } { this.want = 0; this.stum = 0; this.jt = 0; this.breath = Math.max(0, this.breath - this.c.jc); this.emit('jump'); } }
  step(dt) {
    const { F, c } = this; if (this.mode === 'pause' || this.mode === 'title') { this.sync(dt); return; }
    if (this.mode === 'count') { const a = Math.ceil(this.count - .2); this.count -= dt; const b = Math.ceil(this.count - .2); if (b !== a) this.emit('count', b); if (this.count <= .2) { this.mode = 'run'; this.emit('go'); if (this.pre) this.up(); } this.sync(dt); return; }
    const p = F.path(this.s, this.p || {}), run = this.mode === 'run', off = Math.abs(this.d) - p.w - .05;
    this.grade = lerp(this.grade, (F.path(this.s + 3).y - F.path(this.s - 3).y) / 6, 1 - Math.exp(-dt * 3));
    if (run) this.t += dt;
    if (run) {
      if (this.gear === 4 && (this.tap -= dt) <= 0) this.shift(3); // 연타가 끊기면 노멀로
      if (this.gear === 5) { const u = Math.min(dt, this.rest); this.rest -= u; this.breath += REST_GAIN / REST * u; if (this.rest <= 1e-6) { this.rest = 0; this.shift(0); } }
      else if (this.gear === 6) { const u = Math.min(dt, this.stop); this.stop -= u; this.breath += REST_GAIN / REST * u; if (this.stop <= 1e-6) { this.stop = 0; this.shift(1); } }
      else this.breath += this.air[this.gear] * dt;
      this.breath = clamp(this.breath, 0, 100);
      if ((this.gear > 2 && this.breath <= 0 || this.spent && this.gear > 0) && this.gear < 5 && this.jt < 0 && this.stum <= 0) { this.spent = 0; this.boost = 0; this.rest = REST; this.rests++; this.want = 0; this.shift(5); }
      this.tired = this.gear > 2 && this.breath < 20;
    }
    let goal = run ? (this.gear === 4 ? c.n * this.times : this.speed[this.gear]) : Math.max(0, Math.min(3.4, this.endV) - this.endT * 1.25); goal *= 1 - clamp(this.grade, -.1, .3) * 1.5; if (off > 0) goal *= lerp(.86, .62, clamp(off / .8, 0, 1)); if (this.stum > 0) goal *= c.hg; this.off = off;
    this.v += clamp(goal - this.v, -(this.gear === 5 ? 6 : 9) * dt, (this.v < 3 ? 6 : this.gear === 4 ? 5 : 3.2) * dt); if (run && goal === 0 && this.v < .02 || this.gear === 6) this.v = 0;
    const ax = run ? clamp(this.k.r - this.k.l + this.ax, -1, 1) : 0, air = this.jt >= 0; this.ld = lerp(this.ld, ax * (1.5 + this.v * .30) * clamp(this.v / 3, 0, 1), 1 - Math.exp(-dt * (air ? 2.5 : 9))); if (!run) this.ld = -this.d * .8;
    this.d += this.ld * dt; const lim = p.w + (ST.id ? .15 : .95); /* 새 코스는 길 바로 옆에 방호벽, 가로등, 울타리가 있다 */ if (Math.abs(this.d) > lim) { this.d = clamp(this.d, -lim, lim); this.ld *= .3; } if (off > 0 && !ax && this.v > .5) this.d -= Math.sign(this.d) * dt * .7;
    const ds = this.v * dt; this.s += ds; this.dist += ds;
    if (this.reeled >= 0) this.reel(dt, lim); if (this.shove >= 0 && (this.shove += dt) > .6) this.shove = -1;
    if (this.jt >= 0) { this.jt += dt / c.jt; if (this.jt >= 1) { this.jt = -1; this.y = 0; this.emit('land'); if (run && this.want > 0) this.jump(); } else this.y = 4 * c.jh * this.jt * (1 - this.jt); }
    this.want = Math.max(0, this.want - dt); if (this.stum > 0) this.stum -= dt; if (this.safe > 0) this.safe -= dt; this.hurt = Math.max(0, this.hurt - dt * 1.3);
    if (run) {
      while (this.at < this.items.length && this.items[this.at].s < this.s - 3) this.at++;
      for (let i = this.at; i < this.items.length; i++) { const o = this.items[i], e = o.s - this.s; if (e > 2) break;
        if (o.t === 'fruit') { if (!o.got && Math.abs(e) < .55 && Math.abs(o.d - this.d) < .62 && o.y - this.y - .95 < .85 && o.y - this.y - .95 > -1 /* 높이 뛰어도 발밑의 감귤은 먹는다 */) { o.got = 1; this.fruit++; this.breath = Math.min(100, this.breath + c.f); this.emit('fruit', o); } }
        else if (!o.hit && this.safe <= 0 && Math.abs(e) < o.r + .10 && (o.t === 'log' || Math.abs(o.d - this.d) < o.r + .16) && this.y < o.h * .65) { o.hit = 1; this.hits++; this.safe = 1.7; if (c.ht) { this.stum = c.ht; this.hurt = 1; this.v *= c.hv; this.breath = Math.max(0, this.breath - c.hb); this.jt = -1; this.y = 0; } else this.hurt = .3; this.emit('hit', o); } }
      if (this.people) this.crowd(dt, lim);
      const km = Math.floor(this.s / 200); if (km > this.km && this.s < F.L - 5) { this.km = km; this.emit('mark', km * 200); }
      while (this.trace.length / 2 <= this.t * 5) this.trace.push(+this.s.toFixed(1), +this.d.toFixed(2)); // 0.2초마다 한 점
      if (this.s >= F.L) this.finish();
    } else { this.endT += dt; this.people?.step(dt, this); }
    this.sync(dt);
  }
  // 길 위의 사람들과 함께 한 걸음. 닿으면 부딪힌다. 점프로는 넘을 수 없다
  crowd(dt, lim) {
    const P = this.people; P.step(dt, this); const plow = !this.c.bs; if (this.free > 0) this.free -= dt; const c = plow ? this.plow(P) : P.touch(this); if (P.near) { const n = P.near; P.near = null; if (this.free <= 0) this.emit('pass', n); } /* 스쳐 지나는 바람 소리 */
    if (this.v < .25) this.free = Math.max(this.free, .8); /* 쉬는 동안 옆에 와 있던 사람과, 다시 걷기 시작하자마자 부딪히지 않게 */
    if (!c || this.free > 0 || this.v < .25 /* 서 있는 나는 저쪽에서 피해 간다 */ || this.s >= this.F.L) return; const k = P.knock(c, this, lim), hard = this.v; this.hits++; this.bumps++; this.reeled = 0; this.free = SAFE + STOP; this.safe = Math.max(this.safe, 1.7); this.kick = { d: k.d, back: k.back, u: 0, y: this.y }; this.bside = k.side; this.v = 0; this.ld = 0; this.jt = -1; this.stum = 0; this.want = 0; this.boost = 0; this.tap = 0; this.hurt = Math.max(this.hurt, .45);
    if (this.gear !== 5) { this.stop = this.c.bs; this.shift(6); } /* 숨을 다 써서 쉬려던 참이면 5초 쉬기가 그대로 이어진다 */ this.emit('bump', c, hard);
  }
  // 현무: 멈추지도 느려지지도 않고 어깨로 밀고 지나간다. 한 사람마다 한 번씩 숨만 준다
  plow(P) {
    if (this.v < .25 || this.gear > 4 || this.s >= this.F.L) { P.brush(this); return; }
    for (const c of P.brush(this)) { const k = P.shove(c, this); this.hits++; this.bumps++; this.bside = k; this.shove = 0; this.breath = Math.max(0, this.breath - this.c.bb); if (this.breath <= 0) this.spent = 1; this.hurt = Math.max(this.hurt, .2); this.emit('shove', c, this.v); }
  }
  // 휘청: 한 걸음 물러나며 비켜선다. 뛰던 중이면 땅으로 내려온다
  reel(dt, lim) { const k = this.kick; this.reeled += dt; const u = Math.min(1, this.reeled / REEL), e = u * (2 - u), g = e - k.u; k.u = e; this.d = clamp(this.d + k.d * g, -lim, lim); this.s = Math.max(0, this.s - k.back * g); this.y = k.y * (1 - u * u); if (u >= 1) { this.y = 0; this.reeled = -1; } }
  finish() { this.mode = 'end'; this.endV = this.v; this.endT = 0; const old = this.best?.t; this.last = { t: this.t, fruit: this.fruit, hits: this.hits, bumps: this.bumps, best: old == null || this.t < old, old }; if (this.last.best) { this.best = this.bests[this.who] = { t: this.t, tr: Array.from(this.trace), who: this.who }; try { localStorage.setItem(KEY + this.who, JSON.stringify(this.best)); } catch { } } this.emit('finish', this.last); }
  // 지난 최고 기록의 나: 같은 시각에 어디에 있었는지
  ghost() { const b = this.best; if (!b?.tr || this.mode === 'title') return null; const q = this.t * 5, i = q | 0; if (i * 2 + 3 >= b.tr.length) return null; const f = q - i, g = k => lerp(b.tr[i * 2 + k], b.tr[i * 2 + 2 + k], f); return { s: g(0), d: g(1), v: (b.tr[i * 2 + 2] - b.tr[i * 2]) * 5 }; }
  at3(s, d, y = 0) { const p = this.F.path(s), x = p.x - p.tz * d, z = p.z + p.tx * d; return { x, y: this.F.height(x, z) + y, z, yaw: Math.atan2(p.tx, p.tz) }; }
  sync() { const q = this.at3(this.s, this.d, this.y); this.pos = q; q.yaw -= Math.atan2(this.ld, Math.max(this.v, 2)) * .8; this.state = this.mode === 'title' || this.mode === 'count' || this.gear === 0 && this.mode !== 'end' && this.v < .3 ? 'idle' : this.gear > 4 && this.reeled >= 0 && this.reeled < REEL && this.mode !== 'end' ? 'bump' : this.gear > 4 && this.mode !== 'end' ? (this.v > .8 ? 'run' : 'finish') : this.mode === 'end' ? (this.v > .8 ? 'run' : 'finish') : this.stum > 0 ? 'stumble' : this.jt >= 0 ? 'jump' : 'run'; }
}
export const fmt = t => { t = Math.floor(t * 10 + 1e-6) / 10; const m = t / 60 | 0, s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };
export const pace = v => { if (v < .5) return "-'--\""; const t = Math.round(1000 / v), m = t / 60 | 0; return m + "'" + String(t % 60).padStart(2, '0') + '"'; };

// 시험용 자동 달리기(?auto=1): 돌을 피하고 나무는 뛰어넘고 사람을 비켜 간다. 숨이 모자라면 걷는다
export function autopilot(R) {
  const w = R.F.path(R.s).w; let goal = 0, jump = false; for (let i = R.at; i < R.items.length; i++) { const o = R.items[i], e = o.s - R.s; if (e < .2) continue; if (e > 9) break; if (o.t === 'log' && e < R.v * .30) jump = true; if (o.t === 'stone' && Math.abs(o.d - R.d) < .75) { goal = o.d > 0 ? o.d - 1.0 : o.d + 1.0; break; } if (o.t === 'fruit' && !o.got && e < 6 && goal === 0) goal = o.d; }
  goal = clamp(goal, -w + .2, w - .2); if (R.people) goal = dodge(R, goal, w); R.ax = clamp((goal - R.d) * 2.2, -1, 1); R.low = R.breath < 15 || R.low && R.breath < 85; if ((R.bt = (R.bt || 0) + 1) % 15 === 0) R.low ? R.down() : R.up(); if (jump) R.jump();
}
// 사람 피하기: 2.6초 앞까지 0.1초마다 모두가 어디 있을지 그려 보고, 닿지 않게 옮겨 갈 수 있는 길 가운데 가려던 곳에 가장 가까운 길로
export function dodge(R, goal, w) {
  const P = [], N = 26, C = .1, T = .1, v = Math.max(R.v, .8), step = Math.max(1, Math.floor((1.5 + v * .30) * clamp(v / 3, 0, 1) * .7 * T / C + .3)), m = Math.floor((w + .1) / C), M = m * 2 + 1;   for (const u of R.people.units) { if (!u.on) continue; const e = u.s - R.s, c = u.v * u.dir - v; if (e > -1.5 && e + c * N * T < 1.5 || Math.abs(e) < 2) { P.push([e, c, u.d, u.hw + .20, u.hl + .30]); } } for (let i = R.at; i < R.items.length; i++) { const o = R.items[i], e = o.s - R.s; if (e > v * N * T + 1) break; if (o.t === 'stone' && e > -.6) P.push([e, -v, o.d, o.r + .16, o.r + .15]); } if (!P.length) return goal;
  let V = new Float32Array(M); for (let i = 0; i < M; i++) V[i] = Math.abs((i - m) * C - goal) * .5; const B = []; for (let n = N; n >= 0; n--) { const X = new Float32Array(M), b = new Int8Array(M); for (let i = 0; i < M; i++) { const d = (i - m) * C; let p = Math.abs(d - goal) * .02; for (const [e, c, q, r, l] of P) { const a = Math.max(0, Math.abs(e + c * n * T) - l - Math.abs(c) * T * .5) / Math.max(.8, Math.abs(c)); if (a > 1) continue; const k = Math.abs(d - q) - r; if (k < .3) p += (k < .05 ? 60 : 8 * (.3 - k)) * (a < .06 ? 1 : .03 * (1 - a)); } /* 닿기 1초 전부터 조금씩 꺼린다: 미리 비킨다 */ let g = 1e9; for (let j = -step; j <= step; j++) { const x = i + j; if (x < 0 || x >= M) continue; const y = V[x] + Math.abs(j) * .03; if (y < g) { g = y; b[i] = j; } } X[i] = p + g; } V = X; B.unshift(b); }
  let i = clamp(Math.round(R.d / C) + m, 0, M - 1); for (let n = 0; n < 4; n++) i += B[n][i]; return (i - m) * C;
}
