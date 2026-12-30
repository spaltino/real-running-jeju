// 코스 넷. 0 은 사계리(처음 코스), 1~3 은 새 코스. 고른 코스의 파일만 받는다
// mir = 실제로 바다가 왼쪽인 코스: 바다가 오른쪽인 거울 세계로 만들어 두고 화면(캔버스)을 좌우로 뒤집어 보여 준다. 글씨, 좌우 조작, 소리도 함께 뒤집는다
// sun(k) = 달린 정도 k(0~1)에 따른 해의 방위와 높이. pal = 하늘색(천정, 중간, 수평선, 해 둘레), pk = 그 색을 따르는 정도
// ps = 길 겉면 [시작, 끝, 종류, 반너비]. 종류 1 조각 포장 2 붉은 벽돌 3 납작돌 4 모래 5 보도블록 (빈 곳은 흙길)
export const STAGES = [
  { id: 0, alt: '사계리 바닷가에서 본 형제섬과 한라산', mb: [6.2, 5.7], name: '사계리', eye: '제주올레 10코스 · 사계리 형제해안로', road: '형제해안로', at: '제주 사계리', load: '사계리 바닷길을 펼치는 중', sub: '아침 바다와 형제섬', acc: '#f0892b', len: '1.2km', dir: 'assets/world/', places: [[0, '형제해안로'], [505, '갯바위 바닷길'], [890, '솔숲 굽잇길'], [1050, '사계포구 가는 길']], pano: { s: 545, side: 6, up: 3 } },
  { id: 1, alt: '노을 지는 용두암 바닷가', mb: [6.3, 5.6], name: '용두암', eye: '용두암에서 도두봉까지', road: '도두봉', at: '용두암', load: '노을 지는 무지개해안도로를 펼치는 중', sub: '노을과 무지개 방호벽', real: '실제 5.4km', acc: '#ffb347', len: '1.5km', dir: 'assets/world1/', places: [[0, '용두암'], [215, '용담·어영 마을'], [560, '제주공항 활주로'], [955, '무지개 방호벽'], [1250, '도두봉 오르막']], pano: { s: 60, side: 5, up: 1.6, yaw: 20 },
    sun: k => [30 - 6 * k, 6.8 - 5.0 * k], cl: .40, haze: 1.25, pal: ['#16244f', '#5b3f7a', '#ee7436', '#ffb05c'], pk: .85, sq: 1.1, expo: 1.08, amb: 2.4, gray: .5, town: [[188, 648]], dry: .30, ps: [[172, 1238, 1, 1.75], [1246, 1600, 2, 1.4]] },
  { id: 2, alt: '돌집 마을 너머로 해 뜨는 성산일출봉', mb: [6.3, 5.7], name: '성산', eye: '성산일출봉에서 섭지코지까지', road: '섭지코지', at: '성산일출봉', load: '해 뜨는 성산 바닷길을 펼치는 중', sub: '일출봉과 해돋이 바다', real: '실제 6.4km', acc: '#ffcf6b', len: '1.5km', dir: 'assets/world2/', mir: 1, yard: [[88, 106, -23, -10], [109, 133, -25, -10]], places: [[0, '성산일출봉'], [225, '수마포 해안'], [465, '광치기해변'], [835, '신양항'], [1080, '섭지코지']], pano: { s: 495, side: 9, up: 1.7, yaw: 40 },
    sun: k => [62 + 4 * k, 3.6 + 6.5 * k], cl: .34, haze: 1.1, pal: ['#1e3a78', '#7b6fb0', '#ffb57a', '#ffe2a6'], pk: .75, sq: .8, amb: 1.9, gray: .4, town: [[212, 446], [836, 1054]], dry: .05, ps: [[-80, 196, 3, 1.45], [204, 455, 5, 1.75], [463, 818, 4, 1.6], [826, 1058, 5, 1.75], [1066, 1600, 3, 1.5]] },
  { id: 3, alt: '월정리의 하얀 모래밭과 에메랄드빛 바다', mb: [5.8, 5.2], name: '월정리', eye: '김녕에서 월정리까지 · 해맞이해안로', road: '월정리', at: '김녕해수욕장', load: '에메랄드빛 월정 바다를 펼치는 중', sub: '하얀 모래와 풍력발전기', real: '실제 4.2km', acc: '#ffd25a', len: '1.5km', dir: 'assets/world3/', mir: 1, places: [[0, '김녕해수욕장'], [245, '해맞이해안로'], [700, '해상 풍력발전기'], [1085, '월정리해수욕장'], [1400, '월정리 카페거리']], pano: { s: 1236, side: 40, up: 2.2, yaw: 40 },
    sun: () => [118, 58], cl: .24, haze: .8, pal: ['#3d8ee0', '#7fbcef', '#bfe3f8', '#fff6e0'], pk: .8, gain: 1.45, expo: 1.22, amb: 1, town: [[1084, 1560]], dry: .22, ps: [[-80, 232, 4, 1.6], [240, 1600, 5, 1.75]] },
];
const KEY = 'real-running-jeju-stage', q = new URLSearchParams(location.search), h = /[#&]st=(\d)/.exec(location.hash); let k = null; try { k = localStorage.getItem(KEY); } catch { }
const n = +(q.get('stage') ?? (h ? h[1] : k ?? 0)); export let ST = STAGES[n] || STAGES[0];
const keep = id => { try { localStorage.setItem(KEY, id); } catch { } const u = new URL(location.href); u.searchParams.delete('stage'); try { history.replaceState(null, '', u.pathname + u.search + '#st=' + id); } catch { location.hash = 'st=' + id; } };
// 3D 코드를 부르기 전에만 쓴다(첫 화면, js/home.js)
export function setStage(id) { if (id === ST.id || !STAGES[id]) return; ST = STAGES[id]; keep(id); }
// 다른 코스로 옮기기: 저장이 막힌 곳에서도 되도록 주소 끝(#st=)에도 적고 화면을 다시 연다
export function goStage(id) { if (id === ST.id || !STAGES[id]) return false; keep(id); try { sessionStorage.setItem('real-running-jeju-go', 1); } catch { } location.reload(); return true; } // 새로 연 뒤 첫 화면을 건너뛰고 러너 고르기로 간다
export const lin = c => [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
export const glv = c => `vec3(${lin(c).map(v => v.toFixed(4)).join(',')})`;
