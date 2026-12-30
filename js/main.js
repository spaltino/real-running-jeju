// 시작점: 재료를 읽고 무대를 차린다
import { T, U, Q, mod, NETS, GPU, gl0, beat, gfx, later, work, trace } from './core.js';
import { Stage } from './stage.js';
import { loadField } from './field.js';
import { shoot } from './shot.js';
import { UI } from './ui.js';
import { ST } from './stages.js';
import { CAST, WHO, lastWho, whoOf } from './cast.js';
import { bestTime } from './game.js';
const errs = [], ce = console.error; console.error = (...a) => { errs.push(((t => t.includes('ERROR:') ? (t.match(/Material Name: .*/) || [''])[0] + ' ' + t.split('\n').filter(l => /ERROR:|^> /.test(l)).slice(0, 8).join('\n') : t.slice(0, 700))(a.map(String).join(' ')))); ce(...a); }; addEventListener('error', e => errs.push(e.message + ' @' + e.filename + ':' + e.lineno)); addEventListener('unhandledrejection', e => errs.push(String(e.reason && e.reason.stack || e.reason)));
const G = window.RUN = { missing: [], lib: {}, errs }, t0 = performance.now(), only = (Q.arg.get('only') || 'world,place,sky,sea,flora,runner,mark').split(',').filter(n => n !== 'flora' || Q.arg.get('noflora') !== '1'); // ?noflora=1: 식물을 통째로 빼고 원인을 가른다
const shot = !!Q.arg.get('shot'), ui = shot ? null : new UI(document.getElementById('ui'), Q.phone); const early = !!(ui && window.EARLY); let done = 0; window.homeOff?.();
// 첫 화면에서 넘어왔으면, 바닷길을 받는 동안 러너부터 고르게 한다. 준비가 끝나면 play.js 가 이어받는다
const E = G.early = early ? { go: 0 } : null; if (!early) ui?.show('load'); else {
  const ids = Object.keys(CAST), ch = id => ui.choose(id, bestTime(id)), turn = k => ch(ids[(ids.indexOf(ui.shown) + k + ids.length) % ids.length]), run = () => { E.go = 1; show(); }, home = () => location.reload(), show = () => { if (E.go) ui.ready2(CAST[ui.shown].name, G.pct(), G.step); };
  ui.off = 1; ui.load.remove(); Object.assign(ui.on, { turn, prev: () => turn(-1), next: () => turn(1), who: b => ch(b.dataset.i), run, home }); ui.show('pick'); ch(whoOf(Q.arg.get('who') || lastWho())); const iv = setInterval(show, 200), key = e => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; const c = e.code, b = e.target.closest?.('button'); if (c === 'ArrowLeft' || c === 'KeyA') turn(-1); else if (c === 'ArrowRight' || c === 'KeyD') turn(1); else if ((c === 'Enter' || c === 'Space') && !b) { e.preventDefault(); run(); } else if (c === 'Escape') home(); }; addEventListener('keydown', key); /* 가벼운 화질로 다시 연 참이면 고른 사람과 출발까지 이어 간다 */ try { const w = sessionStorage.getItem('real-running-jeju-run'); sessionStorage.removeItem('real-running-jeju-run'); if (CAST[w]) { ch(w); run(); } } catch { } E.end = () => { clearInterval(iv); removeEventListener('keydown', key); };
} const late = !shot && !Q.arg.get('film'), MB = (ST.mb || [16, 13])[Q.lo ? 1 : 0] * 1e6, bar = () => ui?.progress(.9 * Math.min(1, NETS.got / MB) + .1 * done / 6, Math.min(NETS.got, MB) / 1e6, MB / 1e6), tick = () => { done++; bar(); }; NETS.on = bar; /* 바닷길과 달릴 사람을 합쳐 얼마나 받았는지(0~1) */ let pk = 0, pn = 0; G.pct = () => pk = Math.max(pk, Math.min(.99, pn < .98 ? pn || .70 * Math.min(1, NETS.got / (MB * .7)) : .98 + (NETS.run[1] ? .01 * NETS.run[0] / NETS.run[1] : 0))); /* 받기 0~70%, 무대 준비 70~98%, 사람 98~99% */ G.steps = []; G.say = (n, k) => { if (n !== G.step) { G.steps.push([n, Math.round(performance.now() - t0)]); console.info('[준비]', n || '끝', Math.round(performance.now() - t0) + 'ms'); } G.step = n; pn = .70 + .28 * k; ui?.progress(G.pct()); }; // late = 첫 화면에는 사람이 없으니, 달리는 사람은 첫 화면이 뜬 다음에 받는다
// 꼭 필요한 것이 빠지면 검은 화면 대신 까닭을 알려 준다(index.html 의 fail)
const fail = (a, b, e) => { if (e) ce(e); window.fail?.(a, b); throw e || Error(a); }, NET = ['바닷길을 다 불러오지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요.'];
const HOW = Q.phone ? '브라우저를 완전히 껐다 켠 뒤 다시 열어 주세요.' : '브라우저를 완전히 껐다 켠 뒤 다시 열어 주세요. 그래도 안 되면 브라우저 설정에서 그래픽 가속이 켜져 있는지 봐 주세요.';
let S, F; G.gpu = GPU; try { S = G.S = new Stage(document.getElementById('c')); } catch (e) { fail('3D 화면을 열지 못했어요', HOW + ' [' + (gl0.why || e.message || '까닭 모름') + ' · ' + (GPU || '그래픽 이름 없음') + ']', e); }
document.getElementById('c').addEventListener('webglcontextlost', e => { e.preventDefault(); if (!shot) { gfx.lost(); window.fail?.('그래픽이 끊겼어요', '다음에는 더 가벼운 화질로 열어요. ' + HOW + ' 최고 기록은 그대로 남아 있어요.' + (gl0.at ? ' [멈춘 곳: ' + gl0.at + ']' : '')); } });
G.noise = shot ? null : work('noise').catch(() => null); try { F = G.F = await loadField(); } catch (e) { fail(...NET, e); } tick();
if (ST.mir) document.getElementById('c').style.transform = 'scaleX(-1)'; if (ST.haze) S.light.haze = ST.haze;
const [az, el] = Q.arg.get('sun') ? Q.arg.get('sun').split(',').map(Number) : ST.sun ? ST.sun(+(Q.arg.get('sk') || 0)) : [84, 31]; S.light.sun(az, el); U.uCl.value.x = +(Q.arg.get('cl') || ST.cl || .22);
// 부품은 하나가 빠져도 나머지는 돌아간다. 지난번에 고른 사람을 못 불러오면 처음 사람으로 연다
const part = async (n, f, grow) => { if (!only.includes(n)) return null; try { if (!shot && !grow) trace('만들기 ' + n); const m = G.lib[n] = await mod(r => import(`./${n === 'place' && ST.id ? 'scene' : n === 'mark' ? 'mark' + ST.id : n}.js${r}`)); const o = await f(m); if (grow) await S.grow(o); else S.add(o); tick(); return o; } catch (e) { G.missing.push(n + ': ' + String(e && e.message || e).slice(0, 300)); return null; } };
[G.world, G.sky, G.sea, G.flora, G.runner, G.mark] = await Promise.all([part('world', m => m.makeWorld(F)), part('sky', m => m.makeSky(F)), part('sea', m => m.makeSea(F, S)), part('flora', m => m.makeFlora(F)), late ? null : part('runner', m => { const w = Q.arg.get('who') || (shot ? '' : lastWho()); return m.makeRunner(F, { who: w }).catch(e => { if (!w || shot) throw e; return m.makeRunner(F, { who: WHO }); }); }), ST.id === 1 ? part('mark', m => m.makeYong()) : null]);
if (!shot && !Q.arg.get('film') && ['world', 'sky', 'sea', 'flora'].some(n => only.includes(n) && !G[n])) fail(...NET);
if (late && only.includes('runner')) try { G.lib.runner = await mod(r => import('./runner.js' + r)); } catch (e) { fail(...NET, e); }
G.who = G.runner?.who || (late ? early ? ui.shown : Q.arg.get('who') || lastWho() : null);
// 달리는 사람 바꾸기. 새 사람이 다 준비된 뒤에 옛 사람을 치운다. 연달아 부르면 마지막 것만 남는다. 게임에서는 play.js 가 규칙과 기록까지 바꾸는 것으로 갈아 끼운다
let wn = 0; G.setWho = async id => { const k = ++wn; if (id === G.who) return G.runner; const n = await G.lib.runner.makeRunner(F, { who: id }), o = G.runner; if (k !== wn) { n.dispose(); return G.runner; } n.onStep = o?.onStep; S.add(n); G.runner = n; G.who = n.who; if (o) { S.remove(o); o.dispose(); } return n; };
G.loadMs = performance.now() - t0;
if (!ST.id) F.isl = { ...F.isl, x: 766, z: -1157, k: 1.6 }; G.isl = F.isl; // 형제섬이 실제로 놓인 자리(js/islands.js 와 같은 값)
// 먼 풍경과 장식은 출발선이 준비된 뒤에 받는다. 사진 시험에서는 다 받고 시작한다
later.add(async () => { G.place_ = await part('place', m => m.makePlace(F, S), true); }); if (G.world) { later.add(() => G.world.more()); later.add(() => G.world.fine()); } if (!late) await later.all();
G.place = (s, side = 0) => { const p = F.path(s), x = p.x - p.tz * side, z = p.z + p.tx * side; G.pos = { x, y: F.height(x, z), z, yaw: Math.atan2(p.tx, p.tz), s, side }; U.uRun.value.set(x, G.pos.y, z, .45); S.foc.set(x, G.pos.y + 1, z); };
G.sim = (dt, a = {}) => { G.runner?.set?.({ ...G.pos, speed: a.speed ?? 4.2, state: a.state || 'run', dt }); };
if (!shot) { gfx.open(); addEventListener('pagehide', () => gfx.done()); const ok = await S.prime({ say: G.say, ms: +(Q.arg.get('prime') || 20000), quit: !Q.lo }); if (S.gl.isContextLost()) throw Error('그래픽이 끊김');
  // 고화질 준비가 너무 오래 걸리면 가벼운 화질로 한 번만 다시 연다(q=lo 가 붙으니 되풀이되지 않는다). 가벼운 화질에서는 남은 기다림을 건너뛰고 그대로 간다
  if (!ok && !Q.lo) { console.info('[준비] 오래 걸려 가벼운 화질로 다시 엶'); gfx.done(); try { sessionStorage.setItem('real-running-jeju-go', 1); if (E?.go) sessionStorage.setItem('real-running-jeju-run', ui.shown); } catch { } const u = new URL(location.href); u.searchParams.set('q', 'lo'); location.replace(u); await new Promise(() => { }); }
  G.say('출발선 그리는 중', .95); trace('출발선 첫 장면'); await beat(); }
if (shot) await shoot(G, errs); else try { await (await mod(r => import('./play.js' + r))).play(G, ui); } catch (e) { fail(...NET, e); }
