// Защита от выделения и копирования.
// Текст, картинки и ссылки страницы не выделяются, не копируются и не перетаскиваются.
// Долгое нажатие и правая кнопка мыши не открывают меню браузера.
// Поля ввода работают как обычно: ввод, вставка, выделение, менеджер паролей.
// Кнопки «Скопировать» и «Поделиться» работают как обычно.
// Атрибут data-copy-ok снимает защиту с одного элемента.
(function (d) {
  'use strict';
  var css = d.createElement('style');
  css.textContent =
    'html{-webkit-user-select:none;-moz-user-select:none;user-select:none;-webkit-touch-callout:none}' +
    'a,img,svg,picture,video,canvas{-webkit-user-drag:none}' +
    'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[data-copy-ok],[data-copy-ok] *' +
    '{-webkit-user-select:text;-moz-user-select:text;user-select:text;-webkit-touch-callout:default}';
  (d.head || d.documentElement).appendChild(css);

  var KEYS = /^(button|submit|reset|checkbox|radio|file|image|range|color)$/;
  function free(t) {
    if (t && t.nodeType === 3) t = t.parentNode;
    if (!t || !t.closest) return false;
    var el = t.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[data-copy-ok]');
    return !!el && !(el.tagName === 'INPUT' && KEYS.test(el.type));
  }
  function guard(e) { if (!free(e.target)) e.preventDefault(); }
  ['contextmenu', 'selectstart', 'dragstart', 'copy', 'cut'].forEach(function (n) { d.addEventListener(n, guard, true); });
})(document);
