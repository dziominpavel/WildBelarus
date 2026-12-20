WB.Filters = (function () {
  function defaultState() {
    return {
      query: "",
      regions: [],
      categories: [],
      features: [],
      sundayOnly: false,
      distanceRing: "all",
      statusFilter: "unvisited", // unvisited | want | visited | all
      showHidden: false,
      sort: "near",
      viewMode: "tiles", // tiles | compact | map
      selectedId: null,
      heroOverrideId: null
    };
  }

  function reset(state) {
    var keepView = state.viewMode;
    Object.assign(state, defaultState(), { viewMode: keepView });
    return state;
  }

  function haystack(place) {
    var parts = [place.title, place.subtitle, place.district, WB.REGIONS[place.region] || place.region];
    (place.categories || []).forEach(function (c) {
      var cat = WB.CATEGORIES[c];
      if (cat) parts.push(cat.label, cat.short);
      parts.push(c);
    });
    (place.features || []).forEach(function (f) {
      var feat = WB.FEATURES[f];
      if (feat) parts.push(feat.label);
      parts.push(f);
    });
    return parts.join(" ").toLowerCase();
  }

  function inRing(place, ring) {
    if (ring === "all") return true;
    var d = place.distanceMinskKm;
    if (d == null || isNaN(d)) return false;
    if (ring === "le100") return d <= 100;
    if (ring === "100-200") return d > 100 && d <= 200;
    if (ring === "gt200") return d > 200;
    return true;
  }

  function apply(places, state, store) {
    var q = (state.query || "").trim().toLowerCase();
    var out = places.filter(function (p) {
      var mark = store.get(p.id);
      var isHidden = !!mark.hidden;

      if (isHidden && !state.showHidden) return false;

      if (q && haystack(p).indexOf(q) === -1) return false;
      if (state.regions.length && state.regions.indexOf(p.region) === -1) return false;
      if (!inRing(p, state.distanceRing)) return false;
      if (state.categories.length && !p.categories.some(function (c) { return state.categories.indexOf(c) >= 0; })) return false;
      if (state.features.length && !state.features.every(function (f) { return (p.features || []).indexOf(f) >= 0; })) return false;
      if (state.sundayOnly && !(p.sunday === "open" || p.sunday === "self_only")) return false;

      if (state.statusFilter === "want" && mark.status !== "want") return false;
      if (state.statusFilter === "visited" && mark.status !== "visited") return false;
      if (state.statusFilter === "unvisited" && mark.status === "visited") return false;
      return true;
    });

    out.sort(function (a, b) {
      if (state.sort === "recent") return String(b.verifiedAt || "").localeCompare(String(a.verifiedAt || ""));
      if (state.sort === "name") return a.title.localeCompare(b.title, "ru");
      var da = a.distanceMinskKm == null ? Infinity : a.distanceMinskKm;
      var db = b.distanceMinskKm == null ? Infinity : b.distanceMinskKm;
      return da - db;
    });
    return out;
  }

  function hashString(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }

  function heroStateKey(state) {
    return [state.query, state.regions.join(","), state.categories.join(","), state.features.join(","),
      state.sundayOnly ? "sun" : "", state.distanceRing, state.statusFilter, state.showHidden ? "hidden" : "", state.sort].join("|");
  }

  function chooseHero(visible, state, store) {
    var allPool = visible.filter(function (p) { return !store.get(p.id).hidden; });
    var realPool = allPool.filter(function (p) { return !p.demo; });
    var pool = realPool.length ? realPool : allPool;
    if (!pool.length) return null;

    if (state.heroOverrideId) {
      var overridden = pool.filter(function (p) { return p.id === state.heroOverrideId; })[0];
      if (overridden) return overridden;
    }

    var now = new Date();
    var isWeekend = now.getDay() === 0 || now.getDay() === 6;
    function tier(p) {
      var s = store.get(p.id).status;
      return s === "want" ? 0 : s === "visited" ? 2 : 1;
    }
    function sundayRank(p) {
      if (!isWeekend) return 0;
      return (p.sunday === "open" || p.sunday === "self_only") ? 0 : 1;
    }
    var sorted = pool.slice().sort(function (a, b) {
      var t = tier(a) - tier(b);
      if (t) return t;
      var s = sundayRank(a) - sundayRank(b);
      if (s) return s;
      var da = a.distanceMinskKm == null ? Infinity : a.distanceMinskKm;
      var db = b.distanceMinskKm == null ? Infinity : b.distanceMinskKm;
      return da - db;
    });
    var top = sorted.slice(0, 5);
    var dayKey = now.getFullYear() + "-" + (now.getMonth() + 1) + "-" + now.getDate() + "|" + heroStateKey(state);
    return top[hashString(dayKey) % top.length];
  }

  function nextHeroCandidate(visible, state, store, currentId) {
    var pool = visible.filter(function (p) { return !store.get(p.id).hidden; });
    if (pool.length < 2) return null;
    var dayKey = new Date().toDateString() + "|" + heroStateKey(state) + "|" + Date.now();
    var idx = hashString(dayKey) % pool.length;
    if (pool[idx].id === currentId && pool.length > 1) idx = (idx + 1) % pool.length;
    return pool[idx].id;
  }

  return { defaultState: defaultState, reset: reset, apply: apply, chooseHero: chooseHero, nextHeroCandidate: nextHeroCandidate, heroStateKey: heroStateKey };
})();
