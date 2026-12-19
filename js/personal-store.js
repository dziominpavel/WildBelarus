WB.PersonalStore = (function () {
  var KEY = "wildbelarus.personal.v1";
  var SNAPSHOT_KEY = "wildbelarus.personal.snapshot.v1";
  var state = null;
  var storageOk = true;

  function emptyState() {
    return { version: 1, places: {}, lastExportAt: null, lastReminderAt: null };
  }

  function sanitizeEntry(raw) {
    if (!raw || typeof raw !== "object") return null;
    var status = ["none", "want", "visited"].indexOf(raw.status) >= 0 ? raw.status : "none";
    return {
      status: status,
      hidden: raw.hidden === true,
      visitedDate: typeof raw.visitedDate === "string" ? raw.visitedDate : "",
      note: typeof raw.note === "string" ? raw.note.slice(0, 500) : "",
      updatedAt: typeof raw.updatedAt === "number" && isFinite(raw.updatedAt) ? raw.updatedAt : Date.now()
    };
  }

  function sanitizeState(raw) {
    var out = emptyState();
    if (!raw || typeof raw !== "object" || raw.version !== 1 || !raw.places || typeof raw.places !== "object") return out;
    Object.keys(raw.places).forEach(function (id) {
      var e = sanitizeEntry(raw.places[id]);
      if (e) out.places[id] = e;
    });
    out.lastExportAt = typeof raw.lastExportAt === "number" ? raw.lastExportAt : null;
    out.lastReminderAt = typeof raw.lastReminderAt === "number" ? raw.lastReminderAt : null;
    return out;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      state = raw ? sanitizeState(JSON.parse(raw)) : emptyState();
    } catch (e) {
      storageOk = false;
      state = emptyState();
    }
    return state;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      storageOk = true;
    } catch (e) {
      storageOk = false;
    }
    return storageOk;
  }

  function get(id) {
    return (state && state.places[id]) || { status: "none", hidden: false, visitedDate: "", note: "", updatedAt: 0 };
  }

  function patch(id, changes) {
    var cur = Object.assign({}, get(id), changes, { updatedAt: Date.now() });
    if (cur.status === "none" && !cur.hidden && !cur.visitedDate && !cur.note) {
      delete state.places[id];
    } else {
      state.places[id] = cur;
    }
    save();
    return get(id);
  }

  function setStatus(id, status) {
    var changes = { status: status };
    if (status !== "visited") { changes.visitedDate = ""; changes.note = ""; }
    return patch(id, changes);
  }

  function setVisitedFields(id, visitedDate, note) {
    return patch(id, { status: "visited", visitedDate: visitedDate || "", note: (note || "").slice(0, 500) });
  }

  function setHidden(id, hidden) { return patch(id, { hidden: hidden === true }); }

  function counts() {
    var out = { want: 0, visited: 0, hidden: 0 };
    Object.keys(state.places).forEach(function (id) {
      var e = state.places[id];
      if (e.hidden) out.hidden += 1;
      else if (e.status === "want") out.want += 1;
      else if (e.status === "visited") out.visited += 1;
    });
    return out;
  }

  function exportData() {
    return {
      app: "wildbelarus",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      places: JSON.parse(JSON.stringify(state.places))
    };
  }

  function markExported() {
    state.lastExportAt = Date.now();
    state.lastReminderAt = null;
    save();
  }

  function validateImport(raw) {
    if (!raw || typeof raw !== "object") return { ok: false, error: "Файл не похож на JSON-бэкап Дикой Беларуси." };
    if (raw.app !== "wildbelarus") return { ok: false, error: "В файле нет признака приложения wildbelarus." };
    if (raw.schemaVersion !== 1) return { ok: false, error: "Неподдерживаемая версия формата: " + String(raw.schemaVersion) };
    if (!raw.places || typeof raw.places !== "object" || Array.isArray(raw.places)) return { ok: false, error: "В файле отсутствует объект отметок places." };
    var places = {};
    Object.keys(raw.places).forEach(function (id) {
      var e = sanitizeEntry(raw.places[id]);
      if (e) places[id] = e;
    });
    return { ok: true, data: { exportedAt: raw.exportedAt || null, places: places } };
  }

  function applyImport(importedPlaces, mode) {
    var snapshot = JSON.stringify(state);
    try { localStorage.setItem(SNAPSHOT_KEY, snapshot); } catch (e) { storageOk = false; }
    if (mode === "replace") {
      state.places = JSON.parse(JSON.stringify(importedPlaces));
    } else {
      Object.keys(importedPlaces).forEach(function (id) {
        var incoming = importedPlaces[id];
        var current = state.places[id];
        if (!current || (incoming.updatedAt || 0) >= (current.updatedAt || 0)) state.places[id] = incoming;
      });
    }
    save();
    return snapshot;
  }

  function restoreSnapshot() {
    try {
      var snap = localStorage.getItem(SNAPSHOT_KEY);
      if (!snap) return false;
      state = sanitizeState(JSON.parse(snap));
      save();
      return true;
    } catch (e) { return false; }
  }

  function hasSnapshot() {
    try { return !!localStorage.getItem(SNAPSHOT_KEY); } catch (e) { return false; }
  }

  function reminderDue(now) {
    now = now || Date.now();
    var ids = Object.keys(state.places);
    if (!ids.length) return false;
    var earliest = Math.min.apply(null, ids.map(function (id) { return state.places[id].updatedAt || now; }));
    var baseline = state.lastExportAt || earliest;
    var changedAfterExport = state.lastExportAt
      ? ids.some(function (id) { return (state.places[id].updatedAt || 0) > state.lastExportAt; })
      : true;
    if (!changedAfterExport) return false;
    if (now - baseline < 14 * 24 * 60 * 60 * 1000) return false;
    if (state.lastReminderAt && now - state.lastReminderAt < 7 * 24 * 60 * 60 * 1000) return false;
    return true;
  }

  function snoozeReminder() {
    state.lastReminderAt = Date.now();
    save();
  }

  load();

  return {
    getState: function () { return state; },
    reload: load,
    save: save,
    get: get,
    setStatus: setStatus,
    setVisitedFields: setVisitedFields,
    setHidden: setHidden,
    counts: counts,
    exportData: exportData,
    markExported: markExported,
    validateImport: validateImport,
    applyImport: applyImport,
    restoreSnapshot: restoreSnapshot,
    hasSnapshot: hasSnapshot,
    reminderDue: reminderDue,
    snoozeReminder: snoozeReminder,
    isStorageOk: function () { return storageOk; }
  };
})();
