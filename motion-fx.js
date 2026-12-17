"use strict";
/*
 * DIGITAL FOOTPRINT — интерактивный моушен-дизайн на библиотеке Motion (motion.dev, MIT).
 * Библиотека лежит рядом: motion.min.js.
 *
 * Файл не меняет логику сайта: он следит за экранами и элементами и добавляет анимации.
 * Если включено «Уменьшение движения» или библиотека не загрузилась, сайт работает как раньше.
 */
(function () {
  const M = window.Motion;
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!M || reduce) return;
  const { animate, stagger, inView, press, hover } = M;
  const root = document.documentElement;
  root.classList.add("mfx");

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const SPRING = { type: "spring", bounce: 0.28, duration: 0.7 };
  const SOFT = { type: "spring", bounce: 0.12, duration: 0.6 };
  const POP = { type: "spring", bounce: 0.5, duration: 0.6 };
  const visible = el => el && !el.hidden && el.getClientRects().length > 0;
  const safe = fn => (...a) => { try { return fn(...a); } catch (e) { /* без анимации */ } };
  const A = safe((el, kf, opt) => animate(el, kf, opt));
  // размытие — отдельной плавной анимацией (пружина даёт отрицательный blur)
  const unblur = (el, px, delay) => A(el, { filter: [`blur(${px}px)`, "blur(0px)"] }, { duration: 0.55, ease: "easeOut", delay: delay || 0 });
  const withDelay = (base, delay) => Object.assign({}, base, { delay });

  /* ---------- Слой для частиц и колец ---------- */
  const layer = document.createElement("div");
  layer.className = "mfx-layer";
  layer.setAttribute("aria-hidden", "true");
  document.body.appendChild(layer);

  function ring(x, y, color, size) {
    const r = document.createElement("i");
    r.className = "mfx-ring";
    r.style.left = x + "px"; r.style.top = y + "px";
    r.style.borderColor = color || "#22d3ee";
    layer.appendChild(r);
    A(r, { scale: [0.2, size || 3], opacity: [0.9, 0] }, { duration: 0.7, ease: "easeOut" });
    setTimeout(() => r.remove(), 750);
  }
  function sparks(x, y, n, colors) {
    colors = colors || ["#22d3ee", "#7dd3c0", "#f5b94a", "#ffffff"];
    for (let k = 0; k < n; k++) {
      const p = document.createElement("i");
      p.className = "mfx-spark";
      p.style.left = x + "px"; p.style.top = y + "px";
      p.style.background = colors[k % colors.length];
      layer.appendChild(p);
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.5, d = 40 + Math.random() * 50;
      A(p, { x: [0, Math.cos(a) * d], y: [0, Math.sin(a) * d], scale: [1, 0], opacity: [1, 0] }, { duration: 0.7 + Math.random() * 0.3, ease: [0.2, 0.8, 0.3, 1] });
      setTimeout(() => p.remove(), 1100);
    }
  }

  /* =========================================================
     Нажатия, наклон карточек, «магнитные» кнопки, свет за курсором
     ========================================================= */
  safe(() => press(".btn, .feat, .game-card, .chip-btn, .tabs button, .brand, .chip-rank, .option, .sel, .ach-c, .seg-b, [data-t], .btn-link", el => {
    if (el.disabled) return;
    A(el, { scale: 0.95 }, { type: "spring", bounce: 0, duration: 0.18 });
    return () => A(el, { scale: 1 }, POP);
  }))();

  if (fine) {
    // 3D-наклон карточек за курсором + блик
    const TILT = ".feat, .game-card, .ach-c, .stat, .rank-big";
    let tiltEl = null;
    document.addEventListener("pointermove", e => {
      const el = e.target.closest && e.target.closest(TILT);
      if (tiltEl && tiltEl !== el) {
        A(tiltEl, { rotateX: 0, rotateY: 0, y: 0 }, SOFT);
        tiltEl.classList.remove("mfx-lit");
      }
      tiltEl = el;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      el.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      el.classList.add("mfx-lit");
      A(el, { rotateX: (0.5 - py) * 10, rotateY: (px - 0.5) * 12, y: -4, transformPerspective: 800 }, { type: "spring", bounce: 0, duration: 0.35 });
    }, { passive: true });

    // «магнитные» большие кнопки
    document.addEventListener("pointermove", e => {
      const b = e.target.closest && e.target.closest(".btn.big, .hero-row .btn");
      $$(".mfx-mag").forEach(m => { if (m !== b) { m.classList.remove("mfx-mag"); A(m, { x: 0, y: 0 }, POP); } });
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.classList.add("mfx-mag");
      A(b, { x: (e.clientX - r.left - r.width / 2) * 0.18, y: (e.clientY - r.top - r.height / 2) * 0.3 }, { type: "spring", bounce: 0, duration: 0.3 });
    }, { passive: true });

    // мягкий свет, который тянется за курсором
    const glow = document.createElement("div");
    glow.className = "mfx-glow";
    glow.setAttribute("aria-hidden", "true");
    document.body.appendChild(glow);
    window.addEventListener("pointermove", e => {
      A(glow, { x: e.clientX - 300, y: e.clientY - 300, opacity: 1 }, { type: "spring", bounce: 0, duration: 0.9 });
    }, { passive: true });
  }

  /* =========================================================
     Подложка под активной вкладкой
     ========================================================= */
  const tabs = $(".tabs");
  const ind = document.createElement("span");
  ind.className = "tab-ind";
  ind.setAttribute("aria-hidden", "true");
  if (tabs) tabs.insertBefore(ind, tabs.firstChild);
  let indPlaced = false;
  const mobileNav = () => window.matchMedia("(max-width: 720px)").matches || (tabs && getComputedStyle(tabs).position === "fixed");
  const placeTab = safe(animateIt => {
    const cur = $('.tabs button[aria-current="page"]');
    if (!cur || !visible(tabs)) { A(ind, { opacity: 0 }, { duration: 0 }); indPlaced = false; return; }
    let kf;
    if (mobileNav()) {
      // на телефоне — светящаяся полоска над активной иконкой
      kf = { x: cur.offsetLeft + cur.offsetWidth / 2 - 16, y: cur.offsetTop + 1, width: 32, height: 3, opacity: 1 };
      ind.classList.add("bar");
    } else {
      kf = { x: cur.offsetLeft, y: cur.offsetTop, width: cur.offsetWidth, height: cur.offsetHeight, opacity: 1 };
      ind.classList.remove("bar");
    }
    if (!animateIt || !indPlaced) { A(ind, kf, { duration: 0 }); indPlaced = true; return; }
    A(ind, kf, { type: "spring", bounce: 0.3, duration: 0.55 });
    const ic = cur.querySelector("svg");
    if (ic) A(ic, { scale: [0.6, 1.2, 1], rotate: [-15, 8, 0] }, { duration: 0.5 });
  });
  if (tabs) {
    new MutationObserver(() => placeTab(true)).observe(tabs, { attributes: true, subtree: true, attributeFilter: ["aria-current"] });
    new MutationObserver(() => placeTab(false)).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("resize", () => placeTab(false));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeTab(false));
  }

  /* ---------- Чип ранга: XP считается вверх ---------- */
  const xpEl = $("#rank-xp"), chip = $("#rank-chip");
  let lastXP = xpEl ? parseInt(xpEl.textContent, 10) || 0 : 0, xpBusy = false;
  function countUp(el, from, to, ms, suffix) {
    const t0 = performance.now();
    (function tick(now) {
      const k = Math.min(1, (now - t0) / ms);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))) + (suffix || "");
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }
  if (xpEl) new MutationObserver(() => {
    if (xpBusy) return;
    const now = parseInt(xpEl.textContent, 10) || 0;
    if (now > lastXP) {
      xpBusy = true;
      countUp(xpEl, lastXP, now, 900, " XP");
      setTimeout(() => { xpBusy = false; }, 950);
      A(chip, { scale: [1, 1.18, 1], rotate: [0, -4, 0] }, { duration: 0.6 });
      A(chip, { boxShadow: ["0 0 0 0 rgba(34,211,238,0.7)", "0 0 0 14px rgba(34,211,238,0)"] }, { duration: 0.9 });
      const r = chip.getBoundingClientRect();
      sparks(r.left + r.width / 2, r.top + r.height / 2, 12);
    }
    lastXP = now;
  }).observe(xpEl, { childList: true, characterData: true, subtree: true });

  /* =========================================================
     Экраны
     ========================================================= */
  function enterChildren(root, delay) {
    const kids = Array.from(root.children).filter(el => !el.hidden && el.tagName !== "SCRIPT");
    if (kids.length) A(kids, { opacity: [0, 1], y: [28, 0] }, withDelay(SPRING, stagger(0.07, { startDelay: delay || 0 })));
  }

  function splitWords(h) {
    if (!h) return [];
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

  // Картинка на главной: парит и поворачивается за курсором / наклоном телефона
  let floatAnim = null;
  const art = $(".hero-art");
  // на средних экранах картинка полупрозрачная и лежит под текстом — сохраняем её прозрачность
  const artOpacity = art ? (parseFloat(getComputedStyle(art).opacity) || 1) : 1;
  const artClickable = art && getComputedStyle(art).position !== "absolute";
  function tiltArt(nx, ny) {
    if (!art || !visible(art)) return;
    A(art, { x: nx * 18, rotateY: nx * 18, rotateX: -ny * 14, transformPerspective: 900 }, { type: "spring", bounce: 0.2, duration: 0.8 });
  }
  if (art) {
    if (fine) window.addEventListener("pointermove", e => tiltArt(e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5), { passive: true });
    window.addEventListener("deviceorientation", e => {
      if (e.gamma == null) return;
      tiltArt(Math.max(-1, Math.min(1, e.gamma / 30)) / 2, Math.max(-1, Math.min(1, (e.beta - 40) / 30)) / 2);
    }, { passive: true });
    // по нажатию картинка «отпрыгивает» и разбрасывает искры
    if (artClickable) art.style.cursor = "pointer";
    art.addEventListener("click", e => {
      if (!artClickable) return;
      A(art, { scale: [1, 0.86, 1.08, 1], rotate: [0, -8, 6, 0] }, { duration: 0.7 });
      ring(e.clientX, e.clientY, "#22d3ee", 4);
      sparks(e.clientX, e.clientY, 16);
    });
  }

  const SCREEN_FX = {
    home: safe(scr => {
      A($(".kicker", scr), { opacity: [0, 1], x: [-16, 0] }, SOFT);
      const words = splitWords($(".hero-title", scr));
      A(words, { opacity: [0, 1], y: [34, 0], rotate: [5, 0] }, withDelay(SPRING, stagger(0.07, { startDelay: 0.1 })));
      unblur(words, 8, stagger(0.07, { startDelay: 0.1 }));
      A($$(".lead, .hero-row, .note", $(".hero-text", scr)), { opacity: [0, 1], y: [18, 0] }, withDelay(SOFT, stagger(0.1, { startDelay: 0.45 })));
      if (art) {
        if (floatAnim) floatAnim.stop();
        A(art, { opacity: [0, artOpacity], scale: [0.7, 1] }, { type: "spring", bounce: 0.35, duration: 1.1, delay: 0.2 });
        setTimeout(() => { floatAnim = A(art, { y: [0, -12, 0], rotate: [0, -2, 0] }, { duration: 7, repeat: Infinity, ease: "easeInOut" }); }, 1300);
      }
      const mirror = $("#mirror", scr);
      if (mirror && !mirror.hidden) A(mirror, { opacity: [0, 1], y: [30, 0], scale: [0.97, 1] }, withDelay(SPRING, 0.55));
      A($$(".feat", scr), { opacity: [0, 1], y: [40, 0], scale: [0.9, 1] }, withDelay(SPRING, stagger(0.08, { startDelay: 0.7 })));
    }),
    scan: safe(scr => {
      A($(".scan-ring", scr), { scale: [0.3, 1], opacity: [0, 1] }, POP);
      A($("h1", scr), { opacity: [0, 1], y: [16, 0] }, withDelay(SOFT, 0.15));
    }),
    result: safe(scr => { enterChildren(scr); setTimeout(() => resultDetails(scr), 60); }),
    game: safe(scr => {
      A($("h1", scr), { opacity: [0, 1], y: [20, 0] }, SOFT);
      if (visible($("#game-menu"))) A($$(".game-card", scr), { opacity: [0, 1], y: [36, 0], scale: [0.92, 1] }, withDelay(SPRING, stagger(0.1, { startDelay: 0.1 })));
    }),
    tools: safe(scr => {
      enterChildren(scr);
      A($$(".chip-btn", scr), { opacity: [0, 1], scale: [0.5, 1] }, withDelay(POP, stagger(0.05, { startDelay: 0.35 })));
    }),
    profile: safe(scr => {
      A($("h1", scr), { opacity: [0, 1], y: [20, 0] }, SOFT);
      const top = $(".profile-top", scr);
      if (top) A(top, { opacity: [0, 1], y: [24, 0], scale: [0.96, 1] }, withDelay(SPRING, 0.05));
      const bar = $("#p-bar");
      if (bar && bar.style.width) A(bar, { width: ["0%", bar.style.width] }, { type: "spring", bounce: 0.2, duration: 1.3, delay: 0.3 });
      const xp = $("#p-xp");
      if (xp) countUp(xp, 0, parseInt(xp.textContent, 10) || 0, 1000, " XP");
      const stats = $$("#p-stats .stat", scr);
      A(stats, { opacity: [0, 1], y: [24, 0], scale: [0.85, 1] }, withDelay(POP, stagger(0.06, { startDelay: 0.2 })));
      stats.forEach(s => { const b = $("b", s); if (b && /^\d+$/.test(b.textContent.trim())) countUp(b, 0, +b.textContent, 900); });
      const ach = $$("#p-ach .ach-c", scr);
      // закрытые достижения полупрозрачные — анимируем до их собственной прозрачности
      const achOp = ach.map(c => { c.style.opacity = ""; return parseFloat(getComputedStyle(c).opacity) || 1; });
      ach.forEach(c => { c.style.opacity = "0"; });
      inView("#p-ach", () => {
        ach.forEach((c, i) => A(c, { opacity: [0, achOp[i]], rotateY: [80, 0], scale: [0.8, 1], transformPerspective: 700 }, withDelay(SPRING, i * 0.05)));
        ach.filter(c => c.classList.contains("on")).forEach((c, i) => setTimeout(() => c.classList.add("mfx-shine"), 500 + i * 120));
      }, { amount: 0.2 });
      const hist = $$("#history-list li", scr);
      if (hist.length) inView("#history-list", () => A(hist, { opacity: [0, 1], x: [-24, 0] }, withDelay(SOFT, stagger(0.05))), { amount: 0.1 });
      drawTrend();
    }),
    class: safe(scr => { enterChildren(scr); })
  };

  function drawTrend() {
    const line = $("#trend polyline");
    if (!line) return;
    line.setAttribute("pathLength", "1");
    line.style.strokeDasharray = "1";
    A(line, { strokeDashoffset: [1, 0] }, { duration: 1.4, ease: "easeInOut", delay: 0.3 });
    A($$("#trend circle"), { scale: [0, 1], opacity: [0, 1] }, withDelay(POP, stagger(0.08, { startDelay: 0.5 })));
  }

  function resultDetails(scr) {
    A($$(".facts li", scr), { opacity: [0, 1], x: [-24, 0] }, withDelay(SOFT, stagger(0.16, { startDelay: 0.15 })));
    const threat = $(".threat", scr);
    if (threat) A(threat, { scale: [0.3, 1.12, 1], rotate: [-10, 4, 0], opacity: [0, 1] }, { duration: 0.7, delay: 0.5 });
    $$("#result-cats li", scr).forEach((li, i) => {
      const bar = $(".meter i", li), w = bar ? bar.style.width : null;
      inView(li, () => {
        A(li, { opacity: [0, 1], x: [30, 0] }, withDelay(SOFT, i * 0.06));
        if (bar && w) A(bar, { width: ["0%", w] }, { type: "spring", bounce: 0.15, duration: 1.1, delay: 0.15 + i * 0.06 });
      }, { amount: 0.5 });
    });
    $$("#result-recs li", scr).forEach((li, i) => {
      li.style.opacity = "0";
      inView(li, () => { A(li, { opacity: [0, 1], y: [30, 0], scale: [0.97, 1] }, withDelay(SPRING, (i % 3) * 0.08)); }, { amount: 0.3 });
    });
    const gauge = $("#result-gauge", scr);
    if (gauge) A(gauge, { scale: [0.6, 1], rotate: [-25, 0], opacity: [0, 1] }, { type: "spring", bounce: 0.35, duration: 1, delay: 0.2 });
  }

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

  /* ---------- История: сравнение выбранных ---------- */
  const cmp = $("#compare-box");
  if (cmp) new MutationObserver(() => {
    if (cmp.hidden) return;
    A(cmp, { opacity: [0, 1], y: [30, 0] }, SPRING);
    const bars = $$("#compare-bars rect", cmp).filter(r => r.getAttribute("fill") !== "#2c333f");
    bars.forEach(r => { r.style.transformBox = "fill-box"; r.style.transformOrigin = "left center"; });
    A(bars, { scaleX: [0, 1] }, withDelay({ type: "spring", bounce: 0.2, duration: 0.9 }, stagger(0.04, { startDelay: 0.2 })));
    const polys = $$("#compare-radar polygon", cmp).filter(p => p.getAttribute("fill") !== "none");
    polys.forEach(p => { p.style.transformBox = "view-box"; p.style.transformOrigin = "50% 50%"; });
    A(polys, { scale: [0, 1], opacity: [0, 1] }, withDelay({ type: "spring", bounce: 0.35, duration: 1 }, stagger(0.25, { startDelay: 0.3 })));
    A($$("#compare-table tr", cmp), { opacity: [0, 1], x: [20, 0] }, withDelay(SOFT, stagger(0.05, { startDelay: 0.5 })));
    setTimeout(() => cmp.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }).observe(cmp, { attributes: true, attributeFilter: ["hidden"] });

  /* ---------- Режим класса ---------- */
  const classOut = $("#class-out");
  if (classOut) new MutationObserver(muts => {
    if (classOut.hidden || !muts.some(m => m.addedNodes.length || m.attributeName === "hidden")) return;
    enterChildren(classOut, 0.05);
  }).observe(classOut, { childList: true, attributes: true, attributeFilter: ["hidden"] });

  /* =========================================================
     Анкета и шаги проверки
     ========================================================= */
  const qOpts = $("#quiz-options"), qTitle = $("#quiz-question");
  if (qOpts) {
    new MutationObserver(muts => {
      if (!muts.some(m => m.addedNodes.length)) return;
      A($$(".option", qOpts), { opacity: [0, 1], x: [40, 0] }, withDelay(SPRING, stagger(0.055, { startDelay: 0.08 })));
      if (qTitle) { A(qTitle, { opacity: [0, 1], y: [14, 0] }, SOFT); unblur(qTitle, 4); }
    }).observe(qOpts, { childList: true });
    qOpts.addEventListener("change", e => {
      const label = e.target.closest(".option");
      if (!label) return;
      A(label, { scale: [0.96, 1.02, 1] }, { duration: 0.4 });
      const dot = label.querySelector("input"), r = (dot || label).getBoundingClientRect();
      ring(r.left + r.width / 2, r.top + r.height / 2, "#22d3ee", 2.4);
      const next = $("#quiz-next");
      if (next) A(next, { scale: [1, 1.07, 1] }, { duration: 0.35, delay: 0.1 });
    });
  }
  const expose = $("#expose-list");
  if (expose) {
    new MutationObserver(muts => {
      if (!muts.some(m => m.addedNodes.length)) return;
      A(Array.from(expose.children), { opacity: [0, 1], scale: [0.7, 1] }, withDelay(POP, stagger(0.035, { startDelay: 0.15 })));
    }).observe(expose, { childList: true });
    expose.addEventListener("change", e => {
      const el = e.target.closest(".sel");
      if (!el) return;
      A(el, { scale: [0.88, 1.08, 1] }, { duration: 0.4 });
      if (e.target.checked) { const r = el.getBoundingClientRect(); sparks(r.left + r.width / 2, r.top + r.height / 2, 8, ["#ff6b6b", "#f5b94a"]); }
    });
  }
  const regForm = $("#reg-form");
  if (regForm) {
    // ошибка в форме — поле «трясёт головой»
    const err = $("#reg-err");
    if (err) new MutationObserver(() => { if (!err.hidden) A(regForm, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.45 }); })
      .observe(err, { attributes: true, attributeFilter: ["hidden"], childList: true });
  }

  /* ---------- Сканирование ---------- */
  const log = $("#scan-log");
  if (log) {
    new MutationObserver(muts => muts.forEach(m => {
      m.addedNodes.forEach(n => { if (n.nodeType === 1) { A(n, { opacity: [0, 1], x: [-30, 0] }, SPRING); unblur(n, 4); } });
      if (m.type === "attributes" && m.target.classList.contains("ok")) A(m.target, { scale: [1, 1.05, 1], color: ["#22d3ee", "#c9d6df"] }, { duration: 0.5 });
    })).observe(log, { childList: true, attributes: true, subtree: true, attributeFilter: ["class"] });
  }

  /* =========================================================
     Игры
     ========================================================= */
  const gameBox = $("#game-box");
  let gameSig = "", foundCount = 0;
  // точка нажатия на фото — для колец и искр
  document.addEventListener("click", e => {
    if (!gameBox || !gameBox.contains(e.target)) return;
    const t = e.target.closest("[data-t]");
    if (t) { ring(e.clientX, e.clientY, "#7dd3c0", 3.5); sparks(e.clientX, e.clientY, 14, ["#7dd3c0", "#22d3ee", "#ffffff"]); return; }
    if (e.target.closest(".post-img")) ring(e.clientX, e.clientY, "#ff6b6b", 2);
  }, true);

  if (gameBox) new MutationObserver(muts => {
    if (!muts.some(m => m.addedNodes.length)) return;
    const h = $("h2", gameBox), counter = $(".counter span", gameBox);
    const sig = (h ? h.textContent : "") + "|" + (counter ? counter.textContent : "");
    const found = $$(".trace-list li.ok", gameBox).length;
    if (sig !== gameSig) {
      enterChildren(gameBox);
      const bubble = $(".bubble", gameBox);
      if (bubble) A(bubble, { opacity: [0, 1], y: [30, 0], scale: [0.92, 1], rotate: [-2, 0] }, withDelay(SPRING, 0.08));
      const score = $(".score-big", gameBox);
      if (score && score.firstChild) countUp(score.firstChild, 0, parseInt(score.textContent, 10) || 0, 1100);
    } else {
      const fb = $(".feedback", gameBox);
      if (fb) {
        A(fb, { opacity: [0, 1], y: [20, 0], scale: [0.96, 1] }, SPRING);
        A($$(".feedback .chip", gameBox), { opacity: [0, 1], scale: [0.4, 1] }, withDelay(POP, stagger(0.06, { startDelay: 0.2 })));
        const ok = $(".two-btns .btn.ok", gameBox), bad = $(".two-btns .btn.bad", gameBox);
        if (ok) { A(ok, { scale: [0.9, 1.08, 1] }, { duration: 0.5 }); if (!bad) { const r = ok.getBoundingClientRect(); sparks(r.left + r.width / 2, r.top + r.height / 2, 18); } }
        if (bad) A(bad, { x: [0, -12, 10, -7, 4, 0] }, { duration: 0.45 });
        const nx = $("#game-next", gameBox);
        if (nx) A(nx, { opacity: [0, 1], y: [12, 0] }, withDelay(SOFT, 0.25));
      }
      if (found > foundCount) {
        const items = $$(".trace-list li.ok", gameBox);
        A(items.slice(foundCount), { opacity: [0, 1], x: [-20, 0], backgroundColor: ["rgba(125,211,192,0.3)", "rgba(125,211,192,0)"] }, SPRING);
        const nb = $(".note b", gameBox);
        if (nb) A(nb, { scale: [1, 1.5, 1] }, { duration: 0.45 });
      }
    }
    foundCount = found;
    gameSig = sig;
  }).observe(gameBox, { childList: true });
  const menu = $("#game-menu");
  if (menu) new MutationObserver(() => {
    if (!menu.hidden) { gameSig = ""; A($$(".game-card", menu), { opacity: [0, 1], y: [30, 0] }, withDelay(SPRING, stagger(0.08))); }
  }).observe(menu, { attributes: true, attributeFilter: ["hidden"] });

  /* =========================================================
     Пароли: генератор «перебирает» символы
     ========================================================= */
  const genOut = $("#gen-out");
  if (genOut) {
    const CH = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*";
    let target = genOut.textContent, written = null, raf = 0;
    const finish = () => { cancelAnimationFrame(raf); raf = 0; written = target; genOut.textContent = target; };
    new MutationObserver(() => {
      const cur = genOut.textContent;
      if (cur === written) return;           // это наш кадр анимации
      target = cur;
      const t0 = performance.now(), n = target.length, dur = 420;
      cancelAnimationFrame(raf);
      const tick = now => {
        const k = Math.min(1, (now - t0) / dur), solved = Math.floor(k * n);
        let s = target.slice(0, solved);
        for (let i = solved; i < n; i++) s += target[i] === " " || target[i] === "-" ? target[i] : CH[(Math.random() * CH.length) | 0];
        written = s; genOut.textContent = s;
        if (k < 1) raf = requestAnimationFrame(tick); else finish();
      };
      raf = requestAnimationFrame(tick);
      A(genOut, { scale: [0.97, 1] }, POP);
    }).observe(genOut, { childList: true, characterData: true, subtree: true });
    // копирование всегда берёт готовый пароль
    const copy = $("#gen-copy");
    if (copy) copy.addEventListener("pointerdown", finish, true);
    if (copy) copy.addEventListener("click", () => { const r = copy.getBoundingClientRect(); ring(r.left + r.width / 2, r.top + r.height / 2, "#7dd3c0", 3); }, false);
  }
  const chk = $("#chk-out");
  if (chk) {
    let wasHidden = chk.hidden;
    new MutationObserver(() => {
      if (wasHidden && !chk.hidden) A(chk, { opacity: [0, 1], y: [24, 0], scale: [0.97, 1] }, SPRING);
      wasHidden = chk.hidden;
    }).observe(chk, { attributes: true, attributeFilter: ["hidden"] });
  }

  /* ---------- «Зеркало» на главной ---------- */
  const mList = $("#mirror-list");
  if (mList) new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType === 1) A(n, { opacity: [0, 1], x: [-18, 0] }, SPRING);
  }))).observe(mList, { childList: true });

  /* ---------- Уведомления ---------- */
  const toasts = $("#toasts");
  if (toasts) new MutationObserver(muts => muts.forEach(m => {
    m.addedNodes.forEach(n => { if (n.nodeType === 1) A(n, { opacity: [0, 1], y: [40, 0], scale: [0.8, 1] }, POP); });
    if (m.type === "attributes" && m.target.classList.contains("out")) A(m.target, { opacity: 0, y: 20, scale: 0.9 }, { duration: 0.3 });
  })).observe(toasts, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });

  const demo = $("#demo-banner");
  if (demo) new MutationObserver(() => { if (!demo.hidden) A(demo, { opacity: [0, 1], scale: [0.95, 1], y: [-12, 0] }, SPRING); })
    .observe(demo, { attributes: true, attributeFilter: ["hidden"] });
})();
