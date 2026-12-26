// База данных: экспорт, импорт, очистка, архив, статистика.
const debtOf = o => debtors.find(d => d.orderId == o.id && !d.paid);
const isArch = o => o.status == 'Отменён' || (o.status == 'Выдан' && !debtOf(o));
const reqArch = r => !rqLive(r);
const REQS = r => r.status == 'used' ? t('Подтверждена, клиент вошёл|Расталды, клиент кірді') : r.status == 'approved' ? t('Код введён|Код енгізілді') : t('Не подтверждена, код устарел|Расталмаған, код ескірген');
const statT = () => { const d = db.statFrom ? new Date(db.statFrom).getTime() : 0; return d || 0; };
// После сброса считаются только заказы, созданные позже
const sales = () => { const ids = new Set((db.orders || []).map(o => o.id)), f = statT(), a = soldO().concat((db.sales || []).filter(s => !ids.has(s.id))); return f ? a.filter(o => { const d = orderDate(o); return d && d.getTime() > f; }) : a; };
const statDay = () => new Date(statT()).toLocaleString('ru-RU', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
function statReset() { if (!isDev()) return; modal(`<h2>🔄 ${t('Сбросить статистику?|Статистиканы нөлдеу керек пе?')}</h2><p>${t('Счёт продаж начнётся с нуля. Заказы, клиенты и долги не удаляются.|Сату есебі нөлден басталады. Тапсырыстар, клиенттер мен қарыздар жойылмайды.')}</p><p class="mu">${t('Продавец тоже увидит счёт с нуля. Сброс можно отменить.|Сатушы да есепті нөлден көреді. Нөлдеуді болдырмауға болады.')}</p><button class="bt d w" onclick="statSet(1)">${t('Сбросить|Нөлдеу')}</button>`); }
function statSet(on) { if (!isDev()) return; mdClose(); return act(async () => { const v = on ? new Date().toISOString() : ''; if (SRV()) await OD.upsert('settings', {key: 'stat_from', value: v}, 'key'); db.statFrom = v; SIG = ''; sav(); render(); toast(on ? t('✓ Статистика сброшена|✓ Статистика нөлденді') : t('✓ Сброс отменён|✓ Нөлдеу болдырылмады')); }); }
function periodStats() { const now = Date.now(); return [['week', 7], ['month', 30], ['halfYear', 180], ['year', 365]].map(([key, days]) => { const rows = sales().filter(o => { const d = orderDate(o); return d && d.getTime() >= now - days * 864e5; }); return {key, count: rows.length, total: rows.reduce((s, o) => s + Number(o.total || 0), 0)}; }); }
function categoryStats() { const map = {}; sales().forEach(o => (Array.isArray(o.raw) ? o.raw : []).forEach(i => { const p = db.p.find(x => x.id == i.id), k = t(p ? (ALLC.find(x => x.id == p.c) || {}).n || p.c : 'Удалённые товары|Жойылған тауарлар'); map[k] = (map[k] || 0) + (+i.qty || 0); })); return Object.entries(map).sort((a, b) => b[1] - a[1]); }
const PNAME = {week: 'Неделя|Апта', month: 'Месяц|Ай', halfYear: 'Полгода|Жарты жыл', year: 'Год|Жыл'};
function statsView() { const c = categoryStats(); return `<button class="bt w" onclick="exportDb()">⬇ ${t('Экспорт в Excel|Excel-ге экспорттау')}</button><h2>${t('Статистика продаж|Сату статистикасы')}</h2>${statT() ? `<div class="box">${t('Счёт идёт с|Есеп басталған уақыт')}: <b>${statDay()}</b>${isDev() ? `<button class="bt g s" onclick="statSet(0)">↩ ${t('Отменить сброс|Нөлдеуді болдырмау')}</button>` : ''}</div>` : ''}${periodStats().map(p => `<div class="box row"><b>${t(PNAME[p.key])}</b><span>${p.count} ${t('заказов|тапсырыс')} · ${m(p.total)}</span></div>`).join('')}<p>${t('Отменённые заказы не входят в статистику. Очистка базы её не меняет.|Болдырылмаған тапсырыстар статистикаға кірмейді. Базаны тазалау статистиканы өзгертпейді.')}</p><h2>${t('Хиты по категориям|Санат бойынша хиттер')}</h2>${c.map(([n, q]) => `<div class="box row"><b>${E(n)}</b><span>${q} ${t('шт.|дана')}</span></div>`).join('') || `<div class="box">${t('Продаж пока нет|Әзірге сату жоқ')}</div>`}${isDev() ? `<button class="bt d w" onclick="statReset()">🔄 ${t('Сброс статистики|Статистиканы нөлдеу')}</button>` : ''}`; }
/* ===== Экспорт ===== */
async function allRows(tb, sel = '*', ord = 'id') { const R = []; for (let i = 0; ; i += 1000) { const r = await OD.list(tb, `?select=${sel}&order=${ord}.asc&limit=1000&offset=${i}`); R.push(...r); if (r.length < 1000) return R; } }
const stamp = () => { const d = new Date(); return today() + '_' + z2(d.getHours()) + '-' + z2(d.getMinutes()); };
async function gather() {
  if (!SRV()) return {clients: db.users.map(u => ({phone: u.phone, name: u.name})), orders: db.orders.map(o => ({id: o.id, phone: o.phone, name: o.name, items: o.raw, total: o.total, address: o.addr, status: o.status, created_at: orderDate(o)})), debtors: debtors.map(d => ({id: d.id, order_id: d.orderId, phone: d.phone, name: d.name, items: d.items, total: d.total, due_at: d.dueAt, paid: d.paid})), requests: [], sales: db.sales || []};
  const [cl, bk, or, de, rq, sa] = await Promise.all([allRows('profiles', 'phone,name,role,created_at', 'phone'), allRows('client_book', '*', 'phone'), allRows('orders'), allRows('debtors'), allRows('reg_requests', 'id,phone,name,status,created_at'), allRows('sales_archive')]);
  return {clients: cl.filter(x => x.role == 'customer').map(({role, ...x}) => x).concat(bk), orders: or, debtors: de, requests: rq.map(({code, ...x}) => x), sales: sa};
}
const itTxt = a => (Array.isArray(a) ? a : []).map(i => (i.name || '№' + i.id) + ' × ' + i.qty).join('; ');
const debtRows = a => [['№', 'Заказ', 'Покупатель', 'Телефон', 'Товары', 'Долг, ₸', 'Срок оплаты', 'Дней просрочки', 'Пеня 0,5 % в день, ₸', 'Всего, ₸', 'Оплачен']].concat(a.map(d => { const x = debtInfo({total: +d.total, dueAt: d.due_at, commissionPercent: PENI}); return [d.id, d.order_id || '', d.name, '+' + d.phone, itTxt(d.items), +d.total, dstr(d.due_at), d.paid ? 0 : x.overdue, d.paid ? 0 : x.fee, d.paid ? +d.total : x.total, d.paid ? 'Да' : 'Нет']; }));
function exportSheets(g) {
  const od = o => debtors.length ? isArch({id: o.id, status: o.status}) : ['Отменён', 'Выдан'].includes(o.status), sold = []; g.orders.filter(o => o.status != 'Отменён').forEach(o => (o.items || []).forEach(i => sold.push([o.id, dstr(o.created_at), i.name || '№' + i.id, +i.qty || 0, +i.price || 0, (+i.qty || 0) * (+i.price || 0)])));
  return [
    {name: 'Клиенты', rows: [['Телефон', 'Имя', 'Дата регистрации']].concat(g.clients.map(c => ['+' + c.phone, c.name || '', dstr(c.created_at)]))},
    {name: 'Заказы', rows: [['№', 'Дата', 'Покупатель', 'Телефон', 'Товары', 'Сумма, ₸', 'Статус', 'Архив']].concat(g.orders.map(o => [o.id, dstr(o.created_at), o.name || '', o.phone ? '+' + o.phone : '', itTxt(o.items), +o.total, o.status, od(o) ? 'Да' : 'Нет']))},
    {name: 'Проданные товары', rows: [['Заказ', 'Дата', 'Товар', 'Количество', 'Цена, ₸', 'Сумма, ₸']].concat(sold)},
    {name: 'Долги', rows: debtRows(g.debtors)},
    {name: 'Заявки', rows: [['№', 'Дата', 'Имя', 'Телефон', 'Состояние']].concat(g.requests.map(r => [r.id, dstr(r.created_at), r.name || '', '+' + r.phone, t(r.status == 'used' ? 'Подтверждена' : 'Не подтверждена')]))},
    {name: 'Статистика', rows: [['Период', 'Заказов', 'Продажи, ₸']].concat(periodStats().map(p => [PNAME[p.key].split('|')[0], p.count, p.total]))},
    {name: 'Хиты категорий', rows: [['Категория', 'Количество']].concat(categoryStats())},
    backupSheet({v: 1, date: new Date().toISOString(), clients: g.clients, orders: g.orders.map(({user_id, ...o}) => o), debtors: g.debtors.map(({user_id, hidden_seller, hidden_dev, ...d}) => d), requests: g.requests})];
}
async function doExport() { const g = await gather(); dl(makeXlsx(exportSheets(g)), `jasmin_baza_${stamp()}.xlsx`); return g; }
function exportDb() { if (!isStaff()) return; return act(async () => { await doExport(); toast(t('✓ Файл Excel сохранён в «Загрузки»|✓ Excel файлы «Жүктеулерге» сақталды')); }, t('Готовлю файл…|Файл дайындалуда…')); }
/* ===== Импорт ===== */
let IMP = null;
function importFile(el) {
  const f = el.files[0]; el.value = ''; if (!f || !isStaff()) return;
  return act(async () => {
    let o; try { o = await readBackup(f); } catch (e) { console.warn(e); return toast(t('Файл не подходит. Выберите файл Excel, который создала кнопка «Экспорт».|Файл жарамсыз. «Экспорт» түймесі жасаған Excel файлын таңдаңыз.')); }
    const n = k => Array.isArray(o[k]) ? o[k].length : 0; IMP = {clients: o.clients || [], orders: o.orders || [], debtors: o.debtors || [], requests: o.requests || []};
    modal(`<h2>${t('Импорт из Excel|Excel-ден импорт')}</h2><p>${t('Копия от|Көшірме күні')}: <b>${dstr(o.date)}</b></p><p class="pre">${t('Клиенты|Клиенттер')}: ${n('clients')}\n${t('Заказы|Тапсырыстар')}: ${n('orders')}\n${t('Долги|Қарыздар')}: ${n('debtors')}\n${t('Заявки|Өтінімдер')}: ${n('requests')}</p><p class="mu">${t('Добавятся только записи, которых сейчас нет. Существующие записи не изменятся.|Тек қазір жоқ жазбалар қосылады. Бар жазбалар өзгермейді.')}</p><button class="bt w" onclick="importGo()">${t('Импортировать|Импорттау')}</button>`);
  }, t('Читаю файл…|Файл оқылуда…'));
}
function importGo() {
  if (!IMP || !isStaff()) return; mdClose(); const p = IMP; IMP = null;
  return act(async () => {
    let r; if (SRV()) { r = await OD.rpc('import_db', {p}); SIG = ''; await pull(); }
    else { const add = (a, b, k) => { const S1 = new Set(a.map(x => x[k])), n = b.filter(x => !S1.has(x[k])); a.push(...n); return n.length; }; r = {clients: add(db.users, p.clients.map(c => ({phone: c.phone, name: c.name, date: dstr(c.created_at)})), 'phone'), orders: add(db.orders, p.orders.map(o => ({id: o.id, phone: o.phone, name: o.name, raw: o.items, total: o.total, addr: o.address, status: o.status, date: String(o.created_at).slice(0, 10)})), 'id'), debtors: add(debtors, p.debtors.map(d => ({id: d.id, orderId: d.order_id, phone: d.phone, name: d.name, items: d.items, total: d.total, dueAt: d.due_at, commissionPercent: PENI, paid: d.paid})), 'id'), requests: 0}; sv('debtors', debtors); sav(); }
    render(); modal(`<h2>✓ ${t('Импорт готов|Импорт дайын')}</h2><p class="pre">${t('Добавлено|Қосылды')}:\n${t('Клиенты|Клиенттер')}: ${r.clients}\n${t('Заказы|Тапсырыстар')}: ${r.orders}\n${t('Долги|Қарыздар')}: ${r.debtors}\n${t('Заявки|Өтінімдер')}: ${r.requests}</p>${r.clients ? `<p>${t('Клиенты из файла должны войти снова: «Профиль» → «Регистрация или новый пароль». Их заказы вернутся к ним.|Файлдағы клиенттер қайта кіруі керек: «Профиль» → «Тіркелу немесе жаңа құпиясөз». Тапсырыстары өздеріне қайтады.')}</p>` : ''}`);
  }, t('Импортирую…|Импортталуда…'));
}
/* ===== Очистка ===== */
function clearDb() {
  if (!isStaff()) return; const c = $('#cl1').checked, o = $('#cl2').checked, q1 = $('#cl3').checked; if (!c && !o && !q1) return toast(t('Отметьте, что очистить|Нені тазалау керегін белгілеңіз'));
  const L = [c && t('клиенты|клиенттер'), o && t('история заказов|тапсырыс тарихы'), q1 && t('история заявок|өтінім тарихы')].filter(Boolean).join(', ');
  return act(async () => { await doExport(); modal(`<h2>🗑 ${t('Очистить базу?|Базаны тазалау керек пе?')}</h2><p>${t('Будут удалены|Жойылады')}: <b>${L}</b>.</p><p>${t('Сначала проверьте файл Excel в «Загрузках». Без него данные вернуть нельзя.|Алдымен «Жүктеулердегі» Excel файлын тексеріңіз. Онсыз деректерді қайтару мүмкін емес.')}</p><button class="bt d w" onclick="clearGo(${c},${o},${q1})">${t('Файл сохранён. Удалить|Файл сақталды. Жою')}</button>`); }, t('Сохраняю копию…|Көшірме сақталуда…'));
}
function clearGo(c, o, q1) {
  if (!isStaff()) return; mdClose();
  return act(async () => {
    let r; if (SRV()) { r = await OD.rpc('clear_db', {p_clients: c, p_orders: o, p_requests: q1}); SIG = ''; await pull(); }
    else { r = {clients: 0, orders: 0, requests: 0, clients_kept: 0, orders_kept: 0}; if (o) { const A = db.orders.filter(isArch); db.sales = (db.sales || []).concat(A.filter(x => x.status != 'Отменён').map(x => ({id: x.id, date: x.date, total: x.total, raw: x.raw}))); db.orders = db.orders.filter(x => !isArch(x)); r.orders = A.length; r.orders_kept = db.orders.length; } if (c) { const k = db.users.filter(u => debtors.some(d => d.phone == u.phone && !d.paid) || db.orders.some(x => x.phone == u.phone && !isArch(x))); r.clients = db.users.length - k.length; r.clients_kept = k.length; db.users = k; } sav(); }
    render(); modal(`<h2>✓ ${t('Готово|Дайын')}</h2><p class="pre">${t('Удалено|Жойылды')}:\n${t('Клиенты|Клиенттер')}: ${r.clients}\n${t('Заказы|Тапсырыстар')}: ${r.orders}\n${t('Заявки|Өтінімдер')}: ${r.requests}</p>${r.clients_kept || r.orders_kept ? `<p>${t('Остались|Қалды')}: ${r.clients_kept ? t('клиенты с долгом или открытым заказом|қарызы немесе ашық тапсырысы бар клиенттер') + ' — ' + r.clients_kept : ''}${r.clients_kept && r.orders_kept ? '; ' : ''}${r.orders_kept ? t('открытые заказы|ашық тапсырыстар') + ' — ' + r.orders_kept : ''}.</p>` : ''}`);
  }, t('Удаляю…|Жойылуда…'));
}
/* ===== Долги: отдельный архив ===== */
function debtArch(id) {
  if (!isStaff()) return; const L = debtors.filter(d => d.paid && (!id || d.id == id)); if (!L.length) return toast(t('Оплаченных долгов нет|Төленген қарыз жоқ'));
  return act(async () => {
    const rows = L.map(d => ({id: d.id, order_id: d.orderId, phone: d.phone, name: d.name, items: d.items, total: d.total, due_at: d.dueAt, paid: true, created_at: d.created}));
    dl(makeXlsx([{name: 'Оплаченные долги', rows: debtRows(rows)}, backupSheet({v: 1, date: new Date().toISOString(), debtors: rows})]), `jasmin_dolgi_${stamp()}.xlsx`);
    modal(`<h2>${t('Убрать долги из списка?|Қарыздарды тізімнен алып тастау керек пе?')}</h2><p>${t('Файл Excel сохранён в «Загрузки». Проверьте его. Долгов в файле|Excel файлы «Жүктеулерге» сақталды. Тексеріңіз. Файлдағы қарыздар')}: <b>${L.length}</b>.</p><p class="mu">${t('Долги исчезнут только из вашего кабинета. У продавца и разработчика списки убираются отдельно.|Қарыздар тек сіздің кабинетіңізден жойылады. Сатушы мен әзірлеушінің тізімдері бөлек тазаланады.')}</p><button class="bt d w" onclick="debtArchGo([${L.map(d => +d.id)}])">${t('Убрать из списка|Тізімнен алып тастау')}</button>`);
  }, t('Готовлю файл…|Файл дайындалуда…'));
}
function debtArchGo(ids) { mdClose(); return act(async () => { if (SRV()) { await OD.rpc('archive_debts', {p_ids: ids}); SIG = ''; await pull(); } else { debtors = debtors.filter(d => !ids.includes(d.id)); sv('debtors', debtors); } render(); toast(t('✓ Долги убраны в архив Excel|✓ Қарыздар Excel мұрағатына алынды')); }); }
function debtsView() { const a = debtors.filter(d => !d.paid), b = debtors.filter(d => d.paid), arch = S.ar == 1; return seg(a.length, b.length, 'Не оплачены|Төленбеген', 'Оплачены|Төленген') + (arch ? (b.length ? `<button class="bt w" onclick="debtArch()">📥 ${t('Все оплаченные в Excel и убрать|Барлық төленгенін Excel-ге сақтап, алып тастау')} (${b.length})</button>` : '') + (b.map(debtView).join('') || emptyB()) : a.map(debtView).join('') || emptyB()); }
/* ===== Разделы «Активные / Архив» ===== */
const emptyB = () => `<div class="box">${t('Пока пусто|Әзірге бос')}</div>`;
const seg = (n1, n2, a = 'Активные|Белсенді', b = 'Архив|Мұрағат') => `<div class="chips">${[[0, a, n1], [1, b, n2]].map(([k, n, c]) => `<button class="chip ${(+S.ar || 0) == k ? 'on' : ''}" onclick="S.ar=${k};render()">${t(n)} (${c})</button>`).join('')}</div>`;
function ordersView(card1) { const A = db.orders.filter(isArch), B = db.orders.filter(o => !isArch(o)); return seg(B.length, A.length) + (S.ar == 1 ? `<p>${t('Сюда попадают выданные и оплаченные заказы, а также отменённые.|Мұнда берілген әрі төленген, сондай-ақ болдырылмаған тапсырыстар түседі.')}</p>` : '') + ((S.ar == 1 ? A : B).map(card1).join('') || emptyB()); }
function reqView(live) { const L = db.rq || [], A = L.filter(reqArch), B = L.filter(rqLive); return seg(B.length, A.length) + (S.ar == 1 ? A.map(r => `<div class="box"><b>${E(r.name || '')}</b> · +${E(r.phone)}<br><span class="mu">${new Date(r.created_at).toLocaleString('ru-RU')}</span><br>${r.status == 'used' ? '✅' : '⌛'} ${REQS(r)}${r.status == 'pending' && !L.some(x => x.phone == r.phone && x.id > r.id) ? `<a class="bt g s" style="display:block" target="_blank" rel="noopener" href="https://wa.me/${E(r.phone)}?text=${encodeURIComponent('Жасмин. Код устарел. Отправьте заявку в приложении снова. / Код ескірген. Қолданбадан өтінімді қайта жіберіңіз. ' + location.origin + location.pathname)}">${t('Написать в WhatsApp|WhatsApp-қа жазу')}</a>` : ''}</div>`).join('') || emptyB() : B.map(live).join('') || emptyB()); }
function dbView() {
  const fin = db.orders.filter(isArch).length, ra = (db.rq || []).filter(reqArch).length;
  return `<div class="box"><h3>⬇ ${t('Экспорт|Экспорт')}</h3><p>${t('Сохраняет клиентов, заказы, долги, заявки и статистику в файл Excel.|Клиенттерді, тапсырыстарды, қарыздарды, өтінімдерді және статистиканы Excel файлына сақтайды.')}</p><button class="bt w" onclick="exportDb()">${t('Экспорт в Excel|Excel-ге экспорттау')}</button></div>
<div class="box"><h3>⬆ ${t('Импорт|Импорт')}</h3><p>${t('Возвращает данные из файла, который создала кнопка «Экспорт».|«Экспорт» түймесі жасаған файлдан деректерді қайтарады.')}</p><label class="bt g w" style="margin-top:10px">${t('Выбрать файл Excel|Excel файлын таңдау')}<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onchange="importFile(this)"></label></div>
<div class="box"><h3>🗑 ${t('Очистка|Тазалау')}</h3><label class="ck"><input type="checkbox" id="cl1"><span>${t('База клиентов|Клиенттер базасы')} (${db.users.length})</span></label><label class="ck"><input type="checkbox" id="cl2"><span>${t('История заказов (архив)|Тапсырыс тарихы (мұрағат)')} (${fin})</span></label><label class="ck"><input type="checkbox" id="cl3"><span>${t('История заявок (архив)|Өтінім тарихы (мұрағат)')} (${ra})</span></label><p class="mu">${t('Сначала сохранится файл Excel. Открытые заказы, новые заявки и клиенты с долгом не удаляются. Удалённый клиент регистрируется снова.|Алдымен Excel файлы сақталады. Ашық тапсырыстар, жаңа өтінімдер және қарызы бар клиенттер жойылмайды. Жойылған клиент қайта тіркеледі.')}</p><button class="bt d w" onclick="clearDb()">${t('Сохранить копию и очистить|Көшірмені сақтап, тазалау')}</button></div>
<div class="box"><h3>💳 ${t('Долги|Қарыздар')}</h3><p>${t('Оплаченные долги убираются отдельно в разделе «Должники» → «Оплачены».|Төленген қарыздар «Қарызкерлер» → «Төленген» бөлімінде бөлек алынады.')}</p><button class="bt g w" onclick="S.ar=1;drGo('d',1)">${t('Открыть оплаченные долги|Төленген қарыздарды ашу')}</button></div>`;
}
