/* Игра «Следы на фото»: уровни 2–5. Уровень 1 — снимок с днём рождения из script.js.
   Все люди, адреса и номера на снимках вымышлены. */
(function () {
  const F = 'font-family="Arial"';
  const hit = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#000" fill-opacity="0"/>`;

  /* ---------- Уровень 2. Утро у окна ---------- */
  const win = () => `<svg class="scene" viewBox="0 0 600 380" role="img" aria-label="Фото из поста: вид из окна утром">
  <defs><linearGradient id="pl-dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb994"/><stop offset=".55" stop-color="#ffe3c4"/><stop offset="1" stop-color="#eef3ff"/></linearGradient></defs>
  <rect width="600" height="380" fill="url(#pl-dawn)"/>
  <circle cx="120" cy="90" r="26" fill="#fff4d6" opacity=".9"/>
  <path d="M40 212 Q130 178 240 206 T430 200 T560 196 V300 H40Z" fill="#c4c9dc"/>
  <g data-t="tower" class="hs">${hit(350, 100, 110, 110)}
    <path d="M330 214 Q402 160 476 214Z" fill="#9ba6c3"/>
    <path d="M402 176 V126 M397 142 h10 M398 156 h8 M396 170 h12" stroke="#5c6580" stroke-width="2" fill="none"/>
    <circle cx="402" cy="124" r="2.2" fill="#ff4d3d"/></g>
  ${[[52, 226, 40, 70], [96, 214, 30, 82], [132, 232, 46, 64], [300, 222, 36, 74], [342, 230, 60, 66], [410, 218, 34, 78]].map(([x, y, w, h]) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#aab2cb"/>` + Array.from({ length: Math.floor(h / 16) }, (_, r) =>
      Array.from({ length: Math.floor(w / 12) }, (_, c) => `<rect x="${x + 4 + c * 12}" y="${y + 6 + r * 16}" width="6" height="8" fill="${(r + c) % 3 ? "#d7dcea" : "#fff1c9"}"/>`).join("")).join("")).join("")}
  <rect x="40" y="292" width="520" height="34" fill="#8e95a8"/><rect x="40" y="307" width="520" height="2" fill="#e6e8ef"/>
  <g data-t="stop" class="hs">${hit(178, 232, 70, 66)}
    <rect x="200" y="262" width="2.5" height="32" fill="#4a5266"/>
    <rect x="187" y="253" width="30" height="11" rx="1.5" fill="#fff" stroke="#4a5266" stroke-width=".8"/>
    <text x="202" y="261" text-anchor="middle" font-size="5.2" font-weight="700" fill="#1e1e26" ${F}>Школьная</text>
    <rect x="220" y="270" width="22" height="22" fill="#9fb3cf" opacity=".7"/></g>
  <g data-t="shop" class="hs">${hit(452, 228, 108, 70)}
    <rect x="464" y="240" width="96" height="54" fill="#e6d8bf"/>
    <rect x="466" y="243" width="92" height="11" fill="#2f9f7a"/>
    <text x="512" y="251" text-anchor="middle" font-size="5.6" font-weight="700" fill="#fff" ${F}>ПРОДУКТЫ · ЛЕСНАЯ, 12</text>
    <rect x="472" y="260" width="24" height="22" fill="#9fc4e8"/><rect x="504" y="260" width="18" height="34" fill="#6b4a32"/><rect x="530" y="260" width="24" height="22" fill="#9fc4e8"/></g>
  <path d="M440 292 q-6 -40 10 -52 q14 12 8 52z" fill="#5f8f5a"/>
  <rect x="0" y="0" width="600" height="380" fill="none" stroke="#f3ede3" stroke-width="40"/>
  <rect x="292" y="0" width="16" height="330" fill="#f3ede3"/>
  <rect x="0" y="318" width="600" height="62" fill="#e9dfcc"/><rect x="0" y="314" width="600" height="8" fill="#d6c7ab"/>
  <path d="M64 318 q6 -44 26 -50 q18 8 24 50z" fill="#4f8a55"/><rect x="66" y="310" width="46" height="26" rx="4" fill="#c97a4f"/>
  <g data-t="doc" class="hs">${hit(196, 318, 130, 58)}
    <g transform="rotate(-5 260 348)"><rect x="210" y="328" width="104" height="40" rx="2" fill="#fbfbf8" stroke="#d2cbbd"/>
    <text x="218" y="339" font-size="5.6" font-weight="700" fill="#2a2a33" ${F}>СПРАВКА</text>
    <text x="218" y="348" font-size="4.4" fill="#3a3a44" ${F}>дана Соколовой Е., уч-ся 9 «Б»</text>
    <text x="218" y="356" font-size="4.4" fill="#3a3a44" ${F}>МОАУ СОШ № 7 г. Тынды</text>
    <rect x="290" y="357" width="18" height="8" rx="4" fill="none" stroke="#6b78c9" stroke-width=".8"/></g></g>
  <g data-t="clock" class="hs">${hit(436, 316, 70, 56)}
    <rect x="452" y="330" width="38" height="24" rx="5" fill="#2a2a33"/>
    <text x="471" y="346" text-anchor="middle" font-size="9" font-weight="700" fill="#ff7b6b" font-family="monospace">07:15</text>
    <rect x="456" y="354" width="6" height="4" fill="#2a2a33"/><rect x="480" y="354" width="6" height="4" fill="#2a2a33"/></g>
  <rect x="520" y="332" width="40" height="30" rx="4" fill="#fff" opacity=".85"/><path d="M528 340 h24 M528 347 h18" stroke="#c9c2b2" stroke-width="2"/>
</svg>`;

  /* ---------- Уровень 3. Селфи в лифте ---------- */
  const lift = () => `<svg class="scene" viewBox="0 0 600 380" role="img" aria-label="Фото из поста: селфи в зеркале лифта">
  <defs><linearGradient id="pl-steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9aa0ad"/><stop offset=".5" stop-color="#d4d8e0"/><stop offset="1" stop-color="#8c92a0"/></linearGradient>
  <linearGradient id="pl-mirror" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9eef5"/><stop offset=".6" stop-color="#cfd6e2"/><stop offset="1" stop-color="#bcc5d4"/></linearGradient></defs>
  <rect width="600" height="380" fill="url(#pl-steel)"/>
  <rect x="120" y="0" width="360" height="380" fill="url(#pl-mirror)"/>
  <path d="M150 0 L200 380 M420 0 L470 380" stroke="#fff" stroke-opacity=".35" stroke-width="10"/>
  <rect x="120" y="330" width="360" height="50" fill="#7d8392" opacity=".35"/>
  <g data-t="notice" class="hs">${hit(14, 60, 98, 100)}
    <rect x="26" y="76" width="74" height="70" fill="#fdfdf9" stroke="#b7b2a6"/>
    <circle cx="63" cy="80" r="2.5" fill="#e5484d"/>
    <text x="63" y="92" text-anchor="middle" font-size="6" font-weight="700" fill="#1e1e26" ${F}>ОБЪЯВЛЕНИЕ</text>
    <text x="31" y="104" font-size="4.3" fill="#3a3a44" ${F}>20.12 нет горячей воды</text>
    <text x="31" y="112" font-size="4.3" fill="#3a3a44" ${F}>ул. Лесная, д. 5,</text>
    <text x="31" y="120" font-size="4.3" fill="#3a3a44" ${F}>подъезд 2, кв. 1–40</text>
    <text x="31" y="132" font-size="3.8" fill="#6b6e7a" ${F}>Управляющая компания</text></g>
  <g data-t="floor" class="hs">${hit(500, 90, 92, 200)}
    <rect x="518" y="110" width="56" height="160" rx="6" fill="#5e6472"/>
    ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, i) => { const x = 532 + (i % 2) * 22, y = 126 + Math.floor(i / 2) * 26;
      return `<circle cx="${x}" cy="${y}" r="8" fill="${n === 9 ? "#ffcf5a" : "#cfd3dc"}"/><text x="${x}" y="${y + 3}" text-anchor="middle" font-size="8" font-weight="700" fill="#2a2a33" ${F}>${n}</text>`; }).join("")}</g>
  <path d="M230 380 C230 300 250 262 300 254 C350 262 370 300 370 380Z" fill="#2f5a46"/>
  <path d="M282 256 L300 300 L318 256" fill="#e8e1d4"/>
  <circle cx="300" cy="206" r="40" fill="#d9a988"/>
  <path d="M258 196 C256 160 296 150 312 156 C340 164 346 186 342 200 C334 184 314 178 300 180 C282 182 266 188 258 196Z" fill="#2b221c"/>
  <path d="M256 178 Q300 140 346 178 L346 186 Q300 160 256 186Z" fill="#1e1e26"/>
  <rect x="266" y="190" width="58" height="96" rx="10" fill="#1e1e26"/>
  <circle cx="280" cy="204" r="6" fill="#3a3a44"/><circle cx="280" cy="204" r="3" fill="#0d0d12"/>
  <path d="M318 290 C330 282 338 272 330 262 C322 254 300 268 296 280" fill="#d9a988"/>
  <g data-t="badge" class="hs">${hit(326, 288, 48, 42)}
    <circle cx="350" cy="308" r="7" fill="#c9a34a" stroke="#8a6c22" stroke-width="1"/>
    <text x="350" y="310.5" text-anchor="middle" font-size="5" font-weight="700" fill="#3b2a00" ${F}>Л3</text></g>
  <g data-t="keys" class="hs">${hit(198, 300, 58, 70)}
    <path d="M238 296 q-12 6 -10 22" fill="none" stroke="#9097a6" stroke-width="2"/>
    <circle cx="228" cy="322" r="5" fill="none" stroke="#b8bcc6" stroke-width="2"/>
    <rect x="216" y="328" width="22" height="13" rx="3" fill="#e5484d"/>
    <text x="227" y="337" text-anchor="middle" font-size="5.5" font-weight="700" fill="#fff" ${F}>кв 37</text>
    <path d="M232 330 l8 14 l4 -2 l-2 -4 l3 -1" fill="none" stroke="#b8bcc6" stroke-width="2"/></g>
</svg>`;

  /* ---------- Уровень 4. Делаю уроки ---------- */
  const desk = () => `<svg class="scene" viewBox="0 0 600 380" role="img" aria-label="Фото из поста: стол с тетрадью и ноутбуком">
  <rect width="600" height="380" fill="#c99d6f"/>
  ${Array.from({ length: 12 }, (_, i) => `<path d="M0 ${18 + i * 32} Q300 ${10 + i * 32} 600 ${22 + i * 32}" stroke="#b8895b" stroke-width="2" fill="none" opacity=".6"/>`).join("")}
  <g data-t="screen" class="hs">${hit(330, 10, 250, 160)}
    <rect x="340" y="16" width="236" height="150" rx="8" fill="#2a2a33"/>
    <rect x="348" y="24" width="220" height="134" rx="3" fill="#f4f6fb"/>
    <rect x="348" y="24" width="220" height="14" fill="#dfe3ec"/>
    <rect x="352" y="27" width="62" height="9" rx="2" fill="#fff"/><text x="356" y="33.5" font-size="4.6" fill="#2a2a33" ${F}>Вход | ВКонтакте</text>
    <rect x="410" y="60" width="96" height="78" rx="4" fill="#fff" stroke="#d7dbe6"/>
    <text x="458" y="74" text-anchor="middle" font-size="6" font-weight="700" fill="#2a2a33" ${F}>Вход</text>
    <rect x="418" y="82" width="80" height="12" rx="2" fill="#f2f3f7" stroke="#cfd3de"/>
    <text x="421" y="90" font-size="4.6" fill="#2a2a33" ${F}>anya.ivanova2010@mail.ru</text>
    <rect x="418" y="99" width="80" height="12" rx="2" fill="#f2f3f7" stroke="#cfd3de"/>
    <text x="421" y="107" font-size="5" fill="#8e90a0" ${F}>••••••••</text>
    <rect x="418" y="117" width="80" height="12" rx="3" fill="#5181b8"/></g>
  <rect x="322" y="166" width="272" height="14" rx="4" fill="#3a3a44"/>
  <g data-t="note" class="hs">${hit(540, 120, 60, 70)}
    <g transform="rotate(8 566 150)"><rect x="546" y="132" width="40" height="38" fill="#ffe36b"/>
    <text x="566" y="146" text-anchor="middle" font-size="5" fill="#5a4a00" ${F}>Wi-Fi:</text>
    <text x="566" y="156" text-anchor="middle" font-size="5" font-weight="700" fill="#5a4a00" ${F}>Barsik2011</text></g></g>
  <g transform="rotate(-6 200 230)">
    <rect x="96" y="140" width="210" height="160" rx="6" fill="#3f8f6e"/>
    <rect x="96" y="140" width="10" height="160" fill="#2f6f55"/>
    <g data-t="notebook" class="hs">${hit(150, 168, 130, 64)}
      <rect x="160" y="176" width="112" height="48" rx="3" fill="#f7f4ea"/>
      <text x="216" y="188" text-anchor="middle" font-size="6" font-weight="700" fill="#2a2a33" ${F}>ТЕТРАДЬ</text>
      <text x="216" y="198" text-anchor="middle" font-size="4.6" fill="#2a2a33" ${F}>по алгебре ученицы 9 «Б» кл.</text>
      <text x="216" y="207" text-anchor="middle" font-size="4.6" fill="#2a2a33" ${F}>Ивановой Анны</text>
      <path d="M170 214 h92" stroke="#c9c2b2" stroke-width=".8"/></g></g>
  <g data-t="card" class="hs">${hit(30, 270, 150, 100)}
    <g transform="rotate(-14 104 318)"><rect x="48" y="286" width="120" height="74" rx="8" fill="#2346a8"/>
    <rect x="58" y="300" width="16" height="12" rx="2" fill="#e8c46a"/>
    <text x="58" y="330" font-size="7.5" fill="#fff" font-family="monospace">2202 2063 7781 4417</text>
    <text x="58" y="344" font-size="5.5" fill="#cfd8ff" ${F}>ANNA IVANOVA</text></g></g>
  <g data-t="calendar" class="hs">${hit(390, 214, 170, 150)}
    <rect x="404" y="226" width="146" height="128" rx="6" fill="#fff"/>
    <rect x="404" y="226" width="146" height="20" rx="6" fill="#e5484d"/><rect x="404" y="238" width="146" height="8" fill="#e5484d"/>
    <text x="477" y="240" text-anchor="middle" font-size="8" font-weight="700" fill="#fff" ${F}>ДЕКАБРЬ</text>
    ${Array.from({ length: 31 }, (_, i) => { const d = i + 1, c = i % 7, r = Math.floor(i / 7), x = 416 + c * 19, y = 260 + r * 17;
      return `<text x="${x}" y="${y}" text-anchor="middle" font-size="6" fill="#2a2a33" ${F}>${d}</text>`; }).join("")}
    <rect x="${416 + 5 * 19 - 8}" y="${260 + 2 * 17 - 9}" width="${2 * 19 + 16}" height="12" rx="6" fill="none" stroke="#e5484d" stroke-width="1.2"/>
    <rect x="${416 - 8}" y="${260 + 3 * 17 - 9}" width="${6 * 19 + 16}" height="12" rx="6" fill="none" stroke="#e5484d" stroke-width="1.2"/>
    <text x="536" y="346" text-anchor="middle" font-size="6" font-weight="700" fill="#e5484d" ${F}>дача!</text></g>
  <circle cx="72" cy="80" r="34" fill="#f4f6fb"/><circle cx="72" cy="80" r="26" fill="#6b4a32"/>
  <rect x="210" y="40" width="90" height="8" rx="4" fill="#5b4cf0" transform="rotate(20 255 44)"/>
  <rect x="200" y="320" width="120" height="7" rx="3" fill="#e0941a" transform="rotate(-8 260 323)"/>
</svg>`;

  /* ---------- Уровень 5. Новые кроссовки ---------- */
  const shoes = () => `<svg class="scene" viewBox="0 0 600 380" role="img" aria-label="Фото из поста: коробка с кроссовками в прихожей">
  <rect width="600" height="380" fill="#b98e63"/>
  ${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 66} 0 L${i * 66 - 40} 380" stroke="#a87d53" stroke-width="3"/>`).join("")}
  <rect x="420" y="0" width="180" height="200" fill="#6d4c35"/>
  <rect x="430" y="0" width="160" height="196" fill="#7c573d"/>
  <circle cx="452" cy="110" r="6" fill="#d4b36a"/>
  <g data-t="door" class="hs">${hit(490, 20, 80, 60)}
    <rect x="514" y="36" width="34" height="22" rx="3" fill="#d4b36a"/>
    <text x="531" y="52" text-anchor="middle" font-size="12" font-weight="700" fill="#3b2a12" ${F}>58</text></g>
  <circle cx="531" cy="80" r="3" fill="#2a2a33"/>
  <rect x="380" y="226" width="200" height="120" rx="8" fill="#545a66"/>
  <path d="M380 260 l200 0" stroke="#4a4f5a" stroke-width="2"/><path d="M380 290 l200 0" stroke="#4a4f5a" stroke-width="2"/>
  <g data-t="key" class="hs">${hit(520, 222, 64, 58)}
    <path d="M528 226 L580 226 L580 276 Q566 248 532 232Z" fill="#30343d"/>
    <path d="M548 246 h10 a4 4 0 1 1 0 8 h-10 v-2 h-3 v-2 h3z" fill="#c9a34a"/>
    <path d="M538 226 L580 226 L580 262 Q570 244 546 236Z" fill="#62697a"/></g>
  <g transform="rotate(-6 230 250)">
    <rect x="120" y="170" width="220" height="150" rx="4" fill="#c9a06a"/>
    <path d="M120 170 L170 140 L390 140 L340 170Z" fill="#dab383"/><path d="M340 170 L390 140 L390 290 L340 320Z" fill="#b48a57"/>
    <rect x="214" y="170" width="30" height="150" fill="#a8844f" opacity=".5"/>
    <g data-t="label" class="hs">${hit(130, 190, 100, 90)}
      <rect x="140" y="204" width="74" height="54" fill="#fff"/>
      <text x="144" y="213" font-size="4.8" font-weight="700" fill="#1e1e26" ${F}>ПОЛУЧАТЕЛЬ</text>
      <text x="144" y="221" font-size="4.2" fill="#1e1e26" ${F}>Ковалёв Тимофей</text>
      <text x="144" y="228" font-size="4.2" fill="#1e1e26" ${F}>ул. Северная, 14–58</text>
      <text x="144" y="235" font-size="4.2" fill="#1e1e26" ${F}>+7 914 ••• 21 03</text>
      ${Array.from({ length: 22 }, (_, i) => `<rect x="${144 + i * 3}" y="240" width="${i % 3 ? 1.2 : 2}" height="12" fill="#1e1e26"/>`).join("")}</g></g>
  <path d="M230 330 C228 300 268 296 300 306 L358 316 C374 320 376 340 360 344 L240 346 C232 346 230 338 230 330Z" fill="#f4f6fb"/>
  <path d="M232 338 L362 340" stroke="#5b4cf0" stroke-width="6"/><path d="M262 304 l6 14 M276 302 l6 14 M290 304 l6 14" stroke="#2a2a33" stroke-width="2"/>
  <g data-t="bag" class="hs">${hit(10, 120, 110, 150)}
    <path d="M20 250 C16 170 40 140 66 140 C92 140 112 170 108 250Z" fill="#2a2a33"/>
    <rect x="34" y="190" width="60" height="40" rx="6" fill="#3a3a44"/>
    <path d="M100 172 q14 4 12 20" fill="none" stroke="#9097a6" stroke-width="1.5"/>
    <rect x="98" y="190" width="24" height="14" rx="2" fill="#fff" transform="rotate(10 110 197)"/>
    <text x="110" y="196" text-anchor="middle" font-size="3.8" font-weight="700" fill="#1e1e26" transform="rotate(10 110 197)" ${F}>Ковалёв Т.</text>
    <text x="110" y="201.5" text-anchor="middle" font-size="3.6" fill="#1e1e26" transform="rotate(10 110 197)" ${F}>8 «А», шк. 4</text></g>
</svg>`;

  window.DF_PHOTO_LEVELS = [
    null, // уровень 1 рисует script.js
    { id: 2, title: "Утро у окна", diff: "Внимательный", author: "liza.art", meta: "сегодня в 7:16", svg: win,
      caption: `Опять в школу 😴 Хоть вид красивый`,
      traces: [
        { id: "tower", title: "Приметный ориентир", why: "Сопку с телевышкой видно только из части города. По ней и ракурсу легко понять район." },
        { id: "stop", title: "Остановка", why: "На крошечной табличке написано «Школьная». Остановок с таким названием в городе немного." },
        { id: "shop", title: "Вывеска с адресом", why: "На вывеске магазина напротив адрес: «Лесная, 12». Значит, окно смотрит на эту улицу." },
        { id: "doc", title: "Справка на подоконнике", why: "В кадр попала справка: фамилия, класс и номер школы." },
        { id: "clock", title: "Время выхода", why: "Часы показывают 07:15, а в подписи «опять в школу». Видно, когда ты выходишь из дома." }
      ] },
    { id: 3, title: "Селфи в лифте", diff: "Сыщик", author: "dima_k", meta: "вчера в 21:40", svg: lift,
      caption: `Новый образ 😎 <span class="hs-t" data-t="alone">#вечер #дома_один</span>`,
      traces: [
        { id: "floor", title: "Этаж", why: "Сбоку в кадре панель лифта: горит кнопка 9. Теперь известен этаж." },
        { id: "notice", title: "Объявление", why: "Листок на стене лифта: улица, дом и подъезд." },
        { id: "badge", title: "Значок на куртке", why: "Маленький значок «Л3» выдаёт, в каком лицее ты учишься." },
        { id: "keys", title: "Бирка на ключах", why: "На брелоке номер квартиры. Вместе с объявлением это полный адрес." },
        { id: "alone", title: "Хештег", why: "«#дома_один» сообщает всем, что взрослых сейчас нет дома." }
      ] },
    { id: 4, title: "Делаю уроки", diff: "Детектив", author: "anya.iv", meta: "только что", svg: desk,
      caption: `Алгебра, спаси 🙃`,
      traces: [
        { id: "note", title: "Стикер с паролем", why: "На стикере пароль от Wi‑Fi: кличка кота и год. Похожий пароль, скорее всего, стоит и в соцсетях." },
        { id: "screen", title: "Логин на экране", why: "На ноутбуке открыт вход во ВКонтакте с почтой. Осталось угадать пароль, а подсказку дал стикер." },
        { id: "notebook", title: "Подпись на тетради", why: "Имя, фамилия и класс: по ним находят остальные аккаунты." },
        { id: "card", title: "Банковская карта", why: "Видны номер и имя на карте. С такими данными мошенники звонят «из банка» и выглядят убедительно." },
        { id: "calendar", title: "Отъезд на дачу", why: "В календаре обведены дни с 20 по 27 и подписано «дача!». Квартира в эти дни будет пустой." }
      ] },
    { id: 5, title: "Новые кроссовки", diff: "Эксперт", author: "tim.run", meta: "только что", svg: shoes,
      caption: `Наконец привезли!! 👟 <span class="hs-t" data-t="alone">Весь день один дома ждал курьера</span>`,
      traces: [
        { id: "label", title: "Наклейка доставки", why: "На коробке имя, адрес и часть телефона. Наклейку надо срывать до того, как фотографировать." },
        { id: "door", title: "Номер квартиры", why: "Цифры на двери совпадают с адресом на коробке: адрес подтверждён." },
        { id: "key", title: "Ключ под ковриком", why: "Уголок коврика отогнут, под ним ключ. Теперь все знают, как попасть в квартиру." },
        { id: "bag", title: "Бирка на рюкзаке", why: "Фамилия, класс и номер школы на бирке рюкзака." },
        { id: "alone", title: "Один дома", why: "Подпись сообщает, что весь день дома никого, кроме тебя, не было." }
      ] }
  ];
})();
