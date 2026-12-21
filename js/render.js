WB.Render = (function () {
  var EYE_OFF_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.5 10 7-1.2 2-3.2 4.6-6.2 6a9 9 0 0 1-3.8.8M6.6 6.9C4.2 8.5 2.7 10.6 2 12c1.5 2.5 5 7 10 7 1.5 0 2.9-.4 4.1-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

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
      beenInputs = '<div class="been-inputs">' +
        '<input class="inp" id="mDate" type="date" value="' + WB.esc(mark.visitedDate || "") + '" aria-label="Дата посещения">' +
        '<input class="inp" id="mNote" type="text" maxlength="500" placeholder="Короткая заметка о поездке…" value="' + WB.esc(mark.note || "") + '" aria-label="Заметка о поездке">' +
        "</div>";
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
      thumbs += '<div class="m-credits">Фото: ' + photos.map(function (ph) {
        return ph.page ? '<a href="' + WB.esc(ph.page) + '" target="_blank" rel="noopener">' + WB.esc(ph.by) + " · " + WB.esc(ph.lic) + "</a>" : WB.esc(ph.by) + " · " + WB.esc(ph.lic);
      }).join(" · ") + "</div>";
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

  return { tileHTML: tileHTML, renderTiles: renderTiles, detailHTML: detailHTML, routeURL: routeURL, buildChips: buildChips, buildLegend: buildLegend, sundayBadge: sundayBadge };
})();
