// Звук и push-уведомления. Сообщения приходят и при закрытом приложении: их показывает телефон.
let PS = 'off', PMSG = 0, AC = null; // on | off | denied | ios | no
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform == 'MacIntel' && navigator.maxTouchPoints > 1);
const alone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const pushOk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
// Звонок в открытом приложении. Браузер разрешает звук после первого касания экрана.
const acOn = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state == 'suspended') AC.resume(); } catch (e) {} };
['pointerdown', 'keydown'].forEach(k => addEventListener(k, acOn, {passive: true}));
function chime() { try { if (navigator.vibrate) navigator.vibrate([250, 120, 250]); if (!AC || AC.state != 'running') return false; const n = AC.currentTime; [[0, 880], [.18, 1175], [.36, 1568], [.95, 880], [1.13, 1175], [1.31, 1568]].forEach(([d, f]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, n + d); g.gain.exponentialRampToValueAtTime(.5, n + d + .02); g.gain.exponentialRampToValueAtTime(.0001, n + d + .5); o.connect(g).connect(AC.destination); o.start(n + d); o.stop(n + d + .55); }); return true; } catch (e) { return false; } }
// Новое событие нашёл обычный опрос сервера. Если push уже прозвенел, второго звонка нет.
function alertNew(s) { if (Date.now() - PMSG < 40000) return; chime(); toast(s); }
const b64 = s => Uint8Array.from(atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, n) => setTimeout(() => n(new Error('service worker')), 12000))]);
async function subscribe() {
  const c = window.OD_CONFIG, r = await fetch(c.SUPABASE_URL + '/functions/v1/jasmin-push'); if (!r.ok) throw new Error('Failed to fetch'); const pub = (await r.json()).pub, reg = await swReady(); let s = await reg.pushManager.getSubscription();
  if (s && s.options && s.options.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(s.options.applicationServerKey))) != btoa(String.fromCharCode(...b64(pub)))) { await s.unsubscribe(); s = null; }
  if (!s) s = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64(pub)});
  const j = s.toJSON(); await OD.rpc('save_push', {p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_lang: lang}); PS = 'on'; sv('push', 1);
}
// Проверка при каждом запуске: подписка восстанавливается сама
async function pushInit() { const p0 = PS; if (!SRV() || !sess) PS = 'off'; else if (!pushOk()) PS = IOS && !alone() ? 'ios' : 'no'; else if (Notification.permission == 'denied') PS = 'denied'; else if (Notification.permission == 'granted' && ld('push', 0)) { try { await subscribe(); } catch (e) { console.warn('push', e); PS = 'off'; } } else PS = 'off'; if (PS != p0 && !inForm()) render(1); }
function pushOn() {
  acOn(); if (!sess) return go('me'); if (!pushOk()) return pushHelp();
  const pr = Notification.permission == 'default' ? Notification.requestPermission() : Promise.resolve(Notification.permission);
  return act(async () => { const p = await pr; if (p != 'granted') { PS = p == 'denied' ? 'denied' : 'off'; render(1); return p == 'denied' ? pushHelp() : undefined; } try { await subscribe(); } catch (e) { console.error(e); if (/permission|denied/i.test(e.name + e.message)) return pushHelp(); throw e; } chime(); render(1); toast(t('✓ Уведомления включены|✓ Хабарландырулар қосылды')); await OD.rpc('push_test', {}); }, t('Включаю уведомления…|Хабарландырулар қосылуда…'));
}
function pushOff() { return act(async () => { await dropPush(1); sv('push', 0); PS = 'off'; render(1); toast(t('Уведомления выключены|Хабарландырулар өшірілді')); }); }
async function dropPush(un) { if (!pushOk()) return; const reg = await navigator.serviceWorker.getRegistration(), s = reg && await reg.pushManager.getSubscription(); if (!s) return; await OD.rpc('drop_push', {p_endpoint: s.endpoint}); if (un) await s.unsubscribe(); }
function pushTest() { acOn(); return act(async () => { chime(); const ok = await OD.rpc('push_test', {}); if (ok !== true) { await subscribe(); await OD.rpc('push_test', {}); } modal(`<h2>🔔 ${t('Проверка отправлена|Тексеру жіберілді')}</h2><p>${t('Уведомление придёт через несколько секунд. Чтобы проверить закрытое приложение, нажмите кнопку ниже и сразу закройте его.|Хабарландыру бірнеше секундта келеді. Жабық қолданбаны тексеру үшін төмендегі түймені басып, оны бірден жабыңыз.')}</p><button class="bt w" onclick="mdClose();OD.rpc('push_test',{})">${t('Отправить ещё раз|Қайта жіберу')}</button>`); }); }
function pushHelp() {
  modal(`<h2>🔔 ${t('Настройка уведомлений|Хабарландыруларды баптау')}</h2>${PS == 'ios' || (IOS && !alone()) ? `<p><b>iPhone:</b> ${t('Уведомления работают только в установленном приложении. Откройте сайт в Safari. Нажмите «Поделиться». Нажмите «На экран Домой». Откройте «Жасмин» с экрана и включите уведомления.|Хабарландырулар тек орнатылған қолданбада жұмыс істейді. Сайтты Safari-да ашыңыз. «Бөлісу» басыңыз. «Басты экранға» басыңыз. «Жасмин» қолданбасын экраннан ашып, хабарландыруларды қосыңыз.')}</p>` : ''}
<p><b>${t('Если уведомления запрещены|Егер хабарландыруларға тыйым салынса')}:</b> ${t('Откройте настройки телефона → «Приложения» → «Жасмин» или Chrome → «Уведомления». Включите их.|Телефон баптаулары → «Қолданбалар» → «Жасмин» немесе Chrome → «Хабарландырулар» ашыңыз. Оларды қосыңыз.')}</p>
<p><b>${t('Если нет звука|Егер дыбыс болмаса')}:</b> ${t('В этих же настройках выберите звук. Выключите режим «Не беспокоить».|Осы баптауларда дыбысты таңдаңыз. «Мазаламау» режимін өшіріңіз.')}</p>
<p><b>Android:</b> ${t('Откройте настройки телефона → «Батарея». Снимите ограничения с «Жасмин» и Chrome. На Xiaomi, Redmi, Poco, Oppo, Vivo, Realme и Honor включите ещё «Автозапуск».|Телефон баптаулары → «Батарея» ашыңыз. «Жасмин» мен Chrome шектеулерін алып тастаңыз. Xiaomi, Redmi, Poco, Oppo, Vivo, Realme және Honor телефондарында «Автоіске қосуды» да қосыңыз.')}</p>`);
}
// Карточка в кабинете и профиле
function pushBox(full) {
  if (!SRV() || !sess || (PS == 'on' && !full)) return ''; const st = isStaff();
  if (PS == 'on') return `<div class="box"><h3>🔔 ${t('Уведомления включены|Хабарландырулар қосулы')}</h3><p class="mu">${t('Они приходят со звуком и при закрытом приложении.|Олар қолданба жабық болса да дыбыспен келеді.')}</p><div class="row"><button class="bt s" onclick="pushTest()">${t('Проверить|Тексеру')}</button><button class="bt g s" onclick="pushHelp()">${t('Нет звука?|Дыбыс жоқ па?')}</button><button class="bt g s" onclick="pushOff()">${t('Выключить|Өшіру')}</button></div></div>`;
  return `<div class="debt"><h3>🔔 ${t('Включите звуковые уведомления|Дыбысты хабарландыруларды қосыңыз')}</h3><p style="margin:4px 0">${st ? t('Заявки, заказы, долги и отзывы придут со звуком, даже если приложение закрыто.|Өтінімдер, тапсырыстар, қарыздар мен пікірлер қолданба жабық болса да дыбыспен келеді.') : t('Статус заказа и напоминания о долге придут со звуком, даже если приложение закрыто.|Тапсырыс мәртебесі мен қарыз туралы ескерту қолданба жабық болса да дыбыспен келеді.')}</p>${PS == 'no' ? `<p class="mu">${t('Этот браузер не поддерживает уведомления. Откройте сайт в Chrome.|Бұл браузер хабарландыруларды қолдамайды. Сайтты Chrome-да ашыңыз.')}</p>` : ''}<div class="row"><button class="bt s" onclick="${['denied', 'ios', 'no'].includes(PS) ? 'pushHelp()' : 'pushOn()'}">${['denied', 'ios', 'no'].includes(PS) ? t('Как включить|Қалай қосу керек') : t('Включить|Қосу')}</button></div></div>`;
}
function openTab(tab) { if (!tab) return; if (!sess) return go('me'); if (isStaff() && /^(r|o|d|v)$/.test(tab)) { S.ct = tab; S.ar = 0; DRO = 1; return go('cab'); } if (!isStaff()) go('me'); }
function hashTab() { const h = (location.hash.match(/^#tab=(\w{1,3})$/) || [])[1]; if (!h) return; try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {} openTab(h); }
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { const d = e.data || {}; if (d.type == 'push') { PMSG = Date.now(); chime(); toast('🔔 ' + d.t + (d.b ? '. ' + d.b : '')); pull(true); } if (d.type == 'open') { pull(true); openTab(d.tab); } });
