"use strict";
/*
 * «Зеркало» на главной: что любой сайт видит о посетителе без единого вопроса.
 * Данные берутся из браузера, нигде не сохраняются и никуда не отправляются.
 */
(function () {
  const box = document.getElementById("mirror"), list = document.getElementById("mirror-list");
  if (!box || !list) return;
  const ua = navigator.userAgent;
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function os() {
    if (/Android/i.test(ua)) { const m = ua.match(/Android\s([\d.]+)/); return "Android " + (m ? m[1] : ""); }
    if (/iPhone|iPad/.test(ua)) { const m = ua.match(/OS (\d+)_/); return "iOS " + (m ? m[1] : ""); }
    if (/Windows/.test(ua)) return "Windows";
    if (/Mac OS X/.test(ua)) return "macOS";
    if (/Linux/.test(ua)) return "Linux";
    return "неизвестно";
  }
  function browser() {
    if (/YaBrowser/.test(ua)) return "Яндекс Браузер";
    if (/Edg\//.test(ua)) return "Edge";
    if (/OPR\//.test(ua)) return "Opera";
    if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
    if (/Firefox/.test(ua)) return "Firefox";
    if (/Chrome/.test(ua)) return "Chrome";
    if (/Safari/.test(ua)) return "Safari";
    return "неизвестно";
  }
  function model() {
    const m = ua.match(/Android[^;]*;\s*([^;)]+?)(\sBuild|\))/);
    return m && m[1] && !/^K$/.test(m[1].trim()) ? m[1].trim() : null;
  }
  function region() {
    const o = -new Date().getTimezoneOffset() / 60;
    const map = { 2: "Калининград", 3: "Москва и европейская часть", 4: "Самара", 5: "Урал", 6: "Омск", 7: "Сибирь (Новосибирск, Красноярск)",
      8: "Иркутск, Бурятия", 9: "Забайкалье, Амурская область, Якутия", 10: "Приморье, Хабаровск", 11: "Магадан, Сахалин", 12: "Камчатка, Чукотка" };
    return map[o] || (Intl.DateTimeFormat().resolvedOptions().timeZone || "неизвестно");
  }

  const rows = [
    ["Система", os()],
    ["Браузер", browser()],
    ...(model() ? [["Телефон", model()]] : []),
    ["Экран", `${screen.width}×${screen.height}`],
    ["Регион по часам", region()]
  ];

  function addRow(k, v, i) {
    const li = document.createElement("li");
    li.innerHTML = '<span class="mk"></span><span class="mv"></span>';
    li.firstChild.textContent = k;
    list.appendChild(li);
    const vEl = li.lastChild;
    if (reduce) { vEl.textContent = v; return; }
    // значение «печатается» по буквам
    let n = 0;
    setTimeout(function type() {
      vEl.textContent = v.slice(0, ++n);
      if (n < v.length) setTimeout(type, 28);
      else li.classList.add("done");
    }, 500 + i * 420);
  }

  box.hidden = false;
  rows.forEach((r, i) => addRow(r[0], r[1], i));
  if (navigator.getBattery) {
    navigator.getBattery().then(b => addRow("Заряд батареи", Math.round(b.level * 100) + "%" + (b.charging ? ", заряжается" : ""), rows.length)).catch(() => {});
  }
})();
