"use strict";
/*
 * DIGITAL FOOTPRINT — моушен-дизайн на библиотеке Motion (motion.dev).
 * Библиотека лежит рядом: motion.min.js (собрана из пакета motion, лицензия MIT).
 *
 * Этот файл ничего не меняет в логике сайта: он следит за экранами и элементами
 * и добавляет к ним анимации. Если в телефоне включено «Уменьшение движения»
 * или библиотека не загрузилась, сайт работает как раньше.
 */
(function () {
  const M = window.Motion;
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!M || reduce) return;
  const { animate, stagger, inView, press, hover } = M;
  document.documentElement.classList.add("mfx");

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const SPRING = { type: "spring", bounce: 0.28, duration: 0.7 };
  const SOFT = { type: "spring", bounce: 0.12, duration: 0.6 };
  const POP = { type: "spring", bounce: 0.5, duration: 0.6 };
  const visible = el => el && !el.hidden && el.offsetParent !== null;

  // Безопасный вызов: ошибка в анимации не должна ломать сайт
  const safe = fn => (...a) => { try { return fn(...a); } catch (e) { /* без анимации */ } };
  const A = safe((el, kf, opt) => animate(el, kf, opt));
  // Размытие — отдельной плавной анимацией: пружина «перелетает» через ноль и даёт отрицательный blur
  const unblur = (el, px, delay) => A(el, { filter: [`blur(${px}px)`, "blur(0px)"] }, { duration: 0.55, ease: "easeOut", delay: delay || 0 });

  /* =========================================================
     Нажатия и наведение
     ========================================================= */
  const PRESSABLE = ".btn, .feat, .game-card, .chip-btn, .tabs button, .brand, .option, .chips-sel label, .chips-sel button, [data-t]";
  safe(() => press(PRESSABLE, el => {
    if (el.disabled) return;
    A(el, { scale: 0.95 }, { type: "spring", bounce: 0, duration: 0.18 });
    return () => A(el, { scale: 1 }, POP);
  }))();
  safe(() => hover(".feat, .game-card", el => {
    A(el, { y: -5, boxShadow: "0 14px 34px rgba(34, 211, 238, 0.16)" }, SOFT);
    return () => A(el, { y: 0, boxShadow: "0 0 0 rgba(34, 211, 238, 0)" }, SOFT);
  }))();

  /* =========================================================
     Скользящая подложка под активным разделом
     ========================================================= */
  const tabs = $(".tabs");
  let ind = null, indPlaced = false;
  if (tabs) {
    ind = document.createElement("span");
    ind.className = "tab-ind";
    ind.setAttribute("aria-hidden", "true");
    tabs.insertBefore(ind, tabs.firstChild);
  }
  const placeTab = safe(animateIt => {
    if (!ind) return;
    const cur = $('.tabs button[aria-current="page"]');
    // значения меняем только через Motion: он помнит их сам и не увидит ручную правку стиля
    if (!cur || !visible(tabs)) { A(ind, { opacity: 0 }, { duration: 0 }); indPlaced = false; return; }
    const kf = { x: cur.offsetLeft, y: cur.offsetTop, width: cur.offsetWidth, height: cur.offsetHeight, opacity: 1 };
    if (!animateIt || !indPlaced) {
      A(ind, kf, { duration: 0 });
      indPlaced = true;
      return;
    }
    A(ind, kf, { type: "spring", bounce: 0.25, duration: 0.55 });
    const ic = cur.querySelector("svg");
    if (ic) A(ic, { scale: [0.7, 1.15, 1], rotate: [-12, 6, 0] }, { duration: 0.5 });
  });
  if (tabs) {
    new MutationObserver(() => placeTab(true)).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["aria-current"] });
    window.addEventListener("resize", () => placeTab(false));
    // режим фокуса (во время проверки) прячет вкладки — после выхода ставим подложку на место
    new MutationObserver(() => placeTab(false)).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeTab(false));
  }

  /* =========================================================
     Появление экранов
     ========================================================= */
  function enterChildren(root, opts) {
    const kids = Array.from(root.children).filter(el => !el.hidden && el.tagName !== "SCRIPT");
    if (!kids.length) return;
    A(kids, { opacity: [0, 1], y: [28, 0] }, Object.assign({}, SPRING, { delay: stagger(0.07, { startDelay: (opts && opts.delay) || 0 }) }));
  }

  // Заголовок главной разбивается на слова, которые «всплывают» по очереди
  function splitWords(h) {
    if (h.dataset.split) return $$(".w", h);
    h.dataset.split = "1";
    const walk = node => Array.from(node.childNodes).forEach(ch => {
      if (ch.nodeType === 3) {
        const frag = document.createDocumentFragment();
        ch.textContent.split(/(\s+)/).forEach(part => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          const s = document.createElement("span"); s.className = "w"; s.textContent = part; frag.appendChild(s);
        });
        ch.replaceWith(frag);
      } else if (ch.nodeType === 1 && ch.tagName !== "BR") walk(ch);
    });
    walk(h);
    return $$(".w", h);
  }

  let floatAnim = null;
  const SCREEN_FX = {
    home: safe(scr => {
      const words = splitWords($(".hero-title", scr));
      A($(".kicker", scr), { opacity: [0, 1], x: [-16, 0] }, SOFT);
      A(words, { opacity: [0, 1], y: [34, 0], rotate: [5, 0] },
        Object.assign({}, SPRING, { delay: stagger(0.07, { startDelay: 0.1 }) }));
      unblur(words, 8, stagger(0.07, { startDelay: 0.1 }));
      A($$(".lead, .hero-row, .note", $(".hero-text", scr)), { opacity: [0, 1], y: [18, 0] },
        Object.assign({}, SOFT, { delay: stagger(0.1, { startDelay: 0.45 }) }));
      const art = $(".hero-art", scr);
      if (art) {
        if (floatAnim) floatAnim.stop();
        A(art, { opacity: [0, 1], scale: [0.75, 1], rotate: [-8, 0] }, { type: "spring", bounce: 0.35, duration: 1.1, delay: 0.2 });
        // мягкое парение картинки после появления
        setTimeout(() => { floatAnim = A(art, { y: [0, -12, 0], rotate: [0, -1.5, 0] }, { duration: 7, repeat: Infinity, ease: "easeInOut" }); }, 1300);
      }
      A($$(".feat", scr), { opacity: [0, 1], y: [40, 0], scale: [0.92, 1] }, Object.assign({}, SPRING, { delay: stagger(0.09, { startDelay: 0.6 }) }));
    }),
    scan: safe(scr => {
      A($(".scan-ring", scr), { scale: [0.4, 1], opacity: [0, 1] }, POP);
      A($("h1", scr), { opacity: [0, 1], y: [16, 0] }, Object.assign({}, SOFT, { delay: 0.15 }));
    }),
    result: safe(scr => {
      enterChildren(scr);
      setTimeout(() => resultDetails(scr), 60);
    }),
    game: safe(scr => {
      A($("h1", scr), { opacity: [0, 1], y: [20, 0] }, SOFT);
      if (visible($("#game-menu"))) A($$(".game-card", scr), { opacity: [0, 1], y: [36, 0], scale: [0.94, 1] }, Object.assign({}, SPRING, { delay: stagger(0.1, { startDelay: 0.1 }) }));
    }),
    tools: safe(scr => {
      enterChildren(scr);
      A($$(".examples .chip-btn", scr), { opacity: [0, 1], scale: [0.6, 1] }, Object.assign({}, POP, { delay: stagger(0.06, { startDelay: 0.35 }) }));
    })
  };

  function resultDetails(scr) {
    // досье: строки выезжают по очереди (в такт «снятию цензуры»)
    A($$(".facts li", scr), { opacity: [0, 1], x: [-24, 0] }, Object.assign({}, SOFT, { delay: stagger(0.16, { startDelay: 0.15 }) }));
    const threat = $(".threat", scr);
    if (threat) A(threat, { scale: [0.3, 1.12, 1], rotate: [-10, 4, 0], opacity: [0, 1] }, { duration: 0.7, delay: 0.5 });
    // категории: полоски заполняются с нуля
    $$("#result-cats li", scr).forEach((li, i) => {
      const bar = $(".meter i", li);
      const w = bar ? bar.style.width : null;
      inView(li, () => {
        A(li, { opacity: [0, 1], x: [30, 0] }, Object.assign({}, SOFT, { delay: i * 0.06 }));
        if (bar && w) A(bar, { width: ["0%", w] }, { type: "spring", bounce: 0.15, duration: 1.1, delay: 0.15 + i * 0.06 });
      }, { amount: 0.5 });
    });
    // советы: всплывают при прокрутке
    $$("#result-recs li", scr).forEach((li, i) => {
      li.style.opacity = "0";
      inView(li, () => { A(li, { opacity: [0, 1], y: [30, 0], scale: [0.97, 1] }, Object.assign({}, SPRING, { delay: (i % 3) * 0.08 })); }, { amount: 0.3 });
    });
    const gauge = $("#result-gauge", scr);
    if (gauge) A(gauge, { scale: [0.6, 1], rotate: [-25, 0], opacity: [0, 1] }, { type: "spring", bounce: 0.35, duration: 1, delay: 0.2 });
  }

  // Следим, какой экран становится видимым
  $$("main > .screen").forEach(scr => {
    const name = scr.id.replace("screen-", "");
    let was = !scr.hidden;
    new MutationObserver(() => {
      const now = !scr.hidden;
      if (now && !was) (SCREEN_FX[name] || enterChildren)(scr);
      if (!now && name === "home" && floatAnim) { floatAnim.stop(); floatAnim = null; }
      was = now;
    }).observe(scr, { attributes: true, attributeFilter: ["hidden"] });
    if (was && SCREEN_FX[name]) requestAnimationFrame(() => SCREEN_FX[name](scr));
  });
  requestAnimationFrame(() => placeTab(false));

  /* =========================================================
     Анкета
     ========================================================= */
  const qOpts = $("#quiz-options"), qTitle = $("#quiz-question");
  if (qOpts) {
    new MutationObserver(muts => {
      if (!muts.some(m => m.addedNodes.length)) return;
      const labels = $$(".option", qOpts);
      A(labels, { opacity: [0, 1], x: [36, 0] }, Object.assign({}, SPRING, { delay: stagger(0.055, { startDelay: 0.08 }) }));
      if (qTitle) { A(qTitle, { opacity: [0, 1], y: [14, 0] }, SOFT); unblur(qTitle, 4); }
      const meta = $(".meta", $("#screen-quiz"));
      if (meta) A(meta, { opacity: [0.3, 1] }, { duration: 0.4 });
    }).observe(qOpts, { childList: true });
    qOpts.addEventListener("change", e => {
      const label = e.target.closest(".option");
      if (!label) return;
      A(label, { scale: [0.96, 1.02, 1] }, { duration: 0.4 });
      const next = $("#quiz-next");
      if (next) A(next, { scale: [1, 1.06, 1] }, { duration: 0.35, delay: 0.1 });
    });
  }

  // Шаг 2: отметки профиля
  const expose = $("#expose-list");
  if (expose) {
    new MutationObserver(muts => {
      if (!muts.some(m => m.addedNodes.length)) return;
      A(Array.from(expose.children), { opacity: [0, 1], scale: [0.8, 1] }, Object.assign({}, POP, { delay: stagger(0.035, { startDelay: 0.15 }) }));
    }).observe(expose, { childList: true });
    expose.addEventListener("change", e => {
      const el = e.target.closest("label, button, .chip");
      if (el) A(el, { scale: [0.9, 1.06, 1] }, { duration: 0.35 });
    });
    expose.addEventListener("click", e => {
      const el = e.target.closest("button");
      if (el) A(el, { scale: [0.9, 1.06, 1] }, { duration: 0.35 });
    });
  }

  /* =========================================================
     Сканирование: строки журнала
     ========================================================= */
  const log = $("#scan-log");
  if (log) {
    new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => {
      if (n.nodeType !== 1) return;
      A(n, { opacity: [0, 1], x: [-30, 0] }, SPRING); unblur(n, 4);
    }))).observe(log, { childList: true });
    // галочка «готово» у строки
    new MutationObserver(muts => muts.forEach(m => {
      if (m.type === "attributes" && m.target.classList.contains("ok")) A(m.target, { scale: [1, 1.04, 1] }, { duration: 0.3 });
    })).observe(log, { attributes: true, subtree: true, attributeFilter: ["class"] });
  }

  /* =========================================================
     Игры
     ========================================================= */
  const gameBox = $("#game-box");
  let gameSig = "", foundCount = 0;
  if (gameBox) {
    new MutationObserver(muts => {
      if (!muts.some(m => m.addedNodes.length)) return;
      const h = $("h2", gameBox), counter = $(".counter span", gameBox);
      const sig = (h ? h.textContent : "") + "|" + (counter ? counter.textContent : "");
      const found = $$(".trace-list li.ok", gameBox).length;
      if (sig !== gameSig) {
        // новый экран игры или новое сообщение
        enterChildren(gameBox);
        const bubble = $(".bubble", gameBox);
        if (bubble) A(bubble, { opacity: [0, 1], y: [30, 0], scale: [0.94, 1] }, Object.assign({}, SPRING, { delay: 0.08 }));
        const score = $(".score-big", gameBox);
        if (score) countUp(score.firstChild, parseInt(score.textContent, 10) || 0, 1100);
        foundCount = found;
      } else {
        // ответ в «Фишинг-детективе»
        const fb = $(".feedback", gameBox);
        if (fb) {
          A(fb, { opacity: [0, 1], y: [20, 0], scale: [0.96, 1] }, SPRING);
          A($$(".feedback .chip", gameBox), { opacity: [0, 1], scale: [0.5, 1] }, Object.assign({}, POP, { delay: stagger(0.06, { startDelay: 0.2 }) }));
          const ok = $(".two-btns .btn.ok", gameBox), bad = $(".two-btns .btn.bad", gameBox);
          if (ok) A(ok, { scale: [0.9, 1.08, 1] }, { duration: 0.5 });
          if (bad) A(bad, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.45 });
          const nx = $("#game-next", gameBox);
          if (nx) A(nx, { opacity: [0, 1], y: [12, 0] }, Object.assign({}, SOFT, { delay: 0.25 }));
        }
        // «Найди следы на фото»: новая найденная деталь
        if (found > foundCount) {
          const items = $$(".trace-list li.ok", gameBox);
          A(items.slice(foundCount), { opacity: [0, 1], x: [-20, 0], backgroundColor: ["rgba(125,211,192,0.25)", "rgba(125,211,192,0)"] }, SPRING);
          const counterB = $(".note b", gameBox);
          if (counterB) A(counterB, { scale: [1, 1.4, 1] }, { duration: 0.4 });
        }
        foundCount = found;
      }
      gameSig = sig;
    }).observe(gameBox, { childList: true });
  }
  // меню игр снова показано (кнопка «← Все игры»)
  const menu = $("#game-menu");
  if (menu) new MutationObserver(() => {
    if (!menu.hidden) { gameSig = ""; A($$(".game-card", menu), { opacity: [0, 1], y: [30, 0] }, Object.assign({}, SPRING, { delay: stagger(0.08) })); }
  }).observe(menu, { attributes: true, attributeFilter: ["hidden"] });

  function countUp(textNode, to, ms) {
    if (!textNode) return;
    const t0 = performance.now();
    (function tick(now) {
      const k = Math.min(1, (now - t0) / ms);
      textNode.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }

  /* =========================================================
     Пароли
     ========================================================= */
  const chk = $("#chk-out");
  if (chk) {
    let wasHidden = chk.hidden;
    new MutationObserver(() => {
      if (wasHidden && !chk.hidden) A(chk, { opacity: [0, 1], y: [24, 0], scale: [0.97, 1] }, SPRING);
      wasHidden = chk.hidden;
    }).observe(chk, { attributes: true, attributeFilter: ["hidden"] });
  }

  /* =========================================================
     Уведомления
     ========================================================= */
  const toasts = $("#toasts");
  if (toasts) new MutationObserver(muts => muts.forEach(m => {
    m.addedNodes.forEach(n => { if (n.nodeType === 1) A(n, { opacity: [0, 1], y: [40, 0], scale: [0.85, 1] }, POP); });
    // уход уведомления (скрипт добавляет класс out и удаляет его через 0,4 с)
    if (m.type === "attributes" && m.target.classList.contains("out")) A(m.target, { opacity: 0, y: 20, scale: 0.9 }, { duration: 0.3 });
  })).observe(toasts, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });

  /* =========================================================
     Демо-баннер
     ========================================================= */
  const demo = $("#demo-banner");
  if (demo) new MutationObserver(() => {
    if (!demo.hidden) A(demo, { opacity: [0, 1], scale: [0.95, 1], y: [-12, 0] }, SPRING);
  }).observe(demo, { attributes: true, attributeFilter: ["hidden"] });
})();
