// 소리: 녹음 파일 없이 그 자리에서 만든다. 파도, 바람, 발소리, 숨, 새, 감귤
import { ST } from './stages.js';
import { U, clamp, lerp } from './core.js';
import { noise } from './unpack.js';
export class Sound {
  constructor(F, N) { this.F = F; this.N = N; /* 미리 만들어 둔 잡음(js/unpack.js 의 noise) */ this.on = true; this.voice = { f: 1, r: 1 }; /* 숨소리 높이와 빠르기(js/cast.js) */ this.ph = 0; this.birdT = 4; }
  // 브라우저는 손을 댄 뒤에만 소리를 허락한다
  start() {
    if (this.x) { this.x.resume?.(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; const x = this.x = new X(), Z = this.N || noise(), mk = a => { const b = x.createBuffer(2, a[0].length, 48000); a.forEach((d, c) => b.copyToChannel(d, c)); return b; }; this.N = null; this.white = mk(Z.white); this.pink = mk(Z.pink);
    this.out = x.createGain(); this.out.gain.value = 0; const cp = x.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 4; this.out.connect(cp).connect(x.destination); this.mute(!this.on);
    // 짧은 울림(열린 바닷가라 아주 옅게)
    const ir = mk(Z.ir); this.rv = x.createConvolver(); this.rv.buffer = ir; const rg = x.createGain(); rg.gain.value = .5; this.rv.connect(rg).connect(this.out);
    const loop = (b, type, f, q, off = 0) => { const s = x.createBufferSource(), l = x.createBiquadFilter(), g = x.createGain(), p = x.createStereoPanner(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l).connect(g).connect(p).connect(this.out); s.start(0, off); return { l, g, p, s }; };
    this.sea = [loop(this.pink, 'lowpass', 420, .4), loop(this.pink, 'bandpass', 900, .35, 1.3), loop(this.white, 'highpass', 2600, .3, 2.1)]; this.wind = [loop(this.pink, 'bandpass', 320, .7, .7), loop(this.pink, 'bandpass', 760, 1.6, 2.6)]; this.rush = loop(this.white, 'bandpass', 1500, .5, 1.9); this.breathN = loop(this.white, 'bandpass', 1300, 1.1, .4); this.breathN.p.pan.value = 0;
  }
  mute(m) { this.on = !m; if (this.x) this.out.gain.setTargetAtTime(m ? 0 : .85, this.x.currentTime, .15); }
  set(p, v, t = .12) { p.setTargetAtTime(v, this.x.currentTime, t); }
  // 짧은 잡음 한 번: 발소리, 부딪힘
  puff(o) { const { x } = this, t = x.currentTime + (o.d || 0), s = x.createBufferSource(), l = x.createBiquadFilter(), g = x.createGain(), p = x.createStereoPanner(); s.buffer = o.b || this.white; s.playbackRate.value = o.r || 1; l.type = o.t || 'bandpass'; l.frequency.setValueAtTime(o.f, t); if (o.f2) l.frequency.exponentialRampToValueAtTime(o.f2, t + o.l); l.Q.value = o.q ?? .8; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v, t + (o.a || .003)); g.gain.exponentialRampToValueAtTime(1e-4, t + o.l); p.pan.value = o.p || 0; s.connect(l).connect(g).connect(p).connect(this.out); if (o.w) { const w = x.createGain(); w.gain.value = o.w; p.connect(w).connect(this.rv); } s.start(t, Math.random() * 3); s.stop(t + o.l + .02); }
  note(f, o = {}) { const { x } = this, t = x.currentTime + (o.d || 0), l = o.l || .5, s = x.createOscillator(), g = x.createGain(), p = x.createStereoPanner(); s.type = o.t || 'sine'; s.frequency.setValueAtTime(f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(o.f2, t + (o.g || l)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v || .1, t + (o.a || .006)); g.gain.exponentialRampToValueAtTime(1e-4, t + l); p.pan.value = o.p || 0; s.connect(g).connect(p).connect(this.out); const w = x.createGain(); w.gain.value = o.w ?? .35; p.connect(w).connect(this.rv); s.start(t); s.stop(t + l + .03); }
  // 발소리: 다져진 흙길. 물가 쪽은 자갈이 섞여 더 사각거린다
  step(foot, x, y, z, v = 4.8) { if (!this.x || !this.on) return; const s = this.F.nearest(x, z, this.s).s, b = .55 + .3 * this.F.beach(s), k = clamp(v / 6, .5, 1.25), p = foot ? .13 : -.13, r = .92 + Math.random() * .16; this.puff({ f: 115 * r, f2: 60, l: .09, v: .34 * k * (1 - b * .45), q: 1.1, p, t: 'lowpass', b: this.pink, r: 1.5 }); this.puff({ f: 1500 * r, l: .045, v: .085 * k * (1 - b), q: .8, p }); this.puff({ f: 2500 * r, f2: 1500, l: .04, v: .035 * k * (1 - b), q: 1.2, p, d: .055 }); if (b > .02) { this.puff({ f: 2900 * r, f2: 1400, l: .12, v: .13 * k * b, q: .5, p, a: .012 }); this.puff({ f: 4200 * r, l: .07, v: .05 * k * b, q: .7, p, d: .07, a: .02 }); } }
  jump() { if (this.x) { this.puff({ f: 500, f2: 1400, l: .22, v: .07, q: .7, a: .05 }); } }
  land() { if (this.x) { this.puff({ f: 160, f2: 60, l: .15, v: .5, q: .9, t: 'lowpass', b: this.pink, r: 1.4 }); this.puff({ f: 1900, l: .08, v: .12 }); } }
  fruit(n = 0) { if (!this.x) return; const m = [523.25, 587.33, 659.25, 783.99, 880][n % 5]; this.note(m * 2, { v: .055, l: .45 }); this.note(m * 3, { v: .022, l: .3, d: .05 }); this.note(m * 4, { v: .010, l: .22, d: .05 }); }
  hit() { if (this.x) { this.puff({ f: 240, f2: 70, l: .22, v: .8, q: .8, t: 'lowpass', b: this.pink, r: 1.3 }); for (let i = 0; i < 4; i++) this.puff({ f: 1500 + Math.random() * 1800, l: .05, v: .10, d: .05 + i * .06 + Math.random() * .03, p: Math.random() - .5 }); } }
  // 사람과 부딪힘: 옷과 옷이 툭, 내 숨이 훅, 상대의 짧은 놀란 소리. p = 상대가 있는 쪽(-1~1, 바다 쪽 +), who = 몸 이름
  bump(p, who, k = 1) {
    if (!this.x) return; p = clamp(p, -1, 1) * .55 * (ST.mir ? -1 : 1); this.puff({ f: 190, f2: 62, l: .17, v: .62 * k, q: .8, t: 'lowpass', b: this.pink, r: 1.2, p: p * .5 }); this.puff({ f: 700, f2: 380, l: .10, v: .11 * k, q: .6, d: .008, p: p * .7 }); this.puff({ f: 2300, l: .09, v: .030, q: .5, d: .02, a: .02, p });
    const f = this.voice.f; this.puff({ f: 1250 * f, f2: 620 * f, l: .26, v: .13, q: 1.3, d: .05, a: .03 }); this.puff({ f: 2500 * f, f2: 1500 * f, l: .16, v: .025, q: 1, d: .05, a: .03 }); this.oh(who, p);
  }
  // 말이 아닌 짧은 "어" 소리: 목청(톱니파)을 입 모양 셋으로 거른다
  oh(who, p) {
    const { x } = this, girl = who === 'girl', wom = girl || /woman|crew_c|duo_b|friend|grandma/.test(who), f0 = girl ? 370 : who === 'grandma' ? 214 : wom ? 245 : who === 'grandpa' ? 122 : 138, k = girl ? 1.28 : wom ? 1.14 : 1, t = x.currentTime + .09, l = girl ? .20 : .24, s = x.createOscillator(), g = x.createGain(), q = x.createStereoPanner(), w = x.createGain(), r = .96 + Math.random() * .08; s.type = 'sawtooth'; s.frequency.setValueAtTime(f0 * r, t); s.frequency.linearRampToValueAtTime(f0 * r * 1.32, t + .06); s.frequency.exponentialRampToValueAtTime(f0 * r * .86, t + l);
    for (const [f, v, b] of [[620, 1, 6], [1050, .55, 8], [2650, .12, 9]]) { const e = x.createBiquadFilter(), a = x.createGain(); e.type = 'bandpass'; e.frequency.value = f * k; e.Q.value = b; a.gain.value = v; s.connect(e).connect(a).connect(g); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.17, t + .025); g.gain.setValueAtTime(.17, t + .07); g.gain.exponentialRampToValueAtTime(1e-4, t + l); q.pan.value = p; w.gain.value = .3; g.connect(q).connect(this.out); q.connect(w).connect(this.rv); s.start(t); s.stop(t + l + .03); this.puff({ f: 1500 * k, l: .12, v: .02, q: .8, d: .09, a: .03, p });
  }
  // 닿을 듯 스쳐 지나갈 때의 옅은 바람
  whoosh(p, v) { if (!this.x || !this.on || this.x.currentTime - (this.wh || -9) < .22) return; this.wh = this.x.currentTime; this.puff({ f: 420, f2: 900, l: .26, v: .030 * clamp((v - 1.5) / 5, 0, 1), q: .6, a: .09, p: clamp(p, -1, 1) * .6 * (ST.mir ? -1 : 1), b: this.pink }); }
  count(n) { if (this.x) this.note(n > 0 ? 620 : 930, { v: n > 0 ? .11 : .15, l: n > 0 ? .16 : .5, t: 'triangle', w: .5 }); }
  mark() { if (this.x) [659.25, 987.77].forEach((f, i) => this.note(f, { v: .06, l: .7, d: i * .1 })); }
  finish(best) { if (this.x) (best ? [392, 523.25, 659.25, 783.99, 1046.5] : [392, 493.88, 587.33, 783.99]).forEach((f, i) => { this.note(f, { v: .085, l: 2.2, d: i * .13, t: 'triangle' }); this.note(f * 2, { v: .02, l: 1.4, d: i * .13 }); }); }
  gull(p) { const k = .85 + Math.random() * .3, n = 2 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) { const d = i * .34 + Math.random() * .05; this.note(1250 * k, { f2: 820 * k, g: .24, l: .27, v: .012, d, p, a: .03, t: 'sawtooth', w: 1.4 }); } }
  // 뭍 쪽 작은 새: 짧게 두세 번 지저귄다
  chirp(p) { const f = 3300 + Math.random() * 1500, n = 2 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) this.note(f * (1 + (i % 2) * .12), { f2: f * .82, l: .075, v: .010, d: i * .115, p, a: .008, w: 1 }); }
  update(dt, o) {
    if (!this.x || !this.on) return; const { F } = this, t = this.x.currentTime; this.s = o.s; const near = clamp(1 - (-(F.mask(F.B, 1, o.x + 14, o.z) * 128 - 32)) / 40, .15, 1), side = clamp(Math.cos(o.yaw - Math.PI / 2) * .75, -.8, .8) * (ST.mir ? -1 : 1); // 바다가 있는 쪽 귀에 더 크게
    const a = Math.pow(.5 + .5 * Math.sin(t * .62), 2.2), b = Math.pow(.5 + .5 * Math.sin(t * .47 + 2.1), 3), c = Math.pow(.5 + .5 * Math.sin(t * .81 + 4), 4); this.set(this.sea[0].g.gain, near * (.20 + .22 * a + .12 * b), .3); this.set(this.sea[1].g.gain, near * (.035 + .16 * b + .10 * c), .3); this.set(this.sea[2].g.gain, near * (.004 + .040 * b * b + .022 * c), .4); this.sea.forEach((q, i) => this.set(q.p.pan, side * (.55 + i * .2), .3)); this.set(this.sea[1].l.frequency, 700 + 700 * b, .4);
    const w = U.uWind.value.z, g = .5 + .5 * Math.sin(t * .31) * Math.sin(t * .83 + 1); this.set(this.wind[0].g.gain, .05 * w * (.5 + g), .5); this.set(this.wind[1].g.gain, .016 * w * g * g, .5); this.set(this.wind[1].l.frequency, 620 + 380 * g, .6); this.set(this.rush.g.gain, .012 * clamp((o.v - 3) / 4, 0, 1.7), .2);
    // 숨소리: 지칠수록 빠르고 크게
    const tired = clamp(1 - o.breath / 70, 0, 1), e = o.rest ? 1.5 : o.run ? .10 + .9 * tired : o.after ? clamp(1 - o.after / 9, 0, 1) * .9 : 0; this.ph += dt * this.voice.r * (o.run ? lerp(1.25, 1.75, tired) : 1.05); const h = this.ph % 1, ins = h < .42, env = ins ? Math.sin(h / .42 * Math.PI) : Math.sin((h - .42) / .58 * Math.PI); this.set(this.breathN.g.gain, e * .055 * Math.pow(Math.max(env, 0), 1.5) * (ins ? .6 : 1), .03); this.set(this.breathN.l.frequency, (ins ? 1750 : 1050) * this.voice.f, .05);
    this.birdT -= dt; if (this.birdT < 0) { this.birdT = 5 + Math.random() * 9; Math.random() < .45 ? this.gull(side * .8) : this.chirp(-side * .8 + (Math.random() - .5) * .4); }
  }
}
