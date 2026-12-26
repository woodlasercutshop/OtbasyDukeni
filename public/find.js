// Поиск товара по названию: Open Food Facts (новый поиск), Open Beauty/Products Facts, Викиданные, Википедия, список видов товаров.
const F_BAD = /астероид|кратер|философ|писател|поэт|певе?ц|певиц|акт[её]р|актрис|футбол|политик|журналист|режисс|фильм|мультфильм|сериал|роман|рассказ|повесть|песн|альбом|групп[аы]|статья|список|значени|город|село|дерев|посёлок|река|озеро|улиц|станци|фамили|персонаж|журнал|газет|корабл|крейсер|бит(?:ва|вы)|порода|род |вид растен|семейств|asteroid|film|song|album|village|family name|human|wikimedia|painting|картина|опера|телеканал|язык програм|\bsingle\b|company|компания|mythical|fiction|genus|species|river|\bbook\b|\bband\b|software|video game|игра|disambig|program|television|камера model|camera model/i;
const F_UN = {Q41803: 'г', Q11570: 'кг', Q174789: 'мм', Q174728: 'см', Q11573: 'м', Q218593: 'дюйм', Q79738: 'ГБ', Q79735: 'МБ', Q79741: 'ТБ', Q25236: 'Вт', Q11582: 'л', Q2332346: 'мл', Q25235: 'ч', Q199: '', 1: ''};
const F_PR = {P1716: 'Бренд', P176: 'Производитель', P306: 'Операционная система', P880: 'Процессор', P2928: 'Память', P186: 'Материал', P462: 'Цвет', P2109: 'Мощность', P2234: 'Объём', P2386: 'Диаметр', P2043: 'Длина', P2048: 'Высота', P2049: 'Ширина', P2610: 'Толщина', P2067: 'Вес', P495: 'Страна', P6949: 'Год выпуска', P577: 'Год выпуска'};
const F_SRC = 'Источник: Википедия, CC BY-SA 4.0';
const fNorm = s => String(s || '').toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').replace(/[«»"'’`()\[\],;:!?]/g, ' ').replace(/\s+/g, ' ').trim();
const fToks = s => fNorm(s).split(/[\s/–—-]+/).filter(w => w.length > 1 && !/^\d+([.,]\d+)?(кг|г|гр|л|мл|шт|см|мм|вт|w|ml|g|kg|гб|gb|тб|tb)?$/.test(w) && !/^\d+([.,]\d+)?[xх×*]\d/.test(w) && !/^(кг|гр|мл|шт|см|мм|вт|гб|gb|ml|kg|для|из|на|от|по|со|без|или|und|the)$/.test(w));
const fStem = w => w.length > 5 ? w.slice(0, Math.max(4, w.length - 2)) : w;
const fHit = (w, text) => fNorm(text).split(/[\s/–—-]+/).some(x => x == w || (w.length > 3 && x.startsWith(fStem(w))) || (w.length > 5 && x.includes(fStem(w))));
const fScore = (q, text) => { const T = fToks(q); return T.length ? T.filter(w => fHit(w, text)).length / T.length : 0; };
async function fJson(u, ms = 9000) { const c = new AbortController(), i = setTimeout(() => c.abort(), ms); try { const r = await fetch(u, {signal: c.signal}); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); } finally { clearTimeout(i); } }
const fWiki = (host, o) => fJson('https://' + host + '/w/api.php?origin=*&format=json&' + Object.entries(o).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&'));
// Вид товара из списка бота: категория и названия характеристик. Известные марки тоже указывают на вид.
const F_AL = [[/\b(iphone|айфон|redmi|galaxy [asmz]\d*|poco|realme|tecno|infinix|honor|oppo|vivo|смартфон\w*)\b/i, 'smartphone'], [/\b(ipad|galaxy tab|matepad)\b/i, 'tablet computer'], [/\b(macbook|ideapad|vivobook|thinkpad|aspire|zenbook)\b/i, 'laptop computer'], [/\b(airpods|earbuds|buds)\b/i, 'headphones'], [/\b(nescafe|jacobs|maccoffee|carte noire)\b/i, 'coffee jar'], [/\b(fairy|aos|biolan)\b/i, 'dish soap bottle'], [/\b(ariel|persil|tide|losk)\b/i, 'laundry detergent'], [/\b(pantene|elseve|shauma)\b|head\s*(&|and)?\s*shoulders|шампун/i, 'shampoo bottle'], [/\b(colgate|blend-a-med|splat|lacalut)\b|зубн\S* паст/i, 'toothpaste'], [/коврик/i, 'carpet rug'], [/чайник|шәйнек/i, 'electric kettle'], [/кастрюл/i, 'cookware pot set'], [/тарелк/i, 'dinner plates set'], [/чашк|кружк/i, 'coffee mug'], [/стакан|бокал/i, 'drinking glasses'], [/мыш(ь|ка)\b/i, 'computer mouse'], [/крупа|гречк|хлопья|перловк/i, 'cereal box']];
function fKind(text) {
  const al = F_AL.find(a => a[0].test(text)); let b = null, bs = 0; const T = fToks(text);
  PROD.forEach(p => { [p[1], p[2]].forEach(n => { const W = fToks(n); if (!W.length) return; const a = W.filter(w => T.some(x => x == w || (w.length > 3 && x.length > 3 && (x.startsWith(fStem(w)) || w.startsWith(fStem(x)) || (x.length > 5 && w.endsWith(x)))))).length / W.length, v = a + (a == 1 ? W.length * .1 : 0); if (a >= .5 && v > bs) { bs = v; b = p; } }); const E1 = fToks(p[0]); if (E1.every(w => T.includes(w)) && bs < 1) { bs = 1; b = p; } });
  return al && bs < 1 ? PROD.find(p => p[0] == al[1]) || b : b;
}
const fRest = (q, k) => k ? fToks(q).filter(w => !fHit(w, k[1] + ' ' + k[2]) && !fToks(k[1] + ' ' + k[2]).some(x => fHit(x, w))) : fToks(q); // слова кроме вида товара: марка, модель
const fNums = q => (fNorm(q).match(/(^|\s)\d{1,4}(?=\s|$)(?!\s*(кг|г|гр|л|мл|шт|см|мм|вт|w|ml|g|kg|гб|gb)(\s|$))/g) || []).map(x => x.trim());
// Оценка: совпали марка и модель; лишние слова и другой номер модели уменьшают оценку
function fRate(q, k, title, more = '') { const R = fRest(q, k), T = R.length ? R : fToks(q), all = title + ' ' + more; if (!T.length) return 0; let v = T.filter(w => fHit(w, all)).length / T.length; const N = fNums(q); if (N.length && !N.every(n => fNorm(title).split(' ').includes(n))) v -= .35; return v - Math.min(.2, fToks(title).filter(w => !fHit(w, q)).length * .03); }
const fQty = q => { const m1 = fNorm(q).match(/(\d+(?:[.,]\d+)?)\s*(кг|гр|г|мл|л)(?=\s|$)/); return m1 ? m1[1].replace('.', ',') + ' ' + (m1[2] == 'гр' ? 'г' : m1[2]) : ''; };
const fUnit = s => String(s || '').replace(/℮/g, '').replace(/(\d)\s*kg\b/i, '$1 кг').replace(/(\d)\s*(g|gr|gm)\b/i, '$1 г').replace(/(\d)\s*ml\b/i, '$1 мл').replace(/(\d)\s*l\b/i, '$1 л').replace(/(\d)\s*(кг|г|мл|л)\b/, '$1 $2').trim();
// Числа из названия попадают в характеристики: «28 см» -> Диаметр, «50x70» -> Размер
function fVal(q, label) { const n = fNorm(q), l = fNorm(label), g = x => ((n.match(x) || [])[1] || '').replace(/(\d)\.(\d)/, '$1,$2'); let v;
  if (/^(вес|загрузка)/.test(l) && (v = g(/(\d+(?:[.,]\d+)?\s*(?:кг|г))(?=\s|$)/))) return v; if (/^объем/.test(l) && (v = g(/(\d+(?:[.,]\d+)?\s*(?:мл|л))(?=\s|$)/))) return v; if (/^мощность/.test(l) && (v = g(/(\d+\s*вт)(?=\s|$)/))) return v.replace(/\s*вт/, ' Вт'); if (/^размер/.test(l) && (v = g(/(\d+\s*[xх×*]\s*\d+(?:\s*[xх×*]\s*\d+)?(?:\s*см|\s*м)?)/))) return v.replace(/\s*[xх*×]\s*/g, '×'); if (/^(диаметр|высота|длина)/.test(l) && (v = g(/(\d+(?:[.,]\d+)?\s*(?:см|мм))(?=\s|$)/))) return v; if (/^(память|накопитель|объем)/.test(l) && (v = g(/(\d+\s*(?:гб|gb|тб|tb))/))) return v.replace(/гб|gb/, 'ГБ').replace(/тб|tb/, 'ТБ'); if (/^диагональ/.test(l) && (v = g(/(\d+(?:[.,]\d+)?)\s*(?:"|дюйм)/))) return v + ' дюйм'; if (/^(количество|предметов|листов)/.test(l) && (v = g(/(\d+)\s*(?:шт|пр|предмет|пак)/))) return v; return ''; }
const fClean = (s, max = 330) => { s = String(s || '').replace(/\u0301/g, ''); for (let i = 0; i < 3; i++) s = s.replace(/\s*\([^()]*\)/g, ''); s = s.replace(/\s*\[[^\]]*\]/g, '').replace(/\s+/g, ' ').replace(/\s+([,.;])/g, '$1').trim(); let o = ''; for (const x of s.split(/(?<=[а-яәғқңөұүһіёa-z0-9»)]{3}[.!?])\s+(?=[А-ЯӘҒҚҢӨҰҮҺІЁA-Z«])/)) { if (o && (o + ' ' + x).length > max) break; o = o ? o + ' ' + x : x; } return o.slice(0, max + 200); };
async function fFood(q, k) {
  const esc = s => s.replace(/[+\-&|!(){}\[\]^"~*?:\\\/]/g, ' ').replace(/\s+/g, ' ').trim(), T = esc(q).split(' '), noNum = fToks(esc(q)), V = [...new Set([esc(q), noNum.join(' '), noNum.slice(0, 2).join(' ')])].filter(Boolean);
  for (const v of V) { const j = await fJson('https://search.openfoodfacts.org/search?q=' + encodeURIComponent(v) + '&page_size=12&langs=ru,en&fields=code,product_name,product_name_ru,brands,quantity,image_front_small_url'); const H = (j.hits || []).map(h => ({kind: 'off', src: OFF[0], code: h.code, title: h.product_name_ru || h.product_name || '', brand: (h.brands || []).map(b => String(b).replace(/^[a-z]{2}:/, '')).filter(b => !/^unknown$/i.test(b)).join(', '), qty: h.quantity || '', img: h.image_front_small_url})).filter(h => h.title || h.brand); H.forEach(h => h.score = fRate(q, k, h.title, h.brand)); const g = H.filter(h => h.score >= .45).sort((a, b) => b.score - a.score || (!!b.brand + !!b.img) - (!!a.brand + !!a.img)); if (g.length) return g.slice(0, 5); }
  return [];
}
async function fFacts(q, o, k) { const j = await fJson('https://' + o[1] + '/cgi/search.pl?search_terms=' + encodeURIComponent(q) + '&search_simple=1&action=process&json=1&page_size=5&fields=code,product_name,product_name_ru,brands,quantity,image_front_small_url'); return (j.products || []).filter(p => p.code && (p.product_name || p.product_name_ru)).map(p => { const t1 = p.product_name_ru || p.product_name; return {kind: 'off', src: o, code: p.code, title: t1, brand: p.brands || '', qty: p.quantity || '', img: p.image_front_small_url, score: fRate(q, k, t1, p.brands)}; }).filter(x => x.score >= .6).slice(0, 3); }
async function fData(q, k) {
  const one = async s => ((await fWiki('www.wikidata.org', {action: 'wbsearchentities', language: 'ru', uselang: 'ru', limit: 7, search: s})).search || []);
  let L = await one(q); const s2 = q.replace(/[А-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі]{2,}/g, ' ').replace(/\s+/g, ' ').trim(); if (!L.length && /[a-z]{2}/i.test(s2) && s2.length > 3) L = await one(s2);
  return L.filter(x => x.label && x.description && !F_BAD.test(x.description)).map(x => { const k2 = fKind(x.label + ' ' + x.description); return {kind: 'wd', id: x.id, title: x.label, brand: x.description, score: fRate(q, k, x.label, x.description) + (k && k2 == k ? .05 : k && k2 ? -.3 : 0)}; }).filter(x => x.score >= .7).map(x => { if (fToks(x.title).some(w => /[a-z\d]/.test(w) && !fHit(w, q)) || fNums(x.title).some(n => !fNorm(q).split(' ').includes(n))) x.score = .34 + x.score / 1000; return x; }).slice(0, 4); // другая модель: только на выбор
}
async function fPedia(q, k) {
  const out = [], rest = fRest(q, k), S = [...new Set([k && k[1], !k || rest.length ? q : null])].filter(Boolean);
  await Promise.all(S.map(async s => { const j = await fWiki('ru.wikipedia.org', {action: 'query', generator: 'search', gsrlimit: 5, gsrsearch: s, prop: 'description'}); Object.values((j.query || {}).pages || {}).sort((a, b) => a.index - b.index).forEach(p => {
    const ds1 = p.description || ''; if (/,|\(значения\)|^Список/.test(p.title) || F_BAD.test(ds1) || out.some(x => x.title == p.title) || fScore(p.title, s) < 1) return;
    const same = k && fKind(p.title) == k, model = rest.length && rest.every(w => fHit(w, p.title)) && fToks(p.title).length > 1; if (k && !same && !model) return; if (!k && !ds1) return;
    out.push({kind: 'wp', title: p.title, brand: ds1, score: model ? .9 : rest.length ? .35 : .98}); }); }));
  return out.sort((a, b) => b.score - a.score || a.title.length - b.title.length).slice(0, 2);
}
async function findAll(q) {
  const k = fKind(q), c = k && k[3], gen = k && !fRest(q, k).length, J = [fData(q, k), fPedia(q, k)]; if (!k || ['food', 'clean', 'beauty', 'pets'].includes(c)) J.push(fFood(q, k)); if (!k || ['beauty', 'clean'].includes(c)) J.push(fFacts(q, OFF[1], k)); if (k && c != 'food') J.push(fFacts(q, OFF[2], k));
  const R = await Promise.allSettled(J); R.forEach(r => r.status != 'fulfilled' && console.warn('find', r.reason)); let all = R.flatMap(r => r.status == 'fulfilled' ? r.value : []); if (all.some(x => x.kind == 'wd' && x.score > .9)) all = all.filter(x => x.kind != 'off');
  if (k) all.push({kind: 'tpl', title: k[1], brand: '', p: k, score: gen ? .8 : .3}); if (gen) all.forEach(x => { if (x.kind == 'off') x.score = Math.min(x.score, .7); }); // общее слово «Рис»: чужую марку не подставлять
  return {list: all.sort((a, b) => b.score - a.score).slice(0, 8), ok: R.some(r => r.status == 'fulfilled')};
}
async function wpText(host, title) { const j = await fWiki(host, {action: 'query', titles: title, prop: 'extracts|langlinks', exintro: 1, explaintext: 1, lllang: 'kk', redirects: 1}), p = Object.values((j.query || {}).pages || {})[0] || {}; return {text: fClean(p.extract), kk: ((p.langlinks || [])[0] || {})['*']}; }
const has = s => /[А-Яа-яЁё]/.test(s);
// Возвращает {name, d, sp:[строки], cat, src, exact}
async function findData(r, q) {
  const o = {sp: [], src: ''}; let kind = r.p || fKind(q) || fKind(r.title + ' ' + r.brand); const qq = fQty(q);
  if (r.kind == 'off') {
    const p = await byCode(r.code, r.src[0]) || {}, br = String(p.brands || r.brand || '').split(',')[0].trim(), qty = qq || fUnit(p.quantity || r.qty), nu = p.nutriments || {};
    let n = p.product_name_ru || p.product_name || r.title || br; n = fUnit(n); if (br && !fNorm(n).includes(fNorm(br))) n += ' ' + br; if (qty && !n.includes(qty)) n += ', ' + qty; o.name = n; o.exact = r.score === undefined || (!qq && r.score > .8 && fRest(q, kind).every(w => fHit(w, n))); o.code = r.code; o.src = r.src[3];
    let ing = String(p.ingredients_text_ru || p.ingredients_text || '').replace(/_/g, '').trim().slice(0, 300); if (ing && !has(ing)) { try { ing = await mm(ing.slice(0, 220), 'en', 'ru'); } catch (e) { ing = ''; } }
    if (br) o.sp.push('Бренд: ' + br); if (qty) o.sp.push('Вес/объём: ' + qty); if (ing) o.sp.push('Состав: ' + ing);
    const n1 = k => nu[k] != null && nu[k] !== '' ? Math.round(nu[k] * 10) / 10 : null, bz = ['proteins_100g', 'fat_100g', 'carbohydrates_100g'].map(n1); if (n1('energy-kcal_100g') != null) o.sp.push('Энергетическая ценность: ' + n1('energy-kcal_100g') + ' ккал'); if (bz.every(v => v != null)) o.sp.push('Белки / жиры / углеводы: ' + bz.join(' / ') + ' г');
    const g = p.generic_name_ru || p.generic_name || ''; o.d = [(o.exact ? n : q) + '.', g && has(g) ? g + '.' : ''].filter(Boolean).join(' ');
    if (r.src[2] != 'home') o.cat = r.src[2];
  } else if (r.kind == 'wd') {
    const e = Object.values((await fWiki('www.wikidata.org', {action: 'wbgetentities', languages: 'ru|en|kk', props: 'labels|claims|sitelinks', ids: r.id})).entities || {})[0] || {}, C = e.claims || {}, ids = new Set(), val = {};
    for (const k in F_PR) { const V = (C[k] || []).filter(c => c.rank != 'deprecated' && c.mainsnak.datavalue).slice(0, 4).map(c => c.mainsnak.datavalue.value); if (V.length) val[k] = V; V.forEach(v => { if (v.id) ids.add(v.id); if (v.unit) { const u = v.unit.split('/').pop(); if (!(u in F_UN)) ids.add(u); } }); }
    const L = ids.size ? (await fWiki('www.wikidata.org', {action: 'wbgetentities', languages: 'ru|en', props: 'labels', ids: [...ids].slice(0, 45).join('|')})).entities || {} : {}, lb = i => { const l = (L[i] || {}).labels || {}; return (l.ru || l.en || {}).value || ''; };
    const mmv = k => val[k] && /Q174789$/.test(val[k][0].unit) ? +val[k][0].amount : 0; if (mmv('P2610') && mmv('P2049') && mmv('P2610') >= mmv('P2049')) delete val.P2610; // явная ошибка в базе
    const seen = {}; for (const k in val) { if (seen[F_PR[k]]) continue; const un = val[k][0].unit && val[k][0].unit.split('/').pop(), U1 = un ? (un in F_UN ? F_UN[un] : lb(un)) : '', s = [...new Set(val[k].map(v => v.id ? lb(v.id) : v.amount ? String(+v.amount).replace('.', ',') : v.time ? v.time.slice(1, 5) : ''))].filter(Boolean).slice(0, 4).join(v0(val[k][0]) ? ' / ' : ', '); if (s) { seen[F_PR[k]] = 1; o.sp.push(F_PR[k] + ': ' + s + (U1 ? ' ' + U1 : '')); } }
    const nm1 = r.title.replace(/^IPhone/, 'iPhone'); o.src = 'Викиданные';
    const sl = e.sitelinks || {}; if (sl.ruwiki) { const w = await wpText('ru.wikipedia.org', sl.ruwiki.title); if (w.text) { o.d = w.text + '\n' + F_SRC; o.src += ', Википедия'; } } if (!o.d) o.d = nm1 + (r.brand && has(r.brand) ? ': ' + r.brand : '') + '.';
    kind = kind || fKind(r.title + ' ' + r.brand);
  } else if (r.kind == 'wp') {
    const w = await wpText('ru.wikipedia.org', r.title); if (w.text) o.d = w.text + '\n' + F_SRC; o.src = 'Википедия';
  } else { o.src = t('список бота|бот тізімі'); if (fToks(q).length > 1 || /\d/.test(q)) o.d = q + '.'; }
  if (kind) { o.kind = kind; if (!o.cat) o.cat = kind[3]; const L = o.sp.map(x => fNorm(x.split(':')[0])); kind[4].split(';').forEach(k => { if (!L.some(l => l == fNorm(k) || l.startsWith(fNorm(k)) || (l.includes('вес') && /^(вес|объем)/.test(fNorm(k))))) o.sp.push(k + ': ' + fVal(q, k)); }); }
  return o;
}
const v0 = v => !v.id;
