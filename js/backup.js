WB.Backup = (function () {
  var pendingImport = null;
  var onChanged = function () {};

  function downloadExport() {
    var payload = WB.PersonalStore.exportData();
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    var d = new Date();
    var stamp = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    a.href = url;
    a.download = "wildbelarus-backup-" + stamp + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    WB.PersonalStore.markExported();
    onChanged("exported");
    return payload;
  }

  function formatWhen(isoOrTs) {
    if (!isoOrTs) return "не указана";
    var d = new Date(isoOrTs);
    return isNaN(d.getTime()) ? String(isoOrTs) : d.toLocaleString("ru-RU");
  }

  function handleFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var parsed = null;
      try { parsed = JSON.parse(String(reader.result || "")); }
      catch (e) {
        onChanged("import-error", "Не удалось прочитать файл как JSON. Текущие отметки не изменены.");
        return;
      }
      var validated = WB.PersonalStore.validateImport(parsed);
      if (!validated.ok) {
        onChanged("import-error", validated.error + " Текущие отметки не изменены.");
        return;
      }
      pendingImport = validated.data;
      var currentCount = Object.keys(WB.PersonalStore.getState().places).length;
      var incomingCount = Object.keys(validated.data.places).length;
      var text = "В файле: отметок " + incomingCount + ", экспорт от " + formatWhen(validated.data.exportedAt) +
        ". Сейчас у вас отметок: " + currentCount + ". Как применить?";
      onChanged("import-preview", text);
    };
    reader.readAsText(file);
  }

  function applyPending(mode) {
    if (!pendingImport) return false;
    WB.PersonalStore.applyImport(pendingImport.places, mode);
    pendingImport = null;
    onChanged(mode === "replace" ? "import-replaced" : "import-merged");
    return true;
  }

  function cancelPending() { pendingImport = null; }
  function hasPending() { return !!pendingImport; }

  return {
    bind: function (fn) { onChanged = fn; },
    downloadExport: downloadExport,
    handleFile: handleFile,
    applyPending: applyPending,
    cancelPending: cancelPending,
    hasPending: hasPending
  };
})();
