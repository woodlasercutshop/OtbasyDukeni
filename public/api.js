// Клиент Supabase без библиотек. Используется как OD.<функция>.
const OD = (() => {
  const c = window.OD_CONFIG || {};
  const on = !!(c.SUPABASE_URL && c.SUPABASE_ANON_KEY);
  const ls = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : v === null ? 0 : localStorage.setItem(k, v); return localStorage.getItem(k); } catch (e) { return null; } };
  let token = ls("od_tok", null), rt = ls("od_rt", null);
  const email = phone => phone + "@otbasy.app";
  const hdr = extra => ({ apikey: c.SUPABASE_ANON_KEY, Authorization: "Bearer " + (token || c.SUPABASE_ANON_KEY), ...extra });
  // Все запросы имеют предел времени. Приложение не ждёт сервер бесконечно.
  async function tf(u, o, ms = 25000) { const c = new AbortController(), id = setTimeout(() => c.abort(), ms); try { return await fetch(u, { ...o, signal: c.signal }); } finally { clearTimeout(id); } }
  // Токен обновляется один раз, даже если его ждут несколько запросов.
  let rf = null;
  const refresh = () => rf || (rf = refresh1().finally(() => { rf = null; }));
  async function refresh1() {
    if (!rt) throw new Error("Сессия закончилась. Войдите снова.");
    const r = await tf(c.SUPABASE_URL + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { apikey: c.SUPABASE_ANON_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: rt }) });
    if (r.status >= 500) throw new Error("Failed to fetch");
    if (!r.ok) { token = rt = null; ls("od_tok", undefined); ls("od_rt", undefined); throw new Error("Сессия закончилась. Войдите снова."); }
    const j = await r.json(); token = j.access_token; rt = j.refresh_token; ls("od_tok", token); ls("od_rt", rt);
  }
  // Один повтор после обновления токена при ошибке 401.
  async function fx(path, method, body, extra, raw) {
    const go = () => tf(c.SUPABASE_URL + path, { method, headers: hdr(extra), body: raw ? body : body === undefined ? undefined : JSON.stringify(body) }, raw ? 90000 : 25000);
    let r = await go();
    if (r.status === 401 && token) { await refresh(); r = await go(); }
    return r;
  }
  const msg = t => { try { const j = JSON.parse(t); return j.message || j.msg || j.error_description || j.error || t; } catch (e) { return t; } };
  async function call(method, path, body, extra) {
    const r = await fx(path, method, body, { "Content-Type": "application/json", ...extra });
    const t = await r.text();
    if (!r.ok) throw new Error(msg(t) || r.statusText);
    return t ? JSON.parse(t) : null;
  }
  const rest = (m, tbl, b, q = "") => call(m, "/rest/v1/" + tbl + q, b, { Prefer: "return=representation" });
  return {
    on,
    authed: () => !!token,
    requestReg: (phone, name) => call("POST", "/rest/v1/reg_requests", { phone, name }, { Prefer: "return=minimal" }),
    verifyCode: (phone, code) => call("POST", "/rest/v1/rpc/verify_code", { p_phone: phone, p_code: code }),
    rpc: (name, args) => call("POST", "/rest/v1/rpc/" + name, args),
    resetPassword: (phone, code, password) => call("POST", "/rest/v1/rpc/reset_password", { p_phone: phone, p_code: code, p_password: password }),
    signUp: (phone, password) => call("POST", "/auth/v1/signup", { email: email(phone), password }),
    async signIn(phone, password) {
      const r = await call("POST", "/auth/v1/token?grant_type=password", { email: email(phone), password });
      token = r.access_token; rt = r.refresh_token; ls("od_tok", token); ls("od_rt", rt);
      return r.user;
    },
    me: () => call("GET", "/auth/v1/user"),
    signOut() { token = rt = null; ls("od_tok", undefined); ls("od_rt", undefined); },
    setPassword: password => call("PUT", "/auth/v1/user", { password }),
    myProfile: id => rest("GET", "profiles", undefined, "?select=*&id=eq." + id),
    list: (tbl, q = "?select=*&order=created_at.desc") => rest("GET", tbl, undefined, q),
    add: (tbl, row) => rest("POST", tbl, row),
    edit: (tbl, id, row) => rest("PATCH", tbl, row, "?id=eq." + id),
    remove: (tbl, id) => rest("DELETE", tbl, undefined, "?id=eq." + id),
    upsert: (tbl, row, conflict) => call("POST", "/rest/v1/" + tbl + "?on_conflict=" + conflict, row, { Prefer: "resolution=merge-duplicates,return=representation" }),
    order: (items, address) => call("POST", "/rest/v1/rpc/create_order", { p_items: items, p_address: address }),
    markDeferred: (orderId, dueAt, commissionPercent) => call("POST", "/rest/v1/rpc/mark_deferred", { p_order_id: orderId, p_due_at: dueAt, p_commission_percent: commissionPercent }),
    async upload(file) {
      const path = Date.now() + "-" + Math.random().toString(36).slice(2) + ".jpg";
      const r = await fx("/storage/v1/object/photos/" + path, "POST", file, { "Content-Type": file.type || "image/jpeg" }, true);
      if (!r.ok) throw new Error(msg(await r.text()));
      return c.SUPABASE_URL + "/storage/v1/object/public/photos/" + path;
    }
  };
})();
