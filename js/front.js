// 첫 화면과 조작법. 고정된 풍경 사진만 쓰고, 3D 코드는 하나도 부르지 않아 바로 뜬다
import { ST, STAGES } from './stages.js';
import { CAST, lastWho } from './cast.js';
export const VERSION = 'v.2.3'; // 첫 화면 오른쪽 위에 보이는 버전. 올릴 때마다 바꾼다
// 마지막에 고른 러너의 그 코스 최고 기록. 열쇠 이름은 game.js 의 KEY 와 같다
const bestOf = id => { try { const w = lastWho(), t = JSON.parse(localStorage.getItem('real-running-jeju-best-4-' + (id ? 's' + id + '-' : '') + w))?.t; if (!(t > 0)) return ''; const q = Math.floor(t * 10 + 1e-6) / 10, m = q / 60 | 0, s = q - m * 60; return `${CAST[w].name} 최고 기록 ${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; } catch { return ''; } };
export const $ = (h, p) => { const t = document.createElement('template'); t.innerHTML = h.trim(); const e = t.content.firstChild; p?.append(e); return e; };
// 받침이 있으면 '으로', 없거나 ㄹ 이면 '로'
const toward = n => { const k = (n.charCodeAt(n.length - 1) - 0xAC00) % 28; return n + (k && k !== 8 ? '으로' : '로'); };
const SAY = ['아침 햇살 아래 형제섬과 산방산을 바라보며 달려요', '노을 진 용두암에서 무지개 방호벽을 지나 도두봉까지', '해돋이를 맞으며 성산일출봉에서 섭지코지까지', '하얀 모래밭과 에메랄드빛 바다를 따라 월정리까지'];
// 해안 바위를 따라 형제섬 쪽으로 뻗는 코스 라인. 사진과 같은 좌표라 화면 크기가 달라도 바위에서 벗어나지 않는다
const line = (c, w, h, d, x, y, r) => `<svg class="ln ${c}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path pathLength="1" d="M${x} ${y}${d}"/><circle cx="${x}" cy="${y}" r="${r}"/></svg>`;
// 화면은 둘: 0 타이틀 화보, 1 코스 선택. 3D 를 받는 사이 새로 만들어져도 보던 화면이 이어진다
let at = 0;
export function titleOf(root) {
  const e = $(`<section class="title"><div class="bg"><div class="ph">${line('tl', 1080, 1920, 'C355 1452 312 1462 270 1440S215 1370 150 1352S165 1290 128 1250S118 1180 150 1135S250 1085 262 1045S215 985 165 985S112 950 140 925S185 890 160 868', 402, 1458, 11)}${line('wd', 2048, 1280, 'C700 878 632 900 565 868S470 832 395 812S300 785 325 742S262 698 330 665S520 690 600 640S760 600 840 610S930 590 950 578', 760, 896, 8)}</div></div>
      <div class="cov"><h1 aria-label="LET'S Running! JEJU"><span>LET’S</span><em>Running!</em><b>JEJU</b><small>4 COASTAL COURSES<i> · </i>3D VIRTUAL RUN</small></h1><p class="ver" aria-label="버전">${VERSION}</p><nav><button class="go" data-a="courses">코스 선택 →</button><button class="tx0" data-a="how">조작법</button></nav></div>
      <div class="crs"><button class="bk" data-a="cover" aria-label="첫 화면으로">←</button><div class="cs" role="group" aria-label="코스 선택">${STAGES.map(s => `<button data-a="stage" data-i="${s.id}"><b>${s.name}</b><small>${s.len}</small></button>`).join('')}</div><div class="ds"><p class="eye"></p><p class="say"></p><p class="best"></p></div><nav><button class="go" data-a="start"></button></nav></div></section>`, root);
  // 새 사진은 다 받아 풀린 다음에만 지금 사진 위로 서서히 떠오른다. 그때까지 밑의 사진은 그대로 두어 빈 화면이 보이지 않는다. 못 받으면 지금 사진을 지킨다
  const fr = e.querySelector(".ph"), P = {}, load = i => P[i] ??= (() => { const p = $(`<picture><source media="(orientation:portrait)" srcset="assets/title/tall${i}.webp?v=2"><img alt="${STAGES[i].alt}" draggable="false"></picture>`), im = p.lastElementChild; p.ok = new Promise((ok, no) => { im.onload = ok; im.onerror = no; }).then(() => im.decode().catch(() => { })); p.ok.catch(() => { delete P[i]; p.remove(); }); fr.prepend(document.adoptNode(p)); im.src = `assets/title/wide${i}.webp?v=2`; return p; })();
  let now = -1, z = 0, tm = 0, sel = ST.id; const pic = id => { now = id; const p = load(id); p.ok.then(() => { if (now !== id) return; p.style.zIndex = ++z; void p.offsetWidth; p.classList.add('on'); clearTimeout(tm); tm = setTimeout(() => { for (const k in P) if (+k !== id) P[k].classList.remove('on'); }, 700); }, () => { }); };
  e.querySelector('.cs').addEventListener('pointerover', x => { const b = x.target.closest('button'); if (b) load(+b.dataset.i); });
  // 고른 코스의 설명을 보여 준다
  e.show = id => { sel = id; const s = STAGES[id]; e.querySelector('.eye').textContent = s.eye + (s.real ? ` · ${s.real}` : ''); e.querySelector('.say').textContent = SAY[id]; e.querySelector('[data-a=start]').textContent = toward(s.name) + ' 출발 →'; e.querySelectorAll('.cs button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === id)); e.querySelector('.best').textContent = e.mem?.id === id ? e.mem.s : bestOf(id); if (at) pic(id); };
  e.page = n => { at = n; e.dataset.p = n; pic(n ? sel : 0); }; Object.defineProperty(e, 'at', { get: () => at });
  e.addEventListener('click', x => { const a = x.target.closest('[data-a]')?.dataset.a; if (a === 'courses') e.page(1); else if (a === 'cover') e.page(0); });
  e.show(ST.id); e.page(at); return e;
}
export const howOf = root => $(`<section class="sheet how" hidden><div class="card"><h2>조작법</h2><dl class="k"><dt>← →</dt><dd>좌우로 움직이기</dd><dt>↑ 또는 Shift</dt><dd>누를 때마다 한 단계씩 빨라지기</dd><dt>↓</dt><dd>누를 때마다 한 단계씩 느려지기</dd><dt>Space</dt><dd>돌과 나무 뛰어넘기</dd><dt>길 위의 사람</dt><dd>옆으로 피해 가기. 부딪히면 1초 쉬어요(현무는 밀고 지나가요)</dd><dt>C</dt><dd>카메라 앵글 바꾸기</dd><dt>P</dt><dd>멈추기</dd></dl>
      <dl class="t"><dt>◀ ▶ 버튼, 또는 화면을 옆으로 밀기</dt><dd>좌우로 움직이기, 길 위의 사람 피하기</dd><dt>빠르게, 느리게 버튼</dt><dd>누를 때마다 한 단계씩 바꾸기</dd><dt>화면을 톡 치기, 위로 쓸기, 점프 버튼</dt><dd>돌과 나무 뛰어넘기</dd></dl><ol class="gs"><li><b>걷기</b> 숨이 빠르게 돌아와요</li><li><b>슬로우 러닝</b> 숨이 그대로예요</li><li><b>노멀 러닝</b> 숨이 조금씩 줄어요</li><li><b>패스트 러닝</b> 노멀의 1.5배로 시작해 연타하면 더 빨라져요. 최고 속도는 캐릭터마다 달라요. 멈추면 노멀로 돌아가고, 숨이 더 빨리 줄어요</li></ol><p>숨을 다 쓰면 5초 동안 멈춰 숨을 고르고, 걷기부터 다시 시작해요. 감귤을 먹으면 숨이 돌아와요. 두 번째부터는 내 최고 기록이 푸른 그림자로 함께 달려요.</p><button class="go" data-a="close">닫기</button></div></section>`, root);
