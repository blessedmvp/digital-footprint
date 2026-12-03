"use strict";
/*
 * DIGITAL FOOTPRINT — логика приложения.
 * Всё работает локально: ответы не отправляются никуда и не содержат личных данных.
 * В LocalStorage сохраняются только дата анализа и номера выбранных вариантов ответов.
 */
const D = typeof DF_DATA !== "undefined" ? DF_DATA : require("./data.js");
const STORAGE_KEY = "digital_footprint_history_v1";
const PROFILE_KEY = "digital_footprint_profile_v1";
const MAX_HISTORY = 30;

/* ---------- Расчёт ---------- */

// answers — массив номеров выбранных вариантов (по одному на вопрос)
function calcResult(answers) {
  const cats = D.categories.map(c => ({ id: c.id, name: c.name, short: c.short, weight: c.weight, sum: 0, max: 0, pct: 0 }));
  const byId = {};
  cats.forEach(c => { byId[c.id] = c; });

  D.questions.forEach((q, i) => {
    const s = q.options[answers[i]].s;
    byId[q.cat].sum += s;
    byId[q.cat].max += 3;
  });
  cats.forEach(c => { c.pct = c.max ? Math.round(c.sum / c.max * 100) : 0; });

  const totalWeight = cats.reduce((a, c) => a + c.weight, 0);
  const index = Math.round(cats.reduce((a, c) => a + c.pct * c.weight, 0) / totalWeight);
  const level = D.levels.find(l => index >= l.min);

  // Рекомендации: вопросы с баллом 0–2. Чем ниже балл и выше вес категории, тем выше приоритет.
  const recs = [];
  D.questions.forEach((q, i) => {
    const s = q.options[answers[i]].s;
    if (s <= 2) {
      recs.push({
        q: i, cat: q.cat, score: s, tip: q.tip,
        severity: s <= 1 ? "high" : "mid",
        priority: (3 - s) * byId[q.cat].weight
      });
    }
  });
  recs.sort((a, b) => b.priority - a.priority);

  return { index, level, cats, recs };
}

/* ---------- Хранилище ---------- */

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function saveHistory(arr) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
    return true;
  } catch (e) {
    return false;
  }
}

function addToHistory(answers, result) {
  const history = loadHistory();
  const entry = {
    id: Date.now().toString(36),
    date: new Date().toISOString(),
    answers: answers.slice(),
    index: result.index,
    cats: result.cats.map(c => ({ id: c.id, pct: c.pct }))
  };
  history.push(entry);
  while (history.length > MAX_HISTORY) history.shift();
  const ok = saveHistory(history);
  return { entry, ok, previous: history.length > 1 ? history[history.length - 2] : null };
}

/* ---------- Графики (SVG, без внешних библиотек) ---------- */

const COLORS = ["#5aa9ff", "#7be0c3"];

function radarSVG(series) {
  const n = D.categories.length, size = 340, cx = size / 2, cy = size / 2 + 4, R = 105;
  const pt = (i, v) => {
    const a = -Math.PI / 2 + i * 2 * Math.PI / n;
    return [cx + R * v / 100 * Math.cos(a), cy + R * v / 100 * Math.sin(a)];
  };
  let s = `<svg viewBox="-40 0 ${size + 80} ${size}" role="img" aria-label="Радар по категориям">`;
  [25, 50, 75, 100].forEach(r => {
    const pts = D.categories.map((_, i) => pt(i, r).map(x => x.toFixed(1)).join(",")).join(" ");
    s += `<polygon points="${pts}" fill="none" stroke="#3a4250" stroke-width="1"/>`;
  });
  D.categories.forEach((c, i) => {
    const [x, y] = pt(i, 100);
    s += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#3a4250" stroke-width="1"/>`;
    const [lx, ly] = pt(i, 128);
    const anchor = lx < cx - 8 ? "end" : lx > cx + 8 ? "start" : "middle";
    s += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" text-anchor="${anchor}" font-size="12" fill="#b9c2d0">${c.short}</text>`;
  });
  series.forEach((se, k) => {
    const pts = se.values.map((v, i) => pt(i, v).map(x => x.toFixed(1)).join(",")).join(" ");
    s += `<polygon points="${pts}" fill="${COLORS[k]}" fill-opacity="0.22" stroke="${COLORS[k]}" stroke-width="2"/>`;
    se.values.forEach((v, i) => {
      const [x, y] = pt(i, v);
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="${COLORS[k]}"/>`;
    });
  });
  return s + "</svg>";
}

function gaugeSVG(value, color) {
  const r = 70, c = 2 * Math.PI * r, off = c * (1 - value / 100);
  return `<svg viewBox="0 0 180 180" role="img" aria-label="Индекс ${value} из 100">
    <circle cx="90" cy="90" r="${r}" fill="none" stroke="#2c333f" stroke-width="14"/>
    <circle cx="90" cy="90" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 90 90)"/>
    <text x="90" y="92" text-anchor="middle" font-size="42" font-weight="700" fill="#f2f5fa">${value}</text>
    <text x="90" y="116" text-anchor="middle" font-size="13" fill="#9aa5b6">из 100</text>
  </svg>`;
}

function barsSVG(rows, seriesNames) {
  // rows: [{label, values:[a,b]}]
  const w = 560, rowH = seriesNames.length * 16 + 18, left = 120, h = rows.length * rowH + 10;
  let s = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Сравнение по категориям">`;
  rows.forEach((r, i) => {
    const y0 = i * rowH + 6;
    s += `<text x="${left - 10}" y="${y0 + 14}" text-anchor="end" font-size="13" fill="#b9c2d0">${r.label}</text>`;
    r.values.forEach((v, k) => {
      const y = y0 + k * 16, bw = (w - left - 50) * v / 100;
      s += `<rect x="${left}" y="${y}" width="${w - left - 50}" height="11" rx="5" fill="#2c333f"/>`;
      s += `<rect x="${left}" y="${y}" width="${Math.max(bw, 0).toFixed(1)}" height="11" rx="5" fill="${COLORS[k]}"/>`;
      s += `<text x="${left + (w - left - 50) + 8}" y="${y + 10}" font-size="12" fill="#e5e9f0">${v}%</text>`;
    });
  });
  return s + "</svg>";
}

function levelColor(id) {
  return id === "low" ? "#6fd9a8" : id === "mid" ? "#f0c05a" : "#ff7a7a";
}

/* ---------- Профиль, ранги, достижения (чистая логика) ---------- */

function emptyProfile() {
  return { xp: 0, analyses: 0, bestIndex: 0, done: [], awarded: [], achievements: [], phishBest: 0, genTried: false };
}
function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    const p = raw ? JSON.parse(raw) : null;
    return p && typeof p === "object" ? Object.assign(emptyProfile(), p) : emptyProfile();
  } catch (e) { return emptyProfile(); }
}
function saveProfile(p) {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); return true; } catch (e) { return false; }
}
function rankIndex(xp) {
  let k = 0;
  D.ranks.forEach((r, i) => { if (xp >= r.xp) k = i; });
  return k;
}

// Достижения, которые выполняются прямо сейчас
function earnedAchievements(p, result, prevIndex) {
  const pct = {};
  if (result) result.cats.forEach(c => { pct[c.id] = c.pct; });
  const ids = [];
  if (p.analyses >= 1) ids.push("first");
  if (pct.pass === 100) ids.push("pass100");
  if (pct.twofa === 100) ids.push("twofa100");
  if (pct.social === 100) ids.push("social100");
  if (pct.geo === 100) ids.push("geo100");
  if (pct.perm === 100) ids.push("perm100");
  if (result && result.index >= 70) ids.push("low");
  if (result && prevIndex !== null && prevIndex !== undefined && result.index - prevIndex >= 10) ids.push("growth");
  if (p.awarded.length >= 5) ids.push("missions5");
  if (p.phishBest >= 7) ids.push("phish");
  if (p.genTried) ids.push("gen");
  return ids;
}

// Применяет событие к профилю. Возвращает полученные XP и новые достижения.
function grantXP(p, amount) { p.xp += amount; return amount; }
function unlockNew(p, result, prevIndex) {
  const fresh = [];
  earnedAchievements(p, result, prevIndex).forEach(id => {
    if (!p.achievements.includes(id)) { p.achievements.push(id); fresh.push(id); }
  });
  return fresh;
}
function applyAnalysis(p, result, prevIndex) {
  const before = rankIndex(p.xp);
  let xp = p.analyses === 0 ? 30 : 15;
  if (prevIndex !== null && prevIndex !== undefined && result.index - prevIndex >= 10) xp += 20;
  p.analyses += 1;
  p.bestIndex = Math.max(p.bestIndex, result.index);
  grantXP(p, xp);
  const fresh = unlockNew(p, result, prevIndex);
  return { xp, fresh, rankUp: rankIndex(p.xp) > before };
}
function applyMission(p, q, checked) {
  const before = rankIndex(p.xp);
  let xp = 0;
  if (checked) {
    if (!p.done.includes(q)) p.done.push(q);
    if (!p.awarded.includes(q)) { p.awarded.push(q); xp = grantXP(p, 10); }
  } else {
    p.done = p.done.filter(x => x !== q);
  }
  return { xp, fresh: unlockNew(p, null, null), rankUp: rankIndex(p.xp) > before };
}
function applyPhish(p, score) {
  const before = rankIndex(p.xp);
  const gain = Math.max(0, score - p.phishBest) * 5 + (score === D.phish.length && p.phishBest < D.phish.length ? 20 : 0);
  p.phishBest = Math.max(p.phishBest, score);
  grantXP(p, gain);
  return { xp: gain, fresh: unlockNew(p, null, null), rankUp: rankIndex(p.xp) > before };
}

/* ---------- Генератор паролей ---------- */

function randInt(n) {
  // равномерный случайный индекс без смещения
  const lim = Math.floor(0x100000000 / n) * n;
  const buf = new Uint32Array(1);
  let v;
  do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= lim);
  return v % n;
}
function entropyBits(length, poolSize) { return length * Math.log2(poolSize); }
function charPool(sym, noAmb) {
  let pool = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789" + (sym ? "!@#$%^&*-_=+?" : "");
  if (noAmb) pool = pool.replace(/[0O1lI]/g, "");
  return pool;
}
function genChars(len, sym, noAmb) {
  const pool = charPool(sym, noAmb);
  let s = "";
  for (let i = 0; i < len; i++) s += pool[randInt(pool.length)];
  return { text: s, bits: entropyBits(len, pool.length) };
}
function genWords(n, cap) {
  const list = Array.from(new Set(D.words));
  const parts = [];
  for (let i = 0; i < n; i++) parts.push(list[randInt(list.length)]);
  let bits = n * Math.log2(list.length);
  let text;
  if (cap) {
    const cased = parts.map(w => w[0].toUpperCase() + w.slice(1));
    text = cased.join("-") + "-" + String(randInt(100)).padStart(2, "0");
    bits += Math.log2(100);
  } else text = parts.join("-");
  return { text, bits };
}
function strengthOf(bits) {
  if (bits < 40) return { name: "слабый", color: "#ff7a7a", pct: Math.max(8, bits / 128 * 100) };
  if (bits < 60) return { name: "средний", color: "#f0c05a", pct: bits / 128 * 100 };
  if (bits < 80) return { name: "хороший", color: "#7be0c3", pct: bits / 128 * 100 };
  return { name: "отличный", color: "#6fd9a8", pct: Math.min(100, bits / 128 * 100) };
}

/* ---------- Фишинг-детектив: подсчёт ---------- */
function shuffle(a) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = randInt(i + 1); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/* ---------- Интерфейс ---------- */

if (typeof document !== "undefined") {
  const $ = id => document.getElementById(id);
  const screens = ["home", "quiz", "result", "game", "tools", "profile", "history"];
  const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let answers = [];
  let current = 0;
  // Порядок вариантов для каждого вопроса: перемешивается при каждом новом прохождении,
  // чтобы безопасный ответ не стоял всегда на одном месте. Баллы хранятся по исходному номеру варианта.
  let optionOrder = [];
  let selected = [];
  let lastResult = null;
  let G = null;
  let genMode = "chars";

  function show(name) {
    screens.forEach(s => { $("screen-" + s).hidden = (s !== name); });
    const navKey = name === "result" ? "quiz" : name;
    document.querySelectorAll(".tabs [data-nav]").forEach(b => {
      b.setAttribute("aria-current", b.dataset.nav === navKey ? "page" : "false");
    });
    window.scrollTo(0, 0);
    const h = $("screen-" + name).querySelector("h1, h2");
    if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
  }

  function fmtDate(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString("ru-RU") + " " + d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  }

  /* --- Уведомления и эффекты --- */
  function toast(text, kind) {
    const t = document.createElement("div");
    t.className = "toast" + (kind ? " " + kind : "");
    t.textContent = text;
    $("toasts").appendChild(t);
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 400); }, 3200);
  }

  function confetti() {
    if (REDUCED) return;
    const cv = $("fx"), ctx = cv.getContext("2d");
    cv.width = innerWidth; cv.height = innerHeight;
    const colors = ["#5aa9ff", "#7be0c3", "#f0c05a", "#ff7a7a", "#ffffff"];
    const ps = Array.from({ length: 90 }, () => ({
      x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * 0.35,
      vx: (Math.random() - .5) * 12, vy: -Math.random() * 11 - 3,
      s: Math.random() * 7 + 4, c: colors[Math.floor(Math.random() * colors.length)], r: Math.random() * 6, vr: (Math.random() - .5) * .4
    }));
    let frames = 0;
    (function step() {
      ctx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach(p => {
        p.vy += .35; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); ctx.restore();
      });
      if (++frames < 110) requestAnimationFrame(step); else ctx.clearRect(0, 0, cv.width, cv.height);
    })();
  }

  function celebrate(r) {
    if (!r) return;
    if (r.xp) toast("+" + r.xp + " XP", "xp");
    r.fresh.forEach(id => {
      const a = D.achievements.find(x => x.id === id);
      if (a) toast(a.icon + " Достижение: " + a.title, "ach");
    });
    if (r.rankUp) toast("🎉 Новый ранг: " + D.ranks[rankIndex(loadProfile().xp)].name, "ach");
    if (r.fresh.length || r.rankUp) confetti();
    renderChip();
  }

  function renderChip() {
    const p = loadProfile();
    $("rank-name").textContent = D.ranks[rankIndex(p.xp)].name;
    $("rank-xp").textContent = p.xp + " XP";
  }

  /* --- Анкета --- */
  function startQuiz() {
    answers = new Array(D.questions.length).fill(null);
    optionOrder = D.questions.map(q => shuffle(q.options.map((_, i) => i)));
    current = 0;
    renderQuestion();
    show("quiz");
  }

  function renderQuestion() {
    const q = D.questions[current], total = D.questions.length;
    const cat = D.categories.find(c => c.id === q.cat);
    $("quiz-progress-bar").style.width = (current / total * 100) + "%";
    $("quiz-counter").textContent = `Вопрос ${current + 1} из ${total}`;
    $("quiz-cat").textContent = cat.name;
    $("quiz-question").textContent = q.text;
    const box = $("quiz-options");
    box.innerHTML = '<legend class="sr-only">Варианты ответа</legend>';
    optionOrder[current].forEach((i, pos) => {
      const o = q.options[i];
      const label = document.createElement("label");
      label.className = "option" + (answers[current] === i ? " is-selected" : "");
      label.style.animationDelay = (pos * 50) + "ms";
      label.innerHTML = `<input type="radio" name="opt" value="${i}" ${answers[current] === i ? "checked" : ""}><span>${o.t}</span>`;
      label.querySelector("input").addEventListener("change", () => {
        answers[current] = i;
        box.querySelectorAll(".option").forEach(l => l.classList.remove("is-selected"));
        label.classList.add("is-selected");
        $("quiz-next").disabled = false;
      });
      box.appendChild(label);
    });
    $("quiz-prev").disabled = current === 0;
    $("quiz-next").disabled = answers[current] === null;
    $("quiz-next").textContent = current === total - 1 ? "Показать результат" : "Дальше";
  }

  function nextQuestion() {
    if (answers[current] === null) return;
    if (current < D.questions.length - 1) { current++; renderQuestion(); }
    else finishQuiz();
  }
  function prevQuestion() { if (current > 0) { current--; renderQuestion(); } }

  function finishQuiz() {
    const result = calcResult(answers);
    const saved = addToHistory(answers, result);
    const p = loadProfile();
    const prevIdx = saved.previous ? saved.previous.index : null;
    const r = applyAnalysis(p, result, prevIdx);
    saveProfile(p);
    renderResult(result, saved.previous, saved.ok, r);
    show("result");
    setTimeout(() => celebrate(r), 700);
  }

  /* --- Результат --- */
  function animateGauge(value, color) {
    const box = $("result-gauge");
    if (REDUCED) { box.innerHTML = gaugeSVG(value, color); return; }
    box.innerHTML = gaugeSVG(0, color);
    const circ = box.querySelectorAll("circle")[1], txt = box.querySelector("text");
    const full = 2 * Math.PI * 70;
    requestAnimationFrame(() => {
      circ.style.transition = "stroke-dashoffset 1.1s cubic-bezier(.2,.8,.2,1)";
      circ.style.strokeDashoffset = (full * (1 - value / 100)).toFixed(1);
    });
    const t0 = performance.now();
    (function tick(now) {
      const k = Math.min(1, (now - t0) / 1100);
      txt.textContent = Math.round(value * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }

  // Демонстрационный режим: показывает готовый пример, ничего не сохраняет в историю и профиль
  function runDemo() {
    const demo = D.demo;
    const result = calcResult(demo.answers);
    renderResult(result, null, true, null);
    const problems = result.recs.length;
    const worst = result.cats.reduce((a, c) => (c.pct < a.pct ? c : a));
    const list = D.questions.map((q, i) =>
      `<li><span>${escapeHTML(q.text)}</span> <b>${escapeHTML(q.options[demo.answers[i]].t)}</b></li>`).join("");
    const box = $("demo-banner");
    box.innerHTML = `<p class="kicker">Демонстрационный режим · результат не сохраняется</p>
      <p><b>${escapeHTML(demo.title)}.</b> ${escapeHTML(demo.about)}</p>
      <p>Найдено проблем: <b>${problems}</b> из ${D.questions.length}. Самая слабая категория: <b>${escapeHTML(worst.name)}</b> (${worst.pct}%).</p>
      <details><summary>Ответы демо-пользователя</summary><ol class="demo-answers">${list}</ol></details>`;
    box.hidden = false;
    show("result");
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function renderResult(result, previous, storageOk, award) {
    lastResult = result;
    $("demo-banner").hidden = true;
    const color = levelColor(result.level.id);
    animateGauge(result.index, color);
    $("result-level").textContent = result.level.title;
    $("result-level").style.color = color;
    $("result-text").textContent = result.level.text;
    $("result-radar").innerHTML = radarSVG([{ values: result.cats.map(c => c.pct) }]);
    $("result-cats").innerHTML = result.cats.map(c =>
      `<li><span>${c.name}</span><div class="meter"><i style="width:${c.pct}%"></i></div><b>${c.pct}%</b></li>`).join("");

    const delta = $("result-delta");
    if (previous) {
      const d = result.index - previous.index;
      delta.hidden = false;
      delta.textContent = d === 0
        ? "Индекс такой же, как в прошлый раз (" + previous.index + ")."
        : `По сравнению с прошлым анализом (${previous.index}) индекс ${d > 0 ? "вырос" : "снизился"} на ${Math.abs(d)}.`;
    } else delta.hidden = true;
    $("storage-warning").hidden = storageOk;

    const gain = $("result-gain");
    if (award) {
      gain.hidden = false;
      const rk = D.ranks[rankIndex(loadProfile().xp)].name;
      gain.innerHTML = `<b>+${award.xp} XP</b> за анализ · ранг: <b>${rk}</b>` +
        (award.fresh.length ? " · новые достижения: " + award.fresh.map(id => { const a = D.achievements.find(x => x.id === id); return a.icon + " " + a.title; }).join(", ") : "");
    } else gain.hidden = true;

    // Миссии: 5 самых важных рекомендаций
    const prof = loadProfile();
    const top = result.recs.slice(0, 5);
    $("result-missions").innerHTML = top.length === 0
      ? '<li class="rec rec-ok">Миссий нет: все привычки безопасные. Проверяйте настройки раз в несколько месяцев.</li>'
      : top.map(r => `<li class="mission ${prof.done.includes(r.q) ? "is-done" : ""}">
          <label><input type="checkbox" data-q="${r.q}" ${prof.done.includes(r.q) ? "checked" : ""}>
          <span><b>${D.categories.find(c => c.id === r.cat).short}.</b> ${D.missions[r.q]}</span></label></li>`).join("");

    const list = $("result-recs");
    list.innerHTML = result.recs.length === 0
      ? '<li class="rec rec-ok">Все ответы безопасные. Продолжайте в том же духе.</li>'
      : result.recs.map(r => {
        const cat = D.categories.find(c => c.id === r.cat);
        return `<li class="rec rec-${r.severity}"><span class="rec-badge">${r.severity === "high" ? "Высокий приоритет" : "Можно улучшить"}</span>
          <strong>${cat.name}</strong><p>${r.tip}</p></li>`;
      }).join("");
  }

  function onMission(e) {
    const t = e.target;
    if (!t.matches("input[data-q]")) return;
    const p = loadProfile();
    const r = applyMission(p, +t.dataset.q, t.checked);
    saveProfile(p);
    t.closest(".mission").classList.toggle("is-done", t.checked);
    celebrate(r);
  }

  /* --- Карточка результата (PNG) --- */
  function downloadCard() {
    if (!lastResult) return;
    const W = 1080, H = 1350, cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const g = cv.getContext("2d"), res = lastResult, col = levelColor(res.level.id);
    const font = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
    g.fillStyle = "#1b1f27"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#242a35"; g.beginPath(); g.roundRect(60, 60, W - 120, H - 120, 36); g.fill();
    g.fillStyle = "#5aa9ff"; g.beginPath(); g.ellipse(130, 140, 16, 24, 0, 0, 7); g.fill();
    g.fillStyle = "#7be0c3"; g.beginPath(); g.ellipse(168, 118, 14, 22, 0, 0, 7); g.fill();
    g.fillStyle = "#f2f5fa"; g.font = "700 40px " + font; g.fillText("DIGITAL FOOTPRINT", 215, 142);
    g.fillStyle = "#a3aebe"; g.font = "400 30px " + font; g.fillText("Индекс цифровой приватности", 110, 230);
    // кольцо
    const cx = W / 2, cy = 500, r = 190;
    g.lineWidth = 36; g.lineCap = "round";
    g.strokeStyle = "#2c333f"; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    g.strokeStyle = col; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * res.index / 100); g.stroke();
    g.fillStyle = "#f2f5fa"; g.textAlign = "center"; g.font = "700 170px " + font; g.fillText(String(res.index), cx, cy + 50);
    g.fillStyle = "#a3aebe"; g.font = "400 34px " + font; g.fillText("из 100", cx, cy + 105);
    g.fillStyle = col; g.font = "700 54px " + font; g.fillText(res.level.title, cx, 790);
    const rk = D.ranks[rankIndex(loadProfile().xp)].name;
    g.fillStyle = "#a3aebe"; g.font = "400 32px " + font; g.fillText("Ранг: " + rk, cx, 845);
    // категории
    g.textAlign = "left";
    res.cats.forEach((c, i) => {
      const y = 920 + i * 62;
      g.fillStyle = "#f2f5fa"; g.font = "400 30px " + font; g.fillText(c.short, 120, y + 22);
      g.fillStyle = "#2c333f"; g.beginPath(); g.roundRect(330, y, 500, 22, 11); g.fill();
      g.fillStyle = "#5aa9ff"; g.beginPath(); g.roundRect(330, y, Math.max(22, 500 * c.pct / 100), 22, 11); g.fill();
      g.fillStyle = "#f2f5fa"; g.fillText(c.pct + "%", 860, y + 22);
    });
    g.textAlign = "center"; g.fillStyle = "#6b7585"; g.font = "400 24px " + font;
    g.fillText("Учебная модель, не научный стандарт · личные данные не собираются", cx, H - 100);
    const ov = document.createElement("div"); ov.className = "card-ov";
    ov.innerHTML = '<div class="card-box"><img alt="Карточка результата" src="' + cv.toDataURL("image/png") + '"><p>Нажмите на картинку и удерживайте (на компьютере — правая кнопка мыши), чтобы сохранить её.</p><button class="btn primary" type="button">Закрыть</button></div>';
    ov.addEventListener("click", e => { if (e.target === ov || e.target.tagName === "BUTTON") ov.remove(); });
    document.body.appendChild(ov);
  }

  /* --- Игра: Фишинг-детектив --- */
  function renderGameIntro() {
    const p = loadProfile();
    $("game-box").innerHTML = `<div class="panel">
      <p class="lead">Перед тобой ${D.phish.length} сообщений. Реши, где обман, а где всё в порядке. После каждого ответа покажем признаки.</p>
      <p class="note">Твой рекорд: <b>${p.phishBest} из ${D.phish.length}</b>. За каждый новый балл рекорда +5 XP, за идеальный результат +20 XP.</p>
      <div class="actions"><button id="game-go" class="btn primary big">Начать</button></div></div>`;
    $("game-go").onclick = startGame;
  }
  function startGame() {
    G = { order: shuffle(D.phish), i: 0, score: 0, answered: null };
    renderGameCard();
  }
  function renderGameCard() {
    const m = G.order[G.i], n = G.order.length, a = G.answered;
    const ok = a !== null && a === m.scam;
    $("game-box").innerHTML = `<div class="counter"><span>Сообщение ${G.i + 1} из ${n}</span><span>Баллы: ${G.score}</span></div>
      <div class="progress"><i style="width:${(G.i + (a !== null ? 1 : 0)) / n * 100}%"></i></div>
      <div class="bubble pop"><div class="bubble-h"><span class="tag">${m.kind}</span><b>${m.from}</b></div><p>${m.text}</p></div>
      <div class="two-btns">
        <button class="btn ${a !== null ? (m.scam ? "ok" : (a === true ? "bad" : "")) : "danger-o"}" data-a="1" ${a !== null ? "disabled" : ""}>🚩 Это обман</button>
        <button class="btn ${a !== null ? (!m.scam ? "ok" : (a === false ? "bad" : "")) : "safe-o"}" data-a="0" ${a !== null ? "disabled" : ""}>✅ Всё в порядке</button>
      </div>
      ${a !== null ? `<div class="feedback ${ok ? "" : "bad"}"><b>${ok ? "Верно! +1 балл" : "Неверно"}. Это ${m.scam ? "обман" : "обычное сообщение"}.</b>${m.why}
        <div class="chips">${m.signs.map(s => `<span class="chip">${s}</span>`).join("")}</div></div>
        <div class="actions"><button id="game-next" class="btn primary">${G.i === n - 1 ? "Результат" : "Дальше"}</button></div>` : ""}`;
    $("game-box").querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
      G.answered = b.dataset.a === "1";
      if (G.answered === m.scam) G.score++;
      renderGameCard();
    });
    const nx = $("game-next");
    if (nx) { nx.focus(); nx.onclick = () => { if (G.i === n - 1) finishGame(); else { G.i++; G.answered = null; renderGameCard(); } }; }
  }
  function finishGame() {
    const p = loadProfile(), n = G.order.length, record = G.score > p.phishBest;
    const r = applyPhish(p, G.score);
    saveProfile(p);
    const title = G.score === n ? "Идеально! Тебя не обмануть" : G.score >= n - 2 ? "Отлично, зоркий детектив" : G.score >= n / 2 ? "Неплохо, но есть куда расти" : "Стоит потренироваться";
    $("game-box").innerHTML = `<div class="panel pop"><div class="kicker">Результат</div><h2>${title}</h2>
      <div class="score-big">${G.score}<span class="muted"> / ${n}</span></div>
      <p class="note">${record ? "Новый рекорд! " : ""}Главные признаки обмана: срочность, просьба назвать код или пароль, неожиданный приз, короткие и странные ссылки.</p>
      <div class="actions"><button id="game-again" class="btn primary">Сыграть ещё</button><button id="game-prof" class="btn">Мой профиль</button></div></div>`;
    $("game-again").onclick = startGame;
    $("game-prof").onclick = () => { renderProfile(); show("profile"); };
    celebrate(r);
    if (G.score >= n - 1) confetti();
  }

  /* --- Генератор --- */
  function runGen() {
    let res;
    if (genMode === "chars") res = genChars(+$("gen-len").value, $("gen-sym").checked, $("gen-amb").checked);
    else res = genWords(+$("gen-wc").value, $("gen-cap").checked);
    $("gen-out").textContent = res.text;
    const st = strengthOf(res.bits);
    $("gen-meter").style.width = st.pct + "%";
    $("gen-meter").style.background = st.color;
    $("gen-info").innerHTML = `Энтропия: <b>${res.bits.toFixed(0)} бит</b> · надёжность: <b style="color:${st.color}">${st.name}</b>`;
    const p = loadProfile();
    if (!p.genTried) {
      p.genTried = true;
      const fresh = unlockNew(p, null, null);
      saveProfile(p);
      celebrate({ xp: 0, fresh, rankUp: false });
    }
  }
  function copyGen() {
    const t = $("gen-out").textContent;
    if (!t || t === "—") return;
    const done = () => toast("Пароль скопирован");
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => toast("Не удалось скопировать", ""));
    else { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) {} ta.remove(); }
  }

  /* --- Профиль --- */
  function renderProfile() {
    const p = loadProfile(), k = rankIndex(p.xp), cur = D.ranks[k], nxt = D.ranks[k + 1];
    $("p-rank").textContent = cur.name;
    $("p-xp").textContent = p.xp + " XP";
    const pct = nxt ? (p.xp - cur.xp) / (nxt.xp - cur.xp) * 100 : 100;
    $("p-bar").style.width = pct + "%";
    $("p-next").textContent = nxt ? `До ранга «${nxt.name}»: ${nxt.xp - p.xp} XP` : "Максимальный ранг достигнут";
    $("p-stats").innerHTML = [["Анализов", p.analyses], ["Лучший индекс", p.bestIndex], ["Миссий выполнено", p.awarded.length], ["Рекорд в игре", p.phishBest + " / " + D.phish.length]]
      .map(s => `<div class="stat"><b>${s[1]}</b><span>${s[0]}</span></div>`).join("");
    $("p-ach").innerHTML = D.achievements.map(a => {
      const on = p.achievements.includes(a.id);
      return `<div class="ach-c ${on ? "on" : ""}"><div class="ach-i">${on ? a.icon : "🔒"}</div><b>${a.title}</b><small>${a.desc}</small></div>`;
    }).join("");
  }

  /* --- История и сравнение --- */
  function trendSVG(hist) {
    const w = 560, h = 120, px = 24, py = 16;
    const n = hist.length;
    const x = i => n === 1 ? w / 2 : px + (w - 2 * px) * i / (n - 1);
    const y = v => h - py - (h - 2 * py) * v / 100;
    let s = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Динамика индекса">`;
    [0, 50, 100].forEach(v => { s += `<line x1="${px}" x2="${w - px}" y1="${y(v)}" y2="${y(v)}" stroke="#3a4250" stroke-dasharray="3 4"/><text x="2" y="${y(v) + 4}" font-size="11" fill="#7d8899">${v}</text>`; });
    if (n > 1) s += `<polyline fill="none" stroke="#5aa9ff" stroke-width="3" stroke-linejoin="round" points="${hist.map((e, i) => x(i) + "," + y(e.index)).join(" ")}"/>`;
    hist.forEach((e, i) => { s += `<circle cx="${x(i)}" cy="${y(e.index)}" r="5" fill="#7be0c3"/><text x="${x(i)}" y="${y(e.index) - 10}" text-anchor="middle" font-size="12" fill="#e5e9f0">${e.index}</text>`; });
    return s + "</svg>";
  }

  function renderHistory() {
    const chrono = loadHistory();
    const history = chrono.slice().reverse();
    const box = $("history-list");
    selected = selected.filter(id => history.some(h => h.id === id));
    $("history-empty").hidden = history.length > 0;
    $("history-tools").hidden = history.length === 0;
    $("trend").hidden = history.length < 2;
    if (history.length >= 2) $("trend").innerHTML = "<h2>Динамика индекса</h2>" + trendSVG(chrono.slice(-12));
    box.innerHTML = history.map(h => {
      const lvl = D.levels.find(l => h.index >= l.min);
      return `<li class="h-row">
        <label class="h-check"><input type="checkbox" data-id="${h.id}" ${selected.includes(h.id) ? "checked" : ""}><span>${fmtDate(h.date)}</span></label>
        <span class="h-index" style="color:${levelColor(lvl.id)}">${h.index}</span>
        <span class="h-level">${lvl.title}</span>
        <button class="btn-link" data-open="${h.id}">Открыть</button>
        <button class="btn-link danger" data-del="${h.id}" aria-label="Удалить запись от ${fmtDate(h.date)}">Удалить</button></li>`;
    }).join("");
    $("compare-hint").textContent = selected.length === 2 ? "Выбраны два анализа — можно сравнивать." : "Отметьте два анализа галочками, чтобы сравнить их.";
    $("compare-btn").disabled = selected.length !== 2;
    $("compare-box").hidden = true;
  }

  function onHistoryClick(e) {
    const t = e.target;
    if (t.matches("input[type=checkbox]")) {
      const id = t.dataset.id;
      if (t.checked) {
        if (selected.length >= 2) { t.checked = false; $("compare-hint").textContent = "Можно выбрать только два анализа."; return; }
        selected.push(id);
      } else selected = selected.filter(x => x !== id);
      $("compare-btn").disabled = selected.length !== 2;
      $("compare-hint").textContent = selected.length === 2 ? "Выбраны два анализа — можно сравнивать." : "Отметьте два анализа галочками, чтобы сравнить их.";
    } else if (t.dataset.open) {
      const hist = loadHistory(), idx = hist.findIndex(x => x.id === t.dataset.open);
      if (idx >= 0) { renderResult(calcResult(hist[idx].answers), idx > 0 ? hist[idx - 1] : null, true, null); show("result"); }
    } else if (t.dataset.del) {
      saveHistory(loadHistory().filter(x => x.id !== t.dataset.del));
      renderHistory();
    }
  }

  function doCompare() {
    const hist = loadHistory();
    const items = selected.map(id => hist.find(h => h.id === id)).filter(Boolean).sort((a, b) => new Date(a.date) - new Date(b.date));
    if (items.length !== 2) return;
    const [a, b] = items, names = [fmtDate(a.date), fmtDate(b.date)];
    const rows = D.categories.map((c, i) => ({ label: c.short, values: [a.cats[i].pct, b.cats[i].pct] }));
    const d = b.index - a.index;
    $("compare-box").hidden = false;
    $("compare-summary").textContent = `Индекс: ${a.index} → ${b.index} (${d > 0 ? "+" : ""}${d}).`;
    $("compare-legend").innerHTML = `<span><i style="background:${COLORS[0]}"></i>${names[0]}</span><span><i style="background:${COLORS[1]}"></i>${names[1]}</span>`;
    $("compare-bars").innerHTML = barsSVG(rows, names);
    $("compare-radar").innerHTML = radarSVG([{ values: a.cats.map(c => c.pct) }, { values: b.cats.map(c => c.pct) }]);
    $("compare-table").innerHTML = "<tr><th>Категория</th><th>Раньше</th><th>Позже</th><th>Изменение</th></tr>" +
      rows.map(r => { const x = r.values[1] - r.values[0]; return `<tr><td>${r.label}</td><td>${r.values[0]}%</td><td>${r.values[1]}%</td><td class="${x > 0 ? "up" : x < 0 ? "down" : ""}">${x > 0 ? "+" : ""}${x}</td></tr>`; }).join("");
    $("compare-box").scrollIntoView({ behavior: REDUCED ? "auto" : "smooth" });
  }

  function armTwice(btn, text, fn) {
    if (btn.dataset.armed) { clearTimeout(+btn.dataset.armed); btn.textContent = btn.dataset.orig; delete btn.dataset.armed; fn(); return; }
    btn.dataset.orig = btn.textContent; btn.textContent = text;
    btn.dataset.armed = setTimeout(() => { btn.textContent = btn.dataset.orig; delete btn.dataset.armed; }, 4000);
  }

  function clearHistory() {
    armTwice($("clear-btn"), "Точно удалить историю?", () => { saveHistory([]); selected = []; renderHistory(); });
  }

  /* --- События --- */
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-nav]").forEach(b => b.addEventListener("click", () => {
      const k = b.dataset.nav;
      if (k === "quiz") startQuiz();
      else if (k === "history") { renderHistory(); show("history"); }
      else if (k === "profile") { renderProfile(); show("profile"); }
      else if (k === "game") { renderGameIntro(); show("game"); }
      else if (k === "tools") { show("tools"); if ($("gen-out").textContent === "—") runGen(); }
      else show(k);
    }));
    $("start-btn").addEventListener("click", startQuiz);
    $("demo-btn").addEventListener("click", runDemo);
    $("home-game-btn").addEventListener("click", () => { renderGameIntro(); show("game"); });
    $("again-btn").addEventListener("click", startQuiz);
    $("card-btn").addEventListener("click", downloadCard);
    $("to-history-btn").addEventListener("click", () => { renderHistory(); show("history"); });
    $("quiz-next").addEventListener("click", nextQuestion);
    $("quiz-prev").addEventListener("click", prevQuestion);
    $("result-missions").addEventListener("change", onMission);
    $("history-list").addEventListener("click", onHistoryClick);
    $("compare-btn").addEventListener("click", doCompare);
    $("clear-btn").addEventListener("click", clearHistory);
    $("gen-btn").addEventListener("click", runGen);
    $("gen-copy").addEventListener("click", copyGen);
    $("gen-len").addEventListener("input", () => { $("len-val").textContent = $("gen-len").value; });
    $("gen-wc").addEventListener("input", () => { $("wc-val").textContent = $("gen-wc").value; });
    document.querySelectorAll(".seg-b").forEach(b => b.addEventListener("click", () => {
      genMode = b.dataset.mode;
      document.querySelectorAll(".seg-b").forEach(x => x.classList.toggle("is-on", x === b));
      $("gen-opts-chars").hidden = genMode !== "chars";
      $("gen-opts-words").hidden = genMode !== "words";
      runGen();
    }));
    $("p-reset").addEventListener("click", () => {
      armTwice($("p-reset"), "Точно сбросить профиль?", () => { saveProfile(emptyProfile()); renderProfile(); renderChip(); });
    });
    $("home-count").textContent = D.questions.length;
    renderChip();
    show("home");
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { calcResult, emptyProfile, applyAnalysis, applyMission, applyPhish, earnedAchievements, rankIndex, entropyBits, charPool, genChars, genWords, strengthOf };
}

