// 개발용 촬영: 주소에 ?shot=이름 이 있으면 정해진 자리에서 사진을 찍어 저장한다. tools/shot.py 가 이 기능을 쓴다
import { T, U, Q } from './core.js';
import { CAST } from './cast.js';
// 늘 같은 자리에서 비교하기 위한 카메라. s = 길 위 위치(m), back 뒤로, up 위로, side 바다 쪽으로, yaw 바다 쪽으로 돌린 각도, pitch 위아래, fov 화각(세로), run = 달리는 사람 위치
export const CAMS = {
  hero: { s: 20, back: 0, up: 1.95, side: .25, yaw: 5, pitch: -6, fov: 50, run: 23.4 },       // 첫 장면: 흙길의 러너 뒤, 풀밭과 검은 바위 너머 형제섬
  isle: { s: 120, back: 0, up: 3.5, side: 14, yaw: 36, pitch: -2, fov: 30, run: -50 },          // 바위 곶과 형제섬
  tele: { s: 118, back: 0, up: 2.2, side: 3, yaw: 40, pitch: 0, fov: 15, run: -50 },          // 형제섬 당겨 보기
  sanbang: { s: 300, back: 0, up: 2.0, side: -.2, yaw: 26, pitch: -3, fov: 48, run: 303.6 },  // 앞에 산방산
  high: { s: 226, back: 0, up: 9, side: -8, yaw: 24, pitch: -16, fov: 48, run: 250 },         // 높은 곳에서 본 길
  side: { s: 300, back: -.4, up: 1.25, side: -3.6, yaw: 90, pitch: -3, fov: 40, run: 300 },   // 러너 옆모습
  front: { s: 304.6, back: 0, up: 1.35, side: .8, yaw: 188, pitch: -3, fov: 38, run: 300 },   // 러너 앞모습
  // 사람 살피기: 고른 사람의 머리(face)나 몸 가운데(body)를 늘 한가운데에 둔다. turn = 얼굴 정면에서 돌아간 각도(180 = 뒤), dist 떨어진 거리(m), dy 카메라를 올리고 내림, down 보는 곳을 내림(목이나 손을 볼 때), lit = 해가 비껴 드는 각도와 높이
  face: { s: 300, run: 300, on: 'head', turn: 32, dist: .92, dy: .01, fov: 35, lit: [58, 34] },        // 얼굴: 앞에서 조금 비껴
  faceside: { s: 300, run: 300, on: 'head', turn: 90, dist: .92, dy: .01, fov: 35, lit: [58, 34] },    // 얼굴 옆
  facefront: { s: 300, run: 300, on: 'head', turn: 0, dist: .92, dy: .01, fov: 35, lit: [50, 34] },    // 얼굴 정면
  body: { s: 300, run: 300, on: 'body', turn: 0, dist: 4.1, dy: .15, fov: 30, lit: [50, 38] },         // 온몸 앞
  bodyside: { s: 300, run: 300, on: 'body', turn: -90, dist: 4.1, dy: .15, fov: 30, lit: [-60, 38] },    // 온몸 옆
  back: { s: 300, run: 300, on: 'body', turn: 180, dist: 4.1, dy: .35, fov: 30, lit: [140, 38] },      // 온몸 뒤
  sea: { s: 170, back: 0, up: 2.2, side: 2, yaw: 74, pitch: -8, fov: 55, run: -50 },          // 바다
  shore: { s: 545, back: 0, up: 1.9, side: 0, yaw: 12, pitch: -7, fov: 50, run: 548.8 },      // 물가 낮은 길
  rock: { s: 436, back: 0, up: 3.2, side: 16, yaw: 48, pitch: -12, fov: 50, run: -50 },       // 갯바위 가까이
  road: { s: 338, back: 0, up: 2.0, side: 0, yaw: -4, pitch: -4, fov: 50, run: 342 },         // 찻길과 나무 울타리 옆
  wood: { s: 925, back: 0, up: 1.9, side: 0, yaw: 0, pitch: -2, fov: 50, run: 928.8 },        // 솔숲 굽잇길
  tall: { s: 58, back: 0, up: 1.7, side: 0, yaw: -16, pitch: -2, fov: 50, run: -50 },         // 억새 둔덕
  grass: { s: 205, back: 0, up: .75, side: 1.6, yaw: 18, pitch: -12, fov: 45, run: -50 },     // 풀 가까이
  end: { s: 1170, back: 0, up: 2.1, side: 0, yaw: 20, pitch: -5, fov: 50, run: 1174 },
};
// 사람을 따라 도는 자리. 키가 달라도 같은 크기로 보이게 거리도 키에 맞춘다
function look(a, cam) { const G = window.RUN, r = G.runner, p = G.pos, k = (CAST[G.who]?.h || 1.78) / 1.78, h = r.head(), c = a.on === 'head' ? h.set(h.x + Math.sin(p.yaw) * .085, h.y - .075, h.z + Math.cos(p.yaw) * .085) : h.set(p.x, p.y + .95 * k, p.z), y = p.yaw + (a.turn || 0) * Math.PI / 180, d = a.dist * (a.on === 'head' ? 1 : k); c.y -= a.down || 0; cam.position.set(c.x + Math.sin(y) * d, c.y + (a.dy || 0) * k, c.z + Math.cos(y) * d); cam.up.set(0, 1, 0); cam.lookAt(c); cam.fov = a.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
export function camera(F, cam, a) { if (a.on && window.RUN?.runner && window.RUN.pos) return look(a, cam); const p = F.path(a.s), rx = -p.tz, rz = p.tx, x = p.x - p.tx * (a.back || 0) + rx * (a.side || 0), z = p.z - p.tz * (a.back || 0) + rz * (a.side || 0); cam.position.set(x, Math.max(F.height(x, z), .5) + (a.up ?? 2), z); const y = (a.yaw || 0) * Math.PI / 180, q = (a.pitch || 0) * Math.PI / 180, dx = p.tx * Math.cos(y) + rx * Math.sin(y), dz = p.tz * Math.cos(y) + rz * Math.sin(y); cam.up.set(0, 1, 0); cam.lookAt(x + dx * Math.cos(q), cam.position.y + Math.sin(q), z + dz * Math.cos(q)); cam.fov = a.fov || 50; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
export function parse(t) { if (!t) return { ...CAMS.hero }; const [n, ...r] = t.split(','), a = CAMS[n] ? { ...CAMS[n] } : {}; for (const k of CAMS[n] ? r : [n, ...r]) { const [i, j] = k.split(':'); a[i] = i === 'state' ? j : +j; } return a; }
export async function shoot(G, errs) {
  const A = Q.arg, name = A.get('shot'), F = G.F, S = G.S, a = parse(A.get('cam')), n = +(A.get('frames') || 40), post = (f, b) => fetch('/' + encodeURIComponent(f), { method: 'POST', body: b }); let t0 = performance.now();
  try {
    if (a.run != null) G.place?.(a.run, a.rside || 0); if (a.on) { if (a.lit && !A.get('sun')) S.light.sun(180 - (G.pos.yaw * 180 / Math.PI + a.lit[0]), a.lit[1]); S.light.near(a.on === 'head' ? 1.1 : 3); } camera(F, S.cam, a); const o = { blur: +(A.get('blur') || 0) }, dt = 1 / 60; if (A.get('t')) U.uT.value = +A.get('t');
    if (A.get('clay')) U.uClay.value = +A.get('clay') * U.uRes.value.x;
    for (let i = 0; i < n; i++) { G.sim?.(dt, a); camera(F, S.cam, a); S.frame(dt, o); if (i % 8 === 7) await new Promise(r => setTimeout(r)); }
    const px = new Uint8Array(4), gl = S.gl, fin = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ready = performance.now() - t0; fin(); t0 = performance.now(); const k = 24; for (let i = 0; i < k; i++) { G.sim?.(dt, a); S.frame(dt, o); fin(); } const ms = (performance.now() - t0) / k;
    const b = await new Promise(r => S.R.domElement.toBlob(r, 'image/png')); await post(name + '.png', b); await post(name + '.json', JSON.stringify({ ms: +ms.toFixed(1), fps: Math.round(1000 / ms), calls: S.R.info.render.calls, tris: S.R.info.render.triangles, textures: S.R.info.memory.textures, ready: Math.round(ready), load: Math.round(G.loadMs || 0), q: Q.lo ? 'lo' : 'hi', size: U.uRes.value.toArray(), missing: G.missing, errors: errs.slice(0, 6) }));
  } catch (e) { await post(name + '.json', JSON.stringify({ fatal: String(e && e.stack || e), errors: errs.slice(0, 6) })); }
}
