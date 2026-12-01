const visits = {
  walk: [
    '산책',
    '돗자리와 물병을 챙겼는지 확인하기',
    '쉬었던 벤치와 잔디 주변 살피기',
  ],
  show: [
    '공연 관람',
    '티켓과 응원용품을 한곳에 넣기',
    '좌석 아래와 물품보관함 살피기',
  ],
  sport: [
    '운동·체육 활동',
    '운동 장비와 갈아입을 옷 점검하기',
    '탈의실 선반과 운동 장비 주변 살피기',
  ],
  other: [
    '기타',
    '가방의 지퍼와 주머니 확인하기',
    '마지막으로 머문 자리 살피기',
  ],
};
export const visitOptions = Object.fromEntries(
  Object.entries(visits).map(([k, v]) => [k, v[0]]),
);
export function prevention(items, facility, visit, phase) {
  const sample = items.filter(
    (i) => !facility || facility === 'all' || i.facility === facility,
  );
  const totals = new Map();
  for (const i of sample)
    totals.set(i.category, (totals.get(i.category) || 0) + 1);
  const categories = [...totals].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'),
  );
  const dates = sample.map((i) => i.foundAt || i.postedAt).sort();
  const leaving = phase === 'leave';
  const context = visits[visit] || visits.walk;
  return {
    total: sample.length,
    start: dates[0],
    end: dates.at(-1),
    categories,
    checklist: [
      leaving
        ? '휴대전화와 지갑을 챙겼는지 확인하기'
        : '휴대전화와 지갑을 넣을 자리 정하기',
      leaving
        ? '주머니 속 열쇠와 카드 확인하기'
        : '열쇠와 카드를 안쪽 주머니에 넣기',
      context[leaving ? 2 : 1],
      ...categories
        .filter(([category]) => category !== '기타')
        .slice(0, 2)
        .map(
          ([category]) =>
            category +
            (leaving
              ? ' 소지품을 빠뜨렸는지 살피기'
              : ' 소지품의 보관 위치 확인하기'),
        ),
    ],
  };
}
