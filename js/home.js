// 맨 처음 읽는 것. 사진 한 장으로 첫 화면을 띄우고, 달리기를 누르면 그때 고른 코스의 3D 를 받기 시작한다
import { ST, setStage } from './stages.js';
import { titleOf, howOf } from './front.js';
const q = new URLSearchParams(location.search), root = document.getElementById('ui'); let go = 0; try { go = sessionStorage.getItem('real-running-jeju-go'); sessionStorage.removeItem('real-running-jeju-go'); } catch { }
const NET = ['바닷길을 다 불러오지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요.'];
if (['shot', 'film', 'auto', 'only'].some(k => q.get(k))) import('./main.js').catch(e => { console.error(e); window.fail?.(...NET); }); // 시험용은 바로 3D 로
else {
  const touch = matchMedia('(pointer:coarse)').matches; root.dataset.touch = touch ? 1 : 0; root.dataset.m = 'title';
  const t = titleOf(root), how = howOf(root); let sel = ST.id, on = 0; window.HOME = 1;
  const start = async () => {
    if (on) return; on = 1; const b = t.querySelector('[data-a=start]'); b.textContent = '여는 중'; setStage(sel); window.EARLY = 1; removeEventListener('keydown', key); root.removeEventListener('click', click);
    // 첫 코드가 오다가 끊기면 멈춘 채 두지 않고 알려 준다. 45초 동안 새로 온 파일이 하나도 없을 때만
    let n = 0, at = performance.now(); const iv = setInterval(() => { if (!t.isConnected) return clearInterval(iv); const k = performance.getEntriesByType('resource').length, now = performance.now(); if (k !== n || document.hidden || window.GWAIT) { n = k; at = now; } else if (now - at > 45000) { clearInterval(iv); window.fail?.(...NET); } }, 1000);
    try { await import('./main.js'); } catch (e) { console.error(e); window.fail?.(...NET); }
  }, act = { start, how: () => { how.hidden = false; }, close: () => { how.hidden = true; }, stage: b => { sel = +b.dataset.i; t.show(sel); } };
  const click = e => { const b = e.target.closest('[data-a]'); if (b) { b.blur(); act[b.dataset.a]?.(b); } }, key = e => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; if (!how.hidden) { if (/^(Escape|Enter)$/.test(e.code) && !e.target.closest?.('button')) act.close(); return; } if ((e.code === 'Enter' || e.code === 'Space') && !e.target.closest?.('button')) { e.preventDefault(); t.at ? start() : t.page(1); } else if (t.at && e.code === 'Escape') t.page(0); else if (t.at && /^Arrow/.test(e.code)) { sel = (sel + (/Right|Down/.test(e.code) ? 1 : 3)) % 4; t.show(sel); } };
  root.addEventListener('click', click); addEventListener('keydown', key); window.homeOff = () => { t.remove(); how.remove(); }; if (go) { t.page(1); start(); }
}
