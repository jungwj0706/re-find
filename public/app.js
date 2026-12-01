const main = document.querySelector('main');
export const esc = (text = '') =>
  String(text ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
export const parks = {
  all: '장소를 모름',
  olympic: '올림픽공원',
  misa: '미사경정공원',
};
export const date = (value) => (value ? value.replaceAll('-', '.') : '미공개');
export const time = (value) =>
  new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Seoul',
  }).format(new Date(value));
export const link = (url, label) =>
  '<a class="external" href="' +
  esc(url) +
  '" rel="noreferrer" target="_blank">' +
  esc(label) +
  ' <span aria-label="새 창">↗</span></a>';
export const select = (name, title, options, current = '') =>
  '<label>' +
  title +
  '<select name="' +
  name +
  '">' +
  Object.entries(options)
    .map(
      ([v, t]) =>
        '<option value="' +
        esc(v) +
        '" ' +
        (v === current ? 'selected' : '') +
        '>' +
        esc(t) +
        '</option>',
    )
    .join('') +
  '</select></label>';
export let db;
let criteria = {},
  results = [],
  homePark = 'all',
  sort = 'relevance',
  full = false,
  count = 20,
  revision = 0;
const categoryNames = [
  '지갑·카드',
  '전자기기',
  '의류',
  '가방',
  '열쇠',
  '우산',
  '안경·잡화',
  '운동용품',
  '기타',
];
const titles = {
  '/': '공원 유실물 찾기',
  '/find': '분실물 찾기',
  '/find/results': '검색 결과',
  '/guidance': '문의처 안내',
  '/prevention': '분실 예방',
  '/about': '서비스와 출처',
  '/privacy': '개인정보 안내',
};
export function go(path) {
  history.pushState(null, '', path);
  render(true);
}
function stamp() {
  const at = db.items
    .map((i) => i.checkedAt)
    .sort()
    .at(-1);
  return (
    '자료 확인 ' +
    time(at) +
    ' KST' +
    (Date.now() - Date.parse(at) > 7 * 86400000 ? ' · 갱신 확인 필요' : '')
  );
}
const symbol = (name) => {
  const paths = {
    search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5 5"/>',
    wallet: '<path d="M3 7l14-4 1 4M3 7h17v13H3z"/><path d="M15 12h6v4h-6z"/>',
    glasses:
      '<path d="m3 12 2-6h3m13 6-2-6h-3M3 12h7v3a3.5 3.5 0 0 1-7 0zm11 0h7v3a3.5 3.5 0 0 1-7 0zm-4 1q2-3 4 0"/>',
    hat: '<path d="M4 15q0-10 8-10t8 10M2 15h20q-2 5-8 3l-5-2H2z"/>',
    box: '<path d="m3 8 9-5 9 5-9 5zM3 8v10l9 5 9-5V8m-9 5v10"/>',
    key: '<circle cx="8" cy="8" r="5"/><path d="m12 12 8 8 2-2-2-2 1-2-2-1"/>',
    bag: '<path d="M4 8h16l1 13H3zm4 0V6a4 4 0 0 1 8 0v2"/>',
    pin: '<path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0z"/><circle cx="12" cy="10" r="2"/>',
  };
  return (
    '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
    paths[name] +
    '</svg>'
  );
};
function iconFor(item) {
  return symbol(
    {
      '지갑·카드': 'wallet',
      '안경·잡화': 'glasses',
      의류: 'hat',
      열쇠: 'key',
      가방: 'bag',
    }[item.category] || 'box',
  );
}
function intro(title, sub) {
  return '<div class="intro"><h1>' + title + '</h1><p>' + sub + '</p></div>';
}
function heroArt() {
  return '<div class="art" aria-hidden="true"><div class="loop"></div><div class="luggage backtag"></div><div class="luggage fronttag"><i></i><small>공원 유실물 안내</small><b>Re:Find</b><div class="tagline"></div><div class="barcode"></div></div></div>';
}
function rows(items, details = false) {
  return items
    .map(
      (i) =>
        '<a class="record" href="/items/' +
        i.id +
        '"><span class="itemicon">' +
        iconFor(i) +
        '</span><div class="recordname"><b>' +
        esc(i.name) +
        '</b><small>' +
        esc(
          [...new Set([parks[i.facility], i.place].filter(Boolean))].join(
            ' · ',
          ),
        ) +
        '</small>' +
        (details
          ? '<small>' +
            esc(i.description || '세부 특징 미공개') +
            ' · ' +
            esc(i.quantity ?? '미공개') +
            '개 · 공식 공고</small><em>' +
            esc(i.reasons.join(' · ')) +
            '</em>'
          : '') +
        '</div><time>' +
        date(i.foundAt || i.postedAt) +
        '</time><span class="chev" aria-hidden="true">›</span></a>',
    )
    .join('');
}
function home() {
  const recent = db.items
    .filter((i) => homePark === 'all' || i.facility === homePark)
    .sort((a, b) =>
      (b.foundAt || b.postedAt).localeCompare(a.foundAt || a.postedAt),
    );
  return (
    '<section class="hero"><div class="hero-copy"><div class="eyeline"><i></i> 공원 유실물 안내소</div><h1>잃어버린 물건을<br>찾고 있나요?</h1><p>올림픽공원과 미사경정공원의 공식 습득 기록을<br class="desktop"> 한곳에서 찾아보세요.</p><form id="quick"><label class="sr" for="quick-q">물품명 또는 특징</label>' +
    symbol('search') +
    '<input id="quick-q" name="name" maxlength="160" placeholder="물품명 또는 특징 입력"><button>찾기</button></form><a class="advanced" href="/find">장소·날짜로 상세 검색</a></div>' +
    heroArt() +
    '</section><div class="homegrid"><section><div class="secthead"><h2>최근 습득 기록</h2><a href="/find/results" data-browse>전체 보기</a></div><div class="tabs" aria-label="시설별 최근 기록">' +
    Object.entries({ ...parks, all: '전체' })
      .map(
        ([v, t]) =>
          '<button data-park="' +
          v +
          '" aria-pressed="' +
          (v === homePark) +
          '">' +
          t +
          '</button>',
      )
      .join('') +
    '</div>' +
    rows(recent.slice(0, 4)) +
    '<small class="muted">' +
    stamp() +
    '</small></section><aside class="side"><h2>방문 안내</h2><a href="/guidance"><strong>어디에 문의할까요?</strong><p>장소별 담당처와 운영시간 확인</p></a><a href="/prevention"><strong>방문 전 소지품 체크</strong><p>공원을 떠나기 전 다시 한번 확인</p></a></aside></div>'
  );
}
function field(key, label, type = 'text', placeholder = '') {
  return (
    '<label>' +
    label +
    '<input name="' +
    key +
    '" type="' +
    type +
    '" maxlength="160" value="' +
    esc(criteria[key]) +
    '" placeholder="' +
    esc(placeholder) +
    '"></label>'
  );
}
function find() {
  const q = criteria;
  return (
    intro('분실물 찾기', '기억나는 단서만 입력해도 검색할 수 있어요.') +
    '<form class="paper" id="find"><fieldset><legend>어디에서 잃어버렸나요?</legend><div class="parkchoices">' +
    Object.entries(parks)
      .map(
        ([v, t]) =>
          '<label><input type="radio" name="facility" value="' +
          v +
          '" ' +
          ((q.facility || 'all') === v ? 'checked' : '') +
          '>' +
          t +
          '</label>',
      )
      .join('') +
    '</div><div class="fields">' +
    select(
      'area',
      '장소 유형',
      {
        '': '모름',
        general: '일반구역',
        venue: '공연장 내부',
        sport: '체육시설',
        misa: '미사경정공원',
      },
      q.area,
    ) +
    field('location', '세부 장소', 'text', '예: 자전거대여소') +
    '</div><div id="venue" ' +
    (q.area === 'venue' ? '' : 'hidden') +
    '><p>공연장 내부 물품은 해당 공연 주최·기획사가 관리합니다.</p>' +
    field('event', '공연명 (선택)') +
    link(db.guidance.venue, '공연별 담당처 확인') +
    '</div></fieldset><fieldset><legend>언제 분실했나요?</legend><div class="fields">' +
    field('from', '분실 시작일', 'date') +
    field('to', '분실 종료일', 'date') +
    '</div></fieldset><fieldset><legend>어떤 물건인가요?</legend><div class="fields">' +
    select(
      'category',
      '물품 유형',
      { '': '전체', ...Object.fromEntries(categoryNames.map((v) => [v, v])) },
      q.category,
    ) +
    field('name', '물품명', 'text', '예: 카드지갑') +
    field('color', '색상') +
    field('brand', '브랜드') +
    field('features', '특징', 'text', '예: 토끼 모양 키링') +
    select(
      'period',
      '검색 범위',
      { '': '전체 기록', 7: '최근 7일', 30: '최근 30일' },
      q.period,
    ) +
    '</div></fieldset><p class="hint">입력 내용은 후보 검색에만 사용합니다. 카드번호, 비밀번호, 기기 식별번호 등 민감정보는 입력하지 마세요.</p><div class="actions"><button class="primary">후보 검색</button><button type="button" id="reset">초기화</button></div></form>'
  );
}
function resultPage() {
  const summary = [
    parks[criteria.facility],
    {
      venue: '공연장 내부',
      general: '일반구역',
      sport: '체육시설',
      misa: '미사경정공원',
    }[criteria.area],
    criteria.area === 'venue' ? criteria.event : '',
    criteria.location,
    criteria.from,
    criteria.to,
    criteria.category,
    criteria.name,
    criteria.color,
    criteria.brand,
    criteria.features,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    intro('검색 결과', esc(summary || '전체 시설의 공개 습득 기록입니다.')) +
    '<div class="actions"><a class="btn" href="/find">조건 수정</a><button id="full" aria-pressed="' +
    full +
    '">' +
    (full ? '유사 후보만 보기' : '선택 시설 전체 기록 보기') +
    '</button></div>' +
    (criteria.area === 'venue'
      ? '<div class="notice">공연장 내부는 공연별 주최·기획사에 문의하세요. ' +
        link(db.guidance.venue, '공연장 담당처') +
        '</div>'
      : '') +
    '<div class="secthead"><h2>후보 ' +
    results.length +
    '건</h2>' +
    select(
      'sort',
      '정렬',
      {
        relevance: '유사한 순',
        newest: '최신순',
        oldest: '오래된 순',
        location: '장소 일치순',
      },
      sort,
    ) +
    '</div><p class="muted">' +
    stamp() +
    '</p>' +
    (results.length
      ? rows(results.slice(0, count), true)
      : '<div class="notice"><h2>조건에 맞는 후보가 없어요.</h2><p>시설을 모름으로 바꾸거나 날짜 범위를 넓히고, 물품명만으로 다시 검색해 보세요.</p><a href="/guidance">장소별 공식 문의처 확인</a></div>') +
    (results.length > count ? '<button id="more">20건 더 보기</button>' : '')
  );
}
function detail(item) {
  if (!item) return missing();
  const g = db.guidance;
  const info = {
    시설: parks[item.facility],
    '습득 장소': item.place,
    접수일: date(item.foundAt),
    게시일: date(item.postedAt),
    수량: item.quantity,
    '공개 특징': item.description || '세부 특징 미공개',
    '공고 상태': item.status,
    '자료 확인': time(item.checkedAt) + ' KST',
  };
  const phone =
    item.facility === 'misa'
      ? item.sourceUrl === g.misaNotice.url
        ? g.misaNotice.phone
        : null
      : g.offices[item.office];
  return (
    '<a class="back" href="/find/results">‹ 다른 후보 보기</a><div class="detail-title"><span class="itemicon">' +
    iconFor(item) +
    '</span>' +
    intro(esc(item.name), '한국체육산업개발 공식 습득 기록') +
    '</div><div class="paper"><dl>' +
    Object.entries(info)
      .map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + esc(v) + '</dd></div>')
      .join('') +
    '</dl>' +
    link(item.sourceUrl, '공식 원문에서 확인하기') +
    (item.statusUrl ? ' · ' + link(item.statusUrl, '이관 공고 확인') : '') +
    '</div><section class="notice"><h2>' +
    esc(item.office) +
    ' 문의</h2><p>물품의 소유 여부와 현재 보관 상태는 담당처에서 확인해 주세요.</p>' +
    (phone
      ? '<a href="tel:' + esc(phone) + '">' + esc(phone) + '</a>'
      : link(item.sourceUrl, '공고별 문의처 확인')) +
    ' · <a href="/guidance">담당처 안내</a></section>'
  );
}
function missing() {
  return (
    intro(
      '페이지를 찾을 수 없어요.',
      '기록이 변경되었거나 주소가 올바르지 않습니다.',
    ) + '<a class="btn" href="/">홈으로 이동</a>'
  );
}
async function render(focus = false) {
  const id = ++revision,
    path = location.pathname;
  try {
    if (!db) {
      const response = await fetch('/api/catalog');
      if (!response.ok) throw Error();
      db = await response.json();
    }
    let html;
    if (path === '/') html = home();
    else if (path === '/find') html = find();
    else if (path === '/find/results') {
      const response = await fetch('/api/matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...criteria,
          sort,
          all: full,
          period: full ? '' : criteria.period,
        }),
      });
      if (!response.ok) throw Error();
      const payload = await response.json();
      if (id !== revision) return;
      results = payload.items;
      html = resultPage();
    } else if (path.startsWith('/items/'))
      html = detail(db.items.find((i) => i.id === path.slice(7)));
    else if (['/prevention', '/guidance', '/about', '/privacy'].includes(path))
      html = (await import('./guide.js')).page(path);
    else html = missing();
    if (id !== revision) return;
    main.innerHTML = html;
    document.title = (titles[path] || '습득물 상세') + ' · Re:Find';
    document
      .querySelectorAll('nav a')
      .forEach((a) =>
        a.toggleAttribute('data-current', path.startsWith(a.pathname)),
      );
    if (focus) {
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  } catch {
    if (id === revision)
      main.innerHTML =
        '<div class="notice"><h1>자료를 불러오지 못했어요.</h1><p>연결 상태와 검색 조건을 확인한 후 다시 시도해 주세요.</p><button id="retry">다시 시도</button> <a href="/find">조건 수정</a></div>';
  }
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a');
  if (
    a &&
    a.origin === location.origin &&
    !a.hash &&
    !a.target &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.shiftKey &&
    !e.altKey
  ) {
    e.preventDefault();
    if (a.hasAttribute('data-browse')) {
      criteria = {};
      full = false;
      sort = 'newest';
      count = 20;
    }
    if (a.classList.contains('advanced')) criteria = { facility: homePark };
    go(a.pathname);
    return;
  }
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.park) {
    homePark = b.dataset.park;
    render().then(() =>
      main.querySelector('[data-park="' + homePark + '"]')?.focus(),
    );
  }
  if (b.id === 'reset') {
    criteria = {};
    render();
  }
  if (b.id === 'retry') render();
  if (b.id === 'more') {
    count += 20;
    render();
  }
  if (b.id === 'full') {
    full = !full;
    count = 20;
    render();
  }
});
main.addEventListener('change', (e) => {
  if (e.target.name === 'facility' || e.target.name === 'area') {
    const form = e.target.form;
    if (e.target.name === 'facility')
      form.elements.area.value = e.target.value === 'misa' ? 'misa' : '';
    if (
      e.target.name === 'area' &&
      ['misa', 'venue', 'general'].includes(e.target.value)
    )
      form.elements.facility.value =
        e.target.value === 'misa' ? 'misa' : 'olympic';
    document.querySelector('#venue').hidden =
      form.elements.area.value !== 'venue';
  }
  if (e.target.name === 'sort') {
    sort = e.target.value;
    render();
  }
});
main.addEventListener('submit', (e) => {
  if (!['quick', 'find'].includes(e.target.id)) return;
  e.preventDefault();
  const q = Object.fromEntries(new FormData(e.target));
  if (q.from && q.to && q.from > q.to) {
    e.target.elements.to.setCustomValidity(
      '종료일은 시작일 이후로 선택하세요.',
    );
    e.target.elements.to.reportValidity();
    return;
  }
  if (e.target.id === 'quick') q.facility = homePark;
  criteria = q;
  full = false;
  sort = 'relevance';
  count = 20;
  go('/find/results');
});
main.addEventListener('input', () =>
  main.querySelector('[name=to]')?.setCustomValidity(''),
);
window.addEventListener('popstate', () => render(true));
render();
