import { readFile, writeFile, rename, rm } from 'node:fs/promises';
import { catalogPath } from '../lib/catalog.js';
import { randomUUID } from 'node:crypto';

const allowed = new Set(['www.ksponco.or.kr', 'www.data.go.kr']);
function official(value) {
  const url = new URL(value);
  return url.protocol === 'https:' && allowed.has(url.hostname) && !url.username && !url.password;
}
export function validate(data) {
  const ids = new Set();
  if (!Array.isArray(data.items) || !data.items.length) throw Error('검수된 품목이 필요합니다.');
  for (const row of data.items) {
    if (!/^[a-z0-9-]+$/.test(row.id) || ids.has(row.id) || !official(row.sourceUrl)
      || !['olympic','misa'].includes(row.facility) || !row.name || !row.category
      || !Number.isFinite(Date.parse(row.checkedAt)) || !Number.isFinite(Date.parse(row.foundAt || row.postedAt))
      || ['name','category','place','office','status','description'].some(k => typeof row[k] !== 'string')) {
      throw Error('품목 필드, 날짜, 출처 또는 중복 식별자를 확인하세요.');
    }
    ids.add(row.id);
  }
  const g = data.guidance;
  if (![g.olympic,g.misa,g.venue,g.integrated,g.portal,g.misaNotice.url].every(official)
    || !Object.values(g.offices).length || !g.hours || !g.misaNotice.phone || !Number.isFinite(Date.parse(g.checkedAt))) throw Error('문의처 설정을 확인하세요.');
}
if (import.meta.main) {
  if (!process.argv[2]) throw Error('사용법: npm run sync -- 검수자료.json');
  const data = JSON.parse(await readFile(process.argv[2], 'utf8'));
  validate(data);
  const temp = new URL('./' + randomUUID() + '.tmp', catalogPath);
  try {
    await writeFile(temp, JSON.stringify(data, null, 2) + '\n');
    await rename(temp, catalogPath);
  } finally {
    await rm(temp, {force:true});
  }
  console.log('검수 자료 반영 완료 · ' + data.items.length + '건');
}
