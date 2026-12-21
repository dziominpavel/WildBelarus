WB.MapView = (function () {
  var map = null;
  var markersLayer = null;
  var ringLayer = null;
  var markersById = {};
  var onSelect = function () {};
  var onHover = function () {};
  var RING_MUTED = { weight: 1.35, opacity: 0.42, fillOpacity: 0.018 };
  var RING_SELECTED = { weight: 1.8, opacity: 0.62, fillOpacity: 0.042 };
  var cityGroups = {};
  var roadLabelGroup = null;
  var zoomReadoutEl = null;
  var lastFitPlaces = [];
  var currentPlaces = [];
  var CITY_MIN_ZOOM = { 0: 5.75, 1: 7.25, 2: 8.25 };
  var ROAD_LABEL_MIN_ZOOM = 6.25;
  var PLACE_LABEL_MIN_ZOOM = 7.25;
  var PLACE_LABELS_FREE_MAX = 4;

  function regionStyle() {
    return { pane: "wbBase", interactive: false, color: "#9fbfd4", weight: 1, opacity: 0.2, dashArray: "2 6", fillColor: "#142b38", fillOpacity: 0.5 };
  }
  function countryFillStyle() {
    return { pane: "wbBase", interactive: false, stroke: false, fillColor: "#0c1922", fillOpacity: 0.94 };
  }
  function countryOutlineStyle() {
    return { pane: "wbBase", interactive: false, fill: false, color: "#2dd4a8", weight: 1.5, opacity: 0.5 };
  }
  function roadStyle(feature) {
    var motorway = feature.properties && feature.properties.cls === "motorway";
    return { pane: "wbBase", interactive: false, color: "#8db4cc", weight: motorway ? 1.4 : 1, opacity: motorway ? 0.34 : 0.22 };
  }

  function updateZoomLayers() {
    if (!map) return;
    var z = map.getZoom();
    Object.keys(cityGroups).forEach(function (tier) {
      var g = cityGroups[tier];
      var show = z >= CITY_MIN_ZOOM[tier];
      if (show && !map.hasLayer(g)) g.addTo(map);
      if (!show && map.hasLayer(g)) map.removeLayer(g);
    });
    if (roadLabelGroup) {
      var showLabels = z >= ROAD_LABEL_MIN_ZOOM;
      if (showLabels && !map.hasLayer(roadLabelGroup)) roadLabelGroup.addTo(map);
      if (!showLabels && map.hasLayer(roadLabelGroup)) map.removeLayer(roadLabelGroup);
    }
    syncPlaceLabels();
    updateZoomReadout();
  }

  function bindPinTooltip(marker, place, permanent) {
    marker.unbindTooltip();
    marker.bindTooltip(WB.esc(place.title), { direction: "bottom", offset: [0, 12], permanent: permanent, className: "wb-pin-label" });
  }

  // Подписи всех точек постоянные только при небольшом числе мест или на близком плане;
  // на обзорном масштабе 10+ подписей перекрывают друг друга — остаётся наведение.
  function syncPlaceLabels() {
    if (!map || !currentPlaces.length) return;
    var permanent = currentPlaces.length <= PLACE_LABELS_FREE_MAX || map.getZoom() >= PLACE_LABEL_MIN_ZOOM;
    currentPlaces.forEach(function (place) {
      var marker = markersById[place.id];
      if (!marker) return;
      var hasPersistent = marker._wbPersistent;
      if (hasPersistent === undefined || hasPersistent !== permanent) {
        marker._wbPersistent = permanent;
        bindPinTooltip(marker, place, permanent);
      }
    });
  }

  function calcMinZoom() {
    if (!map) return 5;
    var w = window.innerWidth, h = window.innerHeight;
    var availW = w - 30, availH = h - 126;
    try {
      var panel = document.getElementById("panel");
      var shell = document.getElementById("appShell");
      if (w > 900 && panel && !(shell && shell.classList.contains("map-only"))) {
        availW = w - Math.round(panel.getBoundingClientRect().right) - 48;
        availH = h - 152;
      }
    } catch (e) {}
    availW = Math.max(240, availW);
    availH = Math.max(200, availH);
    var b = L.latLngBounds([[51.25, 23.15], [56.19, 32.78]]);
    for (var z = 8; z >= 4; z -= 0.25) {
      var nw = map.project(b.getNorthWest(), z), se = map.project(b.getSouthEast(), z);
      if ((se.x - nw.x) <= availW && (se.y - nw.y) <= availH) return z;
    }
    return 4.5;
  }

  function updateZoomReadout() {
    if (!map || !zoomReadoutEl) return;
    var scale = Math.pow(2, map.getZoom() - map.getMinZoom());
    var text = scale >= 3.9 ? "×" + Math.round(scale) : "×" + (Math.round(scale * 10) / 10).toFixed(1).replace(/\.0$/, "");
    zoomReadoutEl.textContent = text;
    zoomReadoutEl.title = "Масштаб относительно обзора всей страны";
  }

  function onMapResize() {
    if (!map) return;
    var mz = calcMinZoom();
    if (mz !== map.getMinZoom()) map.setMinZoom(mz);
    updateZoomReadout();
  }

  function drawBase(geo) {
    if (!map || !geo || !geo.features) return;
    var countries = geo.features.filter(function (f) { return f.properties && f.properties.kind === "country"; });
    var regions = geo.features.filter(function (f) { return f.properties && f.properties.kind === "region"; });
    var roads = geo.features.filter(function (f) { return f.properties && f.properties.kind === "road"; });
    var countryFc = { type: "FeatureCollection", features: countries };
    var regionFc = { type: "FeatureCollection", features: regions };
    var roadFc = { type: "FeatureCollection", features: roads };

    L.geoJSON(countryFc, { style: countryFillStyle }).addTo(map);
    L.geoJSON(regionFc, { style: regionStyle }).addTo(map);
    L.geoJSON(roadFc, { style: roadStyle }).addTo(map);
    L.geoJSON(countryFc, { style: countryOutlineStyle }).addTo(map);

    regions.forEach(function (f) {
      var lbl = f.properties.label;
      if (!lbl || !lbl.length) return;
      L.marker(lbl, {
        pane: "wbLabels",
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: "wb-region-label", html: "<span>" + WB.esc(f.properties.name) + "</span>", iconSize: [0, 0], iconAnchor: [0, 0] })
      }).addTo(map);
    });

    roadLabelGroup = L.layerGroup();
    geo.features.forEach(function (f) {
      var p = f.properties || {};
      if (p.kind !== "road-label") return;
      var c = f.geometry.coordinates;
      L.marker([c[1], c[0]], {
        pane: "wbLabels",
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: "wb-road-label", html: "<span>" + WB.esc(p.text) + "</span>", iconSize: [0, 0], iconAnchor: [0, 0] })
      }).addTo(roadLabelGroup);
    });

    cityGroups = {};
    geo.features.forEach(function (f) {
      var p = f.properties || {};
      if (p.kind !== "city") return;
      var tier = Math.max(0, Math.min(2, p.tier || 0));
      if (!cityGroups[tier]) cityGroups[tier] = L.layerGroup();
      var c = f.geometry.coordinates;
      L.marker([c[1], c[0]], {
        pane: "wbLabels",
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: "wb-city t" + tier, html: '<span class="wb-city-dot"></span><span class="wb-city-name">' + WB.esc(p.name) + "</span>", iconSize: [0, 0], iconAnchor: [0, 0] })
      }).addTo(cityGroups[tier]);
    });

    updateZoomLayers();
  }

  function loadBase() {
    if (!map || typeof fetch !== "function") return;
    fetch("data/belarus.geo.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (geo) {
      if (geo) drawBase(geo);
    }).catch(function () {});
  }

  function pinIcon(place, mark) {
    var cat = WB.categoryOf(place);
    var statusBadge = "";
    if (mark && mark.status === "want") statusBadge = '<span class="wb-pin-status want">★</span>';
    if (mark && mark.status === "visited") statusBadge = '<span class="wb-pin-status been">✓</span>';
    return L.divIcon({
      className: "wb-pin",
      html: '<div class="wb-pin-inner" style="--pin:' + cat.color + '"><span></span></div>' + statusBadge,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
      popupAnchor: [0, -10]
    });
  }

  function init() {
    if (typeof L === "undefined") return false;
    map = L.map("map", {
      zoomControl: false,
      attributionControl: false,
      minZoom: 5,
      maxZoom: 12,
      zoomSnap: 0.25,
      zoomDelta: 0.5
    }).setView([53.55, 28.4], 7);
    var zoomControl = L.control.zoom({ position: "topright" });
    zoomControl.addTo(map);
    var zoomContainer = zoomControl.getContainer();
    var homeBtn = L.DomUtil.create("a", "wb-home-btn", zoomContainer);
    homeBtn.href = "#";
    homeBtn.setAttribute("role", "button");
    homeBtn.setAttribute("aria-label", "Центрировать карту");
    homeBtn.title = "Центрировать карту";
    homeBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22"/></svg>';
    L.DomEvent.on(homeBtn, "click", function (ev) {
      L.DomEvent.preventDefault(ev);
      L.DomEvent.stopPropagation(ev);
      centerHome();
    });
    zoomReadoutEl = L.DomUtil.create("div", "wb-zoom-readout", zoomContainer);
    map.setMinZoom(calcMinZoom());
    updateZoomReadout();
    window.addEventListener("resize", onMapResize);

    L.control.attribution({ position: "bottomright", prefix: '<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>' }).addTo(map);
    map.attributionControl.addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors · Границы: <a href="https://www.geoboundaries.org/" target="_blank" rel="noopener">geoBoundaries</a> (CC BY 3.0)');
    // Версия приложения: единственный источник — файл «version» в корне
    // (его же копирует в слепок tools/export_web.py); вторая копия не держится.
    fetch("version", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error("version: HTTP " + r.status); return r.text(); })
      .then(function (text) {
        var version = text.trim();
        var box = map.attributionControl.getContainer();
        if (version && box) box.appendChild(document.createTextNode(" · WildBelarus v" + version));
      })
      .catch(function () { /* файл версии недоступен — атрибуция остаётся без номера */ });

    if (!map.getPane("wbBase")) {
      map.createPane("wbBase").style.zIndex = "340";
    }
    if (!map.getPane("wbLabels")) {
      var labelPane = map.createPane("wbLabels");
      labelPane.style.zIndex = "460";
      labelPane.style.pointerEvents = "none";
    }
    if (!map.getPane("wbGradient")) {
      map.createPane("wbGradient");
      map.getPane("wbGradient").style.zIndex = "450";
      map.getPane("wbGradient").style.pointerEvents = "none";
    }
    var gradientEl = L.DomUtil.create("div", "map-gradient", map.getPane("wbGradient"));
    gradientEl.setAttribute("aria-hidden", "true");

    markersLayer = L.layerGroup().addTo(map);
    ringLayer = L.layerGroup().addTo(map);
    map.on("zoomend", updateZoomLayers);
    loadBase();
    return true;
  }

  function setRing(kind) {
    if (!map || !ringLayer) return;
    ringLayer.clearLayers();
    L.marker(WB.MINSK, {
      interactive: false,
      icon: L.divIcon({ className: "wb-minsk", html: '<span class="wb-minsk-dot"></span>', iconSize: [12, 12], iconAnchor: [6, 6] })
    }).bindTooltip("Минск", { permanent: true, direction: "right", offset: [10, 0], className: "wb-pin-label" }).addTo(ringLayer);
    [[100000, "~100 км по прямой от Минска"], [200000, "~200 км по прямой от Минска"]].forEach(function (pair, idx) {
      var radius = pair[0];
      var selected = (kind === "le100" && idx === 0) || (kind === "100-200" && idx === 1);
      var ringColor = idx === 0 ? "#2dd4a8" : "#4f8ef7";
      L.circle(WB.MINSK, {
        radius: radius,
        color: ringColor,
        weight: selected ? RING_SELECTED.weight : RING_MUTED.weight,
        opacity: selected ? RING_SELECTED.opacity : RING_MUTED.opacity,
        dashArray: "4 8",
        fillColor: ringColor,
        fillOpacity: selected ? RING_SELECTED.fillOpacity : RING_MUTED.fillOpacity,
        pane: "wbGradient"
      }).addTo(ringLayer);
      L.marker([WB.MINSK[0] + radius / 111320, WB.MINSK[1] + radius / 125000], {
        interactive: false,
        icon: L.divIcon({ className: "wb-ring-label", html: '<span style="color:' + ringColor + '">' + pair[1] + "</span>", iconSize: [170, 16], iconAnchor: [85, 8] }),
        pane: "wbGradient"
      }).addTo(ringLayer);
    });
  }

  function setPlaces(places, store, selectedId) {
    if (!map) return;
    markersLayer.clearLayers();
    markersById = {};
    currentPlaces = places.filter(function (p) { return p.coords && p.coords.length === 2; });
    currentPlaces.forEach(function (place) {
      var mark = store.get(place.id);
      var marker = L.marker(place.coords, { icon: pinIcon(place, mark), title: place.title });
      marker._wbPersistent = undefined;
      marker.bindTooltip(WB.esc(place.title), { direction: "bottom", offset: [0, 12], permanent: false, className: "wb-pin-label" });
      marker.on("click", function () { onSelect(place.id); });
      marker.on("mouseover", function () { onHover(place.id, true); });
      marker.on("mouseout", function () { onHover(place.id, false); });
      marker.addTo(markersLayer);
      markersById[place.id] = marker;
    });
    syncPlaceLabels();
    if (selectedId && markersById[selectedId]) {
      var el = markersById[selectedId].getElement();
      if (el) el.classList.add("is-selected");
    }
  }

  var BELARUS_BBOX = [[56.19, 23.15], [56.19, 32.78], [51.25, 23.15], [51.25, 32.78]];

  function fitPlaces(places) {
    if (!map || !places.length) return;
    lastFitPlaces = places.slice();
    var pts = places.filter(function (p) { return p.coords && p.coords.length === 2; }).map(function (p) { return p.coords; });
    pts.push(WB.MINSK);
    pts = pts.concat(BELARUS_BBOX);
    if (!pts.length) return;
    var panel = document.getElementById("panel");
    var leftPad = 0, topPad = 70;
    try {
      var shell = document.getElementById("appShell");
      var desktop = window.innerWidth > 900;
      var panelHidden = shell && shell.classList.contains("map-only");
      if (desktop && panel && !panelHidden) {
        leftPad = Math.round(panel.getBoundingClientRect().right) + 18;
        topPad = 96;
      }
    } catch (e) {}
    setTimeout(function () {
      try {
        var bounds = L.latLngBounds(pts);
        var availW = Math.max(280, window.innerWidth - leftPad - 30);
        var availH = Math.max(240, window.innerHeight - topPad - 56);
        var zoom = 8;
        while (zoom > 4) {
          var nw = map.project(bounds.getNorthWest(), zoom);
          var se = map.project(bounds.getSouthEast(), zoom);
          if (Math.abs(se.x - nw.x) <= availW && Math.abs(se.y - nw.y) <= availH) break;
          zoom -= 0.25;
        }
        zoom = Math.max(zoom, map.getMinZoom());
        var nw2 = map.project(bounds.getNorthWest(), zoom);
        var se2 = map.project(bounds.getSouthEast(), zoom);
        var centerWorld = L.point((nw2.x + se2.x) / 2, (nw2.y + se2.y) / 2);
        var size = map.getSize();
        var desiredX = leftPad + availW / 2;
        var desiredY = topPad + availH / 2;
        var offsetX = desiredX - size.x / 2;
        var offsetY = desiredY - size.y / 2;
        var center = map.unproject(L.point(centerWorld.x - offsetX, centerWorld.y - offsetY), zoom);
        var center2 = map.unproject(L.point(centerWorld.x - offsetX, centerWorld.y - offsetY), zoom);
        map.setView(center, zoom, { animate: false });
        setTimeout(function () { map.setView(center2, zoom, { animate: false }); }, 180);
      } catch (e) {}
    }, 60);
  }

  function centerHome() {
    if (!map) return;
    if (lastFitPlaces.length) { fitPlaces(lastFitPlaces); return; }
    map.fitBounds([[51.25, 23.15], [56.19, 32.78]]);
  }

  function focusPlace(id) {
    if (map && markersById[id]) {
      var ll = markersById[id].getLatLng();
      map.panTo(ll, { animate: true, duration: 0.5 });
    }
  }

  function setSelected(id) {
    Object.keys(markersById).forEach(function (mid) {
      var el = markersById[mid].getElement();
      if (el) el.classList.toggle("is-hover", mid === id);
    });
  }

  function setView(lat, lng, zoom) {
    if (map) map.setView([lat, lng], zoom, { animate: false });
  }

  function invalidate() { if (map) setTimeout(function () { map.invalidateSize(); }, 60); }

  return {
    init: init,
    bindSelect: function (fn) { onSelect = fn; },
    bindHover: function (fn) { onHover = fn; },
    setPlaces: setPlaces,
    fitPlaces: fitPlaces,
    centerHome: centerHome,
    setRing: setRing,
    focusPlace: focusPlace,
    setSelected: setSelected,
    setView: setView,
    invalidate: invalidate,
    isReady: function () { return !!map; }
  };
})();
