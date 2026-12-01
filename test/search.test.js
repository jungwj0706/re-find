import test from 'node:test';
import assert from 'node:assert/strict';
import { readCatalog, search } from '../lib/catalog.js';
import { validate } from '../scripts/sync.js';
import { prevention } from '../public/prevention.js';

const { items } = readCatalog();
const today = new Date('2026-12-01T02:00:00Z');
const cases = [
  ['품명', { name: '카드지갑' }, '85874-1'],
  ['동의어', { name: '차키' }, '85930-4'],
  ['흰색 키링', { name: '자동차 키', color: '하얀색' }, '85930-5'],
  ['검은색 키링', { name: '차키', color: '블랙' }, '85930-4'],
  ['공개 형태', { features: '해바라기' }, '85930-3'],
  ['브랜드', { brand: '스타벅스' }, '85930-4'],
  ['정확한 장소', { location: '몽촌해자 주변' }, '85841-1'],
  ['부분 장소', { location: '곰말다리' }, '85874-1'],
  ['하루 차이', { from: '2026-11-19' }, '85874-1'],
  ['날짜 범위', { from: '2026-11-17', to: '2026-11-20' }, '85874-1'],
  ['날짜·장소 모름', {}, '85874-1'],
  ['시설별 동일 품목', { facility: 'misa', name: '인형' }, '85930-2'],
  ['올림픽공원 인형', { facility: 'olympic', name: '인형' }, '85761-1'],
  ['결과 없음', { name: '천체망원경' }, undefined],
  ['공연장 별도 관리', { area: 'venue' }, undefined],
  ['미사 장소 지정', { area: 'misa', features: '토끼' }, '85930-2'],
  ['최근 일주일', { period: '7' }, undefined],
  ['최근 한 달', { period: '30' }, '85874-1'],
  ['오래된 공고', { sort: 'oldest' }, '85930-2'],
  ['특징 미공개', { name: '카드지갑', color: '검정' }, '85874-1'],
  [
    '전체 기록 확장',
    { facility: 'misa', name: '천체망원경', all: true },
    '85930-11',
  ],
  ['품목 분류', { category: '안경·잡화' }, '85841-1'],
  ['종료일만 입력', { to: '2026-11-18' }, '85874-1'],
];
for (const [label, q, id] of cases)
  test(label, () => assert.equal(search(items, q, today)[0]?.id, id));
test('특징 미공개 품목에 특징 일치 단서 미표시', () => {
  const [row] = search(items, { name: '카드지갑', color: '검정' }, today);
  assert.ok(!row.reasons.includes('공개 특징 유사'));
});
test('검수 자료 재반영 및 중복 식별자 검출', () => {
  const data = readCatalog();
  validate(data);
  validate(data);
  data.items.push(data.items[0]);
  assert.throws(() => validate(data));
});
test('원문 누락 자료 반영 차단', () => {
  const data = readCatalog();
  data.items[0].sourceUrl = '';
  assert.throws(() => validate(data));
});
test('시설별 예방 통계와 방문 유형 반영', () => {
  const result = prevention(items, 'misa', 'sport', 'leave');
  assert.equal(result.total, items.filter((i) => i.facility === 'misa').length);
  assert.equal(
    result.categories.reduce((n, [, count]) => n + count, 0),
    result.total,
  );
  assert.ok(result.checklist.some((s) => s.includes('탈의실')));
});
