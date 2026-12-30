// Домашний сервер одного магазина. Каждый магазин имеет свою программу, свою базу, свои фото и свой адрес.
// Сборка src/build.mjs делает отдельный файл для каждого магазина: rise, woodlasercut, jasmin, bot (бот контроля сайтов).
// Сервер отвечает на те же запросы, что и Supabase: /rest/v1, /auth/v1, /storage/v1, /functions/v1.
// Поэтому код магазинов не меняется. База: PostgreSQL через файл-сокет. Фото: папка на диске.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import zlib from 'node:zlib'; import { promisify } from 'node:util';
import postgres from 'postgres';
import { parts } from 'app:parts';   // функции только этого магазина

const E = process.env, FILES = E.SHOP_FILES, WWW = E.SHOP_WWW, SOCK = E.SHOP_SOCK, BASE = E.SHOP_BASE.replace(/\/+$/, ''), IN = 'http://home', TG = E.SHOP_TELEGRAM || 'https://api.telegram.org';
const DB = { host: E.SHOP_PGHOST || '/var/run/postgresql', port: +E.SHOP_PGPORT || 5432, database: E.SHOP_DB, username: E.SHOP_DB, onnotice: () => {}, prepare: false, connection: { statement_timeout: 20000, idle_in_transaction_session_timeout: 30000 } };
const sql = postgres({ ...DB, max: 8, idle_timeout: 120 });
const SERVICE = 'home-' + crypto.randomBytes(32).toString('hex');
const log = (...a) => console.log(...a), br = promisify(zlib.brotliCompress), gz = promisify(zlib.gzip), sleep = ms => new Promise(r => setTimeout(r, ms));
let JWT, LIVE = false;
// Особенности магазинов. Имя APP задаёт сборка.
const IS = { rise: APP === 'rise', wood: APP === 'woodlasercut', jasmin: APP === 'jasmin', bot: APP === 'bot', zharnama: APP === 'zharnama' };

// ---------- Ответы ----------
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, prefer, accept, range, x-client-info', 'Access-Control-Allow-Methods': 'GET, HEAD, POST, PATCH, PUT, DELETE, OPTIONS', 'Access-Control-Max-Age': '86400' };
const raw = (text, status = 200, h = {}) => new Response(text, { status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...h } });
const reply = (x, status = 200) => raw(JSON.stringify(x), status);
class Bad extends Error { constructor(status, message, code = '') { super(message); this.status = status; this.code = code; } }
const PG = { 42501: 0, 23505: 409, 23503: 409, '42P01': 404, 42883: 404, 40001: 409, 57014: 504 };
function fail(e, who) {
  if (e instanceof Bad) return reply({ code: e.code, error_code: e.code, message: e.message, msg: e.message }, e.status);
  if (e?.severity_local || e?.severity) return reply({ code: e.code, message: e.message, details: null, hint: null }, e.code === '42501' ? (who?.role === 'anon' ? 401 : 403) : PG[e.code] ?? (/^(08|53|57|58|XX)/.test(e.code) ? 503 : 400));
  console.error('Ошибка:', e?.message || e); return reply({ code: 'server', message: 'Server error' }, 500);
}

// ---------- Кто спрашивает ----------
const b64 = x => Buffer.from(x).toString('base64url'), hmac = x => crypto.createHmac('sha256', JWT).update(x).digest('base64url');
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const ANON = { role: 'anon', claims: '{"role":"anon"}' }, ROOT = { role: 'service_role', claims: '{"role":"service_role"}' };
function token(u) {
  const now = Math.floor(Date.now() / 1000), body = `${b64('{"alg":"HS256","typ":"JWT"}')}.${b64(JSON.stringify({ iss: 'home', sub: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, iat: now, exp: now + 3600 }))}`;
  return body + '.' + hmac(body);
}
function who(h) {
  const key = h.get('apikey') || '', t = (h.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
  if (eq(key, SERVICE) || eq(t, SERVICE)) return ROOT;
  if (!t || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(t)) return ANON;
  const [a, b, c] = t.split('.'); let p; try { p = JSON.parse(Buffer.from(b, 'base64url')); } catch { throw new Bad(401, 'Invalid JWT', 'PGRST301'); }
  if (p.role === 'anon') return ANON;                                  // открытый ключ сайта, прав не даёт
  if (!eq(hmac(`${a}.${b}`), c) || p.role !== 'authenticated') throw new Bad(401, 'Invalid JWT', 'PGRST301');
  if (p.exp < Date.now() / 1000) throw new Bad(401, 'JWT expired', 'PGRST303');
  return { role: 'authenticated', sub: p.sub, claims: JSON.stringify({ sub: p.sub, role: p.role, email: p.email }) };
}
// Каждый запрос выполняется с правами гостя, пользователя или сервера. Права проверяет база.
const as = (w, f) => sql.begin(async t => { await t`select set_config('role', ${w.role}, true), set_config('request.jwt.claims', ${w.claims}, true)`; return f(t); });

// ---------- /rest/v1: таблицы и функции базы ----------
const T = new Map(), F = new Map(), id = x => '"' + String(x).replace(/"/g, '""') + '"';
async function catalog() {
  T.clear(); F.clear();
  for (const r of await sql`select c.relname t, array_agg(a.attname::text) c from pg_class c join pg_attribute a on a.attrelid = c.oid where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped group by 1`) T.set(r.t, new Set(r.c));
  for (const r of await sql`select p.proname n, coalesce(p.proargnames, '{}') a, array(select format_type(x, null) from unnest(p.proargtypes) with ordinality q(x, i) order by i) t, p.prorettype = 'void'::regtype v from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype`) F.set(r.n, { args: r.t.map((t, i) => [r.a[i], t]), void: r.v });
}
const col = (t, c) => { if (!T.get(t).has(c)) throw new Bad(400, `column ${t}.${c} does not exist`, '42703'); return id(c); };
const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };
function cond(t, c, x, arg) {
  const m = /^(not\.)?(eq|neq|gt|gte|lt|lte|like|ilike|is|in)\.([\s\S]*)$/.exec(x); if (!m) throw new Bad(400, 'failed to parse filter', 'PGRST100');
  const [, no, op, v] = m, k = col(t, c); let s;
  if (op === 'is') { if (!/^(null|true|false)$/.test(v)) throw new Bad(400, 'failed to parse filter', 'PGRST100'); s = `${k} is ${v}`; }
  else if (op === 'in') { const l = list(v.replace(/^\(|\)$/g, '')); s = l.length ? `${k}::text in (${l.map(arg).join(',')})` : 'false'; }
  else if (op === 'like' || op === 'ilike') s = `${k}::text ${op} ${arg(v.replace(/\*/g, '%'))}`;
  else s = `${k} ${OPS[op]} (json_populate_record(null::public.${id(t)}, json_build_object('${c.replace(/'/g, "''")}', ${arg(v)}))).${id(c)}`;
  return no ? `not (${s})` : s;
}
// Разделяет список через запятую. Кавычки защищают запятые внутри значения.
function list(s) { const o = []; let c = '', q = false, any = false; for (let i = 0; i < s.length; i++) { const x = s[i]; if (q && x === '\\') c += s[++i] ?? ''; else if (x === '"') { q = !q; any = true; } else if (x === ',' && !q) { o.push(c); c = ''; } else c += x; } if (c || any || o.length) o.push(c); return o; }
function where(t, q, arg) {
  const w = [];
  for (const [k, v] of q) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    if (k === 'or' || k === 'and') { w.push('(' + orlist(v).map(x => { const i = x.indexOf('.'); return cond(t, x.slice(0, i), x.slice(i + 1), arg); }).join(` ${k} `) + ')'); continue; }
    w.push(cond(t, k, v, arg));
  }
  return w.length ? ' where ' + w.join(' and ') : '';
}
function orlist(v) { const s = v.replace(/^\(|\)$/g, ''), o = []; let c = '', q = false; for (let i = 0; i < s.length; i++) { const x = s[i]; if (x === '\\' && q) { c += s[++i] ?? ''; continue; } if (x === '"') { q = !q; continue; } if (x === ',' && !q) { o.push(c); c = ''; } else c += x; } o.push(c); return o; }
const LIM = 1000;
async function rest(req, url, w) {
  const name = decodeURIComponent(url.pathname.slice(9)), q = url.searchParams, m = req.method;
  if (name.startsWith('rpc/')) {
    const f = F.get(name.slice(4)); if (!f || m !== 'POST') throw new Bad(404, `Could not find the function public.${name.slice(4)}`, 'PGRST202');
    const p = JSON.parse(await req.text() || '{}'), keys = Object.keys(p); if (keys.some(k => !f.args.some(a => a[0] === k))) throw new Bad(404, `Could not find the function public.${name.slice(4)}(${keys})`, 'PGRST202');
    const use = f.args.filter(a => keys.includes(a[0])), call = `public.${id(name.slice(4))}(${use.map(a => `${id(a[0])} := x.${id(a[0])}`).join(', ')})`;
    const src = use.length ? `from json_to_record($1::text::json) x(${use.map(a => `${id(a[0])} ${a[1]}`).join(', ')})` : '';
    const r = await as(w, t => t.unsafe(f.void ? `select ${call}::text r ${src}` : `select to_json(${call})::text r ${src}`, use.length ? [JSON.stringify(p)] : []));
    return f.void ? new Response(null, { status: 204, headers: CORS }) : raw(r[0].r ?? 'null');
  }
  if (!T.has(name)) throw new Bad(404, `Could not find the table 'public.${name}'`, 'PGRST205');
  const tab = `public.${id(name)}`, A = [], arg = v => { A.push(String(v)); return `$${A.length}::text`; }, sel = q.get('select') || '*', cols = sel === '*' ? '*' : sel.split(',').map(c => col(name, c.trim())).join(', ');
  const back = /return=representation/.test(req.headers.get('prefer') || '');
  const out = async (text, st) => { const r = await as(w, t => t.unsafe(text, A)); return back || m === 'GET' ? raw(r[0].r, st) : new Response(null, { status: st === 200 ? 204 : st, headers: CORS }); };
  const wrap = s => back ? `with x as (${s} returning ${cols}) select coalesce(json_agg(x), '[]')::text r from x` : s;
  if (m === 'GET' || m === 'HEAD') {
    const ord = (q.get('order') || '').split(',').filter(Boolean).map(o => { const [c, ...d] = o.split('.'); return `${col(name, c)}${d.includes('desc') ? ' desc' : ''}${d.includes('nullsfirst') ? ' nulls first' : d.includes('nullslast') ? ' nulls last' : ''}`; });
    const n = k => { const v = q.get(k); if (v === null) return null; if (!/^\d{1,9}$/.test(v)) throw new Bad(400, 'bad ' + k, 'PGRST100'); return +v; };
    return out(`select coalesce(json_agg(x), '[]')::text r from (select ${cols} from ${tab}${where(name, q, arg)}${ord.length ? ' order by ' + ord.join(', ') : ''} limit ${Math.min(n('limit') ?? LIM, LIM)} offset ${n('offset') ?? 0}) x`, 200);
  }
  if (m === 'DELETE') { const c = where(name, q, arg); if (!c) throw new Bad(400, 'DELETE requires a WHERE clause', '21000'); return out(wrap(`delete from ${tab}${c}`), 200); }
  const body = JSON.parse(await req.text() || 'null'), rows = Array.isArray(body) ? body : [body]; if (!rows.length || rows.some(r => !r || typeof r !== 'object')) throw new Bad(400, 'Empty or invalid json', 'PGRST102');
  const keys = Object.keys(rows[0]), names = keys.map(k => col(name, k));
  if (m === 'PATCH') {
    if (!keys.length) throw new Bad(400, 'Empty update', 'PGRST102'); const p = arg(JSON.stringify(rows[0])), c = where(name, q, arg); if (!c) throw new Bad(400, 'UPDATE requires a WHERE clause', '21000');
    return out(wrap(`update ${tab} set ${names.map(k => `${k} = (json_populate_record(null::${tab}, ${p}::json)).${k}`).join(', ')}${c}`), 200);
  }
  if (m !== 'POST') throw new Bad(405, 'Method not allowed');
  let conf = ''; const on = q.get('on_conflict');
  if (/resolution=merge-duplicates/.test(req.headers.get('prefer') || '')) { const k = (on || 'id').split(',').map(c => col(name, c)); conf = ` on conflict (${k}) do update set ${names.map(c => `${c} = excluded.${c}`).join(', ')}`; }
  return out(wrap(`insert into ${tab}(${names}) select ${names} from json_populate_recordset(null::${tab}, ${arg(JSON.stringify(rows))}::json)${conf}`), 201);
}

// ---------- /auth/v1: вход «Жасмин» ----------
const sha = x => crypto.createHash('sha256').update(x).digest();
const HITS = new Map(); setInterval(() => { const n = Date.now(); for (const [k, v] of HITS) if (v.end < n) HITS.delete(k); }, 60000).unref();
function busy(k, max, ms) { const n = Date.now(), v = HITS.get(k); if (!v || v.end < n) { HITS.set(k, { n: 1, end: n + ms }); return false; } return ++v.n > max; }
const peek = (k, max) => { const v = HITS.get(k); return !!v && v.end > Date.now() && v.n >= max; };
const user = u => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.email_confirmed_at, created_at: u.created_at, updated_at: u.updated_at });
async function session(t, u, family) {
  const rt = crypto.randomBytes(24).toString('base64url'); await t`insert into auth.tokens(hash, user_id, family) values (${sha(rt)}, ${u.id}, ${family || crypto.randomUUID()})`;
  await t`update auth.users set last_sign_in_at = now() where id = ${u.id}`;
  return reply({ access_token: token(u), token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: rt, user: user(u) });
}
async function auth(req, url, w, ip) {
  const a = url.pathname.slice(9), m = req.method, p = m === 'GET' ? {} : JSON.parse(await req.text() || '{}'), mail = String(p.email || '').trim().toLowerCase(), pass = p.password;
  if (a === 'health') return reply({ ok: true });
  if (a === 'token' && m === 'POST' && url.searchParams.get('grant_type') === 'password') {
    const wrong = () => new Bad(400, 'Invalid login credentials', 'invalid_credentials');
    if (peek('f:' + mail, 10) || busy('ip:' + ip, 60, 600000)) throw new Bad(429, 'Too many attempts. Wait 10 minutes.', 'over_request_rate_limit');
    if (typeof pass !== 'string' || pass.length > 200) throw wrong();
    const [u] = await sql`select *, encrypted_password = extensions.crypt(${pass}, encrypted_password) ok from auth.users where email = ${mail} and encrypted_password <> ''`;
    if (!u?.ok) { busy('f:' + mail, 10, 600000); throw wrong(); }
    if (!u.email_confirmed_at) throw new Bad(400, 'Email not confirmed', 'email_not_confirmed');
    HITS.delete('f:' + mail); return sql.begin(t => session(t, u));
  }
  if (a === 'token' && m === 'POST' && url.searchParams.get('grant_type') === 'refresh_token') {
    if (busy('rt:' + ip, 300, 600000)) throw new Bad(429, 'Too many attempts', 'over_request_rate_limit');
    const r = await sql.begin(async t => {
      const [k] = await t`select * from auth.tokens where hash = ${sha(String(p.refresh_token || ''))} for update`; if (!k) return null;
      // Ключ продления работает один раз. Минута запаса нужна для двух открытых вкладок.
      if (k.used_at && Date.now() - new Date(k.used_at) > 60000) { await t`delete from auth.tokens where family = ${k.family}`; return null; }
      const [u] = await t`select * from auth.users where id = ${k.user_id}`; await t`update auth.tokens set used_at = coalesce(used_at, now()) where hash = ${k.hash}`; return session(t, u, k.family);
    });
    if (!r) throw new Bad(400, 'Invalid Refresh Token: Refresh Token Not Found', 'refresh_token_not_found'); return r;
  }
  if (a === 'signup' && m === 'POST') {
    if (busy('up:' + ip, 20, 600000)) throw new Bad(429, 'Too many attempts', 'over_request_rate_limit');
    if (!/^7\d{10}@otbasy\.app$/.test(mail)) throw new Bad(400, 'Unable to validate email address', 'email_address_invalid');
    if (typeof pass !== 'string' || pass.length < 6 || pass.length > 72) throw new Bad(422, 'Password should be at least 6 characters.', 'weak_password');
    try { return await sql.begin(async t => { const [u] = await t`insert into auth.users(email, encrypted_password, email_confirmed_at) values (${mail}, extensions.crypt(${pass}, extensions.gen_salt('bf', 10)), now()) returning *`; return session(t, u); }); }
    catch (e) { if (e.code === '23505') throw new Bad(422, 'User already registered', 'user_already_exists'); if (e.code === 'P0001') throw new Bad(500, e.message, 'unexpected_failure'); throw e; }
  }
  if (a === 'user') {
    if (w.role !== 'authenticated') throw new Bad(401, 'This endpoint requires a valid Bearer token', 'no_authorization');
    if (m === 'PUT') {
      if (typeof pass !== 'string' || pass.length < 6 || pass.length > 72) throw new Bad(422, 'Password should be at least 6 characters.', 'weak_password');
      await sql`update auth.users set encrypted_password = extensions.crypt(${pass}, extensions.gen_salt('bf', 10)), updated_at = now() where id = ${w.sub}`;
    } else if (m !== 'GET') throw new Bad(405, 'Method not allowed');
    const [u] = await sql`select * from auth.users where id = ${w.sub}`; if (!u) throw new Bad(403, 'User from sub claim in JWT does not exist', 'user_not_found'); return reply(user(u));
  }
  if (a === 'logout' && w.role === 'authenticated') { await sql`delete from auth.tokens where user_id = ${w.sub}`; return new Response(null, { status: 204, headers: CORS }); }
  throw new Bad(404, 'Not found');
}

// ---------- /storage/v1: фото ----------
const BUCKETS = { rise: { media: { open: true, max: 6 << 20 }, private: { max: 6 << 20 } }, woodlasercut: { 'wlc-media': { open: true, max: 6 << 20 }, 'wlc-private': { max: 6 << 20 } }, jasmin: { photos: { open: true, max: 5 << 20 } }, zharnama: { ads: { open: true, max: 400 << 10 } } }[APP] || {};
const file = (b, n) => { if (!Object.hasOwn(BUCKETS, b) || !/^(?:[A-Za-z0-9_-]+\/){0,3}[A-Za-z0-9_-]+\.[a-z0-9]{2,5}$/.test(n)) throw new Bad(400, 'Invalid key', 'InvalidKey'); return path.join(FILES, b, n); };
// Вид файла определяют первые байты, а не имя. Другие файлы сервер не принимает.
const kind = b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? 'image/jpeg' : b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'image/png' : b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : '';
async function give(b, n, cache) {
  let d; try { d = await fs.promises.readFile(file(b, n)); } catch (e) { if (e.code === 'ENOENT' || e.code === 'EISDIR') throw new Bad(404, 'Object not found', 'NoSuchKey'); throw e; }
  return raw(d, 200, { 'Content-Type': kind(d) || 'application/octet-stream', 'Cache-Control': cache, 'Content-Security-Policy': "default-src 'none'", 'X-Content-Type-Options': 'nosniff' });
}
async function put(f, d) {
  await fs.promises.mkdir(path.dirname(f), { recursive: true }); const tmp = `${f}.${crypto.randomBytes(4).toString('hex')}.tmp`, h = await fs.promises.open(tmp, 'wx', 0o600);
  try { await h.writeFile(d); await h.sync(); } finally { await h.close(); }
  try { await fs.promises.link(tmp, f); } catch (e) { if (e.code === 'EEXIST') throw new Bad(409, 'The resource already exists', 'Duplicate'); throw e; } finally { await fs.promises.unlink(tmp); }
}
async function storage(req, url, w, ip) {
  const p = decodeURIComponent(url.pathname.slice(12)); let m;
  if ((m = /^object\/public\/([\w-]+)\/(.+)$/.exec(p)) && (req.method === 'GET' || req.method === 'HEAD')) { if (!BUCKETS[m[1]]?.open) throw new Bad(404, 'Bucket not found'); return give(m[1], m[2], 'public, max-age=31536000, immutable'); }
  if ((m = /^object\/sign\/([\w-]+)\/(.+)$/.exec(p))) {
    file(m[1], m[2]); const mark = x => hmac(`file|${m[1]}/${m[2]}|${x}`).slice(0, 43);
    if (req.method === 'GET') { const [x, s] = (url.searchParams.get('token') || '').split('.'); if (!x || !s || !eq(mark(x), s) || +x < Date.now()) throw new Bad(400, 'InvalidJWT', 'InvalidJWT'); return give(m[1], m[2], 'private, max-age=600'); }
    if (req.method !== 'POST' || w !== ROOT) throw new Bad(403, 'Access denied'); const t = Date.now() + 1000 * Math.min(3600, +JSON.parse(await req.text() || '{}').expiresIn || 600); return reply({ signedURL: `/object/sign/${m[1]}/${m[2]}?token=${t}.${mark(t)}` });
  }
  if ((m = /^object\/([\w-]+)\/(.+)$/.exec(p)) && req.method === 'POST') {
    // ShielyZharnama: фото объявления загружает страница без ключа входа, как в Supabase. Имя случайное, размер ограничен.
    const guest = IS.zharnama && m[1] === 'ads' && /^[0-9a-f-]{36}\.(webp|jpg)$/.test(m[2]);
    if (w !== ROOT && !guest && !(w.role === 'authenticated' && m[1] === 'photos')) throw new Bad(403, 'new row violates row-level security policy', 'AccessDenied');
    if (w !== ROOT && busy('up:' + (w.sub || ip), guest ? 60 : 300, 3600000)) throw new Bad(429, 'Too many files');
    const f = file(m[1], m[2]), d = Buffer.from(await req.arrayBuffer()); if (d.length > BUCKETS[m[1]].max) throw new Bad(413, 'The object exceeded the maximum allowed size', 'EntityTooLarge');
    if (!kind(d)) throw new Bad(415, 'mime type is not supported', 'InvalidMimeType'); await put(f, d); return reply({ Key: `${m[1]}/${m[2]}`, Id: crypto.randomUUID() });
  }
  throw new Bad(404, 'Not found');
}

// ---------- /functions/v1: функции магазинов без изменений ----------
// Функция обращается к «своей Supabase» с ключом сервера. Такой запрос остаётся внутри этой программы.
async function near(input, init) {
  const u = String(input?.url ?? input);
  if (u.startsWith(IN + '/telegram/')) return telegram(u.slice(IN.length + 9), init);
  if (u.startsWith(BASE + '/') || u.startsWith(IN + '/')) { const h = new Headers(init?.headers); if (h.get('apikey') === SERVICE || u.startsWith(IN)) return route(new Request(u.startsWith(IN) ? u : IN + u.slice(BASE.length), init), 'home'); }
  return fetch(input, init);
}
const FN = {}; globalThis.__home = near;
function boot() {
  const env = { SUPABASE_URL: BASE, SUPABASE_SERVICE_ROLE_KEY: SERVICE, ANTHROPIC_API_KEY: E.ANTHROPIC_API_KEY, TELEGRAM_BOT_TOKEN: E.TELEGRAM_BOT_TOKEN, TELEGRAM_API: IN + '/telegram' };
  for (const [n, f] of Object.entries(parts)) f({ env: { get: k => env[k] || undefined }, serve: h => { FN[n] = h; } }, near);
}
async function functions(req, url) {
  const n = url.pathname.slice(14).split('/')[0]; if (!Object.hasOwn(FN, n)) throw new Bad(404, 'Requested function was not found', 'NOT_FOUND'); return FN[n](req);
}

// ---------- Telegram: сервер сам забирает сообщения ----------
// Telegram не отправляет сообщения на порт этого сервера. Поэтому сервер спрашивает Telegram.
async function telegram(p, init) { return /\/setWebhook$/.test(p) ? reply({ ok: true, result: true }) : fetch(TG + p, init); }
async function poll() {
  const tk = E.TELEGRAM_BOT_TOKEN; if (!tk || !IS.bot) return; const mark = crypto.createHmac('sha256', tk).update('webhook').digest('hex').slice(0, 40); let off = 0, clean = false;
  const ask = (m, b, ms) => fetch(`${TG}/bot${tk}/${m}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b), signal: AbortSignal.timeout(ms) }).then(r => r.json());
  for (;;) {
    if (!LIVE) { await sleep(5000); continue; }
    try {
      if (!clean) clean = !!(await ask('deleteWebhook', {}, 15000)).ok;
      const r = await ask('getUpdates', { offset: off, timeout: 50, allowed_updates: ['message', 'callback_query', 'my_chat_member'] }, 65000); if (!r.ok) { clean = false; await sleep(15000); continue; }
      for (const u of r.result) { off = u.update_id + 1; const x = await FN['site-bot'](new Request(IN + '/functions/v1/site-bot?tg=1', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-telegram-bot-api-secret-token': mark }, body: JSON.stringify(u) })); await x.text(); }
    } catch (e) { if (e.name !== 'TimeoutError') await sleep(10000); }
  }
}

// ---------- Работа по расписанию ----------
const kv = async (k, v) => v === undefined ? (await sql`select value from home.kv where key = ${k}`)[0]?.value : void await sql`insert into home.kv values (${k}, ${v}) on conflict (key) do update set value = excluded.value`;
const post = (n, body, h = {}) => FN[n](new Request(`${IN}/functions/v1/${n}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(body) })).then(r => r.text());
let queueing = null;
const queue = () => queueing ||= (async () => { for (;;) { const [q] = await sql`delete from net.queue where id = (select min(id) from net.queue) returning *`; if (!q) return; if (Date.now() - new Date(q.created_at) > 6 * 3600e3) continue; try { const r = await near(q.url, { method: 'POST', headers: q.headers || {}, body: JSON.stringify(q.body || {}) }); await r.text(); } catch (e) { console.error('Очередь:', e.message); } } })().catch(e => console.error('Очередь:', e.message)).finally(() => { queueing = null; });
const job = async (n, f) => { try { await f(); } catch (e) { console.error(`Расписание, ${n}:`, e.message); } };
async function clock() {
  let last = '';
  for (;;) {
    const d = new Date(), min = d.toISOString().slice(0, 16);
    if (min !== last) {
      last = min; await job('режим', async () => { LIVE = await kv('mode') === 'live'; }); queue();
      if (LIVE) {
        const five = d.getUTCMinutes() % 5 === 0;
        if (IS.rise && five) await job('напоминания', async () => { await sql`select rise.reminders()`; await post('rise', { action: 'flush' }); });
        if (IS.wood && five) await job('напоминания', async () => { await sql`select wlc.reminders()`; await post('wlc', { action: 'flush' }); });
        // Каждый день в 09:00 по Алматы. Ноутбук был выключен: напоминание уходит после включения.
        const day = d.toISOString().slice(0, 10); if (IS.jasmin && d.getUTCHours() >= 4) await job('долги', async () => { if (await kv('debts') !== day) { await kv('debts', day); await sql`select public.debt_reminders()`; } });
        if (IS.bot) job('бот', async () => { const [k] = await sql`select value from bot.settings where key = 'tick_key'`; await post('site-bot', { action: 'tick' }, { 'x-bot-key': k?.value || '' }); });
      }
      if (d.getUTCMinutes() === 17) await job('ключи входа', async () => { await sql`delete from auth.tokens where used_at < now() - interval '1 day' or created_at < now() - interval '180 days'`; });
    }
    await sleep(5000);
  }
}

// ---------- Страницы ----------
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', webmanifest: 'application/manifest+json; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', ico: 'image/x-icon', txt: 'text/plain; charset=utf-8' };
const PACK = new Map();
async function pages(q, s, url) {
  let p; try { p = decodeURIComponent(url.pathname); } catch { p = '/?'; }
  const out = (c, b, h = {}) => { s.writeHead(c, { 'X-Content-Type-Options': 'nosniff', ...h }); s.end(q.method === 'HEAD' ? undefined : b); };
  if (q.method !== 'GET' && q.method !== 'HEAD') return out(405, '');
  if (p.endsWith('/')) p += 'index.html';
  const none = () => out(404, 'Страница не найдена', { 'Content-Type': MIME.txt });
  if (IS.bot || !/^(\/[\w-]+)*\/[\w-][\w.-]*$/.test(p)) return none();
  const type = MIME[p.split('.').pop()]; if (!type) return none();
  const f = WWW + p; let st; try { st = await fs.promises.stat(f); } catch { return none(); } if (!st.isFile()) return none();
  const tag = `"${st.ino.toString(36)}-${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`, h = { 'Content-Type': type, ETag: tag, Vary: 'Accept-Encoding', 'Cache-Control': /^(image|font)/.test(type) ? 'public, max-age=604800' : 'no-cache' };
  if ((q.headers['if-none-match'] || '').split(/\s*,\s*/).some(x => x.replace(/^W\//, '') === tag)) return out(304, '', h);
  if (st.size > 900 && !/^(image\/(png|jpeg|webp|x-icon)|font)/.test(type)) {
    const ae = String(q.headers['accept-encoding'] || ''), e = /\bbr\b/.test(ae) ? 'br' : /\bgzip\b/.test(ae) ? 'gzip' : '';
    if (e) { const k = e + f + tag; let b = PACK.get(k); if (!b) { const d = await fs.promises.readFile(f); b = await (e === 'br' ? br(d, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }) : gz(d)); if (PACK.size > 400) PACK.clear(); PACK.set(k, b); } return out(200, b, { ...h, 'Content-Encoding': e, 'Content-Length': b.length }); }
  }
  if (q.method === 'HEAD') return out(200, '', { ...h, 'Content-Length': st.size });
  s.writeHead(200, { 'X-Content-Type-Options': 'nosniff', ...h, 'Content-Length': st.size }); fs.createReadStream(f).on('error', () => s.destroy()).pipe(s);
}

// ---------- Вход запросов ----------
async function route(req, ip) {
  const url = new URL(req.url), p = url.pathname; let w;
  try {
    if (p.startsWith('/functions/v1/')) return await functions(req, url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    w = p.startsWith('/auth/v1/token') || p === '/auth/v1/signup' || p.startsWith('/storage/v1/object/public/') ? ANON : who(req.headers);
    if (p.startsWith('/rest/v1/')) return await rest(req, url, w);
    if (IS.jasmin && p.startsWith('/auth/v1/')) return await auth(req, url, w, ip);
    if (p.startsWith('/storage/v1/')) return await storage(req, url, w, ip);
    throw new Bad(404, 'Not found');
  } catch (e) { return e instanceof SyntaxError || e instanceof URIError ? reply({ message: 'Invalid request' }, 400) : fail(e, w); }
}
const MAX = 9 << 20;
async function serve(q, s) {
  const url = new URL(q.url, IN), p = url.pathname;
  if (p === '/health') { try { await sql`select 1 from home.kv limit 1`; s.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); return s.end('{"ok":true}'); } catch (e) { console.error('База:', e.message); s.writeHead(503); return s.end('{"ok":false}'); } }
  // Короткие адреса страниц магазина: api, fn, kaspi. Полные адреса остаются для сканера и бота.
  const own = { rise: ['api', 'rise'], woodlasercut: ['wlc_api', 'wlc'] }[APP], long = own && (p === '/api' ? '/rest/v1/rpc/' + own[0] : p === '/fn' ? '/functions/v1/' + own[1] : /^\/kaspi\/[0-9a-f]{64}\.xml$/.test(p) ? `/functions/v1/${own[1]}-kaspi/${p.slice(7)}` : '');
  if (long) { q.url = long; return serve(q, s); }
  // До переключения магазин виден только в сети Tailscale владельца. Адрес порта общий, поэтому это проверяет сам магазин.
  if (!LIVE && q.headers['tailscale-funnel-request']) { s.writeHead(503, { ...CORS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }); return s.end('Магазин ещё не открыт.'); }
  if (!/^\/(rest|auth|storage|functions)\/v1\//.test(p)) return pages(q, s, url);
  const ip = String(q.headers['x-forwarded-for'] || '').split(',').pop().trim() || 'local', h = new Headers();
  if (busy('all:' + ip, 900, 60000)) { s.writeHead(429, { ...CORS, 'Retry-After': '60' }); return s.end('{"message":"Too many requests"}'); }
  for (const [k, v] of Object.entries(q.headers)) if (!/^(host|connection|transfer-encoding|content-length|expect|upgrade|keep-alive|x-forwarded-for)$/.test(k)) h.set(k, Array.isArray(v) ? v.join(', ') : v);
  // Страница на этом же адресе: браузер не пишет Origin в запрос GET. Функция штрихкодов ждёт адрес сайта.
  if (!h.get('origin') && h.get('sec-fetch-site') === 'same-origin') h.set('origin', 'https://woodlasercutshop.github.io');
  h.set('x-forwarded-for', ip); if (h.get('apikey') === SERVICE) h.delete('apikey');
  const parts = []; let n = 0; for await (const c of q) { n += c.length; if (n > MAX) { s.writeHead(413, { ...CORS, Connection: 'close' }); s.end('{"message":"The object exceeded the maximum allowed size"}'); return q.destroy(); } parts.push(c); }
  if (n) h.set('content-length', n);
  const r = await route(new Request(IN + q.url, { method: q.method, headers: h, ...(n && !/^(GET|HEAD)$/.test(q.method) ? { body: Buffer.concat(parts) } : {}) }), ip);
  s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(q.method === 'HEAD' ? undefined : Buffer.from(await r.arrayBuffer()));
}

fs.mkdirSync(FILES, { recursive: true, mode: 0o700 });
for (let i = 0; ; i++) { try { await sql`select 1`; break; } catch (e) { if (i > 20) { console.error('База:', e.message); process.exit(1); } await sleep(1500); } }
JWT = await kv('jwt'); if (!JWT) { await kv('jwt', crypto.randomBytes(48).toString('base64url')); JWT = await kv('jwt'); }
await catalog(); boot(); LIVE = await kv('mode') === 'live';
await sql.listen('home_net', () => queue());
fs.rmSync(SOCK, { force: true });
const srv = http.createServer((q, s) => serve(q, s).catch(e => { console.error('Запрос:', e.message); if (!s.headersSent) s.writeHead(500, { ...CORS, 'Content-Type': 'application/json' }); s.end('{"message":"Server error"}'); }));
srv.requestTimeout = 90000; srv.headersTimeout = 15000; srv.keepAliveTimeout = 65000; srv.listen(SOCK, () => { fs.chmodSync(SOCK, 0o600); log(`Сервер ${APP} готов. Режим: ${LIVE ? 'рабочий' : 'проверка'}.`); });
clock(); poll();
const stop = () => { srv.close(); srv.closeIdleConnections(); setTimeout(() => process.exit(0), 4000).unref(); sql.end({ timeout: 3 }).finally(() => process.exit(0)); }; process.on('SIGTERM', stop); process.on('SIGINT', stop);
process.on('unhandledRejection', e => console.error('Ошибка:', e?.message || e));
