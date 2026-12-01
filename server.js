import { prevention } from './public/prevention.js';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readCatalog, search } from './lib/catalog.js';

function respond(res, code, body, type = 'application/json; charset=utf-8') {
  res.writeHead(code, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy':
      "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  });
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
}
async function query(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8192) throw new RangeError('입력 내용이 너무 깁니다.');
    chunks.push(chunk);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString());
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw new RangeError('검색 조건을 확인하세요.');
  return body;
}
function validateQuery(q) {
  for (const [key, val] of Object.entries(q)) {
    if (key === 'all') {
      if (typeof val !== 'boolean')
        throw new RangeError('전체 기록 조건을 확인하세요.');
      continue;
    }
    if (typeof val !== 'string' || val.length > 160)
      throw new RangeError('검색 조건은 160자 이내로 입력하세요.');
  }
  for (const value of [q.from, q.to].filter(Boolean)) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value
    )
      throw new RangeError('날짜를 확인하세요.');
  }
  if (q.from && q.to && q.from > q.to)
    throw new RangeError('종료일은 시작일 이후로 선택하세요.');
}
export function makeServer() {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        const { items, guidance } = readCatalog();
        if (url.pathname === '/api/matches' && req.method === 'POST') {
          const q = await query(req);
          validateQuery(q);
          return respond(res, 200, { items: search(items, q) });
        }
        if (req.method !== 'GET')
          return respond(res, 405, { error: '지원하지 않는 요청입니다.' });
        if (url.pathname === '/api/catalog')
          return respond(res, 200, { items, guidance });
        if (url.pathname === '/api/prevention')
          return respond(
            res,
            200,
            prevention(
              items,
              url.searchParams.get('facility'),
              url.searchParams.get('visitType'),
              url.searchParams.get('phase'),
            ),
          );
        if (url.pathname === '/api/guidance')
          return respond(res, 200, guidance);
        if (url.pathname === '/api/lost-items') {
          const q = Object.fromEntries(url.searchParams);
          validateQuery(q);
          const rows = search(items, { ...q, name: q.q || q.name }).filter(
            (i) =>
              (!q.from || (i.foundAt || i.postedAt) >= q.from) &&
              (!q.to || (i.foundAt || i.postedAt) <= q.to),
          );
          const limit = Math.min(100, Math.max(1, parseInt(q.limit) || 20));
          const page = Math.max(1, parseInt(q.page) || 1);
          return respond(res, 200, {
            items: rows.slice((page - 1) * limit, page * limit),
            pagination: { total: rows.length, page, limit },
          });
        }
        const item = items.find((i) => '/api/items/' + i.id === url.pathname);
        return respond(
          res,
          item ? 200 : 404,
          item || { error: '기록을 찾을 수 없습니다.' },
        );
      }
      if (req.method !== 'GET' && req.method !== 'HEAD')
        return respond(res, 405, { error: '지원하지 않는 요청입니다.' });
      const files = {
        '/app.js': 'text/javascript',
        '/styles.css': 'text/css',
        '/guide.js': 'text/javascript',
        '/prevention.js': 'text/javascript',
        '/mark.svg': 'image/svg+xml',
      };
      const asset = Object.hasOwn(files, url.pathname);
      const known =
        /^\/(?:find(?:\/results)?|items\/[a-z0-9-]+|prevention|guidance|about|privacy)?$/.test(
          url.pathname,
        );
      const file = new URL(
        './public' + (asset ? url.pathname : '/index.html'),
        import.meta.url,
      );
      respond(
        res,
        asset || known ? 200 : 404,
        await readFile(file),
        (asset ? files[url.pathname] : 'text/html') + '; charset=utf-8',
      );
    } catch (error) {
      const invalid =
        error instanceof SyntaxError || error instanceof RangeError;
      respond(res, invalid ? 400 : 500, {
        error: invalid
          ? '검색 조건과 날짜 범위를 확인해 주세요.'
          : '자료를 불러올 수 없습니다.',
      });
    }
  });
}
if (import.meta.main) {
  const port = Number(process.env.PORT || 4173);
  makeServer().listen(port, process.env.HOST || '127.0.0.1', () =>
    console.log('Re:Find · http://localhost:' + port),
  );
}
