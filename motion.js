"use strict";
/*
 * DIGITAL FOOTPRINT — слой моушен-дизайна.
 * Слушает события из script.js (df:view, df:select, df:task, df:checked, df:result …)
 * и добавляет анимации. Если в системе включено «Уменьшение движения»,
 * файл ничего не делает, и сайт работает без анимаций.
 */
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduce.matches || !document.documentElement.animate) return;
  const root = document.documentElement;
  root.classList.add("motion");

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const desktop = window.matchMedia("(min-width: 1000px)");
  const TABS = ["home", "map", "check"];
  const NS = "http://www.w3.org/2000/svg";
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  // DF объявлен в data.js через const, поэтому берём его напрямую, а не через window
  const data = () => (typeof DF !== "undefined" ? DF : null);

  /* ---------- Скользящая подложка в навигации ---------- */
  const nav = $(".nav");
  const ind = document.createElement("span");
  ind.className = "nav-ind no-anim";
  ind.setAttribute("aria-hidden", "true");
  nav.insertBefore(ind, nav.firstChild);
  function placeIndicator(animate) {
    const item = $('.nav-item[aria-current="page"]', nav);
    if (!item) { ind.style.opacity = "0"; return; }
    const n = nav.getBoundingClientRect();
    let x, y, w, h;
    if (desktop.matches) {
      const r = item.getBoundingClientRect();
      x = r.left - n.left; y = r.top - n.top; w = r.width; h = r.height;
    } else {
      // на телефоне — «таблетка» 60×32 под иконкой (центр иконки не зависит от её анимации масштаба)
      const r = item.getBoundingClientRect(), ic = item.querySelector("svg");
      const ir = ic ? ic.getBoundingClientRect() : r;
      w = 60; h = 32;
      x = r.left - n.left + r.width / 2 - w / 2;
      y = ir.top - n.top + ir.height / 2 - h / 2;
    }
    if (!animate) ind.classList.add("no-anim");
    ind.style.opacity = "1";
    ind.style.width = w + "px";
    ind.style.height = h + "px";
    ind.style.transform = `translate(${x}px, ${y}px)`;
    if (!animate) { void ind.offsetWidth; ind.classList.remove("no-anim"); }
  }
  let resizeT;
  window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => placeIndicator(false), 120); });

  /* ---------- Появление блоков при прокрутке ---------- */
  const io = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      io.unobserve(e.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }) : null;

  function reveal(selector, scope) {
    let k = 0;
    $$(selector, scope).forEach(el => {
      if (el.classList.contains("rv")) return;
      el.classList.add("rv");
      const top = el.getBoundingClientRect().top;
      el.style.setProperty("--d", top < window.innerHeight ? k++ : 0);
      if (io) io.observe(el); else el.classList.add("in");
    });
  }
  // после прокрутки или анимации снимаем служебный класс, чтобы он не мешал другим анимациям
  document.addEventListener("transitionend", e => {
    const el = e.target;
    if (el.classList && el.classList.contains("rv") && el.classList.contains("in") && e.propertyName === "transform") {
      el.classList.remove("rv", "in"); el.style.removeProperty("--d");
    }
  });

  /* ---------- Счётчики ---------- */
  function countUp(node, from, to, dur, fmt) {
    const t0 = performance.now();
    fmt = fmt || (v => String(v));
    (function tick(now) {
      const p = Math.min(1, (now - t0) / dur);
      node.textContent = fmt(Math.round(from + (to - from) * easeOut(p)));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }

  /* ---------- Конфетти ---------- */
  let fx;
  function burst(x, y, n, power) {
    if (!fx) { fx = document.createElement("div"); fx.className = "fx-layer"; document.body.appendChild(fx); }
    const colors = ["#A8BDAA", "#6F9880", "#244C3E", "#E3C89C", "#D9E5D6"];
    for (let k = 0; k < n; k++) {
      const p = document.createElement("i");
      const s = 5 + Math.random() * 6;
      p.style.width = s + "px"; p.style.height = (Math.random() < .5 ? s : s * 0.45) + "px";
      p.style.background = colors[k % colors.length];
      fx.appendChild(p);
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3;
      const v = power * (0.55 + Math.random() * 0.6);
      const dx = Math.cos(a) * v, dy = Math.sin(a) * v;
      const rot = (Math.random() - 0.5) * 720;
      p.animate([
        { transform: `translate(${x}px, ${y}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${x + dx * 0.75}px, ${y + dy * 0.75}px) rotate(${rot * 0.6}deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${x + dx}px, ${y + dy + power * 0.9}px) rotate(${rot}deg)`, opacity: 0 }
      ], { duration: 1100 + Math.random() * 500, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = () => p.remove();
    }
  }

  /* ---------- Волна от касания на кнопках ---------- */
  document.addEventListener("pointerdown", e => {
    const b = e.target.closest(".btn");
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect(), size = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement("span");
    s.className = "ripple";
    s.style.width = s.style.height = size + "px";
    s.style.left = (e.clientX - r.left - size / 2) + "px";
    s.style.top = (e.clientY - r.top - size / 2) + "px";
    b.appendChild(s);
    setTimeout(() => s.remove(), 650);
  });

  /* =========================================================
     РАЗДЕЛЫ
     ========================================================= */
  let prevView = null, mapCount = null;
  document.addEventListener("df:view", e => {
    const { view, changed } = e.detail;
    if (changed) {
      const from = TABS.indexOf(prevView), to = TABS.indexOf(view);
      const v = $(`#view-${view}`);
      if (v) v.style.setProperty("--vx", from < 0 ? "0px" : (to > from ? "26px" : "-26px"));
      placeIndicator(prevView !== null);
      if (view === "map") mapIntro();
      if (view === "home") reveal(".go-card, .progress-card, .credits", $("#view-home"));
      if (view === "map") reveal(".dossier-card", $("#view-map"));
      prevView = view;
    }
  });

  /* ---------- Главная ---------- */
  let heroDone = false;
  function splitWords(h) {
    let i = 0;
    const walk = node => {
      Array.from(node.childNodes).forEach(ch => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          ch.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const s = document.createElement("span");
            s.className = "w"; s.style.setProperty("--wi", i++); s.textContent = part;
            frag.appendChild(s);
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1) walk(ch);
      });
    };
    walk(h);
  }

  function animateArt(art) {
    const svg = art.querySelector("svg");
    if (!svg) return;
    const C = { x: 232, y: 100 };
    $$(".pop", svg).forEach(g => {
      const rect = g.querySelector("rect");
      if (!rect) return;
      const cx = +rect.getAttribute("x") + +rect.getAttribute("width") / 2;
      const cy = +rect.getAttribute("y") + +rect.getAttribute("height") / 2;
      g.style.setProperty("--dx", (C.x - cx) + "px");
      g.style.setProperty("--dy", (C.y - cy) + "px");
      g.classList.add("fly");
    });
    [1.35, 1.75].forEach(delay => {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", C.x); c.setAttribute("cy", C.y); c.setAttribute("r", 27);
      c.setAttribute("class", "ping");
      c.style.animationDelay = delay + "s";
      svg.insertBefore(c, svg.firstChild);
    });
  }

  document.addEventListener("df:home", () => {
    const hero = $(".hero");
    if (!heroDone) {
      heroDone = true;
      splitWords($("#home-title"));
      hero.classList.add("hero-play");
      animateArt($("#hero-art"));
      // повтор анимации по нажатию на картинку
      $("#hero-art").addEventListener("click", () => {
        const art = $("#hero-art");
        const html = art.innerHTML;
        art.innerHTML = "";
        art.innerHTML = html.replace(/<circle[^>]*class="ping"[^>]*><\/circle>/g, "");
        $$(".pop.fly", art).forEach(g => g.classList.remove("fly"));
        animateArt(art);
      });
    }
    // полоски прогресса заполняются с нуля
    $$("#view-home .bar i").forEach(b => {
      const w = b.style.width;
      b.style.transition = "none"; b.style.width = "0";
      void b.offsetWidth;
      b.style.transition = "";
      setTimeout(() => { b.style.width = w; }, 350);
    });
  });

  /* ---------- Карта ---------- */
  function mapIntro() {
    const wrap = $("#map-wrap"), svg = wrap && wrap.querySelector("svg");
    if (!svg) return;
    $$(".link", svg).forEach((l, i) => { l.setAttribute("pathLength", "1"); l.style.setProperty("--nd", i); });
    $$(".node .nodein", svg).forEach((n, i) => n.style.setProperty("--nd", i));
    svg.classList.remove("map-intro");
    void svg.getBoundingClientRect();
    svg.classList.add("map-intro");
    clearTimeout(mapIntro.t);
    mapIntro.t = setTimeout(() => svg.classList.remove("map-intro"), 1900);
    reveal(".map-card", $("#view-map"));
    mapCount = parseInt($("#map-count").textContent, 10) || 0;
  }

  let lastIndex = -1, pendingDecrypt = null;

  function packets(id) {
    const svg = $("#map-wrap svg"), node = svg && svg.querySelector(`.node[data-id="${id}"] .body`);
    if (!node) return;
    const nx = +node.getAttribute("cx"), ny = +node.getAttribute("cy");
    const ring = document.createElementNS(NS, "circle");
    ring.setAttribute("cx", nx); ring.setAttribute("cy", ny); ring.setAttribute("r", 30);
    ring.setAttribute("class", "ripple-ring");
    svg.appendChild(ring);
    setTimeout(() => ring.remove(), 950);
    const cx = 200, cy = 196, dx = cx - nx, dy = cy - ny, dist = Math.hypot(dx, dy);
    const ux = dx / dist, uy = dy / dist;
    const sx = nx + ux * 32, sy = ny + uy * 32;
    const len = dist - 32 - 46;
    for (let k = 0; k < 3; k++) {
      const p = document.createElementNS(NS, "circle");
      p.setAttribute("cx", sx); p.setAttribute("cy", sy); p.setAttribute("r", 4.5 - k);
      p.setAttribute("class", "packet");
      svg.appendChild(p);
      const anim = p.animate([
        { transform: "translate(0px, 0px)", opacity: 0 },
        { opacity: 1, offset: 0.15 },
        { transform: `translate(${ux * len}px, ${uy * len}px)`, opacity: 1, offset: 0.9 },
        { transform: `translate(${ux * len}px, ${uy * len}px)`, opacity: 0 }
      ], { duration: 650, delay: 120 + k * 110, easing: "cubic-bezier(.5,0,.3,1)", fill: "both" });
      anim.onfinish = () => {
        p.remove();
        if (k === 2) {
          const c = svg.querySelector(".center-dot");
          if (c) c.animate([{ transform: "scale(1)" }, { transform: "scale(1.09)" }, { transform: "scale(1)" }],
            { duration: 420, easing: "cubic-bezier(.34,1.56,.64,1)" });
        }
      };
    }
  }

  const GLYPHS = "█▓▒░#%@&АБВГДЕЖЗИКЛМНОПРСТУФХ0123456789";
  function decrypt(li) {
    const v = li && li.querySelector(".d-v");
    if (!v) return;
    const text = v.textContent, n = text.length, t0 = performance.now(), dur = 520 + n * 14;
    li.classList.add("decrypting");
    (function tick(now) {
      const p = Math.min(1, (now - t0) / dur);
      const solved = Math.floor(easeOut(p) * n);
      let out = text.slice(0, solved);
      for (let k = solved; k < n; k++) out += text[k] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      v.textContent = out;
      if (p < 1) requestAnimationFrame(tick);
      else { v.textContent = text; li.classList.remove("decrypting"); }
    })(t0);
  }

  let toast, toastT;
  function showToast(html) {
    if (!toast) { toast = document.createElement("div"); toast.className = "df-toast"; toast.setAttribute("role", "status"); document.body.appendChild(toast); }
    toast.innerHTML = html;
    void toast.offsetWidth;
    toast.classList.add("show");
    clearTimeout(toastT);
    toastT = setTimeout(() => toast.classList.remove("show"), 2300);
  }

  document.addEventListener("df:select", e => {
    const { id, isNew, index } = e.detail;
    const wrap = $("#map-wrap");
    if (wrap) wrap.classList.add("has-sel");

    // направление смены контента в карточке
    const box = $("#detail");
    let sx = 0;
    if (lastIndex >= 0 && lastIndex !== index) {
      const diff = (index - lastIndex + 7) % 7;
      sx = diff <= 3 ? 22 : -22;
    }
    box.style.setProperty("--sx", sx + "px");
    $$(".detail-body .tag", box).forEach((t, i) => t.style.setProperty("--ti", i));
    lastIndex = index;

    packets(id);

    // счётчик «Изучено»
    const cnt = $("#map-count");
    const now = parseInt(cnt.textContent, 10) || 0;
    if (mapCount !== null && now > mapCount) {
      countUp(cnt, mapCount, now, 500);
      cnt.parentNode.animate([{ transform: "scale(1)" }, { transform: "scale(1.08)" }, { transform: "scale(1)" }], { duration: 450, easing: "cubic-bezier(.34,1.56,.64,1)" });
    }
    mapCount = now;

    if (isNew) {
      const li = $("#dossier li.new");
      const sheetOpen = box.classList.contains("open") && !desktop.matches;
      if (sheetOpen) {
        pendingDecrypt = id;
        const cat = data() && data().categories.find(c => c.id === id);
        const icon = box.querySelector(".node-ic svg");
        showToast(`<span class="t-ic">${icon ? icon.outerHTML : ""}</span><span>В досье: <b>${cat ? cat.fact.label : ""}</b></span>`);
      } else {
        decrypt(li);
      }
      const total = data() ? data().categories.length : 7;
      if (now === total && !sheetOpen) setTimeout(() => celebrateMap(), 500);
    }
  });

  function celebrateMap() {
    const c = $("#conclusion");
    if (!c || c.hidden) return;
    const r = c.getBoundingClientRect();
    if (r.top < window.innerHeight && r.bottom > 0) burst(r.left + r.width / 2, r.top + 20, 40, 220);
  }

  document.addEventListener("df:sheetclose", () => {
    if (!pendingDecrypt) return;
    const id = pendingDecrypt; pendingDecrypt = null;
    const idx = data() ? data().categories.findIndex(c => c.id === id) : -1;
    const li = $$("#dossier li")[idx];
    if (!li) return;
    setTimeout(() => {
      decrypt(li);
      if (data() && $$("#dossier li.open").length === data().categories.length) setTimeout(celebrateMap, 400);
    }, 250);
  });

  /* ---------- Проверка знаний ---------- */
  document.addEventListener("df:intro", () => {
    reveal(".last-result, .block-card, .intro-actions", $("#check-root"));
  });

  function tagTask(rootEl) {
    $$(".opt", rootEl).forEach((o, i) => o.style.setProperty("--oi", i));
    $$(".stim mark", rootEl).forEach((m, i) => m.style.setProperty("--mi", i));
  }

  document.addEventListener("df:task", e => {
    const wrapEl = $("#check-root > div");
    if (!wrapEl) return;
    tagTask(wrapEl);
    if (e.detail.animate) wrapEl.classList.add("q-enter");
  });

  document.addEventListener("df:checked", e => {
    const wrapEl = $("#check-root > div");
    if (!wrapEl) return;
    tagTask(wrapEl);
    wrapEl.classList.add("just-checked");
    if (e.detail.ok) {
      setTimeout(() => {
        const v = $("#feedback .verdict .ic");
        if (!v) return;
        const r = v.getBoundingClientRect();
        if (r.top > 0 && r.top < window.innerHeight) burst(r.left + r.width / 2, r.top + r.height / 2, 22, 150);
      }, 420);
    }
  });

  document.addEventListener("df:result", e => {
    const { pct, animate } = e.detail;
    const b = $(".ring-txt b");
    if (b && animate) countUp(b, 0, pct, 1100, v => v + "%");
    reveal(".stack > .card, .res-actions", $("#check-root"));
    if (animate && pct >= 67) {
      setTimeout(() => {
        const ring = $(".ring");
        if (!ring) return;
        const r = ring.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top + r.height / 2, 46, 260);
      }, 900);
    }
  });

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeIndicator(false));

  // если пользователь включит «уменьшение движения» на ходу — выключаем анимации
  const onReduce = () => { if (reduce.matches) root.classList.remove("motion"); };
  if (reduce.addEventListener) reduce.addEventListener("change", onReduce);
  if (desktop.addEventListener) desktop.addEventListener("change", () => placeIndicator(false));
})();
