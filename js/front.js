// 첫 화면과 조작법. 고정된 풍경 사진 한 장만 쓰고, 3D 코드는 하나도 부르지 않아 바로 뜬다
import { ST, STAGES } from './stages.js';
import { CAST, lastWho } from './cast.js';
export const VERSION = 'v.2.1'; // 첫 화면 오른쪽 위에 보이는 버전. 올릴 때마다 바꾼다
// 마지막에 고른 러너의 그 코스 최고 기록. 열쇠 이름은 game.js 의 KEY 와 같다
const bestOf = id => { try { const w = lastWho(), t = JSON.parse(localStorage.getItem('real-running-jeju-best-4-' + (id ? 's' + id + '-' : '') + w))?.t; if (!(t > 0)) return ''; const q = Math.floor(t * 10 + 1e-6) / 10, m = q / 60 | 0, s = q - m * 60; return `${CAST[w].name} 최고 기록 ${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; } catch { return ''; } };
export const $ = (h, p) => { const t = document.createElement('template'); t.innerHTML = h.trim(); const e = t.content.firstChild; p?.append(e); return e; };
// 받침이 있으면 '으로', 없거나 ㄹ 이면 '로'
const toward = n => { const k = (n.charCodeAt(n.length - 1) - 0xAC00) % 28; return n + (k && k !== 8 ? '으로' : '로'); };
export function titleOf(root) {
  const e = $(`<section class="title"><div class="bg"></div><header><p class="eye"></p><h1><span>렛츠러닝</span> <span>제주</span></h1><p class="slo">진짜 제주 해안길을 달리는 3D 러닝 게임</p><p class="best"></p></header><p class="ver" aria-label="버전">${VERSION}</p>
      <p class="cl" id="cl">코스 선택</p><div class="cs" role="group" aria-labelledby="cl">${STAGES.map(s => `<button data-a="stage" data-i="${s.id}" aria-pressed="${s === ST}" style="--acc:${s.acc}"><b>${s.name}</b><small>${s.sub}</small></button>`).join('')}</div><nav><button class="go" data-a="start"></button><button class="sub" data-a="how">조작법</button></nav></section>`, root);
  // 고른 코스의 풍경 사진으로 바꾼다. 새 사진이 다 온 다음에 겹쳐 띄워 화면이 비지 않는다. 다른 코스의 사진은 그 단추에 손이 닿을 때 받는다
  const bg = e.querySelector('.bg'), P = {}, load = i => P[i] ??= (() => { const p = $(`<picture><source media="(orientation:portrait)" srcset="assets/title/tall${i}.webp?v=2"><img src="assets/title/wide${i}.webp?v=2" alt="${STAGES[i].alt}" draggable="false"></picture>`), im = p.lastElementChild; p.ok = im.decode().catch(() => { }); bg.append(p); return p; })();
  let now = -1; const pic = id => { now = id; const p = load(id); p.ok.then(() => { if (now !== id) return; for (const k in P) P[k].classList.toggle('on', +k === id); }); };
  e.querySelector('.cs').addEventListener('pointerover', x => { const b = x.target.closest('button'); if (b) load(+b.dataset.i); });
  // 고른 코스의 설명을 보여 준다
  e.show = id => { const s = STAGES[id]; e.querySelector('.eye').textContent = s.eye + (s.real ? ` · ${s.real} 코스를 ${s.len}로` : ''); e.querySelector('.go').textContent = toward(s.name) + ' 출발 →'; e.querySelectorAll('.cs button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === id)); e.querySelector('.best').textContent = e.mem?.id === id ? e.mem.s : bestOf(id); pic(id); }; e.show(ST.id);
  return e;
}
export const howOf = root => $(`<section class="sheet how" hidden><div class="card"><h2>조작법</h2><dl class="k"><dt>← →</dt><dd>좌우로 움직이기</dd><dt>↑ 또는 Shift</dt><dd>누를 때마다 한 단계씩 빨라지기</dd><dt>↓</dt><dd>누를 때마다 한 단계씩 느려지기</dd><dt>Space</dt><dd>돌과 나무 뛰어넘기</dd><dt>길 위의 사람</dt><dd>옆으로 피해 가기. 부딪히면 1초 쉬어요(현무는 밀고 지나가요)</dd><dt>C</dt><dd>카메라 앵글 바꾸기</dd><dt>P</dt><dd>멈추기</dd></dl>
      <dl class="t"><dt>◀ ▶ 버튼, 또는 화면을 옆으로 밀기</dt><dd>좌우로 움직이기, 길 위의 사람 피하기</dd><dt>빠르게, 느리게 버튼</dt><dd>누를 때마다 한 단계씩 바꾸기</dd><dt>화면을 톡 치기, 위로 쓸기, 점프 버튼</dt><dd>돌과 나무 뛰어넘기</dd></dl><ol class="gs"><li><b>걷기</b> 숨이 빠르게 돌아와요</li><li><b>슬로우 러닝</b> 숨이 그대로예요</li><li><b>노멀 러닝</b> 숨이 조금씩 줄어요</li><li><b>패스트 러닝</b> 노멀의 1.5배로 시작해 연타하면 더 빨라져요. 최고 속도는 캐릭터마다 달라요. 멈추면 노멀로 돌아가고, 숨이 더 빨리 줄어요</li></ol><p>숨을 다 쓰면 5초 동안 멈춰 숨을 고르고, 걷기부터 다시 시작해요. 감귤을 먹으면 숨이 돌아와요. 두 번째부터는 내 최고 기록이 푸른 그림자로 함께 달려요.</p><button class="go" data-a="close">닫기</button></div></section>`, root);
