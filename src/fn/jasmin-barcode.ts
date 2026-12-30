// Поиск названия товара по штрихкоду в Национальном каталоге товаров РК (nct.gov.kz, открытый поиск без ключа).
// Функция только читает открытый каталог. Базу магазинов она не читает и не меняет. Вход продавца не нужен.
const NCT = Deno.env.get("NCT_URL") ?? "https://nct.gov.kz/api/integration/ofd/search_ofd/";
const SITE = Deno.env.get("SITE_ORIGIN") ?? "https://woodlasercutshop.github.io";
const cors = { "Access-Control-Allow-Origin": SITE, "Vary": "Origin", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "GET, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "content-type": "application/json; charset=utf-8" } });

// Защита от массовых запросов: только наш сайт, только верный код товара,
// с одного адреса 20 запросов в минуту и 400 в день, всего 60 в минуту. Ответ хранится сутки.
const MIN = 60_000, DAY = 86_400_000;
const hits = new Map<string, number[]>();
let all: number[] = [];
function busy(ip: string) {
  const now = Date.now(), a = (hits.get(ip) ?? []).filter((t) => now - t < DAY);
  all = all.filter((t) => now - t < MIN);
  if (a.length >= 400 || a.filter((t) => now - t < MIN).length >= 20 || all.length >= 60) return true;
  if (hits.size > 2000) hits.clear();
  a.push(now); hits.set(ip, a); all.push(now);
  return false;
}
function valid(c: string) {
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  const d = [...c].reverse().map(Number);
  return (10 - d.slice(1).reduce((s, v, i) => s + v * (i % 2 ? 1 : 3), 0) % 10) % 10 === d[0];
}
type Item = { ru: string | null; kk: string | null; ntin: string | null };
const memo = new Map<string, { at: number; items: Item[] }>();
// Неизвестный код каталог отдаёт как 404 или пустой список.
async function find(tin: string) {
  const get = () => fetch(NCT + "?tin=" + tin, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(9000) });
  let r = await get();
  if (r.status === 429) { await r.body?.cancel(); await new Promise((ok) => setTimeout(ok, 1500)); r = await get(); } // каталог просит подождать
  if (r.status === 404) return [];
  if (!r.ok) throw new Error("nct " + r.status);
  const a = await r.json();
  return Array.isArray(a) ? a : [];
}
export async function handler(req: Request) {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return json({ error: "method" }, 405);
  if (req.headers.get("origin") !== SITE) return json({ error: "forbidden" }, 403);
  const code = new URL(req.url).searchParams.get("code") ?? "";
  if (!valid(code)) return json({ error: "bad code" }, 400);
  const old = memo.get(code);
  if (old && Date.now() - old.at < DAY) return json({ source: "nct.gov.kz", items: old.items });
  if (busy((req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "?")) return json({ error: "too many requests" }, 429);
  try {
    let rows = await find(code);
    if (!rows.length && code.length === 13 && code[0] === "0") rows = await find(code.slice(1));
    const live = rows.filter((x) => x && !x.ntin_isdeactivated), use = live.length ? live : rows;
    const s = (v: unknown) => (typeof v === "string" ? v.slice(0, 300) : null);
    const items = use.slice(0, 12).map((x) => ({ ru: s(x.name_ru), kk: s(x.name_kk), ntin: s(x.ntin_code) }));
    if (memo.size > 1000) memo.clear();
    memo.set(code, { at: Date.now(), items });
    return json({ source: "nct.gov.kz", items });
  } catch (e) {
    console.error("jasmin-barcode", e);
    return json({ error: "source unavailable" }, 502);
  }
}
Deno.serve(handler);
