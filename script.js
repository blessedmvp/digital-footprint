"use strict";
/*
 * DIGITAL FOOTPRINT — логика приложения.
 * Три раздела: Главная, Карта цифрового следа, Проверка знаний.
 * Всё работает в браузере. В localStorage хранится только прогресс:
 * какие категории карты открыты и какие ответы выбраны в заданиях.
 */
(function () {
  const STORE_KEY = "df_progress_v4";
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const desktop = window.matchMedia("(min-width: 1000px)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Иконки (линейные, 24×24) ---------- */
  const ICONS = {
    home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2h-4v-7h-6v7H5a2 2 0 0 1-2-2z"/>',
    network: '<circle cx="12" cy="12" r="3"/><circle cx="4.5" cy="5" r="2"/><circle cx="19.5" cy="5" r="2"/><circle cx="4.5" cy="19" r="2"/><circle cx="19.5" cy="19" r="2"/><path d="m6.2 6.4 3.6 3.6M17.8 6.4l-3.6 3.6M6.2 17.6l3.6-3.6M17.8 17.6l-3.6-3.6"/>',
    check: '<circle cx="12" cy="12" r="9.5"/><path d="m8 12.3 2.8 2.7L16.2 9.5"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    "chevron-r": '<path d="m9 6 6 6-6 6"/>',
    "chevron-l": '<path d="m15 6-6 6 6 6"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    pen: '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.4 2.6a2.1 2.1 0 1 1 3 3L12 15l-4 1 1-4z"/>',
    message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22z"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
    gamepad: '<path d="M6 11h4M8 9v4M15 12h.01M18 10h.01"/><path d="M17.3 5H6.7a4 4 0 0 0-4 3.6C2.6 9.4 2 14.5 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.4-1.4a2 2 0 0 1 1.4-.6h4.4a2 2 0 0 1 1.4.6L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.5-.6-6.6-.7-7.3A4 4 0 0 0 17.3 5z"/>',
    search: '<circle cx="11" cy="11" r="7.5"/><path d="m21 21-4.6-4.6"/>',
    alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3z"/><path d="M12 9v4M12 17h.01"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
    tick: '<path d="M20 6 9 17l-5-5"/>',
    bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5A6 6 0 1 0 6 8c0 1.3.4 2.4 1.5 3.5.8.8 1.3 1.5 1.5 2.5M9 18h6M10 22h4"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 16v-4M12 8h.01"/>',
    refresh: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    target: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>'
  };
  const icon = (name, cls) => `<svg class="ic${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ""}</svg>`;
  const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#244C3E"/><g fill="#F5F4ED"><ellipse cx="11.5" cy="17.5" rx="3.6" ry="5.3" transform="rotate(-10 11.5 17.5)"/><ellipse cx="10.6" cy="25" rx="2.6" ry="2.3"/></g><g fill="#A8BDAA"><ellipse cx="20.6" cy="9.2" rx="3.6" ry="5.3" transform="rotate(10 20.6 9.2)"/><ellipse cx="21.6" cy="16.6" rx="2.6" ry="2.3"/></g></svg>';

  const BLOCK_ICON = { phish: "mail", post: "camera", habit: "shield" };
  const STRENGTH = {
    phish: "Замечаешь признаки фишинга в сообщениях и письмах.",
    post: "Видишь, что выдают фото, подписи и геометки.",
    habit: "Знаешь привычки, которые защищают аккаунты и приватность."
  };
  // События для слоя анимаций (motion.js): логика не зависит от того, подключены ли анимации
  const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail: detail || {} }));
  const catById = id => DF.categories.find(c => c.id === id);
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  /* ---------- Сохранение прогресса ---------- */
  function freshQuiz() { return { started: false, finished: false, i: 0, picks: {}, results: {} }; }
  function freshState() { return { seen: [], quiz: freshQuiz(), best: null, last: null }; }
  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return freshState();
      const s = Object.assign(freshState(), JSON.parse(raw));
      s.seen = Array.isArray(s.seen) ? s.seen.filter(id => catById(id)) : [];
      s.quiz = Object.assign(freshQuiz(), s.quiz || {});
      if (!(s.quiz.i >= 0 && s.quiz.i < DF.tasks.length)) s.quiz.i = 0;
      return s;
    } catch (e) { return freshState(); }
  }
  let storageOk = true;
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); storageOk = true; }
    catch (e) { storageOk = false; }
  }
  let state = load();

  /* ---------- Маршрутизация: #home, #map, #map/geo, #check ---------- */
  const TITLES = { home: "DIGITAL FOOTPRINT — твой цифровой след", map: "Карта цифрового следа · DIGITAL FOOTPRINT", check: "Проверка знаний · DIGITAL FOOTPRINT" };
  let currentView = null;

  function parseHash() {
    const h = location.hash.replace(/^#\/?/, "");
    const [view, arg] = h.split("/");
    if (view === "map" || view === "check") return { view, arg };
    return { view: "home" };
  }

  function route() {
    const { view, arg } = parseHash();
    const changed = view !== currentView;
    if (changed) {
      if (currentView === "map") closeSheet(true);
      $$(".view").forEach(v => { v.hidden = v.dataset.view !== view; });
      $$(".nav-item").forEach(a => {
        if (a.dataset.tab === view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      });
      document.title = TITLES[view];
      currentView = view;
      window.scrollTo(0, 0);
    }
    if (view === "home") renderHome();
    if (view === "map") {
      renderMap();
      if (arg && catById(arg)) selectCat(arg, { open: true });
    }
    if (view === "check") renderCheck(true);
    emit("df:view", { view, changed });
    if (changed) {
      const h1 = $(`#view-${view} h1`);
      if (h1 && document.activeElement && document.activeElement !== document.body) h1.focus({ preventScroll: true });
    }
  }

  /* =========================================================
     ГЛАВНАЯ
     ========================================================= */
  function heroArt() {
    // След из отпечатков, который ведёт к «профилю» и разлетается на данные
    const S = [26, 186], E = [178, 118];
    const dx = E[0] - S[0], dy = E[1] - S[1], len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len, px = -uy, py = ux;
    const ang = Math.atan2(dy, dx) * 180 / Math.PI + 90;
    const n = 7, stepLen = len / (n - 0.4);
    let steps = "";
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 7 : -7;
      const x = S[0] + ux * stepLen * k + px * side;
      const y = S[1] + uy * stepLen * k + py * side;
      const op = (0.28 + k * 0.11).toFixed(2);
      steps += `<g class="step" style="animation-delay:${(k * 0.11).toFixed(2)}s" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)})">
        <g fill="#244C3E" opacity="${op}"><ellipse cx="0" cy="-3" rx="4.4" ry="6.6"/><ellipse cx="0" cy="7" rx="3.2" ry="2.8"/></g></g>`;
    }
    const C = [232, 100];
    const pills = [
      { x: 246, y: 26, t: "Фото" },
      { x: 314, y: 86, t: "Геометка" },
      { x: 300, y: 164, t: "Поиск" },
      { x: 132, y: 44, t: "Ник в игре" }
    ];
    let wires = "", tags = "";
    pills.forEach((p, i) => {
      const w = 34 + p.t.length * 7.2;
      wires += `<path class="wire" style="animation-delay:${(0.75 + i * 0.08).toFixed(2)}s" d="M${C[0]} ${C[1]} L${p.x} ${p.y}" stroke="#A8BDAA" stroke-width="1.6" fill="none"/>`;
      tags += `<g class="pop" style="animation-delay:${(1 + i * 0.12).toFixed(2)}s"><rect x="${(p.x - w / 2).toFixed(1)}" y="${p.y - 14}" width="${w.toFixed(1)}" height="28" rx="14" fill="#fff" stroke="#E3E7DF"/>
        <circle cx="${(p.x - w / 2 + 14).toFixed(1)}" cy="${p.y}" r="4" fill="#6F9880"/>
        <text x="${(p.x - w / 2 + 24).toFixed(1)}" y="${p.y + 4.5}" font-size="12.5" font-weight="700" fill="#244C3E" font-family="Manrope, system-ui, sans-serif">${p.t}</text></g>`;
    });
    const dots = [[60, 40], [90, 96], [40, 120], [200, 182], [340, 30], [176, 16], [344, 196], [110, 150]]
      .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 2.2 : 3.2}" fill="#A8BDAA" opacity=".6"/>`).join("");
    return `<svg viewBox="0 0 360 210" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Следы ведут к профилю, от которого расходятся данные">
      ${dots}
      <circle cx="${C[0]}" cy="${C[1]}" r="52" fill="none" stroke="#A8BDAA" stroke-dasharray="2 6" stroke-width="1.5"/>
      <circle cx="${C[0]}" cy="${C[1]}" r="78" fill="none" stroke="#A8BDAA" stroke-opacity=".45" stroke-dasharray="2 7" stroke-width="1.2"/>
      ${steps}${wires}
      <g class="pop" style="animation-delay:.7s"><circle cx="${C[0]}" cy="${C[1]}" r="27" fill="#244C3E"/>
      <svg x="${C[0] - 13}" y="${C[1] - 14}" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F5F4ED" stroke-width="1.9" stroke-linecap="round">${ICONS.user}</svg></g>
      ${tags}
    </svg>`;
  }

  function renderHome() {
    const art = $("#hero-art");
    if (!art.firstChild) art.innerHTML = heroArt();
    const seen = state.seen.length, total = DF.categories.length;
    $("#prog-map").textContent = `${seen} из ${total}`;
    $("#prog-map-bar").style.width = (seen / total * 100) + "%";
    const T = DF.tasks.length, answered = Object.keys(state.quiz.results).length;
    const best = state.best;
    let label, pct;
    if (state.quiz.finished && state.last) { label = `${state.last.correct} из ${T} верно`; pct = 100; }
    else if (answered) { label = `${answered} из ${T}`; pct = answered / T * 100; }
    else if (best) { label = `лучший: ${best.correct} из ${T}`; pct = 0; }
    else { label = `0 из ${T}`; pct = 0; }
    $("#prog-check").textContent = label;
    $("#prog-check-bar").style.width = pct + "%";
    let note;
    if (!storageOk) note = "Браузер не даёт сохранить прогресс: после перезагрузки он сбросится.";
    else if (!seen && !answered && !best) note = "Начни с карты: она займёт около 5 минут. Регистрация не нужна.";
    else if (seen < total) note = `Осталось открыть на карте: ${DF.categories.filter(c => !state.seen.includes(c.id)).map(c => c.short.toLowerCase()).join(", ")}.`;
    else if (!state.quiz.finished) note = "Карта изучена полностью. Самое время проверить себя.";
    else note = "Всё пройдено! Прогресс сохранён на этом устройстве.";
    $("#prog-note").textContent = note;
    emit("df:home");
  }

  function armTwice(btn, text, fn) {
    if (btn.classList.contains("armed")) {
      btn.classList.remove("armed"); btn.textContent = btn.dataset.label; fn(); return;
    }
    btn.dataset.label = btn.textContent;
    btn.classList.add("armed"); btn.textContent = text;
    setTimeout(() => { if (btn.classList.contains("armed")) { btn.classList.remove("armed"); btn.textContent = btn.dataset.label; } }, 3500);
  }

  /* =========================================================
     КАРТА
     ========================================================= */
  const MAP = { cx: 200, cy: 196, r: 138, nodeR: 27 };
  let selected = null;
  let lastFocus = null;

  function nodePos(i) {
    const a = (-90 + i * 360 / DF.categories.length) * Math.PI / 180;
    return { x: MAP.cx + MAP.r * Math.cos(a), y: MAP.cy + MAP.r * Math.sin(a), cos: Math.cos(a), sin: Math.sin(a) };
  }

  function buildMapSVG() {
    const cats = DF.categories, { cx, cy, nodeR } = MAP;
    const pos = {};
    cats.forEach((c, i) => { pos[c.id] = nodePos(i); });

    // пунктирные связи между категориями
    const pairs = new Set();
    let xl = "";
    cats.forEach(c => c.related.forEach(r => {
      const key = [c.id, r].sort().join("|");
      if (pairs.has(key) || !pos[r]) return;
      pairs.add(key);
      const a = pos[c.id], b = pos[r];
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const qx = cx + (mx - cx) * 0.45, qy = cy + (my - cy) * 0.45;
      xl += `<path class="xlink" data-a="${c.id}" data-b="${r}" d="M${a.x.toFixed(1)} ${a.y.toFixed(1)} Q${qx.toFixed(1)} ${qy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}"/>`;
    }));

    let links = "", nodes = "";
    cats.forEach((c, i) => {
      const p = pos[c.id];
      const x1 = cx + 48 * p.cos, y1 = cy + 48 * p.sin;
      const x2 = p.x - (nodeR + 4) * p.cos, y2 = p.y - (nodeR + 4) * p.sin;
      links += `<line class="link" data-id="${c.id}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
      const top = p.sin < -0.9;
      const ly = top ? p.y - nodeR - 12 : p.y + nodeR + 21;
      nodes += `<g class="node" data-id="${c.id}" tabindex="0" role="button" aria-label="${esc(c.title)}">
        <g class="nodein" style="animation-delay:${(0.05 + i * 0.05).toFixed(2)}s">
          <circle class="halo" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${nodeR + 9}"/>
          <circle class="body" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${nodeR}"/>
          <svg class="nic ic" x="${(p.x - 12).toFixed(1)}" y="${(p.y - 12).toFixed(1)}" width="24" height="24" viewBox="0 0 24 24">${ICONS[c.icon]}</svg>
          <g class="badge"><circle cx="${(p.x + 20).toFixed(1)}" cy="${(p.y - 20).toFixed(1)}" r="9" fill="#6F9880" stroke="#fff" stroke-width="2"/>
            <path d="M${(p.x + 16).toFixed(1)} ${(p.y - 20).toFixed(1)} l3 3 l5 -6" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>
          <text class="lbl" x="${p.x.toFixed(1)}" y="${ly.toFixed(1)}">${esc(c.short)}</text>
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${nodeR + 14}" fill="transparent"/>
        </g></g>`;
    });

    const P = DF.persona;
    const center = `<g class="center" aria-hidden="true">
      <circle class="center-ring" cx="${cx}" cy="${cy}" r="62"/>
      <circle class="center-dot" cx="${cx}" cy="${cy}" r="44"/>
      <circle cx="${cx}" cy="${cy - 9}" r="11" fill="#F5F4ED"/>
      <path d="M${cx - 21} ${cy + 24} q2 -19 21 -19 q19 0 21 19" fill="#A8BDAA"/>
      <g class="center-tag"><rect x="${cx - 33}" y="${cy + 50}" width="66" height="24" rx="12"/>
      <text x="${cx}" y="${cy + 66}">${esc(P.name)}, ${P.age}</text></g></g>`;

    return `<svg viewBox="0 0 400 400" role="group" aria-label="Карта цифрового следа: профиль ${esc(P.name)} и ${cats.length} категорий">
      <g>${xl}</g><g>${links}</g>${center}<g>${nodes}</g></svg>`;
  }

  function renderMap() {
    const wrap = $("#map-wrap");
    if (!wrap.firstChild) {
      wrap.innerHTML = buildMapSVG();
      wrap.addEventListener("click", e => {
        const n = e.target.closest(".node");
        if (n) { lastFocus = n; selectCat(n.dataset.id, { open: true, pushHash: true }); }
      });
      wrap.addEventListener("keydown", e => {
        const n = e.target.closest(".node");
        if (n && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); lastFocus = n; selectCat(n.dataset.id, { open: true, pushHash: true }); }
      });
      $("#map-chips").innerHTML = DF.categories.map(c =>
        `<button type="button" data-id="${c.id}" aria-pressed="false">${icon(c.icon)}${esc(c.short)}</button>`).join("");
      $("#map-chips").addEventListener("click", e => {
        const b = e.target.closest("button");
        if (b) { lastFocus = b; selectCat(b.dataset.id, { open: true, pushHash: true }); }
      });
    }
    updateMap();
    renderDossier();
    if (!selected) renderDetail();
  }

  function updateMap() {
    const sel = selected ? catById(selected) : null;
    const rel = sel ? sel.related : [];
    $$("#map-wrap .node").forEach(n => {
      const id = n.dataset.id;
      n.classList.toggle("seen", state.seen.includes(id));
      n.classList.toggle("on", id === selected);
      n.classList.toggle("rel", rel.includes(id));
      n.setAttribute("aria-pressed", id === selected ? "true" : "false");
    });
    $$("#map-wrap .link").forEach(l => {
      const id = l.dataset.id;
      l.classList.toggle("seen", state.seen.includes(id));
      l.classList.toggle("on", id === selected);
    });
    $$("#map-wrap .xlink").forEach(p => {
      p.classList.toggle("on", !!selected && (p.dataset.a === selected || p.dataset.b === selected));
    });
    $$("#map-chips button").forEach(b => {
      b.classList.toggle("seen", state.seen.includes(b.dataset.id));
      b.setAttribute("aria-pressed", b.dataset.id === selected ? "true" : "false");
    });
    $("#map-count").textContent = state.seen.length;
    $("#map-hint").textContent = state.seen.length === DF.categories.length ? "Все категории изучены" : selected ? "Пунктир — связанные следы" : "Нажми на любой узел";
  }

  function renderDossier(newId) {
    const total = DF.categories.length, n = state.seen.length;
    $("#dossier").innerHTML = DF.categories.map(c => {
      const open = state.seen.includes(c.id);
      return `<li class="${open ? "open" : "locked"}${c.id === newId ? " new" : ""}">
        <span class="d-ic">${icon(c.icon)}</span>
        <span><span class="d-k">${open ? esc(c.fact.label) : esc(c.title)}</span><br>
        <span class="d-v">${open ? esc(c.fact.value) : "• • • • •"}</span></span></li>`;
    }).join("");
    $("#dossier-meter").innerHTML = `${n}<small> / ${total}</small>`;
    const done = n === total;
    $("#conclusion").hidden = !done;
    if (done) $("#conclusion-text").textContent = DF.conclusion;
  }

  function renderDetail() {
    const box = $("#detail");
    if (!selected) {
      box.innerHTML = `<div class="detail-empty"><span class="go-ic">${icon("network")}</span>
        <b>Выбери категорию на карте</b><span>Здесь появится объяснение: что это за след, что он раскрывает и как защититься.</span></div>`;
      return;
    }
    const cats = DF.categories, i = cats.findIndex(c => c.id === selected), c = cats[i];
    const prev = cats[(i - 1 + cats.length) % cats.length], next = cats[(i + 1) % cats.length];
    const num = k => `<span class="num">${k}</span>`;
    box.innerHTML = `
      <div class="sheet-grip" aria-hidden="true"></div>
      <div class="detail-head">
        <span class="node-ic">${icon(c.icon)}</span>
        <div><p class="eyebrow">Категория ${i + 1} из ${cats.length}</p><h2 id="detail-title" tabindex="-1">${esc(c.title)}</h2></div>
        <button class="icon-btn" type="button" data-close aria-label="Закрыть">${icon("x")}</button>
      </div>
      <div class="detail-body">
        <div class="d-block"><h3>${num(1)}Что это</h3><p class="d-what">${esc(c.what)}</p></div>
        <div class="d-block"><h3>${num(2)}Как появляется</h3><p>${esc(c.how)}</p></div>
        <div class="d-block"><h3>${num(3)}Что может раскрыть</h3><div class="tags">${c.reveals.map(r => `<span class="tag">${esc(r)}</span>`).join("")}</div></div>
        <div class="example"><span class="ex-label">${icon("user")}Пример из жизни Ани</span><p>${esc(c.example)}</p></div>
        <div class="d-block"><h3>${num(4)}Риски</h3><ul class="list risk">${c.risks.map(r => `<li>${icon("alert")}<span>${esc(r)}</span></li>`).join("")}</ul></div>
        <div class="d-block"><h3>${num(5)}Как уменьшить риски</h3><ul class="list ok">${c.tips.map(r => `<li>${icon("shield")}<span>${esc(r)}</span></li>`).join("")}</ul></div>
        <div class="related"><span>Связано с:</span>${c.related.map(id => `<button type="button" data-go="${id}">${esc(catById(id).short)}</button>`).join("")}</div>
      </div>
      <div class="detail-foot">
        <button class="btn btn-soft" type="button" data-go="${prev.id}" aria-label="Предыдущая: ${esc(prev.title)}">${icon("chevron-l")}<span>${esc(prev.short)}</span></button>
        <button class="btn btn-primary" type="button" data-go="${next.id}" aria-label="Следующая: ${esc(next.title)}"><span>${esc(next.short)}</span>${icon("chevron-r")}</button>
      </div>`;
    const body = $(".detail-body", box);
    if (body) body.scrollTop = 0;
  }

  function selectCat(id, opts) {
    opts = opts || {};
    const isNew = !state.seen.includes(id);
    selected = id;
    if (isNew) { state.seen.push(id); save(); }
    updateMap();
    renderDossier(isNew ? id : null);
    renderDetail();
    // анимация «потока данных» по связи
    const link = $(`#map-wrap .link[data-id="${id}"]`);
    if (link && !reduceMotion.matches) { link.classList.remove("flow"); void link.getBBox(); link.classList.add("flow"); }
    if (opts.pushHash && history.replaceState) history.replaceState(null, "", "#map/" + id);
    if (opts.open) openSheet();
    emit("df:select", { id, isNew, index: DF.categories.findIndex(c => c.id === id) });
  }

  function openSheet() {
    const box = $("#detail");
    if (desktop.matches) {
      if (window.innerWidth >= 1000) {
        const r = box.getBoundingClientRect();
        if (r.top > window.innerHeight * 0.8) box.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
      }
      return;
    }
    const wasOpen = box.classList.contains("open");
    box.classList.add("open");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    $("#sheet-backdrop").hidden = false;
    document.documentElement.classList.add("lock");
    const t = $("#detail-title");
    if (t) t.focus({ preventScroll: true });
    if (!wasOpen) box.style.transform = "";
  }

  function closeSheet(silent) {
    const box = $("#detail");
    if (!box.classList.contains("open")) return;
    box.classList.remove("open");
    box.style.transform = "";
    box.removeAttribute("role");
    box.removeAttribute("aria-modal");
    $("#sheet-backdrop").hidden = true;
    document.documentElement.classList.remove("lock");
    if (!silent && lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
    emit("df:sheetclose");
  }

  // На телефоне шторка живёт прямо в <body>, чтобы position: fixed не зависел от анимаций раздела.
  // На компьютере это обычная панель справа от карты.
  function placeSheet() {
    const box = $("#detail"), back = $("#sheet-backdrop"), layout = $(".map-layout");
    if (desktop.matches) {
      if (box.parentNode !== layout) { layout.appendChild(back); layout.appendChild(box); }
    } else if (box.parentNode !== document.body) {
      document.body.appendChild(back); document.body.appendChild(box);
    }
  }

  function bindSheet() {
    const box = $("#detail");
    box.addEventListener("click", e => {
      if (e.target.closest("[data-close]")) { closeSheet(); return; }
      const go = e.target.closest("[data-go]");
      if (go) selectCat(go.dataset.go, { open: true, pushHash: true });
    });
    $("#sheet-backdrop").addEventListener("click", () => closeSheet());
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

    // свайп вниз за ручку или заголовок закрывает шторку
    let startY = null, dy = 0;
    box.addEventListener("pointerdown", e => {
      if (desktop.matches || !e.target.closest(".sheet-grip, .detail-head") || e.target.closest("button")) return;
      startY = e.clientY; dy = 0;
      box.classList.add("dragging");
      box.setPointerCapture(e.pointerId);
    });
    box.addEventListener("pointermove", e => {
      if (startY === null) return;
      dy = Math.max(0, e.clientY - startY);
      box.style.transform = `translateY(${dy}px)` + (window.innerWidth >= 640 ? " translateX(-50%)" : "");
    });
    const end = () => {
      if (startY === null) return;
      startY = null;
      box.classList.remove("dragging");
      if (dy > 90) closeSheet(); else box.style.transform = "";
    };
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", end);

    placeSheet();
    const onChange = () => { closeSheet(true); placeSheet(); renderDetail(); };
    if (desktop.addEventListener) desktop.addEventListener("change", onChange); else if (desktop.addListener) desktop.addListener(onChange);
  }

  /* =========================================================
     ПРОВЕРКА ЗНАНИЙ
     ========================================================= */
  const T = () => DF.tasks.length;
  const blockById = id => DF.blocks.find(b => b.id === id);

  function renderCheck(animate) {
    const q = state.quiz;
    if (q.finished) renderResult(animate);
    else if (q.started) renderTask(animate);
    else renderIntro(animate);
  }

  function renderIntro(animate) {
    const q = state.quiz, answered = Object.keys(q.results).length;
    const counts = {};
    DF.tasks.forEach(t => { counts[t.block] = (counts[t.block] || 0) + 1; });
    const last = state.last;
    $("#check-root").innerHTML = `<div class="${animate ? "rise" : ""}">
      <header class="page-head">
        <h1 id="check-title" tabindex="-1">Проверка знаний</h1>
        <p class="lead">Девять коротких заданий из трёх блоков. После каждого ответа — объяснение. Это не экзамен: цель в том, чтобы научиться замечать риски.</p>
      </header>
      ${last ? `<div class="card last-result">${miniRing(last.correct / T())}<div><b>Последний результат: ${last.correct} из ${T()}</b><p class="muted">${state.best && state.best.correct > last.correct ? `Лучший: ${state.best.correct} из ${T()}` : "Можно пройти ещё раз и сравнить"}</p></div></div>` : ""}
      <div class="blocks">${DF.blocks.map((b, i) => `<div class="block-card"><span class="go-ic">${icon(BLOCK_ICON[b.id])}</span>
        <div><b>${i + 1}. ${esc(b.title)}</b><span>${esc(b.desc)}</span></div><span class="cnt">${counts[b.id]} задания</span></div>`).join("")}</div>
      <div class="intro-actions">
        ${q.started && answered
          ? `<button class="btn btn-primary btn-lg" type="button" data-act="resume">Продолжить с задания ${q.i + 1}${icon("arrow")}</button>
             <button class="btn" type="button" data-act="restart">${icon("refresh")}Начать заново</button>`
          : `<button class="btn btn-primary btn-lg" type="button" data-act="start">${last ? "Пройти ещё раз" : "Начать проверку"}${icon("arrow")}</button>`}
      </div></div>`;
    emit("df:intro");
  }

  function miniRing(frac) {
    const r = 22, c = 2 * Math.PI * r;
    return `<svg class="mini-ring" width="56" height="56" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${r}" fill="none" stroke="#E9EEE7" stroke-width="6"/>
      <circle cx="28" cy="28" r="${r}" fill="none" stroke="#6F9880" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - frac)).toFixed(1)}" transform="rotate(-90 28 28)"/>
      <text x="28" y="33" text-anchor="middle" font-size="13" font-weight="800" fill="#244C3E" font-family="Manrope, sans-serif">${Math.round(frac * 100)}%</text></svg>`;
  }

  function stimulusHTML(s) {
    if (!s) return "";
    if (s.kind === "msg") {
      const ic = /чат/i.test(s.channel) ? "users" : "message";
      return `<div class="stim msg-card"><div class="msg-meta"><span class="msg-ava">${icon(ic)}</span><div><b>${esc(s.from)}</b><small>${esc(s.channel)}</small></div></div>
        <div class="msg-bubble">${s.html}<div class="msg-time">${esc(s.time)}</div></div></div>`;
    }
    if (s.kind === "mail") {
      return `<div class="stim mail-card"><div class="mail-head"><span class="subj">${esc(s.subject)}</span>
        <span class="from"><b>${esc(s.from)}</b> &lt;<mark>${esc(s.addr)}</mark>&gt;</span></div><div class="mail-body">${s.html}</div></div>`;
    }
    if (s.kind === "post") {
      const where = s.place ? `${icon("pin")}<mark>${esc(s.place)}</mark> · ${esc(s.when)}` : esc(s.when);
      return `<div class="stim post-card"><div class="post-head"><span class="post-ava">${esc(s.user[0].toUpperCase())}</span>
        <div><b>${esc(s.user)}</b><small>${where}</small></div></div>
        <div class="post-img">${SCENES[s.scene]()}</div>
        <p class="post-cap">${s.caption}</p></div>`;
    }
    return "";
  }

  function renderTask(animate) {
    const q = state.quiz, i = q.i, t = DF.tasks[i], b = blockById(t.block);
    const picks = q.picks[i] || [];
    const checked = Object.prototype.hasOwnProperty.call(q.results, i);
    const ok = q.results[i];
    const segs = DF.tasks.map((_, k) => {
      let cls = "";
      if (k === i) cls = "cur";
      else if (Object.prototype.hasOwnProperty.call(q.results, k)) cls = q.results[k] ? "right" : "wrong";
      return `<i class="${cls}"></i>`;
    }).join("");
    const isPw = t.options.some(o => o.crack);
    const opts = t.options.map((o, k) => {
      const on = picks.includes(k);
      let cls = "opt" + (t.multi ? " multi" : "") + (isPw ? " mono" : "");
      if (checked) {
        if (o.ok) cls += " ok" + (on ? "" : " miss");
        else if (on) cls += " bad";
      }
      let extra = "";
      if (checked && o.crack) extra = `<span class="crack${o.ok ? "" : " weak"}">подбор: ${esc(o.crack)}</span>`;
      else if (checked && o.ok && !on) extra = `<span class="crack">не выбрано</span>`;
      return `<button type="button" class="${cls}" data-k="${k}" aria-pressed="${on}"${checked ? " disabled" : ""}>
        <span class="box">${icon("tick")}</span><span class="o-t">${esc(o.t)}${extra}</span></button>`;
    }).join("");
    const last = i === T() - 1;
    let verdict = "";
    if (checked) {
      const nRight = t.options.filter((o, k) => o.ok && picks.includes(k)).length;
      const nOk = t.options.filter(o => o.ok).length;
      const head = ok ? "Верно!" : (t.multi && nRight > 0 ? `Почти: найдено ${nRight} из ${nOk}` : "Не совсем");
      verdict = `<div class="feedback ${ok ? "good" : "bad"}" id="feedback"><span class="verdict">${icon(ok ? "check" : "info")}${head}</span><p>${esc(t.explain)}</p></div>`;
    }
    const hint = t.multi ? `<p class="q-hint">${icon("info")}Можно выбрать несколько вариантов</p>`
      : t.note ? `<p class="q-hint">${icon("info")}${esc(t.note)}</p>` : `<p class="q-hint">Выбери один вариант</p>`;

    $("#check-root").innerHTML = `<div class="${animate ? "rise" : ""}">
      <h1 class="sr-only" id="check-title" tabindex="-1">Проверка знаний</h1>
      <div class="q-top">
        <button class="icon-btn q-exit" type="button" data-act="exit" aria-label="Выйти к списку блоков">${icon("x")}</button>
        <span class="q-count">Задание ${i + 1} из ${T()}</span>
        <span class="pill">${icon(BLOCK_ICON[b.id])}${esc(b.title)}</span>
      </div>
      <div class="segs" aria-hidden="true">${segs}</div>
      ${stimulusHTML(t.stimulus)}
      <h2 class="q-title" id="q-title" tabindex="-1">${esc(t.question)}</h2>
      ${hint}
      <div class="options${checked ? " checked" : ""}" role="group" aria-labelledby="q-title">${opts}</div>
      ${verdict}
      <div class="q-actions">
        ${checked
          ? `<button class="btn btn-primary btn-lg" type="button" data-act="next">${last ? "Показать результат" : "Следующее задание"}${icon("arrow")}</button>`
          : `<button class="btn btn-primary btn-lg" type="button" data-act="check"${picks.length ? "" : " disabled"}>Проверить</button>`}
      </div></div>`;
    if (checked) $$(".stim", $("#check-root")).forEach(s => s.classList.add("revealed"));
    emit("df:task", { i, animate: !!animate, checked });
  }

  function togglePick(k) {
    const q = state.quiz, i = q.i, t = DF.tasks[i];
    if (Object.prototype.hasOwnProperty.call(q.results, i)) return;
    let picks = (q.picks[i] || []).slice();
    if (t.multi) picks = picks.includes(k) ? picks.filter(x => x !== k) : picks.concat(k);
    else picks = [k];
    q.picks[i] = picks;
    save();
    $$("#check-root .opt").forEach(btn => btn.setAttribute("aria-pressed", picks.includes(+btn.dataset.k) ? "true" : "false"));
    const cb = $('#check-root [data-act="check"]');
    if (cb) cb.disabled = !picks.length;
  }

  function checkAnswer() {
    const q = state.quiz, i = q.i, t = DF.tasks[i];
    const picks = q.picks[i] || [];
    if (!picks.length) return;
    const ok = t.options.every((o, k) => !!o.ok === picks.includes(k));
    q.results[i] = ok;
    save();
    renderTask(false);
    emit("df:checked", { i, ok });
    const fb = $("#feedback");
    if (fb) {
      fb.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
    }
    const next = $('#check-root [data-act="next"]');
    if (next) next.focus({ preventScroll: true });
  }

  function nextTask() {
    const q = state.quiz;
    if (q.i < T() - 1) {
      q.i++;
      save();
      renderTask(true);
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    // итог
    const byBlock = {};
    DF.blocks.forEach(b => { byBlock[b.id] = { ok: 0, n: 0 }; });
    DF.tasks.forEach((t, k) => { byBlock[t.block].n++; if (q.results[k]) byBlock[t.block].ok++; });
    const correct = DF.tasks.filter((_, k) => q.results[k]).length;
    state.last = { correct, total: T(), byBlock, at: Date.now() };
    if (!state.best || correct >= state.best.correct) state.best = { correct, total: T(), at: Date.now() };
    q.finished = true;
    save();
    renderResult(true);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function renderResult(animate) {
    const L = state.last;
    if (!L) { state.quiz = freshQuiz(); renderIntro(animate); return; }
    const pct = Math.round(L.correct / L.total * 100);
    const title = pct >= 89 ? "Отличный результат" : pct >= 67 ? "Хороший результат" : pct >= 34 ? "Есть над чем поработать" : "Хорошее начало";
    const strong = DF.blocks.filter(b => L.byBlock[b.id].ok === L.byBlock[b.id].n);
    const weak = DF.blocks.filter(b => L.byBlock[b.id].ok < L.byBlock[b.id].n);
    const r = 70, c = 2 * Math.PI * r;
    const recs = weak.length ? weak.map(b => DF.recs[b.id]) : [
      "Раз в полгода проверяй настройки приватности в соцсетях и играх.",
      "Расскажи друзьям и родным о признаках фишинга — им это тоже пригодится.",
      "Открой карту и посмотри, какие связи между следами ты ещё не изучил."
    ];
    $("#check-root").innerHTML = `<div class="${animate ? "rise" : ""}">
      <div class="result-hero">
        <div class="ring"><svg viewBox="0 0 168 168" aria-hidden="true"><circle class="track" cx="84" cy="84" r="${r}"/>
          <circle class="val" id="ring-val" cx="84" cy="84" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${c.toFixed(1)}"/></svg>
          <div class="ring-txt"><b>${pct}%</b><span>${L.correct} из ${L.total} верно</span></div></div>
        <h1 id="check-title" tabindex="-1">${title}</h1>
        <p>Главное здесь не баллы, а привычки. Объяснения к заданиям остаются с тобой: можно пройти ещё раз в любой момент.</p>
      </div>
      <div class="stack">
        <section class="card"><div class="card-head"><h2>По блокам</h2></div><div class="res-blocks">
          ${DF.blocks.map(b => { const v = L.byBlock[b.id]; return `<div class="res-row"><div class="prog-label"><span>${esc(b.title)}</span><b>${v.ok} из ${v.n}</b></div><div class="bar"><i data-w="${v.ok / v.n * 100}"></i></div></div>`; }).join("")}
        </div></section>
        ${strong.length ? `<section class="card"><div class="card-head"><h2>Сильные стороны</h2></div><ul class="res-list">${strong.map(b => `<li>${icon("check")}<span>${STRENGTH[b.id]}</span></li>`).join("")}</ul></section>` : ""}
        ${weak.length ? `<section class="card"><div class="card-head"><h2>Что стоит изучить</h2></div><ul class="res-list study">${weak.map(b => { const cat = catById(b.map); return `<li>${icon("target")}<span>${esc(b.title)}: ${L.byBlock[b.id].ok} из ${L.byBlock[b.id].n}. Загляни на карту: <a href="#map/${cat.id}">${esc(cat.title.toLowerCase())}</a></span></li>`; }).join("")}</ul></section>` : ""}
        <section class="card"><div class="card-head"><h2>Что сделать сегодня</h2></div><ul class="res-list">${recs.map(t => `<li>${icon("bulb")}<span>${esc(t)}</span></li>`).join("")}</ul></section>
      </div>
      <div class="res-actions">
        <button class="btn btn-primary btn-lg" type="button" data-act="restart">${icon("refresh")}Пройти ещё раз</button>
        <a class="btn btn-lg" href="#map">Открыть карту</a>
      </div></div>`;
    emit("df:result", { pct, correct: L.correct, total: L.total, animate: !!animate });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const val = $("#ring-val");
      if (val) val.style.strokeDashoffset = (c * (1 - L.correct / L.total)).toFixed(1);
      $$("#check-root .bar i[data-w]").forEach(i => { i.style.width = i.dataset.w + "%"; });
    }));
  }

  function bindCheck() {
    $("#check-root").addEventListener("click", e => {
      const opt = e.target.closest(".opt");
      if (opt && !opt.disabled) { togglePick(+opt.dataset.k); return; }
      const act = e.target.closest("[data-act]");
      if (!act) return;
      const q = state.quiz;
      switch (act.dataset.act) {
        case "start": state.quiz = freshQuiz(); state.quiz.started = true; save(); renderTask(true); break;
        case "resume": renderTask(true); break;
        case "restart": state.quiz = freshQuiz(); state.quiz.started = true; save(); renderTask(true); window.scrollTo(0, 0); break;
        case "exit": renderIntro(true); window.scrollTo(0, 0); break;
        case "check": checkAnswer(); break;
        case "next": nextTask(); break;
      }
      if (["start", "resume", "restart"].includes(act.dataset.act)) {
        const h = $("#q-title"); if (h) h.focus({ preventScroll: true });
      }
      void q;
    });
  }

  /* ---------- Иллюстрации для заданий «Анализ публикаций» ---------- */
  const F = 'font-family="Manrope, Arial, sans-serif"';
  function annoTag(x, y, n) {
    return `<circle class="anno-bg" cx="${x}" cy="${y}" r="14"/><text x="${x}" y="${y + 6}" text-anchor="middle" ${F}>${n}</text>`;
  }
  const SCENES = {
    birthday() {
      let siding = "";
      for (let k = 0; k < 9; k++) siding += `<line x1="0" y1="${30 + k * 32}" x2="600" y2="${30 + k * 32}" stroke="#D8C9B3" stroke-width="2"/>`;
      return `<svg viewBox="0 0 600 400" role="img" aria-label="Фото: подросток в толстовке с надписью «Школа №7» на фоне дома с табличкой «ул. Солнечная, 17», рядом торт с цифрой 16 и пропуск с именем">
        <rect width="600" height="400" fill="#EBE1D2"/>${siding}
        <rect x="408" y="44" width="150" height="122" rx="6" fill="#D6E4E8" stroke="#fff" stroke-width="7"/>
        <line x1="483" y1="44" x2="483" y2="166" stroke="#fff" stroke-width="6"/><line x1="408" y1="104" x2="558" y2="104" stroke="#fff" stroke-width="6"/>
        <rect x="36" y="36" width="136" height="66" rx="9" fill="#3F6E8C" stroke="#fff" stroke-width="3"/>
        <text x="104" y="59" text-anchor="middle" font-size="14" fill="#fff" ${F}>ул. Солнечная</text>
        <text x="104" y="91" text-anchor="middle" font-size="28" font-weight="800" fill="#fff" ${F}>17</text>
        <rect x="0" y="312" width="600" height="88" fill="#C9B59A"/>
        <path d="M148 400 C148 318 168 268 230 258 L292 258 C354 268 374 318 374 400 Z" fill="#5E86A8"/>
        <path d="M234 260 C242 288 284 288 292 260" fill="none" stroke="#4E7497" stroke-width="6"/>
        <text x="262" y="338" text-anchor="middle" font-size="22" font-weight="800" fill="#fff" ${F}>ШКОЛА №7</text>
        <circle cx="262" cy="210" r="46" fill="#E9C3A5"/>
        <path d="M216 206 C212 160 252 150 270 156 C302 160 314 185 308 208 C302 190 282 180 264 182 C242 184 224 192 216 206 Z" fill="#5A4030"/>
        <circle cx="246" cy="214" r="4" fill="#3A3330"/><circle cx="278" cy="214" r="4" fill="#3A3330"/>
        <path d="M248 234 Q262 246 276 234" fill="none" stroke="#9A5B48" stroke-width="4" stroke-linecap="round"/>
        <rect x="386" y="304" width="214" height="16" rx="4" fill="#9B7653"/>
        <rect x="420" y="256" width="110" height="48" rx="9" fill="#EDB3C4"/><rect x="420" y="256" width="110" height="13" rx="6" fill="#FFF4F7"/>
        <rect x="455" y="222" width="9" height="34" rx="3" fill="#F2D27A"/><rect x="484" y="222" width="9" height="34" rx="3" fill="#F2D27A"/>
        <path d="M459 212 q5 6 0 10 q-5 -4 0 -10" fill="#F0A04B"/><path d="M488 212 q5 6 0 10 q-5 -4 0 -10" fill="#F0A04B"/>
        <text x="475" y="295" text-anchor="middle" font-size="19" font-weight="800" fill="#A9436C" ${F}>16</text>
        <g transform="rotate(-8 548 290)"><rect x="510" y="262" width="78" height="48" rx="5" fill="#FFFFFF" stroke="#A9B4B0"/>
          <rect x="516" y="270" width="16" height="22" rx="2" fill="#A9B4B0"/>
          <text x="538" y="278" font-size="7.5" font-weight="800" fill="#202B28" ${F}>ПРОПУСК</text>
          <text x="538" y="290" font-size="7" fill="#202B28" ${F}>Смирнов</text>
          <text x="538" y="300" font-size="7" fill="#202B28" ${F}>Максим</text></g>
        <g class="anno">
          <rect x="26" y="26" width="156" height="86" rx="14"/>${annoTag(182, 26, 1)}
          <ellipse cx="262" cy="330" rx="88" ry="28"/>${annoTag(350, 310, 2)}
          <circle cx="475" cy="262" r="66"/>${annoTag(424, 206, 3)}
          <rect x="500" y="248" width="96" height="78" rx="12"/>${annoTag(586, 246, 4)}
        </g></svg>`;
    },
    trip() {
      let planks = "", bars = "";
      for (let k = 0; k < 6; k++) planks += `<line x1="0" y1="${k * 70 + 20}" x2="600" y2="${k * 70 + 10}" stroke="#C6AE8C" stroke-width="2"/>`;
      let bx = 438;
      const widths = [3, 1, 2, 1, 3, 2, 1, 1, 3, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1, 3, 1, 2];
      widths.forEach((w, k) => { if (k % 2 === 0) bars += `<rect x="${bx}" y="150" width="${w * 2}" height="92" fill="#202B28"/>`; bx += w * 2 + 1.5; });
      return `<svg viewBox="0 0 600 400" role="img" aria-label="Фото: посадочный талон на имя Elizaveta Volkova, рейс Москва — Сочи 14 июля, со штрихкодом, рядом паспорт и солнечные очки">
        <rect width="600" height="400" fill="#DCC8A9"/>${planks}
        <rect x="350" y="250" width="170" height="120" rx="10" fill="#7A4B52" transform="rotate(12 435 310)"/>
        <g transform="rotate(-5 300 190)">
          <rect x="44" y="92" width="512" height="196" rx="14" fill="#FFFFFF" stroke="#E3E7DF"/>
          <path d="M44 106 a14 14 0 0 1 14 -14 h360 v40 h-374 z" fill="#3F6E8C"/>
          <text x="64" y="118" font-size="14" font-weight="800" fill="#fff" ${F}>ПОСАДОЧНЫЙ ТАЛОН</text>
          <line x1="418" y1="92" x2="418" y2="288" stroke="#C9D2C8" stroke-width="2" stroke-dasharray="6 6"/>
          <text x="64" y="158" font-size="11" fill="#78827C" ${F}>ПАССАЖИР</text>
          <text x="64" y="180" font-size="19" font-weight="800" fill="#202B28" ${F}>VOLKOVA ELIZAVETA</text>
          <text x="64" y="214" font-size="11" fill="#78827C" ${F}>РЕЙС</text>
          <text x="64" y="234" font-size="16" font-weight="700" fill="#202B28" ${F}>RX 2408</text>
          <text x="170" y="214" font-size="11" fill="#78827C" ${F}>МАРШРУТ</text>
          <text x="170" y="234" font-size="16" font-weight="700" fill="#202B28" ${F}>МОСКВА → СОЧИ</text>
          <text x="64" y="262" font-size="11" fill="#78827C" ${F}>ДАТА</text>
          <text x="104" y="263" font-size="14" font-weight="700" fill="#202B28" ${F}>14 ИЮЛ · 07:40</text>
          ${bars}
          <text x="434" y="128" font-size="11" fill="#78827C" ${F}>МЕСТО 14A</text>
          <g class="anno"><rect x="54" y="142" width="250" height="50" rx="10"/>${annoTag(304, 142, 2)}
            <rect x="428" y="140" width="116" height="112" rx="10"/>${annoTag(544, 140, 3)}</g>
        </g>
        <g fill="#2E3532"><circle cx="128" cy="338" r="30"/><circle cx="202" cy="338" r="30"/><rect x="152" y="330" width="26" height="7" rx="3"/></g>
        <circle cx="128" cy="338" r="22" fill="#4C5D57"/><circle cx="202" cy="338" r="22" fill="#4C5D57"/>
      </svg>`;
    },
    run() {
      let blocks = "";
      const bl = [[20, 20, 90, 60], [130, 20, 80, 60], [230, 24, 60, 56], [20, 110, 90, 70], [20, 300, 100, 80], [420, 230, 70, 60], [500, 300, 80, 70], [300, 300, 80, 70], [520, 20, 70, 70]];
      bl.forEach(([x, y, w, h]) => { blocks += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#E1E4DC"/>`; });
      return `<svg viewBox="0 0 600 400" role="img" aria-label="Скриншот приложения для бега: маршрут-петля начинается и заканчивается у одного дома, время старта 06:58, 7 дней подряд">
        <rect width="600" height="400" fill="#F0F1EB"/>${blocks}
        <path d="M300 0 C330 120 420 160 600 170 L600 214 C410 206 300 170 262 0 Z" fill="#CFE0E6"/>
        <ellipse cx="250" cy="210" rx="110" ry="70" fill="#D3E4CF"/>
        <g stroke="#FFFFFF" stroke-width="14" stroke-linecap="round"><line x1="0" y1="96" x2="600" y2="96"/><line x1="0" y1="290" x2="600" y2="290"/><line x1="120" y1="0" x2="120" y2="400"/><line x1="410" y1="0" x2="410" y2="400"/></g>
        <path d="M150 290 L150 200 C150 150 200 130 250 140 C320 152 370 140 410 170 L410 250 C380 290 300 290 250 290 Z" fill="none" stroke="#6F9880" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
        <circle cx="150" cy="290" r="15" fill="#244C3E" stroke="#fff" stroke-width="4"/>
        <svg x="141" y="281" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${ICONS.home}</svg>
        <rect x="170" y="246" width="128" height="28" rx="14" fill="#fff" stroke="#E3E7DF"/>
        <text x="234" y="265" text-anchor="middle" font-size="13" font-weight="700" fill="#244C3E" ${F}>Старт · Финиш</text>
        <rect x="20" y="322" width="560" height="62" rx="14" fill="#FFFFFF" stroke="#E3E7DF"/>
        <text x="44" y="347" font-size="11" fill="#78827C" ${F}>ДИСТАНЦИЯ</text><text x="44" y="370" font-size="19" font-weight="800" fill="#202B28" ${F}>5,2 км</text>
        <text x="214" y="347" font-size="11" fill="#78827C" ${F}>СТАРТ</text><text x="214" y="370" font-size="19" font-weight="800" fill="#202B28" ${F}>06:58</text>
        <text x="384" y="347" font-size="11" fill="#78827C" ${F}>СЕРИЯ</text><text x="384" y="370" font-size="19" font-weight="800" fill="#202B28" ${F}>7 дней</text>
        <g class="anno"><circle cx="150" cy="290" r="32"/>${annoTag(118, 262, 1)}
          <rect x="200" y="330" width="96" height="48" rx="10"/>${annoTag(296, 330, 2)}
          <rect x="136" y="122" width="290" height="182" rx="16"/>${annoTag(426, 122, 3)}</g>
      </svg>`;
    }
  };

  /* ---------- Запуск ---------- */
  function init() {
    $$("[data-logo]").forEach(el => { el.innerHTML = LOGO; });
    $$("i[data-i]").forEach(el => { el.outerHTML = icon(el.dataset.i, el.className); });
    bindSheet();
    bindCheck();
    $("#reset-btn").addEventListener("click", e => armTwice(e.currentTarget, "Точно сбросить?", () => {
      state = freshState(); selected = null; save();
      renderHome();
      if ($("#map-wrap").firstChild) { updateMap(); renderDossier(); renderDetail(); }
    }));
    const topbar = $(".topbar");
    window.addEventListener("scroll", () => topbar.classList.toggle("scrolled", window.scrollY > 4), { passive: true });
    window.addEventListener("hashchange", route);
    route();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
