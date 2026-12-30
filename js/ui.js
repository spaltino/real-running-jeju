// 화면 글자와 단추
import { titleOf, howOf } from './front.js';
import { ST, STAGES } from './stages.js';
import { fmt, pace } from './game.js';
import { VIEWS } from './chase.js';
import { CAST, BARS } from './cast.js';
const IDS = Object.keys(CAST);
const $ = (h, c) => { const e = document.createElement('div'); e.innerHTML = h.trim(); const r = e.firstElementChild; if (c) c.appendChild(r); return r; };
export const PLACES = ST.places;
// 단계 이름과 안내. u, d = 빨라지는 키와 느려지는 키(휴대폰은 버튼) 이름
export const GEARS = [
  ['준비(ready)', (u, d, t) => `${t ? '[빠르게] 버튼을' : '↑ 또는 Shift를'} 한 번 누르면 걷기 시작해요`], ['걷기(walking)', u => `천천히 걸으며 숨을 빠르게 채워요. ${u} 누르면 슬로우 러닝`], ['슬로우 러닝(slow running)', (u, d) => `숨이 그대로 유지돼요. ${u} 누르면 노멀 러닝, ${d} 누르면 걷기`],
  ['노멀 러닝(normal running)', (u, d) => `숨이 조금씩 줄어요. ${u} 누르면 패스트 러닝, ${d} 누르면 슬로우 러닝`], ['패스트 러닝(fast running)', () => ''], ['숨 고르기(catching breath)', () => '숨을 다 썼어요. 무릎을 짚고 숨을 골라요'], ['부딪혔어요', () => '잠깐 숨을 고르고 걷기부터 다시 가요']];
export class UI {
  constructor(root, touch) {
    this.root = root; this.touch = touch; this.on = {}; root.dataset.touch = touch ? 1 : 0;
    this.load = $(`<section class="load"><h1>LET’S Running! JEJU</h1><i><b></b></i><p>${ST.load}</p><small></small></section>`, root);
    this.title = titleOf(root); this.sel = ST.id;
    // 러너 고르기: 그림은 겹쳐 두고 고른 사람만 보인다
    this.pick = $(`<section class="pick" hidden><div class="ps">${IDS.map(i => `<figure data-i="${i}"><i></i><img alt="${CAST[i].name}" draggable="false"></figure>`).join('')}</div>
      <button class="ar pv" data-a="prev" aria-label="이전 러너"></button><button class="ar nx" data-a="next" aria-label="다음 러너"></button>
      <div class="in"><div class="tb">${IDS.map(i => `<button data-a="who" data-i="${i}" style="--tint:${CAST[i].tint}">${CAST[i].name}</button>`).join('')}</div>
      <div class="tx" aria-live="polite"><p class="ty"></p><h2></h2><p class="io"></p><dl class="bs">${BARS.map(b => `<dt>${b}</dt><dd><i></i></dd>`).join('')}</dl><ul><li class="pl"><b>강점</b><span></span></li><li class="mi"><b>약점</b><span></span></li></ul><p class="pb"></p></div>
      <nav><button class="go" data-a="run"></button><button class="sub" data-a="home">첫 화면</button></nav></div></section>`, root);
    this.how = howOf(root);
    this.hud = $(`<section class="hud" hidden><div class="tm"><b>0:00.0</b><small class="fr"><i class="tan"></i><em>0</em></small></div><div class="line"><i></i><b></b><u></u><span class="m"></span></div><div class="pc"><b>-'--"</b><small>1km 기준</small></div><div class="br"><i></i><small>숨</small></div><div class="gear"><b></b><small></small></div><div class="tip k" hidden><span data-k="lr"><kbd>←</kbd><kbd>→</kbd>움직이기</span><span data-k="jump"><kbd>Space</kbd>뛰어넘기</span></div><div class="tip t" hidden><span data-k="lr"><kbd>◀</kbd><kbd>▶</kbd>움직이기</span><span data-k="jump"><kbd>톡</kbd>뛰어넘기</span></div></section>`, root); this.tips = [...root.querySelectorAll('.tip')];
    this.pad = $(`<section class="pad" hidden><button class="bj" data-h="jump">점프</button><button class="bd" data-h="down">느리게</button><button class="bf" data-h="up">빠르게</button></section>`, root);
    // 왼쪽 아래: 좌우로 움직이기. 버튼이든 화면 밀기든, 실제로 움직이는 쪽에 불이 켜진다
    this.lr = $(`<section class="lr" hidden role="group" aria-label="좌우로 움직이기"><button data-d="-1" aria-label="왼쪽"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg></button><button data-d="1" aria-label="오른쪽"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8"/></svg></button></section>`, root); this.lrb = [...this.lr.children];
    this.bar = $(`<aside class="bar"><button data-a="scene" aria-label="해와 구름">하늘</button><button data-a="view">카메라 앵글 변경</button><button data-a="sound" aria-label="소리">소리 켬</button><button data-a="pause" class="pz" aria-label="멈추기">멈춤</button></aside>`, root);
    this.scene = $(`<aside class="scene" hidden><label>해 위치 <b class="sn">아침</b><input type="range" min="0" max="1000" class="s1"></label><label>구름 <b class="cn">조금</b><input type="range" min="0" max="100" class="s2"></label><button data-a="reset">처음 하늘로</button></aside>`, root);
    this.msg = $(`<div class="msg"></div>`, root); this.big = $(`<div class="big"></div>`, root); this.fade = $(`<div class="fade"></div>`, root);
    this.stop = $(`<section class="sheet pause" hidden><div class="card"><h2>잠시 멈춤</h2><button class="go" data-a="resume">이어 달리기</button><button class="sub" data-a="again">처음부터 다시</button><button class="sub" data-a="home">첫 화면</button></div></section>`, root);
    this.prep = $(`<section class="prep" hidden><h2>출발 전에 하늘을 골라 보세요</h2><nav><button class="go" data-a="depart">출발</button><button class="sub" data-a="pick">러너 바꾸기</button></nav></section>`, root);
    this.end = $(`<section class="sheet end" hidden><div class="card"><p class="eye ew"></p><h2 class="et"></h2><p class="nw"></p><dl class="r"><dt>평균 속도</dt><dd class="ep"></dd><dt>감귤</dt><dd class="ef"></dd><dt>걸린 횟수</dt><dd class="eh"></dd><dt>최고 기록</dt><dd class="eb"></dd></dl><button class="go" data-a="again">다시 달리기</button><div class="two"><button class="sub" data-a="pick">러너 바꾸기</button><button class="sub" data-a="photo">사진 저장</button><button class="sub" data-a="home">첫 화면</button></div></div></section>`, root);
    this.shot = $(`<section class="sheet shot" hidden><div class="card"><img alt="달리기 사진"><p>사진을 길게 누르거나 마우스 오른쪽 버튼으로 저장할 수 있어요.</p><a class="go" download="렛츠러닝제주.png">사진 파일로 저장</a><button class="sub" data-a="shotoff">닫기</button></div></section>`, root); this.on.shotoff = () => { if (this.shot.hidden) return; this.shot.hidden = true; URL.revokeObjectURL(this.shotUrl); };
    root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { b.blur(); this.on[b.dataset.a]?.(b); } });
    { let a = null; const e = this.pick; e.addEventListener('pointerdown', v => { a = { id: v.pointerId, x: v.clientX, y: v.clientY }; }); e.addEventListener('pointercancel', () => { a = null; }); addEventListener('pointerup', v => { if (!a || a.id !== v.pointerId) return; const x = v.clientX - a.x, y = v.clientY - a.y; a = null; if (!e.hidden && Math.abs(x) > 44 && Math.abs(x) > Math.abs(y) * 1.3) { this.on.turn?.(x < 0 ? 1 : -1); e.dataset.sw = 1; setTimeout(() => delete e.dataset.sw, 60); } }); e.addEventListener('click', v => { if (e.dataset.sw) { v.stopPropagation(); v.preventDefault(); } }, true); }
    const q = s => root.querySelector(s); this.e = { tm: q('.tm b'), fr: q('.fr em'), m: q('.line .m'), li: q('.line i'), lb: q('.line b'), lg: q('.line u'), pc: q('.pc b'), br: q('.br i'), gn: q('.gear b'), gs: q('.gear small'), bw: q('.br'), s1: q('.s1'), s2: q('.s2'), sn: q('.sn'), cn: q('.cn') }; this.last = {};
    this.e.s1.oninput = () => this.on.sun?.(this.e.s1.value / 1000); this.e.s2.oninput = () => this.on.cloud?.(this.e.s2.value / 100);
  }
  show(m) { if (m === 'title' && this.root.dataset.m !== 'title') this.title.page(0); this.title.hidden = m !== 'title'; this.pick.hidden = m !== 'pick'; if (m !== 'pause') this.scene.hidden = m !== 'prep'; this.prep.hidden = m !== 'prep'; this.hud.hidden = !(m === 'run' || m === 'count' || m === 'pause'); this.pad.hidden = this.lr.hidden = !(this.touch && (m === 'run' || m === 'count')); this.stop.hidden = m !== 'pause'; this.end.hidden = m !== 'result'; this.root.dataset.m = m; if (m !== 'result') this.on.shotoff(); if (m !== 'title') this.how.hidden = true; if (m === 'run' || m === 'count') this.scene.hidden = true; }
  progress(k, mb, all) { if (k < (this.pk || 0)) return; this.pk = k; this.load.querySelector('b').style.transform = `scaleX(${k})`; if (all) { const n = this.load.querySelector('small'), t = `${mb.toFixed(1)} / ${all.toFixed(1)} MB`; if (n && n.textContent !== t) n.textContent = t; } }
  // 고른 사람을 받는 동안 달리기 단추에 얼마나 받았는지 보여 준다. 이름 없이 부르면 되돌린다
  ready2(name, k = 0, step) { const b = this.pick.querySelector('.go'); if (name) { this.go0 ??= b.textContent; b.textContent = `${step || name + ' 준비 중'} ${Math.min(99, k * 100 | 0)}%`; } else if (this.go0 != null) { b.textContent = this.go0; this.go0 = null; } }
  ready() { if (this.off) return; this.off = 1; this.load.classList.add('off'); setTimeout(() => this.load.remove(), 900); }
  best(t, name) { this.title.mem = { id: ST.id, s: t ? (name ? name + ' ' : '') + '최고 기록 ' + fmt(t) : '' }; this.title.show(this.sel ?? ST.id); }
  stage(id) { this.sel = id; this.title.show(id); }
  // 고르는 화면의 그림 받기. 지금 보이는 사람부터
  faces(first, all) { for (const i of all ? IDS : [first]) { const f = this.pick.querySelector(`figure[data-i=${i}]`), im = f.lastElementChild; if (im.src) continue; im.onload = () => { f.firstElementChild.style.backgroundImage = `url(${im.src})`; f.classList.add('ok'); }; im.onerror = () => { im.removeAttribute('src'); }; im.src = `assets/cast/${i}.webp?v=2`; } }
  choose(id, best) { this.go0 = null;
    const c = CAST[id], q = s => this.pick.querySelector(s); this.shown = id; this.faces(id); this.pick.style.setProperty('--tint', c.tint); this.pick.querySelectorAll('figure').forEach(f => f.classList.toggle('on', f.dataset.i === id)); this.pick.querySelectorAll('.tb button').forEach(b => b.setAttribute('aria-pressed', b.dataset.i === id));
    q('.ty').textContent = c.type; q('h2').textContent = c.name; q('.io').textContent = c.intro; this.pick.querySelectorAll('.bs i').forEach((e, i) => { e.style.transform = `scaleX(${c.bars[i]})`; e.parentElement.setAttribute('aria-label', Math.round(c.bars[i] * 100) + '점'); }); q('.pl span').textContent = c.plus; q('.mi span').textContent = c.minus; q('.pb').textContent = best ? '내 최고 기록 ' + fmt(best) : '아직 기록이 없어요'; q('[data-a=run]').textContent = c.name + ((c.name.at(-1).charCodeAt(0) - 44032) % 28 === 0 || (c.name.at(-1).charCodeAt(0) - 44032) % 28 === 8 ? '로' : '으로') + ' 달리기'; const t = q('.tx'); t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
  }
  txt(k, v) { if (this.last[k] !== v) { this.last[k] = v; this.e[k].textContent = v; } }
  tick(R, ghost) { this.txt('tm', fmt(R.t)); this.txt('fr', String(R.fruit)); this.txt('m', Math.max(0, Math.ceil(R.F.L - R.s)) + ' m'); this.pt = (this.pt ?? 0) + 1; if (this.pt % 12 === 0) this.txt('pc', pace(R.v)); const k = Math.min(1, R.s / R.F.L); this.e.li.style.transform = `scaleX(${k})`; this.e.lb.style.left = k * 100 + '%'; this.e.lg.style.opacity = ghost ? 1 : 0; if (ghost) this.e.lg.style.left = Math.min(1, ghost.s / R.F.L) * 100 + '%'; this.e.br.style.transform = `scaleX(${R.breath / 100})`; if (R.gear === 5) this.txt('gs', `숨을 다 썼어요. ${Math.ceil(R.rest)}초만 숨을 골라요`); const c = R.gear === 5 || R.tired ? 'tired' : R.breath < 28 ? 'low' : ''; if (this.last.bc !== c) this.e.bw.dataset.c = this.last.bc = c; }
  say(t, cls = '') { const e = this.msg; e.textContent = t; e.className = 'msg ' + cls; void e.offsetWidth; e.classList.add('on'); }
  // 지금 단계의 이름과 안내. 바뀔 때마다 이름이 톡 튀어나온다
  // 잠깐 알리고, 그사이 단계가 바뀌지 않았으면 원래 안내로 돌아간다
  note(n, t) { const g = this.g; clearTimeout(this.nt); this.nt = setTimeout(() => { if (this.g === g && g) { const x = this.x; this.gear(...g); if (g[0] === 4) this.boost(x); } }, 2600); this.txt('gn', n); this.txt('gs', t); const e = this.hud.querySelector('.gear'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  gear(g, rested) { this.g = [g, rested]; const [n, f] = GEARS[g], t = this.touch, u = t ? '[빠르게]' : '↑', d = t ? '[느리게]' : '↓'; this.txt('gn', n); if (g === 4) this.boost(1.5); else this.txt('gs', g === 0 && rested ? `숨을 절반 되찾았어요. ${t ? '[빠르게] 버튼을' : '↑ 또는 Shift를'} 한 번 누르면 다시 걸어요` : f(u, d, t)); const e = this.hud.querySelector('.gear'); e.dataset.g = g; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  // 패스트 러닝이 지금 노멀의 몇 배인지
  boost(x) { this.x = x; const u = this.touch ? '[빠르게]' : '↑'; this.txt('gs', (n => x > (this.top || 2) - .001 ? `최고 속도 ${n(x)}배! ${u} 연타로 유지, 멈추면 노멀로` : `지금 ${n(x)}배! ${u} 연타하면 ${n(this.top || 2)}배까지, 멈추면 노멀로`)(v => v.toFixed(Math.round(v * 100) % 10 ? 2 : 1))); }
  num(t) { const e = this.big; e.textContent = t; e.className = 'big'; void e.offsetWidth; e.classList.add('on'); }
  // 화면이 완전히 어두워진 뒤에 자리를 옮기고, 새 자리의 풀과 바위가 다 놓인 다음(몇 장 그린 뒤) 밝힌다
  black(f) { if (this.dark) return; this.dark = 1; this.fade.classList.add('on'); setTimeout(() => { f(); let n = 6; const w = () => { if (--n > 0) requestAnimationFrame(w); else { this.dark = 0; this.fade.classList.remove('on'); } }; w(); setTimeout(() => { n = 0; this.dark = 0; this.fade.classList.remove('on'); }, 900); }, 280); }
  // 처음 달리는 사람에게만: 해 본 조작은 하나씩 사라진다
  teach(on) { this.tips.forEach(t => { t.hidden = !on; t.querySelectorAll('span').forEach(s => s.classList.remove('did')); }); }
  did(k) { this.tips.forEach(t => t.querySelector(`[data-k=${k}]`).classList.add('did')); }
  finger() { if (this.touch) return; this.touch = true; this.root.dataset.touch = 1; if (this.g) { const x = this.x; this.gear(...this.g); if (this.g[0] === 4) this.boost(x); } this.pad.hidden = this.lr.hidden = !/run|count/.test(this.root.dataset.m); }
  // 움직이는 쪽에 불 켜기. x 는 화면에서 본 방향(-1 왼쪽, 1 오른쪽)
  lean(x) { const d = x < -.12 ? -1 : x > .12 ? 1 : 0; if (d === this.ln) return; this.ln = d; this.lrb.forEach(b => b.classList.toggle('on', +b.dataset.d === d)); }
  view(i) { this.say(VIEWS[i] + ' 보기', 'mini'); }
  picture(b) { this.shotUrl = URL.createObjectURL(b); this.shot.querySelector('img').src = this.shotUrl; const a = this.shot.querySelector('a'); a.href = this.shotUrl; a.hidden = self !== top; this.shot.hidden = false; }
  result(r, R, name) { const q = s => this.end.querySelector(s); q('.ew').textContent = name + ` · ${ST.name} ${ST.len} 완주`; q('.et').textContent = fmt(r.t); q('.nw').textContent = r.best ? (r.old ? `새 기록! ${(r.old - r.t).toFixed(1)}초 빨라졌어요` : '첫 기록을 세웠어요') : `최고 기록까지 ${(r.t - r.old).toFixed(1)}초`; q('.nw').dataset.b = r.best ? 1 : 0; q('.ep').textContent = '1km ' + pace(R.F.L / r.t); q('.ef').textContent = `${r.fruit} / ${R.items.filter(i => i.t === 'fruit').length}개`; q('.eh').textContent = r.hits + '번' + (r.bumps ? ` (사람 ${r.bumps}번)` : ''); q('.eb').textContent = fmt(R.best.t); this.best(R.best.t, name); }
}
