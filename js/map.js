WB.MapView = (function () {
  var map = null;
  var markersLayer = null;
  var ringLayer = null;
  var markersById = {};
  var onSelect = function () {};
  var onHover = function () {};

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
      attributionControl: true,
      minZoom: 6,
      maxZoom: 15
    }).setView([53.55, 28.4], 7);
    L.control.zoom({ position: "topright" }).addTo(map);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);

    if (!map.getPane("wbGradient")) {
      map.createPane("wbGradient");
      map.getPane("wbGradient").style.zIndex = "450";
      map.getPane("wbGradient").style.pointerEvents = "none";
    }
    var gradientEl = L.DomUtil.create("div", "map-gradient", map.getPane("wbGradient"));
    gradientEl.setAttribute("aria-hidden", "true");

    markersLayer = L.layerGroup().addTo(map);
    ringLayer = L.layerGroup().addTo(map);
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
        weight: selected ? 2.5 : 2,
        opacity: selected ? 0.95 : 0.75,
        dashArray: "6 8",
        fillColor: ringColor,
        fillOpacity: selected ? 0.06 : 0.02,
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
    places.forEach(function (place) {
      if (!place.coords || place.coords.length !== 2) return;
      var mark = store.get(place.id);
      var marker = L.marker(place.coords, { icon: pinIcon(place, mark), title: place.title });
      marker.bindTooltip(WB.esc(place.title), { direction: "bottom", offset: [0, 12], permanent: places.length <= 12, className: "wb-pin-label" });
      marker.on("click", function () { onSelect(place.id); });
      marker.on("mouseover", function () { onHover(place.id, true); });
      marker.on("mouseout", function () { onHover(place.id, false); });
      marker.addTo(markersLayer);
      markersById[place.id] = marker;
    });
    if (selectedId && markersById[selectedId]) {
      var el = markersById[selectedId].getElement();
      if (el) el.classList.add("is-selected");
    }
  }

  function fitPlaces(places) {
    if (!map || !places.length) return;
    var pts = places.filter(function (p) { return p.coords && p.coords.length === 2; }).map(function (p) { return p.coords; });
    pts.push(WB.MINSK);
    pts.push([WB.MINSK[0] + 1.8, WB.MINSK[1]], [WB.MINSK[0] - 1.8, WB.MINSK[1]], [WB.MINSK[0], WB.MINSK[1] - 3.1], [WB.MINSK[0], WB.MINSK[1] + 3.1]);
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
        while (zoom > 6) {
          var nw = map.project(bounds.getNorthWest(), zoom);
          var se = map.project(bounds.getSouthEast(), zoom);
          if (Math.abs(se.x - nw.x) <= availW && Math.abs(se.y - nw.y) <= availH) break;
          zoom -= 0.5;
        }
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

  function invalidate() { if (map) setTimeout(function () { map.invalidateSize(); }, 60); }

  return {
    init: init,
    bindSelect: function (fn) { onSelect = fn; },
    bindHover: function (fn) { onHover = fn; },
    setPlaces: setPlaces,
    fitPlaces: fitPlaces,
    setRing: setRing,
    focusPlace: focusPlace,
    setSelected: setSelected,
    invalidate: invalidate,
    isReady: function () { return !!map; }
  };
})();
