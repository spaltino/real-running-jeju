// 시작점: 재료를 읽고 무대를 차린다
import { T, U, Q, retry } from './core.js';
import { Stage } from './stage.js';
import { loadField } from './field.js';
import { shoot } from './shot.js';
import { UI } from './ui.js';
import { WHO, lastWho } from './cast.js';
const errs = [], ce = console.error; console.error = (...a) => { errs.push(((t => t.includes('ERROR:') ? (t.match(/Material Name: .*/) || [''])[0] + ' ' + t.split('\n').filter(l => /ERROR:|^> /.test(l)).slice(0, 8).join('\n') : t.slice(0, 700))(a.map(String).join(' ')))); ce(...a); }; addEventListener('error', e => errs.push(e.message + ' @' + e.filename + ':' + e.lineno)); addEventListener('unhandledrejection', e => errs.push(String(e.reason && e.reason.stack || e.reason)));
const G = window.RUN = { missing: [], lib: {}, errs }, t0 = performance.now(), only = (Q.arg.get('only') || 'world,place,sky,sea,flora,runner').split(',');
const shot = !!Q.arg.get('shot'), ui = shot ? null : new UI(document.getElementById('ui'), Q.phone); ui?.show('load'); let done = 0; const tick = () => ui?.progress(++done / 7);
// 꼭 필요한 것이 빠지면 검은 화면 대신 까닭을 알려 준다(index.html 의 fail)
const fail = (a, b, e) => { if (e) ce(e); window.fail?.(a, b); throw e || Error(a); }, NET = ['바닷길을 다 불러오지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요.'];
let S, F; try { S = G.S = new Stage(document.getElementById('c')); } catch (e) { fail('3D 화면을 열지 못했어요', '브라우저 설정에서 그래픽 가속을 켜거나, 최신 크롬이나 사파리로 열어 주세요.', e); }
document.getElementById('c').addEventListener('webglcontextlost', e => { e.preventDefault(); if (!shot) window.fail?.('화면이 잠시 끊겼어요', '다시 불러오면 이어서 달릴 수 있어요. 최고 기록은 그대로 남아 있습니다.'); });
try { F = G.F = await loadField(); } catch (e) { fail(...NET, e); } tick();
const [az, el] = (Q.arg.get('sun') || '84,31').split(',').map(Number); S.light.sun(az, el); U.uCl.value.x = +(Q.arg.get('cl') || .22);
// 부품은 하나가 빠져도 나머지는 돌아간다. 지난번에 고른 사람을 못 불러오면 처음 사람으로 연다
const part = async (n, f) => { if (!only.includes(n)) return null; try { const m = G.lib[n] = await retry(i => import(`./${n}.js${i ? '?r=' + i : ''}`)); const o = S.add(await f(m)); tick(); return o; } catch (e) { G.missing.push(n + ': ' + String(e && e.message || e).slice(0, 300)); return null; } };
[G.world, G.place_, G.sky, G.sea, G.flora, G.runner] = await Promise.all([part('world', m => m.makeWorld(F)), part('place', m => m.makePlace(F, S)), part('sky', m => m.makeSky(F)), part('sea', m => m.makeSea(F, S)), part('flora', m => m.makeFlora(F)), part('runner', m => { const w = Q.arg.get('who') || (shot ? '' : lastWho()); return m.makeRunner(F, { who: w }).catch(e => { if (!w || shot) throw e; return m.makeRunner(F, { who: WHO }); }); })]);
if (!shot && !Q.arg.get('film') && ['world', 'sky', 'sea', 'flora', 'runner'].some(n => only.includes(n) && !G[n])) fail(...NET);
G.who = G.runner?.who;
// 달리는 사람 바꾸기. 새 사람이 다 준비된 뒤에 옛 사람을 치운다. 연달아 부르면 마지막 것만 남는다. 게임에서는 play.js 가 규칙과 기록까지 바꾸는 것으로 갈아 끼운다
let wn = 0; G.setWho = async id => { const k = ++wn; if (id === G.who) return G.runner; const n = await G.lib.runner.makeRunner(F, { who: id }), o = G.runner; if (k !== wn) { n.dispose(); return G.runner; } n.onStep = o?.onStep; S.add(n); G.runner = n; G.who = n.who; if (o) { S.remove(o); o.dispose(); } return n; };
G.loadMs = performance.now() - t0;
G.isl = G.place_?.isl || F.isl; // 형제섬이 실제로 놓인 자리
G.place = (s, side = 0) => { const p = F.path(s), x = p.x - p.tz * side, z = p.z + p.tx * side; G.pos = { x, y: F.height(x, z), z, yaw: Math.atan2(p.tx, p.tz), s, side }; U.uRun.value.set(x, G.pos.y, z, .45); S.foc.set(x, G.pos.y + 1, z); };
G.sim = (dt, a = {}) => { G.runner?.set?.({ ...G.pos, speed: a.speed ?? 4.2, state: a.state || 'run', dt }); };
if (shot) await shoot(G, errs); else try { await (await retry(i => import('./play.js' + (i ? '?r=' + i : '')))).play(G, ui); } catch (e) { fail(...NET, e); }
