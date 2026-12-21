WB.Render = (function () {
  var EYE_OFF_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.5 10 7-1.2 2-3.2 4.6-6.2 6a9 9 0 0 1-3.8.8M6.6 6.9C4.2 8.5 2.7 10.6 2 12c1.5 2.5 5 7 10 7 1.5 0 2.9-.4 4.1-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  var CAL_SVG = '<svg class="cal-ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
  var CHEV_SVG = '<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  function sunClass(place) {
    if (place.sunday === "open") return "sun-open";
    if (place.sunday === "self_only") return "sun-self";
    if (place.sunday === "closed") return "sun-closed";
    return "sun-self";
  }

  function sundayBadge(place) {
    var s = WB.SUNDAY[place.sunday] || WB.SUNDAY.unknown;
    return '<span class="sun-pill ' + sunClass(place) + '">' + WB.esc(s.badge) + "</span>";
  }

  function tileHTML(place, mark, isHero) {
    var catKey = (place.categories && place.categories[0]) || "zakaznik";
    var cat = WB.CATEGORIES[catKey] || WB.CATEGORIES.zakaznik;
    var desc = place.blocks && place.blocks.what && place.blocks.what[0] ? place.blocks.what[0] : "";
    var subtitle = place.subtitle || "";
    if (place.district && subtitle.indexOf(place.district) === -1) subtitle += (subtitle ? " · " : "") + place.district;
    var dist = place.distanceMinskKm != null ? '<span class="glass-dist">' + place.distanceMinskKm + " км</span>" : "";
    var hideBtn = mark.hidden
      ? '<button type="button" class="q-btn" data-action="unhide" data-id="' + place.id + '" aria-label="Вернуть место в каталог" title="Вернуть в каталог">↩</button>'
      : '<button type="button" class="q-btn" data-action="hide" data-id="' + place.id + '" aria-label="Не показывать это место" title="Не показывать">' + EYE_OFF_SVG + "</button>";

    var hasPhoto = !!place.tilePhoto;
    var tileMedia = hasPhoto
      ? '<img class="tile-photo" src="' + WB.esc(place.tilePhoto) + '" alt="" loading="lazy"><div class="tile-symbol">' + WB.artSymbolSVG(catKey) + "</div>"
      : WB.artSVG(catKey);

    return '<article class="tile' + (isHero ? " hero" : "") + '" style="--cat:' + cat.color + '" data-tile-id="' + place.id + '" data-action="open" data-id="' + place.id + '">' +
      '<div class="tile-art' + (hasPhoto ? " has-photo" : "") + '">' + tileMedia +
      '<div class="art-top"><span class="glass-tag"><span class="tdot" style="background:' + cat.color + '"></span>' + WB.esc(cat.short) + "</span>" + dist + "</div>" +
      '<div class="art-bottom"><h3 class="tile-title">' + WB.esc(place.title) + "</h3></div></div>" +
      '<div class="tile-body">' +
      '<div class="tile-sub">' + WB.esc(subtitle) + "</div>" +
      '<p class="tile-desc">' + WB.esc(desc) + "</p>" +
      '<div class="tile-foot"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' + sundayBadge(place) + (place.demo ? '<span class="demo-pill">Пример</span>' : "") + (mark.hidden ? '<span class="hidden-pill">Скрыто</span>' : "") + "</div>" +
      '<div class="quick-st">' +
      '<button type="button" class="q-btn' + (mark.status === "want" ? " want-on" : "") + '" data-action="want" data-id="' + place.id + '" aria-pressed="' + (mark.status === "want") + '" aria-label="Хочу поехать" title="Хочу поехать">★</button>' +
      '<button type="button" class="q-btn' + (mark.status === "visited" ? " been-on" : "") + '" data-action="been" data-id="' + place.id + '" aria-pressed="' + (mark.status === "visited") + '" aria-label="Уже был" title="Уже был">✓</button>' +
      hideBtn +
      "</div></div></div></article>";
  }

  function renderTiles(container, visible, hero, state, store) {
    if (!visible.length) { container.innerHTML = ""; return; }
    var html = "";
    var heroId = hero ? hero.id : null;
    if (hero && state.viewMode !== "compact") {
      html += tileHTML(hero, store.get(hero.id), true);
      html += '<button type="button" class="btn shuffle-btn" data-action="shuffle">↻ Ещё вариант</button>';
    }
    visible.forEach(function (place) {
      if (hero && place.id === heroId && state.viewMode !== "compact") return;
      html += tileHTML(place, store.get(place.id), false);
    });
    container.innerHTML = html;
    container.querySelectorAll(".tile").forEach(function (tile) {
      tile.addEventListener("mousemove", function (ev) {
        var r = tile.getBoundingClientRect();
        tile.style.setProperty("--mx", ((ev.clientX - r.left) / r.width * 100) + "%");
        tile.style.setProperty("--my", ((ev.clientY - r.top) / r.height * 100) + "%");
      });
    });
  }

  function cellHTML(title, items, warn) {
    if (!items || !items.length) return "";
    return '<div class="m-cell' + (warn ? " warn" : "") + '"><h5>' + WB.esc(title) + "</h5><p>" +
      items.map(function (it) { return WB.esc(it); }).join("<br>") + "</p></div>";
  }

  function routeURL(place) {
    var lat = place.coords[0], lng = place.coords[1];
    return "https://yandex.by/maps/?rtext=~" + encodeURIComponent(lat + "," + lng) + "&rtt=auto";
  }

  function calPad(n) { return (n < 10 ? "0" : "") + n; }
  function calISO(y, m, d) { return y + "-" + calPad(m) + "-" + calPad(d); }
  function calParse(iso) {
    if (!iso) return null;
    var p = String(iso).split("-");
    if (p.length !== 3) return null;
    var y = +p[0], m = +p[1], d = +p[2];
    if (!y || !m || !d) return null;
    return { y: y, m: m, d: d };
  }
  var MONTHS_NOM = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
  var MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  function calMonthTitle(y, m) {
    return MONTHS_NOM[m - 1] + " " + y;
  }
  function formatTriggerDate(iso) {
    var p = calParse(iso);
    if (!p) return "";
    var wd = new Date(p.y, p.m - 1, p.d).toLocaleDateString("ru-RU", { weekday: "short" }).replace(".", "");
    return p.d + " " + MONTHS_GEN[p.m - 1] + " " + p.y + " · " + wd;
  }
  function calendarGridHTML(y, m, selectedISO) {
    var first = new Date(y, m - 1, 1);
    var offset = (first.getDay() + 6) % 7;
    var daysIn = new Date(y, m, 0).getDate();
    var prevDays = new Date(y, m - 1, 0).getDate();
    var now = new Date();
    var todayISO = calISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
    var html = "";
    for (var i = 0; i < 42; i++) {
      var dayNum, dy = y, dm = m, cls = "";
      if (i < offset) { dayNum = prevDays - offset + 1 + i; dm = m - 1; if (dm < 1) { dm = 12; dy = y - 1; } cls += " is-out"; }
      else if (i >= offset + daysIn) { dayNum = i - offset - daysIn + 1; dm = m + 1; if (dm > 12) { dm = 1; dy = y + 1; } cls += " is-out"; }
      else dayNum = i - offset + 1;
      var iso = calISO(dy, dm, dayNum);
      var dow = new Date(dy, dm - 1, dayNum).getDay();
      if (dow === 0 || dow === 6) cls += " is-weekend";
      if (iso === todayISO) cls += " is-today";
      if (iso === selectedISO) cls += " is-selected";
      html += '<button type="button" class="cal-day' + cls + '" style="--i:' + i + '" data-action="cal-day" data-date="' + iso + '" aria-label="' + iso + '">' + dayNum + "</button>";
    }
    return html;
  }

  function detailHTML(place, mark) {
    var catKey = (place.categories && place.categories[0]) || "zakaznik";
    var cat = WB.CATEGORIES[catKey] || WB.CATEGORIES.zakaznik;
    var b = place.blocks || {};
    var lastMile = "—";
    var howText = (b.how || []).join(" ");
    if (/грунтовк/i.test(howText)) lastMile = "грунтовка";
    else if (/асфальт/i.test(howText)) lastMile = "асфальт";
    var tagsRow = (place.categories || []).map(function (k) {
      var t = WB.CATEGORIES[k] || cat;
      return '<span class="glass-tag" style="--cat:' + t.color + '"><span class="tdot" style="background:' + t.color + '"></span>' + WB.esc(t.short) + "</span>";
    }).join("") + (place.features || []).map(function (k) {
      var f = WB.FEATURES[k];
      return f ? '<span class="glass-tag"># ' + WB.esc(f.label) + "</span>" : "";
    }).join("");

    var beenInputs = "";
    if (mark.status === "visited") {
      var hasVisitedData = !!(mark.visitedDate || mark.note);
      var selISO = mark.visitedDate || "";
      var selParts = calParse(selISO);
      var nowD = new Date();
      var viewY = selParts ? selParts.y : nowD.getFullYear();
      var viewM = selParts ? selParts.m : nowD.getMonth() + 1;
      var calHead = '<div class="cal-head"><button type="button" class="cal-nav" data-action="cal-prev" aria-label="Предыдущий месяц">‹</button><div class="cal-title">' + calMonthTitle(viewY, viewM) + '</div><button type="button" class="cal-nav" data-action="cal-next" aria-label="Следующий месяц">›</button></div>';
      var calWeek = '<div class="cal-week">' + ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map(function (w) { return "<span>" + w + "</span>"; }).join("") + "</div>";
      var picker = '<div class="date-picker" data-view="' + viewY + "-" + viewM + '">' +
        '<input type="date" id="mDate" class="date-hidden" value="' + WB.esc(selISO) + '" aria-label="Дата посещения">' +
        '<button type="button" class="date-trigger" data-action="toggle-calendar" aria-haspopup="true" aria-expanded="false">' + CAL_SVG +
        '<span class="date-trigger-val' + (selISO ? "" : " is-empty") + '">' + (selISO ? WB.esc(formatTriggerDate(selISO)) : "Выбрать дату") + "</span>" + CHEV_SVG + "</button>" +
        '<div class="cal-pop" hidden>' + calHead + calWeek +
        '<div class="cal-grid">' + calendarGridHTML(viewY, viewM, selISO) + "</div>" +
        '<div class="cal-foot"><button type="button" class="cal-foot-btn" data-action="cal-today">Сегодня</button>' +
        (selISO ? '<button type="button" class="cal-foot-btn" data-action="cal-clear">Сбросить</button>' : "") +
        "</div></div></div>";
      beenInputs = '<div class="been-wrap"><button type="button" class="link-quiet" data-action="toggle-visited-fields">' + (hasVisitedData ? "Дата и заметка" : "＋ Дата и заметка") + '</button><div class="been-inputs"' + (hasVisitedData ? "" : " hidden") + '>' +
        picker +
        '<input class="inp" id="mNote" type="text" maxlength="500" placeholder="Короткая заметка о поездке…" value="' + WB.esc(mark.note || "") + '" aria-label="Заметка о поездке">' +
        "</div></div>";
    }

    var sources = (place.sources || []).map(function (s) {
      return '<a href="' + WB.esc(s.url) + '" target="_blank" rel="noopener">' + WB.esc(s.title || s.url) + "</a>";
    }).join(" · ");

    var sunLabel = place.sunday === "open" ? "Можно" : place.sunday === "self_only" ? "Без персонала" : place.sunday === "closed" ? "Закрыто" : "Не уточнено";

    var hideControl = mark.hidden
      ? '<button type="button" class="link-quiet is-return" data-action="unhide" data-id="' + place.id + '">↩ Вернуть в каталог</button>'
      : '<button type="button" class="link-quiet" data-action="hide" data-id="' + place.id + '" aria-label="Не показывать это место" title="Убрать место из каталога, не удаляя отметки">' + EYE_OFF_SVG + "<span>Не показывать</span></button>";

    var photos = place.photos || [];
    var heroImg = photos.length ? '<img class="m-hero-img" src="' + WB.esc(photos[0].src) + '" alt="">' : WB.artSVG(catKey);
    var thumbs = "";
    if (photos.length) {
      thumbs = '<div class="m-thumbs">' + photos.map(function (ph, i) {
        return '<button type="button" class="' + (i === 0 ? "on" : "") + '" data-action="photo-thumb" data-src="' + WB.esc(ph.src) + '" aria-label="Фото ' + (i + 1) + '"><img src="' + WB.esc(ph.src) + '" alt="" loading="lazy"></button>';
      }).join("") + "</div>";
    }

    return '<div class="m-hero' + (photos.length ? " has-photo" : "") + '" style="--cat:' + cat.color + '">' + heroImg +
      '<div class="m-hero-top"><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<span class="glass-tag"><span class="tdot" style="background:' + cat.color + '"></span>' + WB.esc(cat.short) + "</span>" +
      (place.demo ? '<span class="glass-tag" style="color:var(--text-2)">Пример для макета</span>' : "") +
      '</div><button type="button" class="m-close" data-action="close" aria-label="Закрыть">×</button></div>' +
      '<div class="m-hero-bottom"><h2 class="m-title" id="detailTitle">' + WB.esc(place.title) + (place.subtitle ? " — " + WB.esc(place.subtitle) : "") + '</h2><div class="m-tags">' + tagsRow + "</div></div></div>" +
      '<div class="m-content">' + thumbs +
      '<div class="kpi-row">' +
      '<div class="kpi"><div class="kpi-k">От Минска</div><div class="kpi-v">' + (place.distanceMinskKm != null ? place.distanceMinskKm + " км" : "—") + '</div></div>' +
      '<div class="kpi"><div class="kpi-k">В дороге</div><div class="kpi-v">' + WB.formatDrive(place.driveMinskMin) + '</div></div>' +
      '<div class="kpi"><div class="kpi-k">Финиш</div><div class="kpi-v" style="font-size:12px">' + WB.esc(lastMile) + '</div></div>' +
      '<div class="kpi"><div class="kpi-k">Воскресенье</div><div class="kpi-v" style="font-size:12px">' + WB.esc(sunLabel) + "</div></div>" +
      "</div>" +
      '<div class="m-cell m-personal"><div class="m-cell-head"><h5>Мой статус · хранится в localStorage</h5>' + hideControl + '</div><div class="status-seg">' +
      '<button type="button" class="st-btn' + (mark.status === "none" ? " on-none" : "") + '" data-action="set-status" data-status="none" data-id="' + place.id + '">Нет отметки</button>' +
      '<button type="button" class="st-btn' + (mark.status === "want" ? " on-want" : "") + '" data-action="set-status" data-status="want" data-id="' + place.id + '">★ Хочу поехать</button>' +
      '<button type="button" class="st-btn' + (mark.status === "visited" ? " on-been" : "") + '" data-action="set-status" data-status="visited" data-id="' + place.id + '">✓ Уже был</button>' +
      "</div>" + beenInputs + "</div>" +
      '<div class="m-two">' +
      cellHTML("Что смотреть", b.what) +
      '<div class="m-cell"><h5>Как добраться</h5><p style="margin-bottom:12px">' + WB.esc((b.how || []).join(" ")) + '</p><div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<a class="btn btn-aurora route-link" href="' + WB.esc(routeURL(place)) + '" target="_blank" rel="noopener">Маршрут в Яндекс.Картах ↗</a>' +
      '<button type="button" class="btn" data-action="copy" data-id="' + place.id + '">Скопировать точку</button>' +
      "</div></div></div>" +
      '<div class="m-two">' +
      cellHTML("Цена и режим", b.price) +
      '<div class="m-cell"><h5>Когда ехать</h5><p style="margin-bottom:8px">' + sundayBadge(place) + '</p><p>' + WB.esc((b.when || []).join(" ")) + "</p></div>" +
      "</div>" +
      cellHTML("Важно", b.important, true) +
      '<div class="m-foot"><div>Проверено: <span>' + WB.esc(WB.formatDateRu(place.verifiedAt)) + "</span>" + (sources ? " · " + sources : "") + "</div><div>" + WB.esc(WB.REGIONS[place.region] || place.region) + (place.district ? " · " + WB.esc(place.district) : "") + "</div></div>" +
      "</div>";
  }

  function chipHTML(kind, value, label, color, active, isMod) {
    var style = color ? ' style="--c:' + color + '"' : "";
    return '<button type="button" class="t-chip' + (isMod ? " mod" : "") + (active ? " active" : "") + '" data-chip-kind="' + kind + '" data-chip-value="' + WB.esc(value) + '" aria-pressed="' + !!active + '"' + style + ">" +
      (color ? '<span class="dot" style="background:' + color + '"></span>' : "") + WB.esc(label) + "</button>";
  }

  function buildChips(state) {
    var regionBox = document.getElementById("regionChips");
    if (regionBox) regionBox.innerHTML = Object.keys(WB.REGIONS).map(function (k) {
      return chipHTML("region", k, WB.REGIONS[k], null, state.regions.indexOf(k) >= 0, false);
    }).join("");

    var catBox = document.getElementById("categoryChips");
    if (catBox) catBox.innerHTML = Object.keys(WB.CATEGORIES).map(function (k) {
      var c = WB.CATEGORIES[k];
      return chipHTML("category", k, c.short, c.color, state.categories.indexOf(k) >= 0, false);
    }).join("");

    var featBox = document.getElementById("featureChips");
    if (featBox) featBox.innerHTML = Object.keys(WB.FEATURES).map(function (k) {
      var f = WB.FEATURES[k];
      return chipHTML("feature", k, f.label, null, state.features.indexOf(k) >= 0, true);
    }).join("");
  }

  function buildLegend() {
    var box = document.getElementById("mapLegend");
    if (!box) return;
    box.innerHTML = Object.keys(WB.CATEGORIES).map(function (k) {
      var c = WB.CATEGORIES[k];
      return '<span class="leg"><i style="background:' + c.color + '"></i>' + WB.esc(c.short) + "</span>";
    }).join("");
  }

  return { tileHTML: tileHTML, renderTiles: renderTiles, detailHTML: detailHTML, routeURL: routeURL, buildChips: buildChips, buildLegend: buildLegend, sundayBadge: sundayBadge, calendarGridHTML: calendarGridHTML, calMonthTitle: calMonthTitle, formatTriggerDate: formatTriggerDate };
})();
