import { db, date, esc, link, parks, select, time } from './app.js';
import { prevention, visitOptions } from './prevention.js';

const main = document.querySelector('main');
const prefs = { facility: 'all', visit: 'walk', phase: 'arrive' };
const checked = new Map();
function head(title, copy) {
  return '<div class="intro"><h1>' + title + '</h1><p>' + copy + '</p></div>';
}
function card(title, body) {
  return (
    '<section class="guidecard"><h2>' + title + '</h2>' + body + '</section>'
  );
}
function guidance() {
  const g = db.guidance;
  return (
    head('문의처 안내', '물건을 잃어버린 위치에 따라 담당처가 달라요.') +
    '<div class="guidegrid">' +
    card(
      '올림픽공원 일반구역',
      '<p>광장과 산책로에서 분실했다면 안내센터에 접수일과 습득 장소를 알려 주세요.</p><dl>' +
        Object.entries(g.offices)
          .map(
            ([place, phone]) =>
              '<div><dt>' +
              esc(place) +
              '</dt><dd><a href="tel:' +
              esc(phone) +
              '">' +
              esc(phone) +
              '</a></dd></div>',
          )
          .join('') +
        '</dl><p>' +
        esc(g.hours) +
        '</p>' +
        link(g.olympic, '일반구역 공식 안내'),
    ) +
    card(
      '올림픽공원 공연장',
      '<p>공연장 내부의 습득물은 공연 주최·기획사가 직접 관리합니다. 관람한 공연명과 날짜로 담당처를 찾아보세요.</p>' +
        link(g.venue, '공연별 주최사 연락처'),
    ) +
    card(
      '미사경정공원',
      '<p>공식 게시판에서 최근 공고와 첨부 관리 대장을 확인하세요. 문의처는 공고에 따라 달라질 수 있어요.</p><dl><div><dt>확인한 공고</dt><dd>' +
        date(g.misaNotice.date) +
        '</dd></div><div><dt>공고 문의처</dt><dd><a href="tel:' +
        esc(g.misaNotice.phone) +
        '">' +
        esc(g.misaNotice.phone) +
        '</a></dd></div></dl>' +
        link(g.misaNotice.url, '번호가 기재된 공고') +
        ' · ' +
        link(g.misa, '최근 공고 보기'),
    ) +
    card(
      '장소가 기억나지 않을 때',
      '<p>전체 시설로 검색한 뒤, 방문 경로나 공연 관람 여부를 기준으로 문의해 보세요.</p><a href="/find">전체 시설 검색</a> · ' +
        link(g.integrated, '공식 통합 안내'),
    ) +
    '</div><p class="muted">문의처 확인 ' +
    time(g.checkedAt) +
    ' KST</p>'
  );
}
function checkPage() {
  const basis = prevention(db.items, prefs.facility, prefs.visit, prefs.phase);
  const key = JSON.stringify(prefs);
  if (!checked.has(key)) checked.set(key, new Set());
  const state = checked.get(key);
  const leaving = prefs.phase === 'leave';
  return (
    head(
      '분실 예방 체크리스트',
      '방문할 때와 공원을 떠날 때, 내 소지품을 한 번씩 확인해 보세요.',
    ) +
    '<div class="checklayout"><section class="paper"><div class="fields">' +
    select(
      'checkFacility',
      '방문 시설',
      { ...parks, all: '전체 시설' },
      prefs.facility,
    ) +
    select('visit', '방문 유형', visitOptions, prefs.visit) +
    '</div><div class="tabs">' +
    [
      ['arrive', '방문 전'],
      ['leave', '퇴장 전'],
    ]
      .map(
        ([v, t]) =>
          '<button data-phase="' +
          v +
          '" aria-pressed="' +
          (v === prefs.phase) +
          '">' +
          t +
          '</button>',
      )
      .join('') +
    '</div><div class="secthead"><h2>' +
    (leaving ? '떠나기 전 확인' : '방문 전 준비') +
    '</h2><span role="status" id="progress">' +
    state.size +
    ' / ' +
    basis.checklist.length +
    ' 완료</span></div><div class="checklist">' +
    basis.checklist
      .map(
        (t, i) =>
          '<label><input type="checkbox" value="' +
          i +
          '" ' +
          (state.has(i) ? 'checked' : '') +
          '>' +
          esc(t) +
          '</label>',
      )
      .join('') +
    '</div><button data-phase="' +
    (leaving ? 'arrive' : 'leave') +
    '">' +
    (leaving ? '방문 전 목록 보기' : '퇴장 전 다시 확인') +
    '</button></section><aside class="guidecard"><h2>공개 기록 속 품목</h2><p>' +
    date(basis.start) +
    ' – ' +
    date(basis.end) +
    '<br>검수한 습득 기록 ' +
    basis.total +
    '건 기준</p><dl>' +
    basis.categories
      .map(([c, n]) => '<div><dt>' + esc(c) + '</dt><dd>' + n + '건</dd></div>')
      .join('') +
    '</dl><small>공개 자료 일부를 집계한 값입니다. 전체 분실 건수나 분실 확률을 나타내지 않습니다.</small></aside></div>'
  );
}
export function page(path) {
  if (path === '/guidance') return guidance();
  if (path === '/prevention') return checkPage();
  const g = db.guidance;
  if (path === '/about')
    return (
      head(
        '서비스와 데이터 출처',
        'Re:Find는 올림픽공원과 미사경정공원의 공식 습득 기록을 함께 찾아볼 수 있는 서비스입니다.',
      ) +
      card(
        '검색할 수 있는 기록',
        '<p>공식 게시물과 첨부 대장에서 검수한 ' +
          db.items.length +
          '건을 제공합니다. 접수일, 게시일, 자료 확인 시각을 구분하며 보관 상태와 소유 여부는 담당처에서 확인합니다.</p>' +
          link(g.olympic, '올림픽공원 유실물센터') +
          ' · ' +
          link(g.misa, '미사경정공원 유실물센터'),
      ) +
      card(
        '갱신 방식',
        '<p>운영자가 원문을 확인하고 검수 자료를 반영합니다. 공공데이터포털 자료는 XML·LINK 방식으로 등록되어 있으며 실제 호출 규격 확인 전까지 공식 공고를 사용합니다.</p>' +
          link(g.portal, '공공데이터포털 자료 설명'),
      ) +
      card(
        '후보를 정렬하는 방법',
        '<p>입력한 품목과 유사어, 공개 특징, 장소, 날짜를 비교합니다. 확인할 수 있는 단서를 기준으로 정렬하고 각 후보에 일치 근거를 표시합니다.</p>',
      )
    );
  return (
    head(
      '개인정보 안내',
      '회원가입 없이 검색하고 체크리스트를 이용할 수 있습니다.',
    ) +
    card(
      '검색 입력',
      '<p>검색 조건은 이 서비스의 서버에서 후보를 계산하는 동안 처리합니다. 애플리케이션은 입력 내용과 IP 주소를 파일이나 데이터베이스에 기록하지 않습니다. 이름, 연락처, 카드번호와 기기 식별번호는 입력하지 마세요.</p>',
    ) +
    card(
      '브라우저에 남는 정보',
      '<p>검색 조건과 체크 상태는 열린 페이지의 메모리에만 유지되며 새로고침하거나 탭을 닫으면 초기화됩니다. 분석 쿠키나 광고 추적 도구는 사용하지 않습니다.</p>',
    ) +
    card(
      '공식 사이트 연결',
      '<p>원문과 문의처 링크를 열면 해당 기관 사이트로 이동합니다. 분실 신고와 소유 확인은 해당 기관의 절차에 따라 진행됩니다.</p>',
    )
  );
}
main.addEventListener('change', (e) => {
  if (location.pathname !== '/prevention') return;
  if (e.target.type === 'checkbox') {
    const state = checked.get(JSON.stringify(prefs));
    const i = Number(e.target.value);
    if (e.target.checked) state.add(i);
    else state.delete(i);
    document.querySelector('#progress').textContent =
      state.size +
      ' / ' +
      main.querySelectorAll('[type=checkbox]').length +
      ' 완료';
    return;
  }
  const name = e.target.name;
  if (name === 'checkFacility') prefs.facility = e.target.value;
  if (name === 'visit') prefs.visit = e.target.value;
  main.innerHTML = checkPage();
  main.querySelector('[name="' + name + '"]')?.focus();
});
main.addEventListener('click', (e) => {
  const b = e.target.closest('[data-phase]');
  if (!b) return;
  prefs.phase = b.dataset.phase;
  main.innerHTML = checkPage();
  main.querySelector('[aria-pressed=true]')?.focus();
});
