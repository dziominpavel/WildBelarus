#!/usr/bin/env python3
"""Публикуемый слепок WildBelarus для витрины AppMarket.

Собирает самодостаточную статику сайта (корень репозитория: index.html,
css/, js/, data/) в каталог ``--out``: внешние CDN-зависимости (Leaflet и
шрифты Google Fonts) заменяются завендоренными копиями из ``tools/vendor/``,
в страницу вставляется ссылка обратно в каталог витрины. Локальная версия
сайта при этом не меняется — экспорт только читает исходники.

Использование (так его вызывает витрина, см. запись ``web:`` в registry.yaml
репозитория dziominpavel.github.io)::

    python tools/export_web.py --out <каталог> [--catalog-depth N]

``--catalog-depth`` — глубина каталога слепка от корня витрины (по умолчанию 2:
``/apps/<slug>/``); из неё строится относительная ссылка «в каталог».
Каталог вывода должен отсутствовать или быть пустым: сборка идёт «с нуля»,
как у слепка Benchmark (tools/export_web.py в том репозитории).

Копируются только названные каталоги — служебное (openspec/, .tmp_photos/,
tools/) в публикацию не попадает. Иконка карточки витрины: если рядом с
скриптом лежит ``icon.svg``/``icon.png``, она копируется в корень слепка.
"""

from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VENDOR = Path(__file__).resolve().parent / "vendor"

# Внешние зависимости index.html и их локальные замены в слепке. Замена не
# нашлась — экспорт падает: исходник изменился, скрипт надо обновить.
REPLACEMENTS = [
    (
        '<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">',
        '<link rel="stylesheet" href="vendor/leaflet.css">',
    ),
    (
        '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
        '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
        '<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Onest:wght@400;500;600;700&family=Unbounded:wght@500;600;700&display=swap" rel="stylesheet">',
        '<link rel="stylesheet" href="vendor/fonts.css">',
    ),
    (
        '<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>',
        '<script src="vendor/leaflet.js"></script>',
    ),
]

BACKLINK_STYLE = """<style>
.wb-backlink{position:fixed;left:50%;transform:translateX(-50%);bottom:36px;z-index:45;display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:999px;background:rgba(8,14,13,.72);border:1px solid rgba(45,212,168,.35);color:#c9f5e6;font:500 13px/1 Onest,system-ui,sans-serif;text-decoration:none;white-space:nowrap;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:border-color .15s,background .15s}
.wb-backlink:hover{border-color:rgba(45,212,168,.7);background:rgba(8,14,13,.88)}
@media (max-width:980px){.wb-backlink{bottom:84px}}
</style>"""


def fail(message: str) -> int:
    print(f"экспорт WildBelarus: {message}", file=sys.stderr)
    return 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", required=True, help="каталог вывода (пустой или отсутствующий)")
    parser.add_argument(
        "--catalog-depth", type=int, default=2,
        help="глубина каталога слепка от корня витрины (по умолчанию 2: /apps/<slug>/)",
    )
    args = parser.parse_args()
    if args.catalog_depth < 1:
        return fail("catalog-depth должен быть >= 1")

    out = Path(args.out)
    if out.exists() and any(out.iterdir()):
        return fail(f"каталог вывода не пуст: {out}")
    for required in ("index.html", "css", "js", "data"):
        if not (ROOT / required).exists():
            return fail(f"в корне репозитория нет {required}")
    for required in ("leaflet.js", "leaflet.css", "fonts.css", "fonts"):
        if not (VENDOR / required).exists():
            return fail(f"в tools/vendor нет {required} — завендорьте зависимости")

    out.mkdir(parents=True, exist_ok=True)
    for dirname in ("css", "js", "data"):
        shutil.copytree(ROOT / dirname, out / dirname)
    (out / "vendor").mkdir()
    for name in ("leaflet.js", "leaflet.css", "fonts.css",
                 "LEAFLET-LICENSE.txt", "FONTS-LICENSES.txt"):
        src = VENDOR / name
        if src.exists():
            shutil.copy2(src, out / "vendor" / name)
    shutil.copytree(VENDOR / "fonts", out / "vendor" / "fonts")

    html = (ROOT / "index.html").read_text(encoding="utf-8")
    for old, new in REPLACEMENTS:
        if old not in html:
            return fail(f"в index.html не найдена зависимость:\n{old}\n"
                        "обновite REPLACEMENTS в tools/export_web.py")
        html = html.replace(old, new)
    if "https://" in html.split("</head>")[0] or "https://unpkg" in html:
        return fail("в index.html после замены остались внешние URL в <head>")

    backlink_href = "../" * args.catalog_depth
    html = html.replace(
        "</head>",
        BACKLINK_STYLE + "\n</head>",
        1,
    ).replace(
        "</body>",
        f'<a class="wb-backlink" href="{backlink_href}">← Все приложения</a>\n</body>',
        1,
    )
    (out / "index.html").write_text(html, encoding="utf-8")

    for icon_name in ("icon.svg", "icon.png", "icon.webp"):
        icon = Path(__file__).resolve().parent / icon_name
        if icon.exists():
            shutil.copy2(icon, out / icon_name)
            break

    # Файл версии: сайт читает его в рантайме («version» рядом с index.html)
    # и показывает номер в атрибуции карты — источник правды один.
    version_file_src = ROOT / "version"
    if version_file_src.exists():
        shutil.copy2(version_file_src, out / "version")

    files = [p for p in out.rglob("*") if p.is_file()]
    total = sum(p.stat().st_size for p in files)
    print(f"экспорт WildBelarus: {len(files)} файлов, {total} Б -> {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
