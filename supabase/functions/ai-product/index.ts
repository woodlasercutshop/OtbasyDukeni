// Edge Function: подбор характеристик и цены по фото. Доступ: продавец и разработчик.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "content-type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ error: "login required" }, 401);
  const { data: pr } = await sb.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (!pr || !["seller", "developer"].includes(pr.role)) return json({ error: "forbidden" }, 403);

  const { image, prompt } = await req.json();
  if (typeof image !== "string" || image.length > 3_000_000) return json({ error: "bad image" }, 400);
  const [meta, data] = image.split(",");
  const media_type = meta.match(/data:(.*?);base64/)?.[1] ?? "image/jpeg";

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-sonnet-5-5",
      max_tokens: 900,
      messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type, data } },
        { type: "text", text: String(prompt).slice(0, 3000) },
      ] }],
    }),
  });
  const j = await r.json();
  return json({ text: j.content?.[0]?.text ?? "" }, r.ok ? 200 : 502);
});
