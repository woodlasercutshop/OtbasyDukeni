// Клиент Supabase без библиотек. Используется как OD.<функция>.
const OD = (() => {
  const c = window.OD_CONFIG || {};
  const on = !!(c.SUPABASE_URL && c.SUPABASE_ANON_KEY);
  let token = null;
  const email = phone => phone + "@otbasy.app";
  const hd = (extra = {}) => ({ apikey: c.SUPABASE_ANON_KEY, Authorization: "Bearer " + (token || c.SUPABASE_ANON_KEY), "Content-Type": "application/json", ...extra });
  async function call(method, path, body, extra) {
    const r = await fetch(c.SUPABASE_URL + path, { method, headers: hd(extra), body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text();
    if (!r.ok) throw new Error(t);
    return t ? JSON.parse(t) : null;
  }
  const rest = (m, tbl, b, q = "") => call(m, "/rest/v1/" + tbl + q, b, { Prefer: "return=representation" });
  return {
    on,
    // 2FA: покупатель отправляет заявку, продавец отправляет код в WhatsApp.
    requestReg: (phone, name) => call("POST", "/rest/v1/reg_requests", { phone, name }, { Prefer: "return=minimal" }),
    verifyCode: (phone, code) => call("POST", "/rest/v1/rpc/verify_code", { p_phone: phone, p_code: code }),
    signUp: (phone, password) => call("POST", "/auth/v1/signup", { email: email(phone), password }),
    async signIn(phone, password) {
      const r = await call("POST", "/auth/v1/token?grant_type=password", { email: email(phone), password });
      token = r.access_token; sessionStorage.setItem("od_tok", token);
      return r.user;
    },
    restore() { token = sessionStorage.getItem("od_tok"); return !!token; },
    signOut() { token = null; sessionStorage.removeItem("od_tok"); },
    setPassword: password => call("PUT", "/auth/v1/user", { password }),
    myProfile: () => rest("GET", "profiles", undefined, "?select=*"),
    list: (tbl, q = "?select=*&order=created_at.desc") => rest("GET", tbl, undefined, q),
    add: (tbl, row) => rest("POST", tbl, row),
    edit: (tbl, id, row) => rest("PATCH", tbl, row, "?id=eq." + id),
    remove: (tbl, id) => rest("DELETE", tbl, undefined, "?id=eq." + id),
    // ИИ: Edge Function ai-product (только продавец и разработчик).
    ai: (image, prompt) => call("POST", "/functions/v1/ai-product", { image, prompt }),
    order: (items, address) => call("POST", "/rest/v1/rpc/create_order", { p_items: items, p_address: address }),
    async upload(file) {
      const path = Date.now() + "-" + Math.random().toString(36).slice(2) + ".jpg";
      const r = await fetch(c.SUPABASE_URL + "/storage/v1/object/photos/" + path, { method: "POST", headers: { apikey: c.SUPABASE_ANON_KEY, Authorization: "Bearer " + token, "Content-Type": file.type || "image/jpeg" }, body: file });
      if (!r.ok) throw new Error(await r.text());
      return c.SUPABASE_URL + "/storage/v1/object/public/photos/" + path;
    }
  };
})();
