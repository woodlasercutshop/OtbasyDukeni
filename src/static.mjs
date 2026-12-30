// Домашний сервер приложения без базы: Scanner Product. Он отдаёт страницы и адреса магазинов.
// Адреса магазинов пишет программа установки в файл stores.json. Магазин не стоит на этом ноутбуке: сканер берёт адрес из config.js.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { promisify } from 'node:util';
const E = process.env, WWW = E.SHOP_WWW, SOCK = E.SHOP_SOCK, STORES = path.join(E.SHOP_FILES, '..', 'stores.json'), br = promisify(zlib.brotliCompress), gz = promisify(zlib.gzip), PACK = new Map();
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', webmanifest: 'application/manifest+json; charset=utf-8', png: 'image/png', txt: 'text/plain; charset=utf-8', bin: 'application/octet-stream' };
const BASE = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' };
const stores = () => { try { const s = JSON.parse(fs.readFileSync(STORES, 'utf8')); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
async function serve(q, s) {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://home').pathname); } catch { p = '/?'; }
  const out = (c, b, h = {}) => { s.writeHead(c, { ...BASE, ...h, ...(c === 304 ? {} : { 'Content-Length': Buffer.byteLength(b) }) }); s.end(q.method === 'HEAD' ? undefined : b); };
  if (p === '/health') return out(200, '{"ok":true}', { 'Content-Type': MIME.json, 'Cache-Control': 'no-store' });
  if (q.method !== 'GET' && q.method !== 'HEAD') return out(405, '');
  if (p.endsWith('/')) p += 'index.html';
  const type = MIME[p.split('.').pop()], none = () => out(404, 'Страница не найдена', { 'Content-Type': MIME.txt }); if (!type || !/^(\/[\w-]+)*\/[\w-][\w.-]*$/.test(p)) return none();
  const f = WWW + p; let st; try { st = await fs.promises.stat(f); } catch { return none(); } if (!st.isFile()) return none();
  if (p === '/config.js') {
    const t = await fs.promises.readFile(f, 'utf8') + `\n// Домашний сервер: адреса магазинов, которые стоят на нём.\nfor (const s of window.JSCAN.STORES) Object.assign(s, (${JSON.stringify(stores()).replace(/</g, '\\u003c')})[s.id] || {});\n`;
    return out(200, t, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
  }
  const tag = `"${st.ino.toString(36)}-${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`, h = { 'Content-Type': type, ETag: tag, Vary: 'Accept-Encoding', 'Cache-Control': /\.(png|bin)$/.test(p) ? 'public, max-age=86400' : 'no-cache' };
  if ((q.headers['if-none-match'] || '').split(/\s*,\s*/).some(x => x.replace(/^W\//, '') === tag)) return out(304, '', h);
  if (st.size > 900 && !/\.(png|bin)$/.test(p)) {
    const ae = String(q.headers['accept-encoding'] || ''), e = /\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : '';
    if (e) { const k = e + f + tag; let b = PACK.get(k); if (!b) { const d = await fs.promises.readFile(f); b = await (e === 'br' ? br(d, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } }) : gz(d)); if (PACK.size > 200) PACK.clear(); PACK.set(k, b); } return out(200, b, { ...h, 'Content-Encoding': e }); }
  }
  s.writeHead(200, { ...BASE, ...h, 'Content-Length': st.size }); if (q.method === 'HEAD') return s.end();
  fs.createReadStream(f).on('error', () => s.destroy()).pipe(s);
}
fs.rmSync(SOCK, { force: true });
const srv = http.createServer((q, s) => serve(q, s).catch(e => { console.error('Запрос:', e.message); if (!s.headersSent) s.writeHead(500); s.end(); }));
srv.requestTimeout = 60000; srv.headersTimeout = 15000; srv.keepAliveTimeout = 65000; srv.listen(SOCK, () => { fs.chmodSync(SOCK, 0o600); console.log('Сервер сканера готов.'); });
for (const x of ['SIGTERM', 'SIGINT']) process.on(x, () => { srv.close(); srv.closeIdleConnections(); setTimeout(() => process.exit(0), 3000).unref(); });
