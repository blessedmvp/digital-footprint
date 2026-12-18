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
    <circle cx="90" cy="90" r="${r}" fill="none" stroke="#ECEDF2" stroke-width="14"/>
    <circle cx="90" cy="90" r="${r}" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round"
      stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 90 90)"/>
    <text x="90" y="92" text-anchor="middle" font-size="42" font-weight="700" fill="#1E1E26">${value}</text>
    <text x="90" y="116" text-anchor="middle" font-size="13" fill="#6B6E7A">из 100</text>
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
  return id === "low" ? "#1F9D6B" : id === "mid" ? "#E0941A" : "#E5484D";
}

/* ---------- Профиль, ранги, достижения (чистая логика) ---------- */

function emptyProfile() {
  return { xp: 0, analyses: 0, bestIndex: 0, done: [], awarded: [], achievements: [], phishBest: 0, photoBest: 0, genTried: false };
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
  if (p.photoBest >= D.traces.length) ids.push("photo");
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

function applyPhoto(p, found) {
  const before = rankIndex(p.xp);
  const gain = Math.max(0, found - p.photoBest) * 5;
  p.photoBest = Math.max(p.photoBest, found);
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
  if (bits < 40) return { name: "слабый", color: "#E5484D", pct: Math.max(8, bits / 128 * 100) };
  if (bits < 60) return { name: "средний", color: "#E0941A", pct: bits / 128 * 100 };
  if (bits < 80) return { name: "хороший", color: "#5B4CF0", pct: bits / 128 * 100 };
  return { name: "отличный", color: "#1F9D6B", pct: Math.min(100, bits / 128 * 100) };
}

/* ---------- Фишинг-детектив: подсчёт ---------- */
function shuffle(a) {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = randInt(i + 1); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/* ---------- Анализ пароля (только в браузере, никуда не отправляется) ---------- */

const GUESSES_PER_SEC = 1e10; // компьютер злоумышленника с видеокартами: ~10 млрд попыток в секунду
const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890", "abcdefghijklmnopqrstuvwxyz",
  "йцукенгшщзхъ", "фывапролджэ", "ячсмитьбю", "абвгдеёжзийклмнопрстуфхцчшщъыьэюя"];

function charPoolSize(pw) {
  let n = 0;
  if (/[a-z]/.test(pw)) n += 26;
  if (/[A-Z]/.test(pw)) n += 26;
  if (/[0-9]/.test(pw)) n += 10;
  if (/[а-яё]/.test(pw)) n += 33;
  if (/[А-ЯЁ]/.test(pw)) n += 33;
  if (/[^a-zA-Z0-9а-яёА-ЯЁ]/.test(pw)) n += 33;
  return Math.max(n, 1);
}

// Находит предсказуемые куски пароля. Каждый кусок стоит мало «бит», остальные символы — полный перебор.
function analyzePassword(pw, nick) {
  const res = { length: pw.length, pool: charPoolSize(pw), problems: [], bits: 0 };
  if (!pw) return Object.assign(res, { seconds: 0, label: "нет пароля", level: 0 });
  const low = pw.toLowerCase();
  const fullBits = pw.length * Math.log2(res.pool);
  const common = D.commonPasswords;
  const exact = common.indexOf(low);
  if (exact >= 0) {
    res.bits = Math.log2(exact + 2);
    res.problems.push("входит в список самых популярных паролей");
  } else {
    const covered = new Array(pw.length).fill(false);
    let patternBits = 0;
    const mark = (start, len, cost, text) => {
      for (let i = start; i < start + len; i++) {
        if (covered[i]) return;
      }
      for (let i = start; i < start + len; i++) covered[i] = true;
      patternBits += cost;
      if (text && !res.problems.includes(text)) res.problems.push(text);
    };
    // слова из списка популярных паролей и имён (от длинных к коротким)
    common.filter(w => w.length >= 4).sort((a, b) => b.length - a.length).forEach(w => {
      const at = low.indexOf(w);
      if (at >= 0) mark(at, w.length, 8, "содержит популярное слово или имя «" + w + "»");
    });
    if (nick && nick.length >= 3) {
      const at = low.indexOf(nick.toLowerCase().replace(/[^a-zа-яё0-9]/g, ""));
      if (at >= 0 && nick.length >= 3) mark(at, nick.replace(/[^a-zA-Zа-яёА-ЯЁ0-9]/g, "").length, 4, "содержит твой ник");
    }
    // даты и годы
    let m;
    const dateRe = /(0[1-9]|[12]\d|3[01])[.\-/]?(0[1-9]|1[0-2])[.\-/]?((19|20)?\d\d)/g;
    while ((m = dateRe.exec(pw))) mark(m.index, m[0].length, 15, "похоже на дату (часто — дату рождения)");
    const yearRe = /(19[5-9]\d|20[0-3]\d)/g;
    while ((m = yearRe.exec(pw))) mark(m.index, 4, 7, "содержит год (часто — год рождения)");
    // клавиатурные и алфавитные последовательности
    for (let i = 0; i < low.length; i++) {
      for (let L = Math.min(10, low.length - i); L >= 3; L--) {
        const sub = low.substr(i, L), rev = sub.split("").reverse().join("");
        if (KEY_ROWS.some(r => r.includes(sub) || r.includes(rev))) { mark(i, L, 4, "есть последовательность клавиш или букв подряд"); break; }
      }
    }
    // повторы
    const repRe = /(.)\1{2,}/g;
    while ((m = repRe.exec(pw))) mark(m.index, m[0].length, 3, "повторяющиеся символы");
    const free = covered.filter(c => !c).length;
    res.bits = Math.min(fullBits, patternBits + free * Math.log2(res.pool) + (patternBits > 0 && free > 0 ? 2 : 0));
  }
  if (pw.length < 8) res.problems.push("короче 8 символов");
  if (/^\d+$/.test(pw)) res.problems.push("только цифры");
  res.seconds = Math.pow(2, Math.max(res.bits - 1, 0)) / GUESSES_PER_SEC;
  res.level = res.bits < 28 ? 0 : res.bits < 40 ? 1 : res.bits < 60 ? 2 : res.bits < 80 ? 3 : 4;
  res.label = ["очень слабый", "слабый", "средний", "хороший", "отличный"][res.level];
  return res;
}

function plural(n, one, few, many) {
  const k = Math.floor(Math.abs(n)) % 100, d = k % 10;
  if (!Number.isInteger(n)) return few;
  if (k > 10 && k < 20) return many;
  if (d === 1) return one;
  if (d >= 2 && d <= 4) return few;
  return many;
}
function fmtDuration(sec) {
  if (sec < 1) return "меньше секунды";
  const units = [[60, ["секунда", "секунды", "секунд"]], [60, ["минута", "минуты", "минут"]], [24, ["час", "часа", "часов"]],
    [365, ["день", "дня", "дней"]], [1000, ["год", "года", "лет"]], [1000, ["тысяча лет", "тысячи лет", "тысяч лет"]],
    [1000, ["миллион лет", "миллиона лет", "миллионов лет"]], [Infinity, ["миллиард лет", "миллиарда лет", "миллиардов лет"]]];
  let v = sec;
  for (let i = 0; i < units.length; i++) {
    if (v < units[i][0]) {
      if (i === units.length - 1 && v > 14) return "дольше, чем существует Вселенная";
      const n = v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
      return n.toLocaleString("ru-RU") + " " + plural(n, ...units[i][1]);
    }
    v /= units[i][0];
  }
  return "дольше, чем существует Вселенная";
}

/* ---------- Досье: что может узнать незнакомец ---------- */

function buildDossier(answers, exposures, pwInfo) {
  const has = id => exposures.includes(id);
  const s = i => D.questions[i].options[answers[i]].s; // балл ответа на вопрос i
  const facts = [];
  const add = (key, value, risk) => facts.push({ key, value, risk });
  if (pwInfo) {
    add("Пароль", pwInfo.seconds < 1 ? "подбирается меньше чем за секунду" : pwInfo.seconds < 3600 ? "подбирается за " + fmtDuration(pwInfo.seconds) : "полный перебор займёт " + fmtDuration(pwInfo.seconds), pwInfo.level <= 1 ? "high" : pwInfo.level === 2 ? "mid" : "ok");
  }
  if (s(0) <= 1) add("Другие аккаунты", "одна утечка даст доступ сразу к нескольким: пароли повторяются", "high");
  if (s(3) <= 1) add("Вход в аккаунт", "защищён только паролем, без второго фактора", "high");
  if (has("name") && has("face")) add("Другие соцсети", "легко найти по имени и фото лица", "mid");
  else if (has("name")) add("Другие соцсети", "можно найти по имени и фамилии", "mid");
  if (has("school")) add("Где ты днём", "известна школа" + (has("schedule") ? " и расписание" : ""), "high");
  if (has("home") && (has("geo") || has("city"))) add("Где ты живёшь", "можно вычислить: фото у дома + " + (has("geo") ? "геометки" : "город"), "high");
  else if (has("geo") || s(9) <= 1) add("Где ты бываешь", "видно по геометкам в постах", "high");
  else if (has("city")) add("Город", "известен", "mid");
  if (has("schedule") || s(10) <= 1) add("Когда тебя нет дома", "понятно из расписания и постов «в реальном времени»", "high");
  if (has("bday")) add("Дата рождения", "известна — её часто подставляют в пароли и секретные вопросы", "mid");
  if (has("phone")) add("Телефон", "известен — можно позвонить «из банка» или «из поддержки»", "high");
  if (has("friends") || s(8) <= 1) add("Круг общения", "виден — можно написать тебе от имени «друга»", "mid");
  if (s(15) <= 1 || s(17) <= 1) add("Фишинг", "есть шанс, что перейдёшь по поддельной ссылке", "high");
  if (s(12) <= 1 || s(13) <= 1) add("Телефон и приложения", "у приложений может быть лишний доступ к камере, контактам, геопозиции", "mid");
  return facts;
}

/* ---------- Режим класса: код результата без личных данных ---------- */

const B32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
function encodeResultCode(answers) {
  let v = 0;
  answers.forEach(a => { v = v * 4 + a; });
  const check = answers.reduce((x, a, i) => (x + a * (i + 1)) % 16, 0);
  v = v * 16 + check; // 36 + 4 = 40 бит
  let s = "";
  for (let i = 0; i < 8; i++) { s = B32[v % 32] + s; v = Math.floor(v / 32); }
  return s.slice(0, 4) + "-" + s.slice(4);
}
function decodeResultCode(code) {
  const c = String(code).toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
  if (c.length !== 8) return null;
  let v = 0;
  for (const ch of c) { const k = B32.indexOf(ch); if (k < 0) return null; v = v * 32 + k; }
  const check = v % 16; v = Math.floor(v / 16);
  const ans = [];
  for (let i = 0; i < D.questions.length; i++) { ans.unshift(v % 4); v = Math.floor(v / 4); }
  const ok = ans.reduce((x, a, i) => (x + a * (i + 1)) % 16, 0) === check;
  return ok ? ans : null;
}
function classStats(list) {
  const n = list.length;
  const results = list.map(a => calcResult(a));
  const avg = Math.round(results.reduce((x, r) => x + r.index, 0) / n);
  const levels = D.levels.map(l => ({ id: l.id, title: l.title, count: results.filter(r => r.level.id === l.id).length }));
  const cats = D.categories.map((c, i) => ({ name: c.name, pct: Math.round(results.reduce((x, r) => x + r.cats[i].pct, 0) / n) }));
  const risky = D.questions.map((q, i) => ({ text: q.text, pct: Math.round(list.filter(a => q.options[a[i]].s <= 1).length / n * 100) }))
    .sort((a, b) => b.pct - a.pct);
  const share = (i) => Math.round(list.filter(a => D.questions[i].options[a[i]].s <= 1).length / n * 100);
  return { n, avg, levels, cats, risky, key: [
    { label: "повторяют пароли", pct: share(0) },
    { label: "без двухфакторной защиты", pct: share(3) },
    { label: "с открытым профилем", pct: share(6) }
  ] };
}

/* ---------- Интерфейс ---------- */

if (typeof document !== "undefined") {
  const $ = id => document.getElementById(id);
  const screens = ["home", "register", "expose", "quiz", "scan", "result", "game", "tools"];
  const CHECK_SCREENS = ["register", "expose", "quiz", "scan", "result"];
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
  let SESSION = null;   // ник, отметки профиля и оценка пароля (сам пароль не хранится)
  let PH = null;        // состояние игры «Следы на фото»
  let chkTimer = null;

  function show(name) {
    screens.forEach(s => { $("screen-" + s).hidden = (s !== name); });
    const navKey = CHECK_SCREENS.includes(name) ? "check" : name;
    // Режим фокуса: во время проверки (шаги 1–3 и сканирование) прячем лишнюю навигацию
    document.body.classList.toggle("focus", ["register", "expose", "quiz", "scan"].includes(name));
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
    const box = $("toasts");
    while (box.children.length >= 3) box.firstElementChild.remove();
    box.appendChild(t);
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 400); }, 3200);
  }

  function confetti() {
    if (REDUCED) return;
    const cv = $("fx"), ctx = cv.getContext("2d");
    cv.width = innerWidth; cv.height = innerHeight;
    const colors = ["#5B4CF0", "#A9A0FF", "#1E1E26", "#E0941A", "#C9CAD6"];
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

  // Очки, ранги и достижения убраны из интерфейса, чтобы сайт был проще на показе
  function celebrate() {}
  function renderChip() {}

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
    $("quiz-stage").textContent = `этап ${D.categories.indexOf(cat) + 1} из ${D.categories.length}`;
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
    const extra = { answers: answers.slice(), nick: SESSION ? SESSION.nick : "", pwInfo: SESSION ? SESSION.pwInfo : null, exposures: SESSION ? SESSION.exposures : [] };
    runScan(extra, () => {
      renderResult(result, saved.previous, saved.ok, r, extra);
      show("result");
      animateReveal();
      setTimeout(() => celebrate(r), 900);
    });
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
    renderResult(result, null, true, null, { answers: demo.answers, nick: demo.nick, pwInfo: analyzePassword(demo.password, demo.nick), exposures: demo.exposures, demo: true });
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
    animateReveal();
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }

  function renderResult(result, previous, storageOk, award, extra) {
    lastResult = result;
    $("demo-banner").hidden = true;
    renderDossier(extra);
    const color = levelColor(result.level.id);
    animateGauge(result.index, color);
    $("result-level").textContent = result.level.title;
    $("result-level").style.color = color;
    $("result-text").textContent = result.level.text;
    $("result-cats").innerHTML = result.cats.map(c =>
      `<li><span>${c.name}</span><div class="meter"><i style="width:${c.pct}%"></i></div><b>${c.pct}%</b></li>`).join("");
    // Категория «Пароли» считается по ответам о привычках, а пароль агента оценивается отдельно в досье
    let cn = $("cats-note");
    if (!cn) { cn = document.createElement("p"); cn.id = "cats-note"; cn.className = "note"; $("result-cats").after(cn); }
    const pi = extra && extra.pwInfo;
    cn.textContent = pi && pi.level <= 1
      ? "Категория «Пароли» считается по ответам о привычках. Пароль агента оценён отдельно, в досье выше, и он слабый: его подберут быстро."
      : "Категория «Пароли» считается по ответам о привычках. Пароль агента оценён отдельно, в досье выше.";

    const delta = $("result-delta");
    if (previous) {
      const d = result.index - previous.index;
      delta.hidden = false;
      delta.textContent = d === 0
        ? "Индекс такой же, как в прошлый раз (" + previous.index + ")."
        : `По сравнению с прошлым анализом (${previous.index}) индекс ${d > 0 ? "вырос" : "снизился"} на ${Math.abs(d)}.`;
    } else delta.hidden = true;
    $("storage-warning").hidden = true;

    const list = $("result-recs");
    list.innerHTML = result.recs.length === 0
      ? '<li class="rec rec-ok">Все ответы безопасные. Так держать!</li>'
      : result.recs.slice(0, 5).map(r => {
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
  function renderGameMenu() {
    const p = loadProfile();
    $("game-menu").hidden = false;
    $("game-box").innerHTML = "";
    { const dn = Object.keys(plLoad()).length, tot = plLevels().length; $("photo-best").textContent = dn ? `Пройдено уровней: ${dn} из ${tot}` : `${tot} уровней · ещё не играл`; }
    $("phish-best").textContent = p.phishBest ? `Рекорд: ${p.phishBest} из ${D.phish.length}` : "Ещё не играл";
  }
  function backToGames() { return '<button class="btn-link back" data-back="1">← Все игры</button>'; }
  function renderGameIntro() {
    const p = loadProfile();
    $("game-menu").hidden = true;
    $("game-box").innerHTML = backToGames() + `<h2>Фишинг-детектив</h2><div class="panel">
      <p class="lead">Перед тобой ${D.phish.length} сообщений. Реши, где обман, а где всё в порядке. После каждого ответа покажем признаки.</p>
      <p class="note">Твой рекорд: <b>${p.phishBest} из ${D.phish.length}</b>.</p>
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
    $("game-box").innerHTML = backToGames() + `<div class="counter"><span>Сообщение ${G.i + 1} из ${n}</span><span>Баллы: ${G.score}</span></div>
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
    $("game-box").innerHTML = backToGames() + `<div class="panel pop"><div class="kicker">Результат</div><h2>${title}</h2>
      <div class="score-big">${G.score}<span class="muted"> / ${n}</span></div>
      <p class="note">${record ? "Новый рекорд! " : ""}Главные признаки обмана: срочность, просьба назвать код или пароль, неожиданный приз, короткие и странные ссылки.</p>
      <div class="actions"><button id="game-again" class="btn primary">Сыграть ещё</button><button id="game-menu-btn" class="btn" data-back="1">Все игры</button></div></div>`;
    $("game-again").onclick = startGame;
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
    // Запасной способ: через скрытое поле. Нужен, когда браузер не даёт доступ к буферу
    // (файл открыт с телефона, во встроенном просмотре, не по https)
    const fallback = () => {
      const ta = document.createElement("textarea");
      ta.value = t; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; ta.style.top = "0";
      document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, t.length);
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      ta.remove();
      if (ok) { done(); return; }
      // если и так нельзя — выделяем пароль, чтобы скопировать долгим нажатием
      const r = document.createRange(); r.selectNodeContents($("gen-out"));
      const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
      toast("Браузер запретил копирование: пароль выделен, скопируй его долгим нажатием");
    };
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) navigator.clipboard.writeText(t).then(done, fallback);
    else fallback();
  }

  /* --- Профиль --- */
  function renderProfile() {
    const p = loadProfile(), k = rankIndex(p.xp), cur = D.ranks[k], nxt = D.ranks[k + 1];
    $("p-rank").textContent = cur.name;
    $("p-xp").textContent = p.xp + " XP";
    const pct = nxt ? (p.xp - cur.xp) / (nxt.xp - cur.xp) * 100 : 100;
    $("p-bar").style.width = pct + "%";
    $("p-next").textContent = nxt ? `До ранга «${nxt.name}»: ${nxt.xp - p.xp} XP` : "Максимальный ранг достигнут";
    $("p-stats").innerHTML = [["Анализов", p.analyses], ["Лучший индекс", p.bestIndex], ["Миссий", p.awarded.length], ["Фишинг", p.phishBest + " / " + D.phish.length], ["Следы на фото", p.photoBest + " / " + D.traces.length]]
      .map(s => `<div class="stat"><b>${s[1]}</b><span>${s[0]}</span></div>`).join("");
    $("p-ach").innerHTML = D.achievements.map(a => {
      const on = p.achievements.includes(a.id);
      return `<div class="ach-c ${on ? "on" : ""}"><div class="ach-i">${on ? a.icon : "🔒"}</div><b>${a.title}</b><small>${a.desc}</small></div>`;
    }).join("");
    renderHistory();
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
      if (idx >= 0) { renderResult(calcResult(hist[idx].answers), idx > 0 ? hist[idx - 1] : null, true, null, { answers: hist[idx].answers }); show("result"); }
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

  /* --- Шаг 1: регистрация агента --- */
  function startCheck() {
    SESSION = { nick: "", pwInfo: null, exposures: [] };
    $("reg-nick").value = "";
    $("reg-pw").value = "";
    $("reg-pw").type = "password";
    $("reg-err").hidden = true;
    show("register");
  }
  function onRegister(e) {
    e.preventDefault();
    const nick = $("reg-nick").value.trim();
    const pw = $("reg-pw").value;
    const err = $("reg-err");
    if (nick.length < 2) { err.textContent = "Придумай ник хотя бы из 2 символов."; err.hidden = false; $("reg-nick").focus(); return; }
    if (!pw) { err.textContent = "Придумай пароль."; err.hidden = false; $("reg-pw").focus(); return; }
    SESSION.nick = nick;
    SESSION.pwInfo = analyzePassword(pw, nick); // сохраняем только оценку, не сам пароль
    $("reg-pw").value = "";
    renderExpose();
    show("expose");
  }

  /* --- Шаг 2: что видно в профиле --- */
  function renderExpose() {
    $("expose-list").innerHTML = D.exposures.map(x =>
      `<label class="sel"><input type="checkbox" value="${x.id}" ${SESSION.exposures.includes(x.id) ? "checked" : ""}><span>${x.label}</span></label>`).join("");
  }
  function readExpose() {
    SESSION.exposures = [...$("expose-list").querySelectorAll("input:checked")].map(i => i.value);
  }

  /* --- Сканирование --- */
  function runScan(extra, done) {
    const lines = ["Проверка пароля агента", "Сверка с самыми популярными паролями", "Анализ публичного профиля", "Геоданные и фото", "Сборка досье"];
    const log = $("scan-log");
    log.innerHTML = "";
    show("scan");
    if (REDUCED) { done(); return; }
    let i = 0;
    const tick = () => {
      if (i > 0) log.lastElementChild.classList.add("ok");
      if (i === lines.length) { setTimeout(done, 350); return; }
      const li = document.createElement("li");
      li.textContent = lines[i] + "…";
      log.appendChild(li);
      i++;
      setTimeout(tick, 420);
    };
    tick();
  }

  /* --- Досье и разоблачение --- */
  function renderDossier(extra) {
    const box = $("dossier"), rv = $("reveal");
    if (!extra || !extra.exposures) { box.hidden = true; rv.hidden = true; return; }
    const facts = buildDossier(extra.answers, extra.exposures, extra.pwInfo);
    const high = facts.filter(f => f.risk === "high").length;
    const threat = high >= 5 ? ["Высокая", "high"] : high >= 2 ? ["Средняя", "mid"] : ["Низкая", "ok"];
    box.innerHTML = `<div class="dossier-head">
        <div><p class="kicker">Досье · совершенно секретно</p><h1>Агент ${escapeHTML(extra.nick || "без имени")}</h1></div>
        <div class="threat t-${threat[1]}"><span>Уязвимость</span><b>${threat[0]}</b></div>
      </div>
      <p class="note">Что может узнать о тебе посторонний по открытым данным и твоим привычкам:</p>
      <ul class="facts">${facts.length ? facts.map((f, i) => `<li class="f-${f.risk}" style="--d:${i * 160}ms">
        <span class="k">${escapeHTML(f.key)}</span><span class="v"><span class="redact" aria-hidden="true"></span>${escapeHTML(f.value)}</span></li>`).join("")
        : '<li class="f-ok"><span class="k">Итог</span><span class="v">Досье почти пустое — посторонним о тебе мало что известно.</span></li>'}</ul>`;
    box.hidden = false;
    if (extra.pwInfo) {
      const pi = extra.pwInfo;
      rv.innerHTML = `<p class="kicker">Разоблачение</p>
        <h2>Ты только что ввёл пароль на незнакомом сайте</h2>
        <p>Мы проверили его прямо в браузере и сразу стёрли. <b>Настоящий фишинговый сайт сохранил бы его</b> и попробовал на твоей почте и в соцсетях. Никогда не вводи пароли на сайтах, которым не доверяешь.</p>
        ${crackHTML(pi)}`;
      rv.hidden = false;
    } else rv.hidden = true;
  }
  function animateReveal() {
    const el = $("reveal").querySelector(".crack-bar i");
    if (el) animateCrack($("reveal"));
  }

  function crackHTML(pi) {
    const col = ["#E5484D", "#EA6A3C", "#E0941A", "#1F9D6B", "#5B4CF0"][pi.level];
    return `<div class="crack-card" data-sec="${pi.seconds}" data-col="${col}">
      <div class="crack-top"><span>Пароль: ${pi.length} ${plural(pi.length, "символ", "символа", "символов")} · <b style="color:${col}">${pi.label}</b></span><span class="crack-state">Подбор…</span></div>
      <div class="crack-bar"><i style="background:${col}"></i></div>
      <p class="crack-time">Время подбора: <b>${fmtDuration(pi.seconds)}</b></p>
      ${pi.problems.length ? `<ul class="crack-probs">${pi.problems.map(p => `<li>${escapeHTML(p)}</li>`).join("")}</ul>` : '<p class="note">Явных слабых мест не найдено.</p>'}
      <p class="note">Расчёт для компьютера злоумышленника, перебирающего 10 млрд вариантов в секунду.</p>
    </div>`;
  }
  // Анимация: полоска «подбора» за 1,6 секунды. Слабый пароль успевают подобрать — полоса доходит до конца.
  function animateCrack(root) {
    const card = root.querySelector(".crack-card");
    if (!card) return;
    const bar = card.querySelector(".crack-bar i"), st = card.querySelector(".crack-state");
    const sec = +card.dataset.sec, broken = sec < 1.6;
    const target = broken ? 100 : Math.max(1, Math.min(60, 1.6 / sec * 100));
    const finish = () => {
      st.textContent = broken ? "ВЗЛОМАН" : "держится";
      st.className = "crack-state " + (broken ? "bad" : "good");
    };
    if (REDUCED) { bar.style.width = target + "%"; finish(); return; }
    bar.style.transition = "none"; bar.style.width = "0";
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bar.style.transition = "width 1.6s cubic-bezier(.3,.7,.4,1)";
      bar.style.width = target + "%";
    }));
    setTimeout(finish, 1650);
  }

  /* --- Пароли: проверка --- */
  function runCheck(animate) {
    const pw = $("chk-pw").value, out = $("chk-out");
    if (!pw) { out.hidden = true; return; }
    out.innerHTML = crackHTML(analyzePassword(pw, ""));
    out.hidden = false;
    if (animate) animateCrack(out);
    else { const c = out.querySelector(".crack-card"); out.querySelector(".crack-bar i").style.width = (+c.dataset.sec < 1.6 ? 100 : Math.max(1, Math.min(60, 1.6 / +c.dataset.sec * 100))) + "%"; out.querySelector(".crack-state").textContent = ""; }
  }
  function toggleEye(btn, input) {
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    btn.setAttribute("aria-label", show ? "Скрыть пароль" : "Показать пароль");
    btn.classList.toggle("on", show);
  }

  /* --- Игра «Найди следы на фото» --- */
  function photoSVG() {
    return `<svg class="scene" viewBox="0 0 600 380" role="img" aria-label="Фото из поста: подросток у дома с тортом">
      <defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f4560"/><stop offset="1" stop-color="#243549"/></linearGradient></defs>
      <rect width="600" height="380" fill="url(#wall)"/>
      <g opacity=".18" stroke="#9fb7d1">${Array.from({ length: 9 }, (_, i) => `<line x1="0" y1="${i * 34 + 20}" x2="600" y2="${i * 34 + 20}"/>`).join("")}</g>
      <rect x="400" y="40" width="150" height="120" rx="6" fill="#0d1b2a" stroke="#8aa4bf" stroke-width="6"/>
      <line x1="475" y1="40" x2="475" y2="160" stroke="#8aa4bf" stroke-width="5"/><line x1="400" y1="100" x2="550" y2="100" stroke="#8aa4bf" stroke-width="5"/>
      <circle cx="430" cy="70" r="9" fill="#f5e6a8" opacity=".8"/>
      <g data-t="plate" class="hs"><rect x="36" y="34" width="132" height="62" rx="8" fill="#1e5aa8" stroke="#e8f1ff" stroke-width="3"/>
        <text x="102" y="56" text-anchor="middle" font-size="13" fill="#e8f1ff" font-family="Arial">ул. Солнечная</text>
        <text x="102" y="86" text-anchor="middle" font-size="28" font-weight="700" fill="#fff" font-family="Arial">17</text></g>
      <rect x="0" y="300" width="600" height="80" fill="#1a2533"/>
      <g data-t="hoodie" class="hs"><rect x="160" y="248" width="200" height="132" fill="#000" fill-opacity="0"/>
        <path d="M150 380 C150 300 170 255 230 245 L290 245 C350 255 370 300 370 380 Z" fill="#3b82f6"/>
        <path d="M232 247 C240 275 280 275 288 247" fill="none" stroke="#2563c9" stroke-width="6"/>
        <text x="260" y="320" text-anchor="middle" font-size="22" font-weight="700" fill="#fff" font-family="Arial">ШКОЛА №7</text></g>
      <circle cx="260" cy="200" r="46" fill="#e8b896"/>
      <path d="M214 196 C210 150 250 140 268 146 C300 150 312 175 306 198 C300 180 280 170 262 172 C240 174 222 182 214 196 Z" fill="#4a3426"/>
      <circle cx="244" cy="204" r="4" fill="#2b2b2b"/><circle cx="276" cy="204" r="4" fill="#2b2b2b"/>
      <path d="M246 224 Q260 236 274 224" fill="none" stroke="#8a4b3a" stroke-width="4" stroke-linecap="round"/>
      <rect x="380" y="292" width="210" height="16" rx="4" fill="#6b4a32"/>
      <g data-t="cake" class="hs"><rect x="412" y="196" width="126" height="100" fill="#000" fill-opacity="0"/><rect x="420" y="248" width="110" height="44" rx="8" fill="#f4a6c0"/>
        <rect x="420" y="248" width="110" height="12" rx="6" fill="#fff2f7"/>
        <rect x="455" y="214" width="9" height="34" rx="3" fill="#ffe08a"/><rect x="484" y="214" width="9" height="34" rx="3" fill="#ffe08a"/>
        <path d="M459 204 q5 6 0 10 q-5 -4 0 -10" fill="#ffb347"/><path d="M488 204 q5 6 0 10 q-5 -4 0 -10" fill="#ffb347"/>
        <text x="475" y="284" text-anchor="middle" font-size="18" font-weight="700" fill="#b03a6a" font-family="Arial">16</text></g>
      <g data-t="pass" class="hs" transform="translate(-12 0) rotate(-8 545 270)"><rect x="514" y="244" width="82" height="56" fill="#000" fill-opacity="0"/><rect x="520" y="250" width="70" height="44" rx="4" fill="#f8fafc" stroke="#94a3b8"/>
        <rect x="526" y="258" width="16" height="20" fill="#94a3b8"/>
        <text x="548" y="264" font-size="7" font-weight="700" fill="#1e293b" font-family="Arial">ПРОПУСК</text>
        <text x="548" y="276" font-size="6.5" fill="#1e293b" font-family="Arial">Смирнов</text>
        <text x="548" y="285" font-size="6.5" fill="#1e293b" font-family="Arial">Максим</text></g>
    </svg>`;
  }
  /* --- Уровни игры --- */
  const PL_KEY = "digital_footprint_photo_levels_v1";
  function plLoad() { try { const o = JSON.parse(localStorage.getItem(PL_KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } }
  function plSave(o) { try { localStorage.setItem(PL_KEY, JSON.stringify(o)); } catch (e) {} }
  function plLevels() {
    const L = window.DF_PHOTO_LEVELS || [null];
    return L.map((lv, i) => i === 0 ? { id: 1, title: "День рождения", diff: "Новичок", author: "max_2010", svg: photoSVG, traces: D.traces,
      meta: `<span class="hs-t" data-t="tag">ул. Солнечная, 17 · только что</span>`,
      caption: `Мне 16! 🎂 Отмечаю дома, а завтра как обычно — <span class="hs-t" data-t="plan">каждый вторник в 17:00 на тренировке</span> 💪` } : lv);
  }
  const plStars = n => "★★★".slice(0, n) + "☆☆☆".slice(0, 3 - n);
  function startPhoto() {
    $("game-menu").hidden = true;
    const L = plLevels(), done = plLoad();
    $("game-box").innerHTML = backToGames() + `<h2>Найди следы на фото</h2>
      <p class="note">${L.length} уровней. С каждым детали спрятаны лучше. Проходи уровень, чтобы открыть следующий.</p>
      <div class="pl-list">${L.map((lv, i) => {
        const open = i === 0 || done[L[i - 1].id] != null, st = done[lv.id];
        return `<button class="pl-card${open ? "" : " locked"}${st != null ? " done" : ""}" data-lv="${i}" ${open ? "" : "disabled"}>
          <span class="pl-num">${open ? lv.id : "🔒"}</span>
          <span class="pl-txt"><b>${lv.title}</b><small>${lv.diff} · ${lv.traces.length} следов</small></span>
          <span class="pl-stars">${st != null ? plStars(st) : open ? "Играть" : ""}</span></button>`; }).join("")}</div>`;
    $("game-box").querySelectorAll("[data-lv]").forEach(b => b.addEventListener("click", () => playLevel(+b.dataset.lv)));
  }
  function playLevel(i) {
    PH = { lv: i, found: [], misses: 0, hints: 0, zoom: false, last: null };
    renderPhoto();
    window.scrollTo(0, 0);
  }
  function renderPhoto() {
    const L = plLevels(), lv = L[PH.lv], n = lv.traces.length, f = PH.found;
    const isF = id => f.includes(id) ? " found" : "";
    const old = $("game-box").querySelector(".post-img");
    const scroll = old ? [old.scrollLeft, old.scrollTop] : [0, 0];
    const mark = h => h.replace(/class="hs-t" data-t="(\w+)"/g, (m, id) => `class="hs-t${isF(id)}" data-t="${id}"`);
    const all = f.length === n;
    const stars = all && !PH.gaveUp ? Math.max(1, 3 - PH.hints - Math.floor(PH.misses / 4)) : 0;
    $("game-box").innerHTML = `<button class="btn-link back" data-plmenu="1">← Все уровни</button><h2>Уровень ${lv.id}. ${lv.title}</h2>
      <p class="note">${lv.diff}. Нажимай на детали, которые выдают автора поста. Найдено: <b>${f.length} из ${n}</b>${PH.misses ? ` · промахов: ${PH.misses}` : ""}</p>
      <div class="post${all ? " done" : ""}">
        <div class="post-h"><div class="ava">${lv.author[0].toUpperCase()}</div><div><b>${lv.author}</b>
          <span class="hs-meta">${mark(lv.meta || "")}</span></div></div>
        <div class="post-img${PH.zoom ? " zoomed" : ""}">${lv.svg()}</div>
        <p class="post-cap">${mark(lv.caption)}</p>
      </div>
      <div class="pl-lens" id="pl-lens"></div>
      <ol class="trace-list">${lv.traces.map(t => f.includes(t.id)
        ? `<li class="ok"><b>${t.title}.</b> ${t.why}</li>` : `<li class="locked">???</li>`).join("")}</ol>
      <div class="actions">${all
        ? (PH.gaveUp ? "" : `<p class="pl-result">Уровень пройден: <span class="pl-stars">${plStars(stars)}</span></p>`) +
          (PH.lv < L.length - 1 && !PH.gaveUp ? '<button id="ph-next" class="btn primary">Следующий уровень</button>' : "") +
          '<button id="ph-again" class="btn">Ещё раз</button><button id="ph-menu" class="btn">Все уровни</button>'
        : `<button id="ph-zoom" class="btn">${PH.zoom ? "Обычный размер" : "🔍 Приблизить фото"}</button><button id="ph-hint" class="btn">Подсказка</button><button id="ph-give" class="btn">Показать все</button>`}</div>`;
    const box = $("game-box");
    box.querySelectorAll(".post-img .hs").forEach(g => {
      if (f.includes(g.dataset.t)) g.classList.add("found");
      try {
        const b = g.getBBox(), r = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        r.setAttribute("class", "hs-ring"); r.setAttribute("x", b.x); r.setAttribute("y", b.y);
        r.setAttribute("width", b.width); r.setAttribute("height", b.height); r.setAttribute("rx", 10);
        g.appendChild(r);
      } catch (e) {}
    });
    box.querySelectorAll("[data-t]").forEach(el => el.addEventListener("click", ev => { ev.stopPropagation(); hitTrace(el.dataset.t); }));
    const img = box.querySelector(".post-img");
    img.scrollLeft = scroll[0]; img.scrollTop = scroll[1];
    img.addEventListener("click", () => { if (all) return; PH.misses++; img.classList.remove("miss"); void img.offsetWidth; img.classList.add("miss");
      const nb = box.querySelector(".note"); if (nb) nb.innerHTML = nb.innerHTML.replace(/( · промахов: \d+)?$/, ` · промахов: ${PH.misses}`); });
    if (PH.last) showLens(lv, PH.last);
    const on = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
    on("ph-zoom", () => { PH.zoom = !PH.zoom; renderPhoto(); });
    on("ph-hint", () => {
      const left = lv.traces.find(t => !PH.found.includes(t.id));
      const el = left && box.querySelector(`[data-t="${left.id}"]`);
      if (el) { PH.hints++; el.classList.add("pulse"); setTimeout(() => el.classList.remove("pulse"), 1800); toast("Подсказка: присмотрись к подсвеченному месту"); }
    });
    on("ph-give", () => { PH.gaveUp = true; PH.last = null; PH.found = lv.traces.map(t => t.id); renderPhoto(); });
    on("ph-again", () => playLevel(PH.lv));
    on("ph-menu", startPhoto);
    on("ph-next", () => playLevel(PH.lv + 1));
    const pm = box.querySelector("[data-plmenu]"); if (pm) pm.onclick = startPhoto;
  }
  function showLens(lv, id) {
    const t = lv.traces.find(x => x.id === id), box = $("pl-lens");
    if (!t || !box) return;
    const g = $("game-box").querySelector(`.post-img [data-t="${id}"]`);
    let pic = "";
    if (g) {
      try {
        const b = g.getBBox(), pad = 6, k = 600 / 380;
        let w = b.width + pad * 2, h = b.height + pad * 2;
        if (w / h < k) w = h * k; else h = w / k;
        const x = b.x + b.width / 2 - w / 2, y = b.y + b.height / 2 - h / 2;
        pic = lv.svg().replace(/viewBox="[^"]*"/, `viewBox="${x} ${y} ${w} ${h}"`).replace(/data-t="/g, 'data-z="').replace(/class="scene"/, 'class="lens-svg"').replace(/role="img"/, 'aria-hidden="true"');
      } catch (e) {}
    }
    box.innerHTML = `<div class="lens">${pic ? `<div class="lens-pic">${pic}</div>` : ""}<div class="lens-txt"><span>🔍 Найдено</span><b>${t.title}</b><p>${t.why}</p></div></div>`;
  }
  function hitTrace(id) {
    if (PH.found.includes(id)) return;
    const L = plLevels(), lv = L[PH.lv];
    PH.found.push(id); PH.last = id;
    renderPhoto();
    if (PH.found.length === lv.traces.length && !PH.gaveUp) {
      const stars = Math.max(1, 3 - PH.hints - Math.floor(PH.misses / 4));
      const done = plLoad(); done[lv.id] = Math.max(done[lv.id] || 0, stars); plSave(done);
      if (PH.lv === 0) { const p = loadProfile(), r = applyPhoto(p, PH.found.length); saveProfile(p); celebrate(r); }
      confetti();
      toast(PH.lv < L.length - 1 ? "Уровень пройден! Открыт следующий" : "Все уровни пройдены. Ты настоящий детектив!");
    }
  }

  /* --- Режим класса --- */
  const CLASS_KEY = "digital_footprint_class_v1";
  function loadCodes() { try { const a = JSON.parse(localStorage.getItem(CLASS_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveCodes(a) { try { localStorage.setItem(CLASS_KEY, JSON.stringify(a)); } catch (e) {} }
  function addCodes() {
    const tokens = $("class-input").value.split(/[\s,;]+/).filter(Boolean);
    const codes = loadCodes(), bad = [];
    tokens.forEach(t => { if (decodeResultCode(t)) codes.push(t.toUpperCase()); else bad.push(t); });
    saveCodes(codes);
    $("class-err").hidden = bad.length === 0;
    $("class-err").textContent = bad.length ? "Не распознаны коды: " + bad.join(", ") + ". Проверь, нет ли опечатки." : "";
    $("class-input").value = bad.join(" ");
    renderClass();
  }
  function renderClass() {
    const list = loadCodes().map(decodeResultCode).filter(Boolean);
    $("class-empty").hidden = list.length >= 2;
    $("class-empty").textContent = list.length === 1 ? "Добавлен 1 код. Нужно хотя бы два." : "Пока нет кодов. Нужно хотя бы два, чтобы увидеть картину класса.";
    const out = $("class-out");
    if (list.length < 2) { out.hidden = true; return; }
    const st = classStats(list);
    const lvlCol = { low: "#6fd9a8", mid: "#f5b94a", high: "#ff6b6b" };
    out.innerHTML = `<div class="stats">
        <div class="stat"><b>${st.n}</b><span>учеников</span></div>
        <div class="stat"><b>${st.avg}</b><span>средний индекс</span></div>
        ${st.key.map(k => `<div class="stat"><b>${k.pct}%</b><span>${k.label}</span></div>`).join("")}</div>
      <div class="grid2">
        <div><h2>Уровни риска</h2><ul class="cats">${st.levels.map(l => `<li><span>${l.title}</span><div class="meter"><i style="width:${l.count / st.n * 100}%;background:${lvlCol[l.id]}"></i></div><b>${l.count}</b></li>`).join("")}</ul></div>
        <div><h2>По категориям</h2><ul class="cats">${st.cats.map(c => `<li><span>${c.name}</span><div class="meter"><i style="width:${c.pct}%"></i></div><b>${c.pct}%</b></li>`).join("")}</ul></div>
      </div>
      <h2>Самые частые проблемы</h2>
      <ol class="recs">${st.risky.slice(0, 5).map(r => `<li class="rec rec-${r.pct >= 50 ? "high" : "mid"}"><span class="rec-badge">${r.pct}% класса</span>${escapeHTML(r.text)}</li>`).join("")}</ol>
      <p class="note">Коды хранятся только на этом устройстве. По коду нельзя узнать имя ученика.</p>`;
    out.hidden = false;
  }

  function bindNew() {
    $("reg-form").addEventListener("submit", onRegister);
    $("reg-eye").addEventListener("click", () => toggleEye($("reg-eye"), $("reg-pw")));
    $("chk-eye").addEventListener("click", () => toggleEye($("chk-eye"), $("chk-pw")));
    $("expose-next").addEventListener("click", () => { readExpose(); startQuiz(); });
    $("expose-none").addEventListener("click", () => { SESSION.exposures = []; startQuiz(); });
    $("chk-pw").addEventListener("input", () => { runCheck(false); clearTimeout(chkTimer); chkTimer = setTimeout(() => runCheck(true), 700); });
    document.querySelectorAll("[data-ex]").forEach(b => b.addEventListener("click", () => {
      $("chk-pw").value = b.dataset.ex; $("chk-pw").type = "text"; $("chk-eye").classList.add("on"); clearTimeout(chkTimer); runCheck(true);
    }));
    // генератор паролей
    $("gen-btn").addEventListener("click", runGen);
    $("gen-copy").addEventListener("click", copyGen);
    $("gen-len").addEventListener("input", () => { $("len-val").textContent = $("gen-len").value; runGen(); });
    $("gen-wc").addEventListener("input", () => { $("wc-val").textContent = $("gen-wc").value; runGen(); });
    ["gen-sym", "gen-amb", "gen-cap"].forEach(id => $(id).addEventListener("change", runGen));
    document.querySelectorAll(".seg-b").forEach(b => b.addEventListener("click", () => {
      genMode = b.dataset.mode;
      document.querySelectorAll(".seg-b").forEach(x => x.classList.toggle("is-on", x === b));
      $("gen-opts-chars").hidden = genMode !== "chars";
      $("gen-opts-words").hidden = genMode !== "words";
      runGen();
    }));
    runGen();
    $("go-photo").addEventListener("click", startPhoto);
    $("go-phish").addEventListener("click", renderGameIntro);
    $("game-box").addEventListener("click", e => { if (e.target.closest("[data-back]")) renderGameMenu(); });
  }

  /* --- События --- */
  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-nav]").forEach(b => b.addEventListener("click", () => {
      const k = b.dataset.nav;
      if (k === "check") startCheck();
      else if (k === "game") { renderGameMenu(); show("game"); }
      else if (k === "tools") show("tools");
      else show(k);
    }));
    $("start-btn").addEventListener("click", startCheck);
    $("demo-btn").addEventListener("click", runDemo);
    $("again-btn").addEventListener("click", startCheck);
    $("quiz-next").addEventListener("click", nextQuestion);
    $("quiz-prev").addEventListener("click", prevQuestion);
    bindNew();
    renderChip();
    show("home");
  });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { analyzePassword, fmtDuration, buildDossier, encodeResultCode, decodeResultCode, classStats, calcResult, emptyProfile, applyAnalysis, applyMission, applyPhish, earnedAchievements, rankIndex, entropyBits, charPool, genChars, genWords, strengthOf };
}

