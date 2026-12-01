import { readFileSync } from 'node:fs';

export const catalogPath = new URL('../data/catalog.json', import.meta.url);
const aliases = [
  [/스마트폰|핸드폰|휴대폰/g, '휴대전화'],
  [/차키|자동차키|차key/g, '자동차열쇠'],
  [/썬글라스/g, '선글라스'],
  [/검은색|검정색|블랙/g, '검정'],
  [/화이트|하얀색|흰색/g, '하양'],
  [/에어팟|블루투스이어폰/g, '무선이어폰'],
  [/옷|외투|바람막이/g, '의류'],
  [/카드홀더/g, '카드지갑'],
];
export function normalize(value = '') {
  let text = value.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  for (const [pattern, term] of aliases) text = text.replace(pattern, term);
  return text;
}
export function readCatalog() {
  return JSON.parse(readFileSync(catalogPath, 'utf8'));
}
function similarity(query, value) {
  const target = normalize(value);
  const terms = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  if (!terms.length || !target) return 0;
  return (
    terms.reduce((sum, term) => {
      if (target.includes(term) || term.includes(target)) return sum + 1;
      const pairs = Array.from({ length: term.length - 1 }, (_, i) =>
        term.slice(i, i + 2),
      );
      return (
        sum +
        (pairs.length
          ? pairs.filter((pair) => target.includes(pair)).length / pairs.length
          : 0)
      );
    }, 0) / terms.length
  );
}
const day = (value) => Date.parse(value) / 86400000;
export function search(items, q = {}, now = new Date()) {
  const today = day(
    new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(now),
  );
  const candidates = [];
  for (const item of items) {
    if (q.facility && q.facility !== 'all' && q.facility !== item.facility)
      continue;
    const date = day(item.foundAt || item.postedAt);
    if (q.period && today - date > Number(q.period)) continue;
    if (q.area && q.area !== 'unknown' && !q.all && q.area !== item.area)
      continue;
    let score = 0,
      weight = 0,
      evidence = 0;
    const reasons = [];
    function add(value, points, label, identifying = false) {
      weight += points;
      score += value * points;
      if (value > 0) {
        reasons.push(label);
        if (identifying) evidence++;
      }
    }
    if (q.name)
      add(
        similarity(
          q.name,
          item.name + ' ' + item.category + ' ' + item.description,
        ),
        35,
        '품목 키워드 유사',
        true,
      );
    if (q.category)
      add(Number(q.category === item.category), 35, '물품 유형 일치', true);
    const features = [q.color, q.brand, q.features].filter(Boolean).join(' ');
    if (features && item.description)
      add(similarity(features, item.description), 25, '공개 특징 유사', true);
    const location = q.location ? similarity(q.location, item.place) : 0;
    if (q.location) add(location, 20, '장소 유사', true);
    if (q.from || q.to) {
      const gap = Math.max(
        0,
        day(q.from || q.to) - date,
        date - day(q.to || q.from),
      );
      add(
        gap === 0 ? 1 : gap <= 3 ? 0.8 : gap <= 7 ? 0.5 : 0,
        15,
        gap ? '날짜 근접' : '날짜 일치',
      );
    }
    if (q.facility && q.facility !== 'all') add(1, 5, '시설 일치');
    if (!q.all && !evidence && (q.name || q.category || features || q.location))
      continue;
    candidates.push({
      ...item,
      reasons,
      score: weight ? score / weight : 0,
      location,
    });
  }
  return candidates.sort((a, b) => {
    const byDate = (b.foundAt || b.postedAt).localeCompare(
      a.foundAt || a.postedAt,
    );
    if (q.sort === 'oldest') return -byDate;
    if (q.sort === 'newest') return byDate;
    if (q.sort === 'location' && a.location !== b.location)
      return b.location - a.location;
    return b.score - a.score || byDate || a.id.localeCompare(b.id);
  });
}
