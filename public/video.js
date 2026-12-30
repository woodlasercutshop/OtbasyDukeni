// Видеоинструкции «Жасмин». Окно с видео появляется при первом открытии приложения. Потом видео есть в разделе «Инструкция».
// Видео лежат рядом с сайтом на GitHub. Домашний сервер берёт их по полному адресу.
const VIDB = /\.github\.io$/.test(location.hostname) || location.hostname == 'localhost' ? 'video/' : 'https://woodlasercutshop.github.io/OtbasyDukeni/video/', VIDV = '?v=20';
const VIDS = {
  pok: {f: 'pokupatel', n: 'Как пользоваться приложением|Қолданбаны қалай пайдалану керек', w: 'Для покупателя|Сатып алушыға', d: '2:16'},
  pro: {f: 'prodavec', n: 'Как работать в кабинете продавца|Сатушы кабинетінде қалай жұмыс істеу керек', w: 'Для продавца|Сатушыға', d: '2:28'},
  raz: {f: 'razrabotchik', n: 'Как настроить магазин|Дүкенді қалай баптау керек', w: 'Для разработчика|Әзірлеушіге', d: '2:02'}
};
const vidMine = () => isDev() ? ['raz', 'pro', 'pok'] : isStaff() ? ['pro', 'pok'] : ['pok'];
// Карточки видео для раздела «Инструкция».
const vidCards = () => `<h2>🎬 ${t('Видеоинструкции|Бейненұсқаулықтар')}</h2><div class="vidList">${vidMine().map(k => `<button type="button" class="vidCard" onclick="vidOpen('${k}')"><span class="vidPic"><img src="${VIDB + VIDS[k].f}.webp${VIDV}" alt="" loading="lazy"><i aria-hidden="true">▶</i></span><span><b>${t(VIDS[k].n)}</b><small>${t(VIDS[k].w)} · ${VIDS[k].d}</small></span></button>`).join('')}</div>`;
let VIDF = null;
function vidOpen(k) {
  const x = VIDS[k]; if (!x || !vidMine().includes(k)) return;
  let o = $('#vd'); if (!o) { o = document.createElement('div'); o.id = 'vd'; o.className = 'ov'; o.onclick = e => { if (e.target == o) vidClose(); }; document.body.appendChild(o); }
  vidStop(); VIDF = document.activeElement; sv('vid_' + k, 1);
  o.innerHTML = `<div class="modal vidWin" role="dialog" aria-modal="true" aria-labelledby="vdT"><div class="vidTop"><h2 id="vdT">🎬 ${t(x.n)}</h2><button type="button" class="vidX" aria-label="${t('Закрыть|Жабу')}" onclick="vidClose()">✕</button></div><div class="vidBox"><video id="vdV" muted playsinline webkit-playsinline controls preload="metadata" controlslist="nodownload noremoteplayback" disablepictureinpicture poster="${VIDB + x.f}.webp${VIDV}" src="${VIDB + x.f}.mp4${VIDV}"></video><button type="button" class="bt vidSnd" id="vdS" onclick="vidSound()">🔊 ${t('Включить звук|Дыбысты қосу')}</button></div><p class="mu" id="vdM">${t('Видео всегда есть в разделе «Инструкция».|Бейне орыс тілінде. Ол әрқашан «Нұсқаулық» бөлімінде бар.')}</p><button type="button" class="bt g w" onclick="vidClose()">${t('Закрыть|Жабу')}</button></div>`;
  o.classList.add('on'); const v = $('#vdV'); v.muted = true;
  v.onerror = () => { $('#vdS').style.display = 'none'; $('#vdM').innerHTML = `⚠ ${t('Видео не загрузилось. Проверьте интернет.|Бейне жүктелмеді. Интернетті тексеріңіз.')} <button type="button" class="bt g a" onclick="vidOpen('${k}')">${t('Повторить|Қайталау')}</button>`; };
  v.onvolumechange = () => { if (!v.muted) $('#vdS').style.display = 'none'; };
  // Экономия трафика включена: видео ждёт нажатия.
  if (!(navigator.connection && navigator.connection.saveData)) { const p = v.play(); if (p) p.catch(() => {}); }
  $('#vdS').focus({preventScroll: true});
}
// Телефон не разрешает звук без нажатия. Кнопка включает звук и начинает видео сначала.
function vidSound() { const v = $('#vdV'); if (!v) return; v.muted = false; v.volume = 1; try { v.currentTime = 0; } catch (e) {} const p = v.play(); if (p) p.catch(() => {}); $('#vdS').style.display = 'none'; }
function vidStop() { const v = $('#vdV'); if (v) { v.onerror = null; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } }
function vidClose() { const o = $('#vd'); if (!o || !o.classList.contains('on')) return; vidStop(); o.classList.remove('on'); o.innerHTML = ''; if (VIDF && VIDF.focus && document.contains(VIDF)) VIDF.focus({preventScroll: true}); VIDF = null; }
// Первое открытие на телефоне: каждый видит окно с видео для своей роли. Второй раз окно само не появляется.
function vidFirst() {
  const k = S.v == 'home' || S.v == 'cab' ? vidMine()[0] : '', busy = ['#md', '#vd', '#busy'].some(q => { const e = $(q); return e && e.classList.contains('on'); });
  if (k && !busy && !ld('vid_' + k, 0)) vidOpen(k);
}
addEventListener('popstate', vidClose);
addEventListener('keydown', e => { if (e.key == 'Escape') vidClose(); });
document.addEventListener('visibilitychange', () => { const v = $('#vdV'); if (v && document.hidden) v.pause(); });
