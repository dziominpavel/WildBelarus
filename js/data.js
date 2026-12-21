window.WB = window.WB || {};

WB.CATEGORIES = {
  zakaznik: { label: "Заказники и нацпарки", short: "Заказник", color: "#3fd09a", symbol: "▲" },
  lake: { label: "Озёра", short: "Озеро", color: "#4da8f0", symbol: "≈" },
  park: { label: "Парки и дендропарки", short: "Парк", color: "#9ad65a", symbol: "♣" },
  volier: { label: "Вольеры и животные", short: "Вольер", color: "#f0ae5b", symbol: "●" },
  estate: { label: "Усадьбы, дворцы и замки", short: "Замок", color: "#e07e8d", symbol: "■" },
  temple: { label: "Храмы", short: "Храм", color: "#b594f0", symbol: "✦" },
  museum: { label: "Музеи", short: "Музей", color: "#8eb1ce", symbol: "◆" }
};

WB.FEATURES = {
  ecotrail: { label: "Экотропа", symbol: "⌒" },
  viewpoint: { label: "Смотровая", symbol: "◉" }
};

WB.REGIONS = {
  "minsk-oblast": "Минская область",
  "brest-oblast": "Брестская область",
  "vitebsk-oblast": "Витебская область",
  "gomel-oblast": "Гомельская область",
  "grodno-oblast": "Гродненская область",
  "mogilev-oblast": "Могилёвская область"
};

WB.SUNDAY = {
  open: { badge: "Вс: ок", cls: "sun-open" },
  self_only: { badge: "Вс: без персонала", cls: "sun-self" },
  closed: { badge: "Вс: закрыто", cls: "sun-closed" },
  unknown: { badge: "Вс: не уточнено", cls: "sun-self" }
};

WB.SEASONS = { spring: "весна", summer: "лето", autumn: "осень", winter: "зима" };
WB.MINSK = [53.9006, 27.559];

WB.esc = function (value) {
  return String(value == null ? "" : value)
    .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;");
};

WB.categoryOf = function (place) {
  return WB.CATEGORIES[(place.categories && place.categories[0])] || WB.CATEGORIES.zakaznik;
};

WB.formatDrive = function (minutes) {
  if (minutes == null || isNaN(minutes)) return "—";
  if (minutes < 60) return minutes + " мин";
  return (minutes / 60).toFixed(1).replace(/\.0$/, "").replace(".", ",") + " ч";
};

WB.formatDateRu = function (iso) {
  if (!iso) return "—";
  var d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
};

WB.loadPlaces = async function () {
  var res = await fetch("data/places.json", { cache: "no-cache" });
  if (!res.ok) throw new Error("places.json: HTTP " + res.status);
  var data = await res.json();
  if (!data || !Array.isArray(data.places)) throw new Error("places.json: нет массива places");
  return data.places;
};

WB.artSVG = function (categoryKey) {
  var c = WB.CATEGORIES[categoryKey] || WB.CATEGORIES.zakaznik;
  var col = c.color;
  var inner = "";
  if (categoryKey === "lake") {
    inner = '<path d="M-10 60 Q70 30 150 60 T310 60 T440 60" fill="none" stroke="' + col + '" stroke-width="1.6"/><path d="M-10 92 Q70 62 150 92 T310 92 T440 92" fill="none" stroke="' + col + '" stroke-width="1.3"/><path d="M-10 124 Q70 94 150 124 T310 124 T440 124" fill="none" stroke="' + col + '" stroke-width="1.1"/><path d="M-10 154 Q70 126 150 154 T310 154 T440 154" fill="none" stroke="' + col + '" stroke-width="0.9"/>';
  } else if (categoryKey === "estate") {
    inner = '<path d="M220 180 V95 A55 55 0 0 1 330 95 V180" fill="none" stroke="' + col + '" stroke-width="1.6"/><path d="M245 180 V102 A30 30 0 0 1 305 102 V180" fill="none" stroke="' + col + '" stroke-width="1.2"/><line x1="180" y1="60" x2="380" y2="60" stroke="' + col + '" stroke-width="0.9" stroke-dasharray="4 5"/><rect x="200" y="34" width="24" height="24" fill="none" stroke="' + col + '" stroke-width="1.1"/><rect x="330" y="34" width="24" height="24" fill="none" stroke="' + col + '" stroke-width="1.1"/>';
  } else if (categoryKey === "temple") {
    inner = '<circle cx="300" cy="80" r="24" fill="none" stroke="' + col + '" stroke-width="1.5"/><circle cx="300" cy="80" r="46" fill="none" stroke="' + col + '" stroke-width="1.1"/><circle cx="300" cy="80" r="72" fill="none" stroke="' + col + '" stroke-width="0.9" stroke-dasharray="4 5"/><line x1="300" y1="10" x2="300" y2="170" stroke="' + col + '" stroke-width="0.8"/>';
  } else if (categoryKey === "museum") {
    inner = '<path d="M40 165 L360 165 M70 165 V55 M130 165 V55 M200 165 V55 M270 165 V55 M340 165 V55 M40 48 L400 48" stroke="' + col + '" stroke-width="1.5" fill="none"/><path d="M30 38 L400 38" stroke="' + col + '" stroke-width="1.1"/>';
  } else if (categoryKey === "volier") {
    inner = '<circle cx="310" cy="70" r="52" fill="none" stroke="' + col + '" stroke-width="1.3"/><circle cx="310" cy="70" r="26" fill="none" stroke="' + col + '" stroke-width="1.1"/><path d="M120 150 Q220 90 330 120" fill="none" stroke="' + col + '" stroke-width="1" stroke-dasharray="3 7"/><circle cx="120" cy="150" r="4" fill="' + col + '"/><circle cx="220" cy="112" r="3" fill="' + col + '"/>';
  } else {
    inner = '<path d="M-20 140 C80 70 180 175 290 90 C350 45 390 70 430 40" fill="none" stroke="' + col + '" stroke-width="1.5"/><path d="M-20 112 C90 42 195 142 300 62 C360 18 400 45 430 18" fill="none" stroke="' + col + '" stroke-width="1.2"/><path d="M-20 82 C95 18 205 112 315 32" fill="none" stroke="' + col + '" stroke-width="1"/><circle cx="315" cy="58" r="36" fill="none" stroke="' + col + '" stroke-width="1" stroke-dasharray="3 4"/>';
  }
  return '<svg class="art-bg" viewBox="0 0 400 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + inner + "</svg>";
};

WB.artSymbolSVG = function (categoryKey) {
  var c = WB.CATEGORIES[categoryKey] || WB.CATEGORIES.zakaznik;
  var col = c.color;
  var inner = "";
  var viewBox = "90 5 260 145";
  if (categoryKey === "lake") {
    viewBox = "-10 40 310 125";
    inner = '<path d="M-10 60 Q70 30 150 60 T310 60 T440 60" fill="none" stroke="' + col + '" stroke-width="3.8"/><path d="M-10 92 Q70 62 150 92 T310 92 T440 92" fill="none" stroke="' + col + '" stroke-width="3.2"/><path d="M-10 124 Q70 94 150 124 T310 124 T440 124" fill="none" stroke="' + col + '" stroke-width="2.8"/>';
  } else if (categoryKey === "estate") {
    viewBox = "205 25 140 160";
    inner = '<path d="M220 180 V95 A55 55 0 0 1 330 95 V180" fill="none" stroke="' + col + '" stroke-width="3"/><path d="M245 180 V102 A30 30 0 0 1 305 102 V180" fill="none" stroke="' + col + '" stroke-width="2.4"/>';
  } else if (categoryKey === "temple") {
    viewBox = "210 -5 180 190";
    inner = '<circle cx="300" cy="80" r="24" fill="none" stroke="' + col + '" stroke-width="2.6"/><circle cx="300" cy="80" r="46" fill="none" stroke="' + col + '" stroke-width="2.2"/><circle cx="300" cy="80" r="72" fill="none" stroke="' + col + '" stroke-width="2" stroke-dasharray="5 6"/><path d="M300 8 V172" stroke="' + col + '" stroke-width="1.8"/>';
  } else if (categoryKey === "museum") {
    viewBox = "0 0 120 115";
    var mcol = "#a9c8e4";
    inner = '<path d="M8 42 L60 10 L112 42" fill="none" stroke="' + mcol + '" stroke-width="4.5" stroke-linejoin="round"/><path d="M4 50 H116" stroke="' + mcol + '" stroke-width="4.5"/><path d="M18 56 V90" stroke="' + mcol + '" stroke-width="4.5"/><path d="M42 56 V90" stroke="' + mcol + '" stroke-width="4.5"/><path d="M66 56 V90" stroke="' + mcol + '" stroke-width="4.5"/><path d="M90 56 V90" stroke="' + mcol + '" stroke-width="4.5"/><path d="M8 96 H112" stroke="' + mcol + '" stroke-width="4.5"/><path d="M18 105 H102" stroke="' + mcol + '" stroke-width="3.5"/>';
  } else if (categoryKey === "volier") {
    viewBox = "100 -5 270 190";
    inner = '<circle cx="310" cy="70" r="52" fill="none" stroke="' + col + '" stroke-width="2.8"/><path d="M120 150 Q220 90 330 120" fill="none" stroke="' + col + '" stroke-width="2.2" stroke-dasharray="4 8"/><circle cx="120" cy="150" r="4" fill="' + col + '"/><circle cx="220" cy="112" r="3.4" fill="' + col + '"/>';
  } else {
    inner = '<path d="M-20 140 C80 70 180 175 290 90 C350 45 390 70 430 40" fill="none" stroke="' + col + '" stroke-width="4"/><path d="M-20 112 C90 42 195 142 300 62 C360 18 400 45 430 18" fill="none" stroke="' + col + '" stroke-width="3.4"/><path d="M-20 82 C95 18 205 112 315 32" fill="none" stroke="' + col + '" stroke-width="2.8"/><circle cx="315" cy="58" r="36" fill="none" stroke="' + col + '" stroke-width="2.6" stroke-dasharray="5 6"/>';
  }
  return '<svg class="art-symbol" viewBox="' + viewBox + '" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' + inner + "</svg>";
};
