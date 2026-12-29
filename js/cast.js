// 네 명의 러너. 키(h, m)와 모양은 tools/runner/cast/<id>.hpp 로 만든 파일과 짝이다
// move: 달릴 때의 버릇(도). lean 앞으로 기울기, chin 턱 들기(+), sway 골반 흔들림, twist 어깨 돌림
// wear: 입는 옷의 색과 무늬(모양은 모두 같다). 몸과 따로라서 나중에 장비 창에서 이 묶음만 갈아 끼우면 된다. makeRunner(F, { who, wear }) 로도 줄 수 있다
//   tee: top 어깨 색, low 밑단 색, from/to 그 사이가 번지는 높이(키 176cm 몸 기준 m), print 무늬 이름, ink 무늬 색 셋, size 무늬 크기 배율, line 선 굵기 배율, cuff 소매 끝 색(없으면 옷 색), neck 목둘레 색
//   shorts: base 바탕, side 옆 판, edge 옆 판의 테두리 줄, width 옆 판 너비(m)
//   무늬 이름: wind 바람결, crack 현무암 균열, wave 물결, contour 등고선, plain 무늬 없음. 그리는 식은 js/wear.js
export const WEAR = {
  baram: { tee: { top: '#1238c4', low: '#1aa6e4', from: 1.38, to: .90, print: 'wind', ink: ['#f2fdff', '#5fe0f7', '#0a2a9c'], size: 1, line: 1 }, shorts: { base: '#0d1c4a', side: '#19b3e6', edge: '#8feaff', width: .046 } },
  hyunmu: { tee: { top: '#101210', low: '#0b0c0c', from: 1.36, to: .96, print: 'crack', ink: ['#b6ff1a', '#5f9a10', '#1b1f1a'], size: 1, line: 1, cuff: '#b6ff1a' }, shorts: { base: '#0c0d0d', side: '#a4ee12', edge: '#0c0d0d', width: .036 } },
  pado: { tee: { top: '#e81f8e', low: '#6a22c4', from: 1.32, to: .98, print: 'wave', ink: ['#fff0fa', '#ffa6dc', '#8a2fd6'], size: 1.22, line: 1.45 }, shorts: { base: '#5a1fb4', side: '#f0319c', edge: '#ffb3e0', width: .046 } },
  oreum: { tee: { top: '#f4560c', low: '#ffab0c', from: 1.38, to: .98, print: 'contour', ink: ['#fff3dc', '#d8400a', '#ffd257'], size: 1, line: 1.3 }, shorts: { base: '#bd4408', side: '#ffb91e', edge: '#ffe08a', width: .046 } },
};
// stat: 달리기 규칙(js/game.js). n 노멀 속도(m/s), top 패스트 최고 배수, dn/df 노멀/패스트에서 1초에 주는 숨(%), wr 걸을 때 1초에 차는 숨, jc 점프에 드는 숨, jh/jt 점프 높이(m)와 시간(초), f 감귤 하나로 차는 숨
//   bs 사람과 부딪히면 멈추는 시간(초), 0 이면 밀고 지나간다. bb 밀고 지나간 한 명마다 잃는 숨
//   hb 걸릴 때 잃는 숨, ht 비틀거리는 시간(초), hv 걸린 순간 남는 속도, hg 비틀거리는 동안의 속도 배수. ht 0 이면 걸려도 그대로 달린다
// type 어떤 러너인지, tint 고르는 화면의 색. 그림은 assets/cast/<id>.webp
// voice: 숨소리 높이와 빠르기. intro 한 줄 소개, plus 강점, minus 약점
export const CAST = {
  baram: { id: 'baram', name: '바람', type: '스피드형', tint: '#4cc3ff', sex: 'm', h: 1.78, stat: { n: 4.8, top: 2.2, dn: 4.4, df: 6.6, wr: 14, jc: 4, jh: .66, jt: .70, f: 7, hb: 15, ht: 1.15, hv: .4, hg: .38, bs: 1, bb: 0 }, voice: { f: 1, r: 1 },
    intro: '한번 달아오르면 아무도 못 말리는 스피드광', plus: '패스트 러닝이 2.2배까지, 넷 중 가장 빨라요', minus: '숨이 빨리 줄고, 걸리면 크게 느려져요', move: { lean: 0, chin: 0, sway: 0, twist: 0 } },
  hyunmu: { id: 'hyunmu', name: '현무', type: '헬창형', tint: '#b6ff1a', sex: 'm', h: 1.83, stat: { n: 4.7, top: 1.9, dn: 4.2, df: 5.0, wr: 14, jc: 5, jh: .66, jt: .70, f: 10, hb: 0, ht: 0, hv: 1, hg: 1, bs: 0, bb: 5 }, voice: { f: .74, r: .92 },
    intro: '돌부리쯤은 그냥 밀고 가는 든든한 바위', plus: '걸려도 안 느려지고, 사람도 밀고 지나가요. 감귤로 숨이 더 차요', minus: '노멀 속도가 가장 느리고, 점프하거나 사람을 밀 때 숨이 더 들어요', move: { lean: -1, chin: 0, sway: 0, twist: 2.5 } },
  pado: { id: 'pado', name: '파도', type: '크로스핏형', tint: '#ff7cc4', sex: 'f', h: 1.66, stat: { n: 4.8, top: 1.95, dn: 4.0, df: 5.4, wr: 20, jc: 0, jh: .86, jt: .80, f: 7, hb: 15, ht: 1.15, hv: .4, hg: .38, bs: 1, bb: 0 }, voice: { f: 1.2, r: 1.05 },
    intro: '통통 튀어 오르는 바닷가의 점프 대장', plus: '높이 뛰어도 숨이 안 줄고, 걸으면 숨이 빨리 차요', minus: '걸리면 크게 느려져요', move: { lean: 1, chin: 0, sway: 2, twist: 1 } },
  oreum: { id: 'oreum', name: '오름', type: '전문 러너형', tint: '#ffb02e', sex: 'f', h: 1.72, stat: { n: 5.5, top: 1.7, dn: 2.2, df: 4.6, wr: 14, jc: 4, jh: .66, jt: .70, f: 7, hb: 12, ht: .85, hv: .5, hg: .45, bs: 1, bb: 0 }, voice: { f: 1.26, r: 1 },
    intro: '끝까지 흐트러지지 않는 차분한 장거리 러너', plus: '노멀 러닝이 가장 빠르고, 숨이 천천히 줄어요', minus: '패스트 러닝이 1.7배까지만 올라가요', move: { lean: 1, chin: 1, sway: 2, twist: -1 } },
};
export const WHO = 'baram', whoOf = id => CAST[id] ? id : WHO; // 처음 고르는 사람. 모르는 이름이면 이 사람으로
for (const k in CAST) CAST[k].wear = WEAR[k];
// 고르는 화면의 막대 다섯 개(0~1). 위 stat 에서 저절로 나온다: 최고 속도, 숨 1로 가는 거리, 숨 차는 빠르기, 점프 높이와 드는 숨, 걸렸을 때 덜 잃는 정도
export const BARS = ['속도', '지구력', '회복', '점프', '버티기'], bars = s => { const b = v => Math.round(Math.max(.2, Math.min(1, v)) * 100) / 100, u = (v, a, z) => (v - a) / (z - a); return [b(.2 + .8 * u(s.n * s.top, 8, 10.56)), b(.2 + .8 * (.7 * u(s.n / s.dn, .7, 2.5) + .3 * u(s.n * s.top / s.df, 1.2, 2.03))), b(.2 + .8 * (.65 * u(s.wr, 10, 20) + .35 * u(s.f, 4, 10))), b(.2 + .8 * (.5 * u(s.jh, .5, .86) + .5 * u(s.jc, 7, 0))), b(1 - .8 * (.5 * s.hb / 18 + .5 * s.ht * (1 - s.hg) / .8))]; };
for (const k in CAST) CAST[k].bars = bars(CAST[k].stat);
// 마지막에 고른 사람 기억하기
const LAST = 'real-running-jeju-who'; export const lastWho = () => { try { return whoOf(localStorage.getItem(LAST)); } catch { return WHO; } }, keepWho = id => { try { localStorage.setItem(LAST, id); } catch { } };
