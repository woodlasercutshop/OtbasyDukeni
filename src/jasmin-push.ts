// Жасмин: push-уведомления. GET возвращает открытый ключ. POST принимает только база данных (заголовок x-hook).
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";
import { timingSafeEqual } from "node:crypto";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const SITE = "https://woodlasercutshop.github.io/OtbasyDukeni/";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, content-type, apikey", "Access-Control-Allow-Methods": "GET, POST, OPTIONS" };
const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "content-type": "application/json" } });
const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;

type Cfg = { pub: string; prv: string; hook: string };
let C: Cfg | null = null;
async function cfg(): Promise<Cfg> {
  if (C) return C;
  const read = async () => { const { data, error } = await db.from("push_config").select("pub,prv,hook").eq("id", 1).single(); if (error) throw error; return data as Cfg; };
  let c = await read();
  if (!c.pub) { const k = webpush.generateVAPIDKeys(); const { error } = await db.from("push_config").update({ pub: k.publicKey, prv: k.privateKey }).eq("id", 1).is("pub", null); if (error) throw error; c = await read(); }
  return C = c;
}
const same = (a: string, b: string) => { const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b); return x.length === y.length && timingSafeEqual(x, y); };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    const c = await cfg();
    if (req.method === "GET") return out({ pub: c.pub });
    if (!same(req.headers.get("x-hook") || "", c.hook)) return out({ error: "forbidden" }, 403);
    const b = await req.json();
    const { data, error } = await db.from("push_subs").select("endpoint,p256dh,auth,lang").in("user_id", b.users).limit(500); if (error) throw error;
    let sent = 0, gone = 0, failed = 0;
    await Promise.all((data || []).map(async (s) => {
      if (!HOSTS.test(s.endpoint)) return;
      const m = s.lang === "kk" ? b.kk : b.ru;
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ t: m.t, b: m.b, tab: b.tab, tag: b.tag }), { TTL: 86400, urgency: "high", timeout: 15000, vapidDetails: { subject: SITE, publicKey: c.pub, privateKey: c.prv } }); sent++; }
      catch (e) { const st = (e as { statusCode?: number }).statusCode; if (st === 404 || st === 410) { gone++; await db.from("push_subs").delete().eq("endpoint", s.endpoint); } else { failed++; console.log("push", st, String((e as { body?: string }).body || e).slice(0, 200)); } }
    }));
    console.log("done", b.tag, JSON.stringify({ sent, gone, failed }));
    return out({ sent, gone, failed });
  } catch (e) { console.log("error", String((e as Error).message || JSON.stringify(e)).slice(0, 300)); return out({ error: "server" }, 500); }
});
