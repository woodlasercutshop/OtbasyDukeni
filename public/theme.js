// Оформление, праздники, перевод ru/kk и редактор разработчика.
const HOL = {
ny:{n:'Новый год|Жаңа жыл',f:[12,18],e:[1,10],em:'🎄🎁❄️',fx:'❄❄❄❅',c:['#c4122c','#8a1238','#5c0a1b','#b3122a','#7d1d3c','#0d5a45'],img:'img/winter.jpg',g:'С наступающим Новым годом!|Жаңа жыл құтты болсын!',t:'Всё для дома и праздничного стола|Үй мен мерекелік дастарқанға бәрі',p:'Новогодняя акция|Жаңа жылдық акция',x:'Подарки и товары для праздника. Спросите продавца о скидках.|Мерекеге арналған сыйлықтар мен тауарлар. Жеңілдіктерді сатушыдан сұраңыз.'},
nau:{n:'Наурыз|Наурыз',f:[3,14],e:[3,25],em:'🌷☀️🌿',fx:'🌸🌷🌸',c:['#0e7a3e','#5a7012','#084d26','#1b8a4b','#2b7a34','#6a6410'],g:'С праздником Наурыз!|Наурыз мейрамы құтты болсын!',t:'Всё для весеннего дастархана|Көктемгі дастарқанға бәрі',p:'Акция к Наурызу|Наурыз акциясы',x:'Продукты, посуда и подарки к празднику.|Мерекеге арналған азық-түлік, ыдыс және сыйлықтар.'},
d7:{n:'7 мая, День защитника Отечества|7 мамыр, Отан қорғаушы күні',f:[5,4],e:[5,7],em:'⭐🇰🇿🦅',fx:'⭐',c:['#2f6b34','#5b5a1f','#1c421f','#3a6b35','#2c5530','#4a4a1c'],g:'С Днём защитника Отечества!|Отан қорғаушы күні құтты болсын!',t:'Подарки для защитников|Қорғаушыларға сыйлықтар',p:'Акция к 7 мая|7 мамыр акциясы',x:'Инструменты, подарки и наборы.|Құралдар, сыйлықтар және жиынтықтар.'},
d9:{n:'9 мая, День Победы|9 мамыр, Жеңіс күні',f:[5,8],e:[5,10],em:'🌷🎖️🌷',fx:'🌷',c:['#a61c1c','#7a4a00','#5c0f0f','#9c1c1c','#7d1616','#5a3a08'],g:'С Днём Победы!|Жеңіс күні құтты болсын!',t:'Помним и гордимся|Есте сақтаймыз, мақтан тұтамыз',p:'Акция ко Дню Победы|Жеңіс күніне арналған акция',x:'Подарки для ветеранов и близких.|Ардагерлер мен жақындарға сыйлықтар.'},
rep:{n:'25 октября, День Республики|25 қазан, Республика күні',f:[10,20],e:[10,26],em:'🇰🇿🦅☀️',fx:'⭐',c:['#0076a0','#7d5c00','#00496a','#007ea8','#006488','#705410'],g:'С Днём Республики!|Республика күні құтты болсын!',t:'Празднуем вместе|Бірге тойлаймыз',p:'Акция ко Дню Республики|Республика күніне арналған акция',x:'Товары для дома и подарки к празднику.|Мерекеге арналған үй тауарлары мен сыйлықтар.'},
ind:{n:'16 декабря, День Независимости|16 желтоқсан, Тәуелсіздік күні',f:[12,12],e:[12,17],em:'🇰🇿🕊️⭐',fx:'⭐❄',c:['#0074a3','#005f87','#00425f','#0086b3','#006a94','#00486b'],g:'С Днём Независимости!|Тәуелсіздік күні құтты болсын!',t:'Мир и уют в каждом доме|Әр үйге бейбітшілік пен жайлылық',p:'Акция ко Дню Независимости|Тәуелсіздік күніне арналған акция',x:'Подарки и товары для дома.|Сыйлықтар мен үй тауарлары.'}};
const FONTS = {'Nunito':'Nunito:wght@600;800;900','Montserrat':'Montserrat:wght@600;800;900','Rubik':'Rubik:wght@500;700;900','Roboto':'Roboto:wght@500;700;900','Noto Serif':'Noto+Serif:wght@500;700;900','Comfortaa':'Comfortaa:wght@500;700','Lora':'Lora:wght@500;700'};
const FRAMES = {none:['Без рамки|Жақтаусыз','solid'],solid:['Сплошная|Тұтас','solid'],double:['Двойная|Қос','double'],dashed:['Пунктир|Үзік','dashed'],dotted:['Точки|Нүктелі','dotted'],ridge:['Объёмная|Көлемді','ridge']};
const DT = {slogan:['Подзаголовок в шапке|Тақырып астындағы мәтін','магазин товаров для дома|үй тауарлары дүкені'],
heroG:['Главный баннер: верхняя строка|Басты баннер: жоғарғы жол','Добро пожаловать!|Қош келдіңіз!'],
heroT:['Главный баннер: заголовок|Басты баннер: тақырып','Всё для дома и семьи|Үй мен отбасыға бәрі'],
heroX:['Главный баннер: текст|Басты баннер: мәтін','Продукты, товары для дома и подарки. Заберите заказ в магазине. Оплата через Kaspi.|Азық-түлік, үй тауарлары және сыйлықтар. Тапсырысты дүкеннен алыңыз. Төлем Kaspi арқылы.'],
aboutT:['О магазине: заголовок|Дүкен туралы: тақырып','О магазине Жасмин|Жасмин дүкені туралы'],
aboutX:['О магазине: текст|Дүкен туралы: мәтін','Мы создаём уют дома: аккуратные товары, внимательный сервис и приятная атмосфера.|Үйге жайлылық сыйлаймыз: ұқыпты тауарлар, мұқият қызмет және жағымды атмосфера.'],
sellT:['Продавец: заголовок|Сатушы: тақырып','Вежливый и внимательный продавец|Сыпайы және мұқият сатушы'],
sellX:['Продавец: текст|Сатушы: мәтін','Поможет выбрать товар, расскажет о характеристиках и аккуратно оформит заказ.|Тауар таңдауға көмектеседі, сипаттамасын түсіндіреді және тапсырысты ұқыпты рәсімдейді.'],
req:['Реквизиты продавца для соглашения (ИП, ИИН/БИН)|Келісімге арналған сатушы деректемелері (ЖК, ЖСН/БСН)','']};
const UI0 = {hol:'auto',fx:true,frame:'none',frw:3,frc:'#e0a020',rad:20,font:'Nunito',fz:16,c1:'',c2:'',bg:'',bgimg:'',heroimg:'',txt:{},hide:['furn','pc','pets','stat','auto','pharm'],hp:{}};
let ED = null; // несохранённая версия оформления
const U = () => ({...UI0, ...(ED || db.ui || {})});
function holiday() {
  const u = U(); if (u.hol == 'none') return null; if (HOL[u.hol]) return u.hol;
  const d = new Date(), x = (d.getMonth() + 1) * 100 + d.getDate();
  for (const k in HOL) { const a = HOL[k].f[0] * 100 + HOL[k].f[1], b = HOL[k].e[0] * 100 + HOL[k].e[1]; if (a <= b ? x >= a && x <= b : x >= a || x <= b) return k; }
  return null;
}
const txt = k => t((U().txt || {})[k] || DT[k][1]);
const hpv = (k, f) => ((U().hp || {})[k] || {})[f] ?? HOL[k][f] ?? '';
const absUrl = s => s ? `url("${String(s).startsWith('data:') || /^https?:/.test(s) ? String(s).replace(/["\\\n]/g, '') : new URL(s, document.baseURI).href}")` : 'none';
const okHex = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '';
const shade = (h, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
const em1 = h => (HOL[h].em.match(/\p{RI}\p{RI}|\P{M}/u) || [''])[0]; // флаг состоит из двух символов
let FXK = '';
function applyTheme() {
  const u = U(), h = holiday(), r = document.documentElement, st = r.style, c = h ? HOL[h].c : ['#e3262b', '#b36200', '#7a3e00', '#d81f22', '#d9480f', '#8f5200'];
  const c1 = okHex(u.c1) || c[0], c2 = okHex(u.c2) || c[1], bg = okHex(u.bg);
  const V0 = {'--c1': c1, '--c2': c2, '--cd': okHex(u.c1) ? shade(c1, .55) : c[2], '--bg1': bg || c[3], '--bg2': bg ? shade(bg, .85) : c[4], '--bg3': bg ? shade(bg, .65) : c[5],
    '--frw': u.frame == 'none' ? '0px' : Math.max(1, Math.min(10, +u.frw || 3)) + 'px', '--frs': (FRAMES[u.frame] || FRAMES.none)[1], '--frc': okHex(u.frc) || '#e0a020', '--rad': Math.max(0, Math.min(36, +u.rad)) + 'px',
    '--font': `'${FONTS[u.font] ? u.font : 'Nunito'}'`, '--fz': Math.max(14, Math.min(22, +u.fz || 16)) + 'px',
    '--bgimg': u.bgimg ? 'linear-gradient(#0007,#0007),' + absUrl(u.bgimg) : 'none', '--heroimg': absUrl((h && hpv(h, 'img')) || u.heroimg || 'img/home.jpg')};
  for (const k in V0) st.setProperty(k, V0[k]);
  const mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = c1;
  if (FONTS[u.font] && !document.getElementById('gf-' + u.font)) { const l = document.createElement('link'); l.id = 'gf-' + u.font; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + FONTS[u.font] + '&display=swap'; document.head.appendChild(l); }
  const on = !!(h && u.fx && festive), key = on ? h : '';
  if (key != FXK) { FXK = key; let s = ''; if (on) { const g = [...HOL[h].fx]; for (let i = 0; i < 18; i++) { const d = 9 + Math.random() * 9; s += `<span style="left:${(Math.random() * 100).toFixed(0)}%;font-size:${(12 + Math.random() * 12).toFixed(0)}px;color:#fff;animation-duration:${d.toFixed(1)}s;animation-delay:-${(Math.random() * d).toFixed(1)}s;--dx:${(Math.random() * 90 - 45).toFixed(0)}px;--r:${(Math.random() * 300 - 150).toFixed(0)}deg">${g[i % g.length]}</span>`; } } $('#fx').innerHTML = s; }
  r.classList.toggle('nofx', !on || ['cab', 'pf', 'caf', 'pay', 'help'].includes(S.v));
  const b = $('#festiveBtn'); if (b) { b.style.display = h && u.fx ? '' : 'none'; b.textContent = h ? em1(h) : ''; b.classList.toggle('on', festive); b.setAttribute('aria-pressed', String(festive)); b.setAttribute('aria-label', t(festive ? 'Выключить анимацию праздника|Мереке анимациясын өшіру' : 'Включить анимацию праздника|Мереке анимациясын қосу')); }
}
/* ===== Перевод ru <-> kk: сначала словарь, затем бесплатный сервис MyMemory ===== */
const DIC = `Вес|Салмағы;Объём|Көлемі;Вес/объём|Салмағы/көлемі;Размер|Өлшемі;Размеры|Өлшемдері;Материал|Материалы;Цвет|Түсі;Состав|Құрамы;Срок годности|Жарамдылық мерзімі;Срок хранения|Сақтау мерзімі;Количество|Саны;Предметов|Зат саны;Мощность|Қуаты;Высота|Биіктігі;Длина|Ұзындығы;Ширина|Ені;Глубина|Тереңдігі;Диаметр|Диаметрі;Бренд|Бренд;Страна|Елі;Страна продажи|Сатылатын елі;Производитель|Өндіруші;Гарантия|Кепілдік;Модель|Моделі;Тип|Түрі;Вид|Түрі;Вид чая|Шай түрі;Сорт|Сорты;Вкус|Дәмі;Жирность|Майлылығы;Аромат|Хош иісі;Назначение|Мақсаты;Наполнитель|Толтырғышы;Ткань|Матасы;Покрытие|Жабыны;Возраст|Жасы;Деталей|Бөлшек саны;Упаковка|Қаптамасы;Сезон|Маусымы;Дозировка|Дозасы;Нагрузка|Жүктемесі;Обивка|Қаптамасы;Режимы|Режимдері;Энергетическая ценность|Энергетикалық құндылығы;Белки / жиры / углеводы|Ақуыз / май / көмірсу;Диагональ|Диагоналі;Диагональ экрана|Экран диагоналі;Разрешение|Ажыратымдылығы;Процессор|Процессоры;Оперативная память|Жедел жады;Память|Жады;Накопитель|Жинақтағышы;Видеокарта|Бейнекартасы;Операционная система|Операциялық жүйесі;Аккумулятор|Аккумуляторы;Основная камера|Негізгі камерасы;Интерфейс|Интерфейсі;Интерфейсы|Интерфейстері;Подключение|Қосылуы;Совместимость|Үйлесімділігі;Формат|Форматы;Количество пакетиков|Пакеттер саны;Количество рулонов|Орам саны;Слойность|Қабат саны;Объём пылесборника|Шаң жинағыш көлемі;Объём чаши|Тостаған көлемі;Загрузка|Жүктемесі;Класс|Класы;Подошва|Табаны;Оттенок|Реңкі;Длина кабеля|Кабель ұзындығы;Тип разъёма|Ажыратқыш түрі;Тип печати|Басып шығару түрі;Тип матрицы|Матрица түрі;Частота обновления|Жаңарту жиілігі;Микрофон|Микрофоны;красный|қызыл;оранжевый|қызғылт сары;жёлтый|сары;зелёный|жасыл;синий|көк;голубой|көгілдір;фиолетовый|күлгін;розовый|қызғылт;белый|ақ;чёрный|қара;серый|сұр;коричневый|қоңыр;бежевый|ақшыл сары;золотой|алтын түсті;серебристый|күміс түсті;прозрачный|мөлдір;металл|металл;пластик|пластик;стекло|шыны;керамика|керамика;дерево|ағаш;ткань|мата;бумага, картон|қағаз, картон;резина|резеңке;кожа|былғары;сталь|болат;нержавеющая сталь|тот баспайтын болат;хлопок|мақта;да|иә;нет|жоқ;Казахстан|Қазақстан;Россия|Ресей;Китай|Қытай;Турция|Түркия;шт|дана;шт.|дана;мес.|ай;лет|жыл;пакетиков|пакет;Источник|Дереккөз;Википедия, CC BY-SA 4.0|Уикипедия, CC BY-SA 4.0;Подсветка|Жарықтандыру;есть|бар;Год выпуска|Шыққан жылы;Толщина|Қалыңдығы;Дизайн|Дизайны;Комплектация|Жиынтығы;Комплект|Жиынтық;Управление|Басқару;Напряжение|Кернеуі;Уровень шума|Шу деңгейі;Дополнительно|Қосымша;Особенности|Ерекшеліктері;Форма|Пішіні;Форма выпуска|Шығарылу түрі;Количество в упаковке|Қаптамадағы саны;Вес упаковки|Қаптама салмағы;Беспроводная связь|Сымсыз байланыс;Камера|Камера;Экран|Экран;Ёмкость|Сыйымдылығы;Емкость|Сыйымдылығы;Ёмкость аккумулятора|Аккумулятор сыйымдылығы;Пол|Жынысы;Размер упаковки|Қаптама өлшемі;Условия хранения|Сақтау шарттары;Способ применения|Қолдану тәсілі;Скидка|Жеңілдік;Акция|Акция;Новинка|Жаңа;Распродажа|Жаппай сатылым`.split(';').map(x => x.split('|'));
const lc = s => String(s).toLocaleLowerCase('ru-RU').trim();
let DM = null, TC = null;
function dict(s, to) {
  if (!DM) { DM = {kk: {}, ru: {}}; const put = (a, b) => { if (!DM.kk[lc(a)]) DM.kk[lc(a)] = b; if (!DM.ru[lc(b)]) DM.ru[lc(b)] = a; }; DIC.forEach(([a, b]) => put(a, b)); PROD.forEach(p => put(p[1], p[2])); }
  const v = DM[to][lc(s)]; if (!v) return null; const f = s.trim()[0]; return f == f.toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v;
}
const HASL = /[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]/, UNITS = /^[\d\s.,×xх*\/%+–-]*(кг|г|гр|л|мл|см|мм|м|Вт|кВт|В|Гц|ГБ|ТБ|мАч|ккал|₸)?\.?$/i;
async function mm(s, from, to) {
  const c = new AbortController(), id = setTimeout(() => c.abort(), 9000);
  try { const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(s) + '&langpair=' + from + '|' + to, {signal: c.signal}), j = await r.json(), mt = ((j && j.matches) || []).find(x => x['created-by'] == 'MT!'), v = (mt && mt.translation) || (j && j.responseData && j.responseData.translatedText);
    if (+j.responseStatus != 200 || !v || /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(v)) throw new Error('limit');
    const e = document.createElement('textarea'); e.innerHTML = v; let z = e.value.replace(/^[\s&#*:;,.–—-]+/, '').trim(); if (!/[.!?:]$/.test(s)) z = z.replace(/[.:;]$/, ''); if (!z) throw new Error('empty'); const f = s.trim()[0]; return f != f.toLowerCase() ? z[0].toUpperCase() + z.slice(1) : z;
  } finally { clearTimeout(id); }
}
async function trPiece(s, from, to) {
  const m0 = s.match(/^(\s*)([\s\S]*?)(\s*)$/), b = m0[2]; if (!b || !HASL.test(b) || UNITS.test(b)) return s;
  let v = dict(b, to); if (!v && !/[А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]{3}/.test(b)) return s; // марки и модели не переводятся
  if (!v) { TC = TC || ld('tr', {}); const k = to + ':' + b; v = TC[k]; if (!v) { v = await mm(b, from, to); const ks = Object.keys(TC); if (ks.length > 300) ks.slice(0, 100).forEach(x => delete TC[x]); TC[k] = v; sv('tr', TC); } }
  return m0[1] + v + m0[3];
}
async function trLine(l, from, to) {
  if (MEM[to + ':' + l.trim()]) return MEM[to + ':' + l.trim()];
  const c = l.match(/^([^:]{1,40}):\s*(.*)$/);
  if (c) { const a = await trPiece(c[1], from, to); if (!c[2]) return a + ': '; const n = c[2].match(/^([\d\s.,×xх]+)\s*([^\d\s]+)$/), un = n && dict(n[2], to); return a + ': ' + (un ? n[1].trim() + ' ' + un.toLowerCase() : await trPiece(c[2], from, to)); }
  const w = dict(l, to); if (w) return w;
  const pt = l.trim().replace(/\.$/, '').split(/,\s+/); if (pt.length > 1) { const D = pt.map(x => dict(x, to)); if (D.every(Boolean)) return D.join(', ') + (/\.\s*$/.test(l) ? '.' : ''); }
  // Название из списка товаров плюс хвост: «Рис 5 кг» -> «Күріш 5 кг»
  const x = l.match(/^(\D{2,}?)\s+(\d.*)$/); if (x) { const a = dict(x[1], to); if (a) { const u2 = x[2].match(/^([\d.,\s×xх]+)\s*(\D+)$/), un = u2 && dict(u2[2], to); if (un || UNITS.test(x[2])) return a + ' ' + (un ? u2[1].trim() + ' ' + un.toLowerCase() : x[2]); } }
  const out = []; let cur = ''; for (const p of l.split(/(?<=[.!?;])\s+/).flatMap(q => q.length > 230 ? q.match(/.{1,230}(?:\s|$)|.{1,230}/g) : [q])) { if ((cur + ' ' + p).length > 230) { out.push(cur); cur = p; } else cur = cur ? cur + ' ' + p : p; } if (cur) out.push(cur);
  const r = []; for (const p of out) r.push(await trPiece(p, from, to)); return r.join(' ');
}
async function tr(s, from, to) { const r = []; for (const l of String(s || '').split('\n')) r.push(l.trim() ? await trLine(l, from, to) : l); return r.join('\n'); }
/* Пары полей. Поле, которое заполнил перевод, меняется вместе с исходным. Поле, исправленное человеком, не меняется. */
let PAIR = {}, AUTO = {}, TOUCH = {}, MEM = {}, LAST = {}, TRT = {}, TRJ = 0;
function pairs(o) { PAIR = {}; AUTO = {}; TOUCH = {}; MEM = {}; LAST = {}; TRJ++; const j = TRJ; for (const a in o) { PAIR[a] = [o[a], 'ru', 'kk']; PAIR[o[a]] = [a, 'kk', 'ru']; } setTimeout(() => { if (j == TRJ) for (const a in o) memo(a); }); }
// Строки, которые не менялись, сохраняют свой прежний перевод
function memo(a) { const e = $('#' + a), k = $('#' + PAIR[a][0]); if (!e || !k) return; const x = e.value.split('\n'), y = k.value.split('\n'); if (e.value.trim() && k.value.trim() && x.length == y.length) x.forEach((l, i) => { if (l.trim() && y[i].trim()) { MEM['kk:' + l.trim()] = y[i]; MEM['ru:' + y[i].trim()] = l; } }); }
const pairKey = id => { const p = PAIR[id]; return p[1] == 'ru' ? id : p[0]; };
// Второй язык меняется всегда, пока продавец сам его не исправил
const pairFree = id => { const e = $('#' + id); return e && (!e.value.trim() || !TOUCH[id]); };
function trIn(id) { const p = PAIR[id]; if (!p) return; delete AUTO[id]; const e = $('#' + id); TOUCH[id] = !!e.value.trim(); LAST[pairKey(id)] = id; clearTimeout(TRT[id]); TRT[id] = setTimeout(() => trPair(id), 1000); if (!pairFree(p[0])) trSay(t('Вы исправили второй язык сами. Чтобы заменить его, нажмите «Перевести».|Екінші тілді өзіңіз түзеттіңіз. Оны ауыстыру үшін «Аудару» түймесін басыңыз.')); }
const trSay = (x, w) => { const n = $('#trs'); if (n) n.innerHTML = (w ? '<span class="spin m"></span> ' : '') + x; };
async function trPair(id, force) {
  clearTimeout(TRT[id]); delete TRT[id]; const p = PAIR[id], e = $('#' + id), j = TRJ; if (!p || !e) return true; const v = e.value.trim(), [o, from, to] = p, oe = $('#' + o);
  if (!force && !pairFree(o)) return true; if (!v) { if (oe && !TOUCH[o]) { oe.value = ''; delete AUTO[o]; } return true; }
  if (AUTO[o] !== undefined && AUTO[o].src === v && oe.value === AUTO[o].v) return true;
  trSay(t('Перевожу…|Аударылуда…'), 1);
  try { const r = await tr(v, from, to); if (j != TRJ || !$('#' + id) || $('#' + id).value.trim() != v || (!force && !pairFree(o))) return true; $('#' + o).value = r; AUTO[o] = {v: r, src: v}; delete TOUCH[o]; trSay(t('✓ Перевод готов. Проверьте его.|✓ Аударма дайын. Тексеріңіз.')); if (typeof draftSave == 'function') draftSave(); return true; }
  catch (x) { console.warn('translate', x); trSay(/limit/.test(x.message) ? t('Дневной лимит бесплатного переводчика закончился. Введите второй язык вручную.|Тегін аудармашының күндік шегі бітті. Екінші тілді қолмен енгізіңіз.') : t('Переводчик не ответил. Проверьте интернет и нажмите «Перевести».|Аудармашы жауап бермеді. Интернетті тексеріп, «Аудару» түймесін басыңыз.')); return false; }
}
// Перевести всё, что изменилось или пусто. force: кнопка «Перевести» заменяет и исправленный вручную второй язык.
async function trAll(force) {
  let ok = true; const f = (async () => { for (const a in PAIR) { if (PAIR[a][1] != 'ru') continue; const b = PAIR[a][0], ea = $('#' + a), eb = $('#' + b); if (!ea || !eb) continue; const va = ea.value.trim(), vb = eb.value.trim(); if (!va && !vb) continue;
    let id = LAST[a] || (va ? a : b); if (!$('#' + id).value.trim()) id = id == a ? b : a; const o = PAIR[id][0], stale = LAST[a] || TRT[id] !== undefined || (typeof BV == 'object' && BV[id] !== undefined && BV[id] === $('#' + id).value);
    if (!$('#' + o).value.trim() || stale) if (!(await trPair(id, force === true && !!LAST[a]))) ok = false; } })();
  await Promise.race([f, new Promise(r => setTimeout(() => { ok = false; r(); }, 15000))]); return ok;
}
const two = (r, k) => { const c = s => String(s || '').trim().replace(/\|/g, '/'); r = c(r); k = c(k); return !r && !k ? '' : (r || k) + '|' + (k || r); };
const half = (s, i) => { const a = String(s || '').split('|'); return a.length > 1 ? a[i] : i ? '' : a[0]; };
const trBtn = () => `<div class="row" style="margin-top:8px"><span class="mu gr" id="trs" role="status">${t('Второй язык заполняется сам.|Екінші тіл өзі толады.')}</span><button class="bt g a" type="button" onclick="trAll(true)">🌐 ${t('Перевести|Аудару')}</button></div>`;
const bi = (id, id2, label, v, v2, area) => { const f = (i, l, x) => `<label for="${i}">${t(label)} (${l})</label>${area ? `<textarea id="${i}" oninput="trIn('${i}')">${E(x ?? '')}</textarea>` : `<input id="${i}" value="${E(x ?? '')}" oninput="trIn('${i}')">`}`; return lang == 'kk' ? f(id2, 'қаз.', v2) + f(id, 'рус.', v) : f(id, 'рус.', v) + f(id2, 'қаз.', v2); };
/* ===== Редактор разработчика ===== */
let EH = 'ny', ET = 'heroT', EO = {0: 1};
const isDev = () => !!sess && ROLE[sess.phone] == 'd';
function ed(k, v, full) { if (!isDev()) return; ED = JSON.parse(JSON.stringify(U())); ED[k] = v; applyTheme(); if (full) render(); else edPv(); }
function edH(f, v) { const u = JSON.parse(JSON.stringify(U())); u.hp[EH] = {...(u.hp[EH] || {}), [f]: v}; ed('hp', u.hp); }
function edTxt() { const u = JSON.parse(JSON.stringify(U())), v = two($('#et').value, $('#etk').value); if (v) u.txt[ET] = v; else delete u.txt[ET]; ed('txt', u.txt); const s = $('#brandSlogan'); if (s) s.textContent = txt('slogan'); }
function edHs() { edH('g', two($('#hg').value, $('#hgk').value)); edH('t', two($('#ht').value, $('#htk').value)); edH('p', two($('#hp').value, $('#hpk').value)); edH('x', two($('#hx').value, $('#hxk').value)); }
function edPv() { const e = $('#edpv'); if (e) e.innerHTML = hero() + `<div class="sl">${holPromo() || `<div class="pm">${pim({e: '🛒'})}<div><small>${t('Акция|Акция')}</small><b>${t('Пример баннера|Баннер үлгісі')}</b><p>${t('Так выглядит баннер акции.|Акция баннері осылай көрінеді.')}</p></div></div>`}</div><div class="box">${t('Пример окна с текстом. Рамка, шрифт и цвета меняются сразу.|Мәтіні бар терезе үлгісі. Жақтау, қаріп пен түстер бірден өзгереді.')}</div>`; const b = $('#edb'); if (b) b.innerHTML = edBar(); }
const edBar = () => ED && isDev() ? `<div class="edbar"><button class="bt" onclick="edSave()">💾 ${t('Сохранить для всех|Барлығына сақтау')}</button><button class="bt g" onclick="edCancel()">↩ ${t('Отменить|Болдырмау')}</button></div>` : '';
function edCancel() { ED = null; render(); }
function edReset() { if (confirm(t('Вернуть исходное оформление? Нажмите затем «Сохранить для всех».|Бастапқы безендіруді қайтару керек пе? Содан кейін «Барлығына сақтау» түймесін басыңыз.'))) { ED = JSON.parse(JSON.stringify(UI0)); render(); } }
function edSave() { return act(async () => { const u = JSON.parse(JSON.stringify(ED)); if (SRV()) { u.bgimg = await up(u.bgimg) || ''; u.heroimg = await up(u.heroimg) || ''; for (const k in u.hp) if (u.hp[k].img) u.hp[k].img = await up(u.hp[k].img); await OD.upsert('settings', {key: 'ui', value: u}, 'key'); } db.ui = u; ED = null; sav(); render(); toast(t('✓ Оформление сохранено для всех|✓ Безендіру барлығына сақталды')); }); }
const edSec = (i, h, b) => `<details class="box" ${EO[i] ? 'open' : ''} ontoggle="EO[${i}]=this.open"><summary>${t(h)}</summary>${b}</details>`;
const edPhoto = (l, v, cb, clr) => `<label>${t(l)}</label><div class="row">${v ? `<img class="th" src="${E(v)}" alt="">` : ''}<label class="bt g gr" style="margin:0">🖼 ${t('Выбрать фото|Фото таңдау')}<input type="file" accept="image/*" hidden onchange="pick(this,d=>{${cb}},1600)"></label>${v ? `<button class="bt d a" aria-label="${t('Удалить фото|Фотоны жою')}" onclick="${clr}">✕</button>` : ''}</div>`;
function edView() {
  const u = U(), h = holiday(), H = u.hp[EH] || {}, hv = f => hpv(EH, f), cv = getComputedStyle(document.documentElement), col = (k, l, d) => `<div class="gr"><label for="c_${k}">${t(l)}</label><input type="color" id="c_${k}" value="${okHex(u[k]) || d}" oninput="ed('${k}',this.value)"></div>`;
  pairs({et: 'etk', hg: 'hgk', ht: 'htk', hp: 'hpk', hx: 'hxk'});
  return `<div id="edpv"></div>
${edSec(0, '🎉 Праздничное оформление|🎉 Мерекелік безендіру', `<p class="mu">${t('Сейчас: |Қазір: ')}<b>${h ? t(HOL[h].n) : t('без праздника|мерекесіз')}</b></p><div class="sw">${[['auto', 'Автоматически по календарю|Күнтізбе бойынша автоматты'], ['none', 'Без праздника|Мерекесіз'], ...Object.keys(HOL).map(k => [k, HOL[k].n])].map(([k, n]) => `<button class="${u.hol == k ? 'on' : ''}" onclick="ed('hol','${k}',1)">${t(n)}</button>`).join('')}</div><label class="ck"><input type="checkbox" ${u.fx ? 'checked' : ''} onchange="ed('fx',this.checked)"> ${t('Падающие снежинки, цветы или звёзды|Түсетін қар, гүл немесе жұлдыздар')}</label>`)}
${edSec(1, '🏷️ Акции по праздникам|🏷️ Мереке акциялары', `<label for="ehs">${t('Праздник|Мереке')}</label><select id="ehs" onchange="EH=this.value;render()">${Object.keys(HOL).map(k => `<option value="${k}" ${k == EH ? 'selected' : ''}>${t(HOL[k].n)}</option>`).join('')}</select><p class="mu">${t('Баннер|Баннер')}: ${HOL[EH].f.map(z2).reverse().join('.')} – ${HOL[EH].e.map(z2).reverse().join('.')}</p><label class="ck"><input type="checkbox" ${H.on !== false ? 'checked' : ''} onchange="edH('on',this.checked)"> ${t('Показывать акцию во время праздника|Мереке кезінде акцияны көрсету')}</label>${bi('hg', 'hgk', 'Поздравление|Құттықтау', half(hv('g'), 0), half(hv('g'), 1))}${bi('ht', 'htk', 'Заголовок главного баннера|Басты баннер тақырыбы', half(hv('t'), 0), half(hv('t'), 1))}${bi('hp', 'hpk', 'Название акции|Акция атауы', half(hv('p'), 0), half(hv('p'), 1))}${bi('hx', 'hxk', 'Текст акции|Акция мәтіні', half(hv('x'), 0), half(hv('x'), 1), 1)}${trBtn()}<button class="bt g w" onclick="trAll().then(edHs)">✓ ${t('Показать в примере|Үлгіде көрсету')}</button>${edPhoto('Фото праздничного баннера|Мерекелік баннер фотосы', H.img, "edH('img',d);render()", "edH('img','');render()")}`)}
${edSec(2, '🎨 Цвета|🎨 Түстер', `<div class="row">${col('c1', 'Основной|Негізгі', cv.getPropertyValue('--c1').trim())}${col('c2', 'Второй|Екінші', cv.getPropertyValue('--c2').trim())}${col('bg', 'Фон|Фон', cv.getPropertyValue('--bg1').trim())}</div><p class="mu">${t('Белый текст лучше читается на тёмных цветах.|Ақ мәтін күңгірт түстерде жақсы оқылады.')}</p><button class="bt g s" onclick="ed('c1','');ed('c2','');ed('bg','',1)">${t('Вернуть цвета темы|Тақырып түстерін қайтару')}</button>`)}
${edSec(3, '🖼️ Рамки баннеров и окон|🖼️ Баннер мен терезе жақтаулары', `<div class="sw">${Object.keys(FRAMES).map(k => `<button class="${u.frame == k ? 'on' : ''}" style="border:${k == 'none' ? '' : `4px ${FRAMES[k][1]} ${okHex(u.frc)}`}" onclick="ed('frame','${k}',1)">${t(FRAMES[k][0])}</button>`).join('')}</div><div class="row"><div class="gr"><label for="efc">${t('Цвет рамки|Жақтау түсі')}</label><input type="color" id="efc" value="${okHex(u.frc)}" oninput="ed('frc',this.value)"></div><div class="gr"><label for="efw">${t('Толщина|Қалыңдығы')}</label><input type="range" id="efw" min="1" max="10" value="${+u.frw}" oninput="ed('frw',+this.value)"></div><div class="gr"><label for="efr">${t('Скругление|Дөңгелектеу')}</label><input type="range" id="efr" min="0" max="36" value="${+u.rad}" oninput="ed('rad',+this.value)"></div></div>`)}
${edSec(4, '🔤 Шрифт|🔤 Қаріп', `<label for="eff">${t('Шрифт|Қаріп')}</label><select id="eff" onchange="ed('font',this.value)">${Object.keys(FONTS).map(f => `<option ${f == u.font ? 'selected' : ''}>${f}</option>`).join('')}</select><label for="efz">${t('Размер текста|Мәтін өлшемі')}</label><input type="range" id="efz" min="14" max="22" value="${+u.fz}" oninput="ed('fz',+this.value)">`)}
${edSec(5, '📷 Фото фона и баннера|📷 Фон мен баннер фотосы', edPhoto('Фото фона приложения|Қолданба фонының фотосы', u.bgimg, "ed('bgimg',d,1)", "ed('bgimg','',1)") + edPhoto('Фото главного баннера (без праздника)|Басты баннер фотосы (мерекесіз)', u.heroimg, "ed('heroimg',d,1)", "ed('heroimg','',1)") + `<p class="mu">${t('Фото категорий и магазина меняются в разделах «Категории» и «О магазине».|Санаттар мен дүкен фотолары «Санаттар» және «Дүкен туралы» бөлімдерінде өзгереді.')}</p>`)}
${edSec(6, '✏️ Тексты приложения|✏️ Қолданба мәтіндері', `<label for="ets">${t('Что изменить|Нені өзгерту')}</label><select id="ets" onchange="ET=this.value;render()">${Object.keys(DT).map(k => `<option value="${k}" ${k == ET ? 'selected' : ''}>${t(DT[k][0])}</option>`).join('')}</select>${bi('et', 'etk', 'Текст|Мәтін', half(u.txt[ET] || DT[ET][1], 0), half(u.txt[ET] || DT[ET][1], 1), 1)}${trBtn()}<button class="bt g w" onclick="trPair('et').then(()=>trPair('etk')).then(edTxt)">✓ ${t('Применить текст|Мәтінді қолдану')}</button>`)}
${edSec(7, '🗂️ Категории в магазине|🗂️ Дүкендегі санаттар', ALLC.map(c => `<label class="ck"><input type="checkbox" ${u.hide.includes(c.id) ? '' : 'checked'} onchange="edCat('${c.id}',this.checked)"> ${EM[c.id]} ${t(c.n)}</label>`).join(''))}
<button class="bt g w" onclick="edReset()">${t('Вернуть исходное оформление|Бастапқы безендіруді қайтару')}</button>`;
}
const z2 = n => String(n).padStart(2, '0');
function edCat(id, on) { const s = U().hide.filter(x => x != id); if (!on) s.push(id); ed('hide', s); }
const holPromo = () => { const h = holiday(); if (!h || ((U().hp || {})[h] || {}).on === false) return ''; const im = ((U().hp || {})[h] || {}).img; return `<div class="pm" onclick="pmOpen('h')">${pim({img: im, e: em1(h)})}<div><small>${t(HOL[h].n)}</small><b>${E(t(hpv(h, 'p')))}</b><p>${E(t(hpv(h, 'x')))}</p></div></div>`; };
