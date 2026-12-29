// 화질 조절: 알맞은 배율에서 시작해, 밀리면 바로 조금 낮추고 넉넉하면 천천히 올린다. 한 번 안 되던 배율은 오래 다시 시도하지 않아 오락가락하지 않는다.
// 저전력 모드처럼 기기가 스스로 초당 30장으로 묶은 때는 줄여도 빨라지지 않으니 바로 선명하게 되돌린다
export class Crisp {
  // top, low: 가장 선명한 배율과 더 내리지 않는 배율 / pr: 시작 배율 / set(배율) / thin(): 풀을 줄이고 되돌리는 함수를 준다(줄일 것이 없으면 0)
  constructor(o) { Object.assign(this, o); this.pr = o.pr ?? o.top; this.roof = o.top; this.a = []; this.skip = 20; this.no = {}; this.good = this.bad = this.hold = this.n = 0; this.rest = 240; this.wait = this.again = 40; this.base = null; }
  put(p) { this.pr = p; this.set(p); this.a = []; this.skip = 10; this.good = 0; }
  // 화면 크기나 방향이 바뀌면 처음부터 다시 찾는다
  limit(top, low, pr = top) { const k = this.pr / this.top; this.top = this.roof = top; this.low = low; this.try = this.base = null; this.hold = this.n = 0; this.rest = 240; this.put(Math.max(low, Math.min(k >= .999 ? top : pr, top))); }
  tick(ms) {
    if (ms > 250 || ms <= 0) return; if (this.skip > 0) { this.skip--; return; } this.a.push(ms); if (this.a.length < 45) return;
    const avg = this.a.reduce((x, y) => x + y) / 45, m = this.a.sort((x, y) => x - y)[22], jit = this.a.filter(x => x > 25 && x > m * 1.4).length, t = this.try; this.a = []; this.ms = m; this.n++; this.try = null;
    if (this.hold > 0) { if (--this.hold === 0) this.roof = Math.min(this.top, this.roof * 1.05); }
    // 방금 올린 배율이 버거우면 곧바로 되돌리고, 다음 시도까지 쉬는 시간을 두 배씩 늘린다
    if (t && (m > Math.max(19.5, t.m * 1.12) || jit > 2)) { this.cap(t.pr); this.put(t.pr); return; } if (t) this.put(Math.min(this.roof, t.pr * 1.05));
    if (m > 24) return this.slow(m, avg); if (this.base) { this.base = null; this.cap(this.pr * 1.12); } this.wait = this.again;
    // 보통은 빠른데 자주 한 장씩 밀리면(덜컥거림) 조금만 덜 선명하게 해서 고르게 만든다. 처음 얼마 동안과 심하게 밀릴 때는 한 번 만에, 그 뒤에는 두 번 이어질 때만
    if (m < 20 && jit > 2) { this.good = 0; const floor = Math.max(this.low, this.top * .5); if ((++this.bad > 1 || this.n < 16 || jit > 7) && this.pr > floor + .01) { this.bad = 0; const p = Math.max(floor, this.pr * (jit > 7 ? .90 : .95)); this.cap(p); this.put(p); } return; } this.bad = 0;
    // 올릴 배율보다 한 단 더 높은 데서 견뎌야 올린다: 첫 화면보다 달리는 화면이 조금 더 무겁기 때문이다
    if (m < 18 && jit < 2 && this.pr < this.roof - .01) { if (++this.good >= 2) { this.try = { m, pr: this.pr }; this.put(this.pr * 1.10); } } else this.good = 0;
  }
  cap(p) { this.roof = Math.min(this.top, p); this.hold = this.rest; this.rest = Math.min(this.rest * 2, 2000); }
  // 초당 40장이 안 될 때: 조금씩 줄여 본다. 끝까지 줄여도 그대로면 그래픽 탓이 아니므로 되돌리고, 풀을 줄여 본다
  slow(m, avg) {
    this.good = 0; const b = this.base ??= { avg, pr: this.pr };
    if (!this.no.pr) { if (this.pr > this.low + .01) return this.put(Math.max(this.low, this.again > 40 ? this.low : this.pr * (m > 45 ? .65 : .8))); this.no.pr = 1; if (avg > b.avg * .9) return this.put(b.pr); }
    if (this.thinned) { if (avg > this.thinned.avg * .93) this.thinned.undo(); this.thinned = null; this.no.thin = 1; this.skip = 10; return; }
    if (!this.no.thin) { const undo = this.thin(); if (undo) { this.thinned = { avg, undo }; this.skip = 10; return; } this.no.thin = 1; }
    if (--this.wait < 0) { this.no = { thin: this.no.thin }; this.base = null; this.wait = this.again *= 3; }
  }
}
