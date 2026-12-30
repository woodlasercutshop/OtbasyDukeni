// Малая замена библиотеки supabase-js: только запросы, которые нужны функции jasmin-push.
export function createClient(url, key) {
  const from = table => {
    const q = new URLSearchParams(); let method = 'GET', body, one = false;
    const run = async () => {
      const r = await globalThis.__home(`${url}/rest/v1/${table}?${q}`, { method, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: body && JSON.stringify(body) });
      const j = await r.json().catch(() => null); if (!r.ok) return { data: null, error: j || { message: 'HTTP ' + r.status } };
      if (one) return j.length === 1 ? { data: j[0], error: null } : { data: null, error: { message: 'Нужна одна строка' } };
      return { data: j, error: null };
    };
    const o = {
      select: c => (q.set('select', c), o), update: b => (method = 'PATCH', body = b, o), delete: () => (method = 'DELETE', o),
      eq: (c, v) => (q.append(c, 'eq.' + v), o), is: (c, v) => (q.append(c, 'is.' + v), o), in: (c, l) => (q.append(c, `in.(${l.join(',')})`), o),
      limit: n => (q.set('limit', n), o), single: () => (one = true, run()), then: (a, b) => run().then(a, b),
    };
    return o;
  };
  return { from };
}
