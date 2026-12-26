// Помощник продавца: штрихкод, открытые базы, определение по фото, удаление фона.
// Тяжёлые модели работают в отдельном потоке (Worker). Экран не зависает.
const loadImg=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
function studio(o,x0,y0,x1,y1,cat){
 const bwid=x1-x0+1,bhei=y1-y0+1,S=800,pal=PAL[cat]||['#fff3c4','#ffb347'],cv=document.createElement('canvas');cv.width=cv.height=S;const g=cv.getContext('2d');
 const gr=g.createRadialGradient(S*.3,S*.22,0,S*.5,S*.5,S*.8);gr.addColorStop(0,'#fff');gr.addColorStop(.38,pal[0]);gr.addColorStop(1,pal[1]);g.fillStyle=gr;g.fillRect(0,0,S,S);
 const sc=Math.min(S*.8/bwid,S*.76/bhei),dw=bwid*sc,dh=bhei*sc,dx=(S-dw)/2,dy=(S-dh)/2-S*.03;
 g.fillStyle='rgba(0,0,0,.2)';g.beginPath();g.ellipse(S/2,dy+dh+S*.012,dw*.42,S*.028,0,0,7);g.fill();
 g.imageSmoothingQuality='high';g.drawImage(o,x0,y0,bwid,bhei,dx,dy,dw,dh);
 return cv.toDataURL('image/jpeg',.9)}
async function fromCut(url,cat){
 const im=await loadImg(url),W=im.naturalWidth,H=im.naturalHeight,o=document.createElement('canvas');o.width=W;o.height=H;const ox=o.getContext('2d',{willReadFrequently:true});ox.drawImage(im,0,0);
 const d=ox.getImageData(0,0,W,H);let x0=W,y0=H,x1=0,y1=0;
 for(let i=0;i<W*H;i++){let a=d.data[i*4+3]/255;a=Math.max(0,Math.min(1,(a-.2)/.6));d.data[i*4+3]=a*255;if(a>.5){const X=i%W,Y=(i/W)|0;if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y}}
 if(x1<=x0||y1<=y0)throw new Error('empty');
 ox.putImageData(d,0,0);return studio(o,x0,y0,x1,y1,cat)}
const BGW=`import{removeBackground}from'https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/+esm';onmessage=async e=>{try{const b=await removeBackground(e.data.b,{model:e.data.m,output:{format:'image/png'},progress:(k,c,t)=>postMessage({p:[String(k),c,t]})});postMessage({r:b})}catch(x){postMessage({e:String(x&&x.message||x)})}}`;
const CLW=`import{pipeline}from'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.1';let c;onmessage=async e=>{try{c=c||await pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32',{progress_callback:p=>p.status=='progress'&&postMessage({p:['fetch '+p.file,p.loaded,p.total]})});const r=[];for(const[l,h]of e.data.q)r.push(await c(e.data.b,l,{hypothesis_template:h}));postMessage({r})}catch(x){postMessage({e:String(x&&x.message||x)})}}`;
let WK={},BOTN=0;
const lowMem=()=>(navigator.deviceMemory||4)<=4;
function stopBot(q){for(const k in WK){WK[k].w.terminate();WK[k].no(new Error('stop'))}WK={};BOTN++;botUi('');if(!q)toast(t('Бот остановлен|Бот тоқтатылды'))}
function botUi(x,pc){const h=$('#aih');if(!h)return;h.innerHTML=x?`<div class="row"><span class="spin m"></span><span class="gr">${x}${pc!=null?' '+pc+'%':''}</span><button type="button" class="bt d a" onclick="stopBot()">${t('Остановить|Тоқтату')}</button></div>`:''}
function runW(kind,src,msg,label){if(WK[kind]&&WK[kind].on)return Promise.reject(new Error('busy'));return new Promise((ok,no)=>{let w;try{const u=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));w=new Worker(u,{type:'module'});setTimeout(()=>URL.revokeObjectURL(u),60000)}catch(e){return no(e)}
 const end=(f,v)=>{clearTimeout(tm);w.terminate();if(WK[kind]&&WK[kind].w===w)delete WK[kind];f(v)},tm=setTimeout(()=>end(no,new Error('timeout')),240000);
 WK[kind]={w,no:e=>{clearTimeout(tm);no(e)},on:1};let last=0;
 w.onmessage=e=>{const d=e.data;if(d.p){const n=Date.now();if(n-last>200){last=n;d.p[0].startsWith('fetch')&&d.p[2]?botUi(t('Скачиваю модель (один раз)|Модель жүктелуде (бір рет)'),Math.round(d.p[1]/d.p[2]*100)):botUi(label)}}else if(d.e)end(no,new Error(d.e));else end(ok,d.r)};
 w.onerror=e=>end(no,new Error(e.message||'worker'));botUi(label);w.postMessage(msg)})}
async function cutBg(){if(!IMG0)return toast(t('Сначала сделайте снимок|Алдымен суретке түсіріңіз'));const src=IMG0,n=BOTN;
 try{const b=await runW('bg',BGW,{b:dBlob(src),m:lowMem()?'isnet_quint8':'isnet_fp16'},t('Убираю фон. Форму можно заполнять дальше.|Фон алынуда. Форманы толтыра беріңіз.'));
  if(n!=BOTN||IMG0!==src||!$('#pv'))return;const url=URL.createObjectURL(b);try{IMG=await fromCut(url,($('#fc')||{}).value||'home')}finally{URL.revokeObjectURL(url)}pv();botUi('');const h=$('#aih');if(h)h.textContent=t('✓ Фон убран. Если товар обрезан, нажмите «Вернуть фото». Снимайте товар целиком на однотонном фоне.|✓ Фон алынды. Тауар қиылса, «Фотоны қайтару» түймесін басыңыз. Тауарды біртүсті фонда толық түсіріңіз.')
 }catch(e){if(e.message=='stop'||e.message=='busy')return;console.error(e);botUi('');const h=$('#aih');if(h)h.textContent=t('Фон убрать не удалось. Проверьте интернет. Осталось обычное фото, товар можно сохранить.|Фонды алу мүмкін болмады. Интернетті тексеріңіз. Кәдімгі фото қалды, тауарды сақтауға болады.')}}
/* Бот-поиск: штрихкод -> открытые базы; если кода нет, бот читает текст на упаковке (OCR) и ищет по названию. */
const OFF=[['off','world.openfoodfacts.org','food','Open Food Facts'],['obf','world.openbeautyfacts.org','beauty','Open Beauty Facts'],['opf','world.openproductsfacts.org','home','Open Products Facts']];
const FLD='code,product_name,product_name_ru,generic_name,generic_name_ru,brands,quantity,ingredients_text,ingredients_text_ru,countries,packaging,nutriments';
let BR=[];
const jget=async u=>{const c=new AbortController(),i=setTimeout(()=>c.abort(),12000);try{const r=await fetch(u,{signal:c.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(i)}};
async function scanCode(src){try{if(!('BarcodeDetector' in window))return null;const r=await new BarcodeDetector({formats:['ean_13','ean_8','upc_a','upc_e']}).detect(await loadImg(src));return r[0]?r[0].rawValue:null}catch(e){return null}}
async function byCode(code,only){for(const o of OFF){if(only&&o[0]!=only)continue;try{const j=await jget('https://'+o[1]+'/api/v2/product/'+code+'.json?fields='+FLD);if(j.status==1&&j.product)return{...j.product,code,_src:o}}catch(e){}}return null}
const loadScript=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=no;document.head.appendChild(s)});
async function readText(src){if(!window.Tesseract)await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
 const{data}=await Tesseract.recognize(src,'rus+eng');
 return(data.words||[]).filter(w=>w.confidence>55&&/[A-Za-zА-Яа-яЁё]{3,}/.test(w.text)).sort((a,b)=>(b.bbox.y1-b.bbox.y0)-(a.bbox.y1-a.bbox.y0)).slice(0,4).map(w=>w.text.replace(/[^A-Za-zА-Яа-яЁё0-9-]/g,'')).filter(Boolean).join(' ')}
async function searchDb(q){const L=await Promise.all(OFF.map(async o=>{try{const j=await jget('https://'+o[1]+'/cgi/search.pl?search_terms='+encodeURIComponent(q)+'&search_simple=1&action=process&json=1&page_size=5&fields=code,product_name,product_name_ru,brands,quantity,image_front_small_url');return(j.products||[]).filter(p=>p.code).map(p=>({...p,_src:o}))}catch(e){return[]}}));return L.flat()}
function showRes(list){BR=list;$('#bl').innerHTML=list.length?list.map((p,i)=>`<div class="box row" style="cursor:pointer" onclick="pickRes(${i})"><div class="row" style="justify-content:flex-start">${p.image_front_small_url?`<img class="th" src="${E(p.image_front_small_url)}" alt="" referrerpolicy="no-referrer">`:'<div class="th ph">📦</div>'}<div><b>${E(p.product_name_ru||p.product_name||'—')}</b><br><span class="mu">${E(p.brands||'')} ${E(p.quantity||'')} · ${p._src[3]}</span></div></div><span>›</span></div>`).join(''):`<p class="mu">${t('Ничего не найдено. Измените название и нажмите «Найти».|Ештеңе табылмады. Атауын өзгертіп, «Табу» басыңыз.')}</p>`}
async function pickRes(i){const p=BR[i];$('#bl').innerHTML='<p class="mu">⏳ …</p>';fillFrom(await byCode(p.code,p._src[0])||p)}
async function autoCode(){const n=BOTN,c=await scanCode(IMG0);if(!c||n!=BOTN||!$('#bq'))return;$('#bq').value=c;botRun()}
async function botRun(){const L=$('#bl');if(!L)return;const n=BOTN,ok=()=>n==BOTN&&$('#bl');let q=($('#bq')||{}).value.trim(),read=0;L.innerHTML='<p class="mu"><span class="spin m"></span> '+t('Бот ищет…|Бот іздеуде…')+'</p>';
 try{
  if(!q&&IMG0){const code=await scanCode(IMG0);if(code)q=code}
  if(/^\d{8,14}$/.test(q)){const r=await byCode(q);if(!ok())return;if(r){$('#bl').innerHTML='';return fillFrom(r)}}
  if(!q&&($('#fn')||{}).value)q=$('#fn').value.trim();
  if(!q&&IMG0){read=1;L.innerHTML='<p class="mu"><span class="spin m"></span> '+t('Читаю текст на упаковке…|Қаптамадағы мәтін оқылуда…')+'</p>';q=await readText(IMG0)}
  if(!ok())return;$('#bq').value=q;
  if(!q){$('#bl').innerHTML=`<p class="mu">${t('Бот не нашёл штрихкод и текст. Введите название и нажмите «Найти».|Бот штрихкод пен мәтінді таппады. Атауын енгізіп, «Табу» басыңыз.')}</p>`;return}
  const r=await searchDb(q);if(ok())showRes(r)
 }catch(e){console.error(e);if(ok())$('#bl').innerHTML=`<p class="mu">${t('Нет связи с базами. Введите данные вручную.|Базаға қосылу жоқ. Деректерді қолмен енгізіңіз.')}</p>`}}
async function fillFrom(p){
 if(!$('#fn'))return;const set=setF;
 const nm0=p.product_name_ru||p.product_name||p.generic_name_ru||p.generic_name||'',br=(p.brands||'').split(',')[0].trim(),qty=p.quantity||'',gen=p.generic_name_ru||p.generic_name||'',ing=(p.ingredients_text_ru||p.ingredients_text||'').replace(/_/g,'').trim(),nu=p.nutriments||{};
 let name=nm0;if(br&&!name.toLowerCase().includes(br.toLowerCase()))name+=' '+br;if(qty&&!name.includes(qty))name+=', '+qty;
 const sp=[];if(br)sp.push('Бренд: '+br);if(qty)sp.push('Вес/объём: '+qty);if(p.countries)sp.push('Страна продажи: '+p.countries);if(ing)sp.push('Состав: '+ing.slice(0,300));
 const n1=k=>nu[k]!=null?Math.round(nu[k]*10)/10:null;
 if(n1('energy-kcal_100g')!=null)sp.push('Энергетическая ценность: '+n1('energy-kcal_100g')+' ккал на 100 г');
 const bz=[n1('proteins_100g'),n1('fat_100g'),n1('carbohydrates_100g')];if(bz.every(v=>v!=null))sp.push('Белки / жиры / углеводы: '+bz.join(' / ')+' г на 100 г');
 if(p.packaging)sp.push('Упаковка: '+p.packaging);
 const d=[name+'.',gen&&gen!=nm0?gen+'.':'',br?'Бренд: '+br+'.':'',ing?'В составе: '+ing.slice(0,160)+(ing.length>160?'…':'')+'.':''].filter(Boolean).join(' ');
 set('fn',name);set('fd',d);set('fs',sp.join('\n'));setTimeout(trAll,50);
 const cat=p._src&&p._src[2];if(cat&&cat!='home'&&CATS().some(c=>c.id==cat))$('#fc').value=cat;
 let hint=t('Данные: |Дерек көзі: ')+(p._src?p._src[3]:'')+t(' (открытая база). Проверьте и отредактируйте текст.| (ашық база). Мәтінді тексеріп, өңдеңіз.');
 try{if(p.code){const j=await jget('https://prices.openfoodfacts.org/api/v1/prices?product_code='+p.code+'&currency=KZT&size=20'),v=(j.items||[]).map(x=>+x.price).filter(x=>x>0).sort((a,b)=>a-b);
  if(v.length){AIR=[v[0],v[v.length-1]];if(!$('#fp').value)$('#fp').value=v[v.length>>1];hint+=' '+t('Цены в KZT: |KZT бағалары: ')+m(v[0])+' – '+m(v[v.length-1])+'.'}
  else hint+=' '+t('Цены для Казахстана не найдены. Введите цену вручную.|Қазақстан бағалары табылмады. Бағаны қолмен енгізіңіз.')}}catch(e){}
 const h=$('#aih');if(h)h.textContent=hint;const L=$('#bl');if(L)L.innerHTML=''}
/* Определение товара по фото на устройстве (бесплатно): модель CLIP сравнивает снимок со списком товаров. */
const PROD=`rice bag|Рис|Күріш|food|Вес;Сорт;Срок годности
sunflower oil bottle|Масло подсолнечное|Күнбағыс майы|food|Объём;Тип масла;Срок годности
tea box|Чай|Шай|food|Вид чая;Количество пакетиков;Вес
coffee jar|Кофе|Кофе|food|Вид;Вес;Обжарка
sugar bag|Сахар|Қант|food|Вес;Тип;Срок годности
flour bag|Мука|Ұн|food|Вес;Сорт;Срок годности
pasta package|Макароны|Макарондар|food|Вес;Тип;Состав
canned food|Консервы|Консервілер|food|Вес;Состав;Срок годности
mayonnaise pack|Майонез|Майонез|food|Вес;Жирность;Срок годности
ketchup bottle|Кетчуп|Кетчуп|food|Вес;Вкус;Срок годности
milk carton|Молоко|Сүт|food|Объём;Жирность;Срок годности
juice bottle|Сок|Шырын|food|Объём;Вкус;Срок годности
bottled water|Вода питьевая|Ауыз су|food|Объём;Газация
chocolate bar|Шоколад|Шоколад|food|Вес;Вид;Срок годности
cookies pack|Печенье|Печенье|food|Вес;Вкус;Срок годности
bread loaf|Хлеб|Нан|food|Вес;Вид
eggs carton|Яйца|Жұмыртқа|food|Количество;Категория
snack bag|Снеки|Снектер|food|Вес;Вкус;Срок годности
cereal box|Крупа, хлопья|Жарма|food|Вес;Вид;Срок годности
honey jar|Мёд|Бал|food|Вес;Вид
laundry detergent|Стиральный порошок|Кір жуғыш ұнтақ|clean|Вес;Тип стирки
dish soap bottle|Средство для посуды|Ыдыс жуғыш зат|clean|Объём;Аромат
cleaning spray|Чистящее средство|Тазалағыш зат|clean|Объём;Назначение
toilet paper|Туалетная бумага|Дәретхана қағазы|clean|Количество рулонов;Слойность
sponges|Губки|Губкалар|clean|Количество;Материал
trash bags|Пакеты для мусора|Қоқыс пакеттері|clean|Объём;Количество
bed linen set|Постельное бельё|Төсек жапқыш|home|Размер;Состав
towel|Полотенце|Орамал|home|Размер;Состав
pillow|Подушка|Жастық|home|Размер;Наполнитель
blanket|Одеяло, плед|Жамылғы|home|Размер;Наполнитель
curtains|Шторы|Перделер|home|Размер;Ткань
carpet rug|Ковёр|Кілем|home|Размер;Материал
table lamp|Лампа|Шам|home|Мощность;Тип цоколя
storage box|Контейнер для хранения|Сақтау қорабы|home|Объём;Размер
photo frame|Фоторамка|Фотожақтау|home|Размер
flower vase|Ваза|Ваза|home|Высота
wall clock|Часы настенные|Қабырға сағаты|home|Диаметр;Механизм
chair|Стул|Орындық|furn|Высота;Нагрузка
table|Стол|Үстел|furn|Размер
sofa|Диван|Диван|furn|Размер;Обивка
wardrobe|Шкаф|Шкаф|furn|Размер
shelf|Полка|Сөре|furn|Размер
vacuum cleaner|Пылесос|Шаңсорғыш|tech|Мощность;Тип;Объём пылесборника
electric kettle|Электрочайник|Электр шәйнек|tech|Объём;Мощность
microwave oven|Микроволновая печь|Микротолқынды пеш|tech|Объём;Мощность
blender|Блендер|Блендер|tech|Мощность;Объём чаши
clothes iron|Утюг|Үтік|tech|Мощность;Подошва
space heater|Обогреватель|Жылытқыш|tech|Мощность;Режимы
television|Телевизор|Теледидар|tech|Диагональ;Разрешение
washing machine|Стиральная машина|Кір жуғыш машина|tech|Загрузка;Класс
refrigerator|Холодильник|Тоңазытқыш|tech|Объём;Класс
air fryer|Аэрогриль|Аэрогриль|tech|Объём;Мощность
rice cooker|Мультиварка|Мультипісіргіш|tech|Объём;Мощность
laptop computer|Ноутбук|Ноутбук|pc|Диагональ экрана;Процессор;Оперативная память;Накопитель;Видеокарта;Операционная система
desktop computer|Компьютер (системный блок)|Компьютер (жүйелік блок)|pc|Процессор;Оперативная память;Накопитель;Видеокарта;Тип корпуса
all-in-one computer|Моноблок|Моноблок|pc|Диагональ экрана;Процессор;Оперативная память;Накопитель
tablet computer|Планшет|Планшет|pc|Диагональ экрана;Память;Оперативная память;Операционная система;Связь (Wi-Fi / LTE)
smartphone|Смартфон|Смартфон|pc|Диагональ экрана;Память;Оперативная память;Основная камера;Аккумулятор;Операционная система
mobile phone with buttons|Кнопочный телефон|Батырмалы телефон|pc|Стандарт связи;Аккумулятор;Количество SIM
smartwatch|Смарт-часы|Смарт-сағат|pc|Диагональ экрана;Совместимость;Аккумулятор
laser printer|Принтер|Принтер|pc|Тип печати;Формат;Скорость печати;Интерфейсы
multifunction printer scanner copier|МФУ|КФҚ (көпфункциялы құрылғы)|pc|Функции;Тип печати;Формат;Интерфейсы
document scanner|Сканер|Сканер|pc|Разрешение;Формат;Интерфейс
printer ink cartridge|Картридж|Картридж|pc|Цвет;Совместимость;Ресурс печати
computer monitor|Монитор|Монитор|pc|Диагональ;Разрешение;Тип матрицы;Частота обновления
computer keyboard|Клавиатура|Пернетақта|pc|Тип подключения;Тип клавиш;Раскладка
computer mouse|Мышь компьютерная|Компьютер тінтуірі|pc|Тип подключения;Разрешение (dpi);Количество кнопок
headphones|Наушники|Құлаққап|pc|Тип;Подключение;Микрофон
webcam|Веб-камера|Веб-камера|pc|Разрешение;Подключение
wifi router|Wi-Fi роутер|Wi-Fi роутер|pc|Стандарт Wi-Fi;Скорость;Количество портов
usb flash drive|USB-флешка|USB-флешка|pc|Объём;Интерфейс
external hard drive|Внешний жёсткий диск|Сыртқы қатты диск|pc|Объём;Интерфейс;Размер
solid state drive ssd|SSD-накопитель|SSD-жинақтағыш|pc|Объём;Интерфейс;Форм-фактор
ram memory module|Оперативная память|Жедел жад|pc|Объём;Тип памяти;Частота
graphics card gpu|Видеокарта|Бейнекарта|pc|Графический чип;Объём видеопамяти;Интерфейс
motherboard|Материнская плата|Аналық плата|pc|Сокет;Чипсет;Форм-фактор;Тип памяти
cpu processor chip|Процессор|Процессор|pc|Сокет;Количество ядер;Тактовая частота
computer power supply unit|Блок питания|Қуат блогы|pc|Мощность;Сертификат 80 Plus;Форм-фактор
computer case|Корпус для ПК|ДК корпусы|pc|Форм-фактор;Материал;Количество вентиляторов
cpu cooler fan|Кулер для процессора|Процессор кулері|pc|Тип;Сокеты;Уровень шума
uninterruptible power supply ups|ИБП (источник бесперебойного питания)|ҮҚК (үздіксіз қуат көзі)|pc|Мощность;Время работы;Количество розеток
projector|Проектор|Проектор|pc|Яркость;Разрешение;Интерфейсы
power bank|Внешний аккумулятор (powerbank)|Сыртқы аккумулятор (powerbank)|pc|Ёмкость;Количество портов;Мощность зарядки
phone charger and cable|Зарядное устройство и кабель|Зарядтағыш және кабель|pc|Тип разъёма;Длина кабеля;Мощность
laptop bag|Сумка для ноутбука|Ноутбук сөмкесі|pc|Диагональ;Материал
frying pan|Сковорода|Табаға|dish|Диаметр;Покрытие
cookware pot set|Набор кастрюль|Кәстрөл жиынтығы|dish|Предметов;Объём
dinner plates set|Набор тарелок|Тәрелке жиынтығы|dish|Предметов
coffee mug|Кружка|Кесе|dish|Объём
cutlery set|Столовые приборы|Ас құралдары|dish|Предметов
kitchen knife set|Набор ножей|Пышақтар жиынтығы|dish|Предметов;Материал лезвия
drinking glasses|Стаканы|Стакандар|dish|Количество;Объём
lunch box|Ланч-бокс|Ланч-бокс|dish|Объём
thermos flask|Термос|Термос|dish|Объём
cutting board|Разделочная доска|Тақтай|dish|Размер
hammer|Молоток|Балға|tools|Вес
screwdriver set|Набор отвёрток|Бұрағыштар жиынтығы|tools|Предметов;Тип
electric drill|Дрель|Бұрғы|tools|Мощность;Тип патрона
paint can|Краска|Бояу|tools|Объём;Тип
tape measure|Рулетка|Рулетка|tools|Длина
toolbox|Ящик для инструментов|Құрал жәшігі|tools|Размер
flower pot|Горшок для цветов|Гүл құмырасы|garden|Диаметр
garden hose|Шланг|Шланг|garden|Длина;Диаметр
garden tools|Садовый инвентарь|Бақ құралдары|garden|Предметов
plant seeds|Семена|Тұқым|garden|Вид;Вес
teddy bear|Плюшевый мишка|Ойыншық аю|kids|Высота
toy car|Игрушечная машинка|Ойыншық көлік|kids|Размер
building blocks|Конструктор|Конструктор|kids|Деталей;Возраст
doll|Кукла|Қуыршақ|kids|Высота;Возраст
baby bottle|Детская бутылочка|Бөбек бөтелкесі|kids|Объём
diapers|Подгузники|Жөргектер|kids|Размер;Количество
cosmetic set|Набор косметики|Косметика жиынтығы|beauty|Предметов;Назначение
perfume bottle|Парфюм|Әтір|beauty|Объём;Тип
shampoo bottle|Шампунь|Шампунь|beauty|Объём;Тип волос
face cream jar|Крем|Крем|beauty|Объём;Назначение
lipstick|Помада|Далаптар|beauty|Оттенок
toothpaste|Зубная паста|Тіс пастасы|beauty|Объём
soap bar|Мыло|Сабын|beauty|Вес
hair dryer|Фен|Шаш кептіргіш|beauty|Мощность;Режимы
pet food bag|Корм для животных|Жануарларға жем|pets|Вес;Для кого;Вкус
pet toy|Игрушка для питомца|Үй жануарының ойыншығы|pets|Размер
cat litter|Наполнитель для туалета|Толтырғыш|pets|Объём;Тип
notebook|Тетрадь, блокнот|Дәптер|stat|Листов;Формат
pens|Ручки|Қаламсаптар|stat|Количество;Цвет чернил
backpack|Рюкзак|Рюкзак|stat|Объём
car air freshener|Автоароматизатор|Автокөлік хош иістендіргіші|auto|Аромат
car care product|Автохимия|Автохимия|auto|Объём;Назначение
medicine box|Лекарство|Дәрі|pharm|Дозировка;Количество;Срок годности
bandages|Бинты, пластыри|Таңғыштар|pharm|Количество;Размер
thermometer|Термометр|Термометр|pharm|Тип
t-shirt|Футболка|Футболка|wear|Размер;Состав
winter jacket|Куртка|Күртеше|wear|Размер;Состав;Сезон
shoes|Обувь|Аяқ киім|wear|Размер;Материал;Сезон
socks|Носки|Шұлық|wear|Размер;Состав
winter hat|Шапка|Бөрік|wear|Размер;Состав
gift box|Подарочный набор|Сыйлық жиынтығы|gift|Состав;Размер
christmas ornament|Новогодняя игрушка|Жаңа жылдық ойыншық|gift|Размер;Материал
christmas tree|Новогодняя ёлка|Жаңа жылдық шырша|gift|Высота;Тип
balloons|Воздушные шары|Әуе шарлары|gift|Количество;Размер
candles|Свечи|Шамдар|gift|Количество;Аромат
souvenir figurine|Сувенир|Кәдесый|gift|Размер;Материал`.split('\n').map(l=>l.split('|'));
const COL={'red':'красный','orange':'оранжевый','yellow':'жёлтый','green':'зелёный','blue':'синий','light blue':'голубой','purple':'фиолетовый','pink':'розовый','white':'белый','black':'чёрный','gray':'серый','brown':'коричневый','beige':'бежевый','gold':'золотой','silver':'серебристый','transparent':'прозрачный'};
const MAT={'metal':'металл','plastic':'пластик','glass':'стекло','ceramic':'керамика','wood':'дерево','fabric textile':'ткань','paper cardboard':'бумага, картон','rubber':'резина','leather':'кожа','stainless steel':'нержавеющая сталь'};
let LR=[],LA={};
const setF=(i,v)=>{const e=$('#'+i);if(e&&v){e.value=v;delete AUTO[i]}};
async function lensRun(){
 if(!IMG0)return toast(t('Сначала сделайте снимок|Алдымен суретке түсіріңіз'));const n=BOTN;
 try{const [r,col,mat]=await runW('clip',CLW,{b:dBlob(IMG0),q:[[PROD.map(p=>p[0]),'a photo of a {}.'],[Object.keys(COL),'a {} colored object.'],[Object.keys(MAT),'an object made of {}.']]},t('Определяю товар. Форму можно заполнять дальше.|Тауар анықталуда. Форманы толтыра беріңіз.'));
  if(n!=BOTN||!$('#bl'))return;botUi('');
  LR=r.slice(0,4).map(x=>({i:PROD.findIndex(p=>p[0]==x.label),s:x.score}));
  LA={col:col[0].score>.3?COL[col[0].label]:'',mat:mat[0].score>.3?MAT[mat[0].label]:''};
  $('#bl').innerHTML='<p class="mu">'+t('Бот определил товар. Выберите верный вариант:|Бот тауарды анықтады. Дұрыс нұсқаны таңдаңыз:')+'</p>'+LR.map((x,j)=>`<button type="button" class="bt g s" onclick="lensFill(${j})">${E(PROD[x.i][lang=='kk'?2:1])} · ${Math.round(x.s*100)}%</button>`).join('');
  if(['fn','fk','fd','fs'].every(i=>!$('#'+i).value.trim()))lensFill(0)
 }catch(e){if(e.message=='stop'||e.message=='busy')return;console.error(e);botUi('');const h=$('#aih');if(h)h.textContent=t('Не удалось загрузить модель. Проверьте интернет. Введите название вручную.|Модельді жүктеу мүмкін болмады. Интернетті тексеріңіз. Атауын қолмен енгізіңіз.')}}
function lensFill(j){const p=PROD[LR[j].i],food=p[3]=='food',L=[];
 if(LA.col)L.push('Цвет: '+LA.col);if(LA.mat&&!food)L.push('Материал: '+LA.mat);p[4].split(';').forEach(k=>L.push(k+': '));
 ['fn','fk','fd','fdk','fs','fsk'].forEach(i=>{const e=$('#'+i);if(e)e.value=''});
 setF('fn',p[1]);setF('fk',p[2]);setF('fs',L.join('\n'));setF('fd',p[1]+(LA.col&&!food?', '+LA.col:'')+'.');
 if([...$('#fc').options].some(o=>o.value==p[3]))$('#fc').value=p[3];trAll();
 const h=$('#aih');if(h)h.textContent=t('Цвет и материал бот определил по снимку. Проверьте их. Пустые строки заполните по упаковке.|Түс пен материалды бот сурет бойынша анықтады. Оларды тексеріңіз. Бос жолдарды қаптамадан толтырыңыз.')}
async function lens(){if(!IMG0)return toast(t('Сначала сделайте снимок|Алдымен суретке түсіріңіз'));
 try{const b=dBlob(IMG0),f=new File([b],'product.jpg',{type:b.type});if(navigator.canShare&&navigator.canShare({files:[f]}))await navigator.share({files:[f]});else window.open('https://lens.google.com/','_blank','noopener')}catch(e){}}
function openQ(k){const q=encodeURIComponent((($('#bq')||{}).value||($('#fn')||{}).value||'').trim());if(!q){toast(t('Введите название|Атауын енгізіңіз'));return}window.open(k=='k'?'https://kaspi.kz/shop/search/?text='+q:'https://www.google.com/search?q='+q,'_blank','noopener')}
