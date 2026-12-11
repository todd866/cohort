"""Display authored Markdown and inert source text in the offline dashboard."""

from __future__ import annotations

import html
import re
from itertools import groupby
from pathlib import Path

from .materials import LINK, MaterialLibrary


def _inline(text: str, guide: Path, library: MaterialLibrary) -> str:
    pieces = []
    end = 0
    for link in LINK.finditer(text):
        pieces.append(html.escape(text[end : link.start()]))
        label, href = link.groups()
        url = library.href(guide, href)
        if url:
            pieces.append(
                f'<a href="{html.escape(url, quote=True)}">{html.escape(label)}</a>'
            )
        else:
            pieces.append(html.escape(label))
        end = link.end()
    pieces.append(html.escape(text[end:]))
    rendered = "".join(pieces)
    # Authored lessons use nested disclosure elements for progressive hints.
    # Preserve only these literal tags, with no attributes or active content.
    for tag in ("details", "/details", "summary", "/summary"):
        rendered = rendered.replace(f"&lt;{tag}&gt;", f"<{tag}>")
    return re.sub(
        r"`([^`]+)`",
        r"<code>\1</code>",
        re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", rendered),
    )


def _table(lines: list[str], guide: Path, library: MaterialLibrary) -> str:
    rows = []
    for line in lines:
        cells = [cell.strip() for cell in line.strip().strip("|").split("|")]
        if all(re.fullmatch(r"[-: ]+", cell) for cell in cells):
            continue
        tag = "td" if rows else "th"
        rows.append(
            "<tr>"
            + "".join(
                f"<{tag}>{_inline(cell, guide, library)}</{tag}>" for cell in cells
            )
            + "</tr>"
        )
    return '<div class="table-scroll"><table>' + "".join(rows) + "</table></div>"


def _line(line: str, guide: Path, library: MaterialLibrary) -> str:
    if not line.strip():
        return ""
    heading = re.match(r"^(#{1,6})\s+(.+)$", line)
    if heading:
        text = heading[2]
        anchor = re.sub(r"[^\w -]", "", text.lower()).replace(" ", "-")
        tag = f"h{len(heading[1])}"
        return (
            f'<{tag} id="{html.escape(anchor)}">{_inline(text, guide, library)}</{tag}>'
        )
    if re.search(r"</?(?:details|summary)>", line):
        return _inline(line, guide, library)
    return '<div class="lesson-line">' + _inline(line, guide, library) + "</div>"


def _prose(lines: list[str], guide: Path, library: MaterialLibrary) -> str:
    result = []
    for is_table, group in groupby(lines, key=lambda line: line.startswith("|")):
        if is_table:
            result.append(_table(list(group), guide, library))
        else:
            result.extend(_line(line, guide, library) for line in group)
    return "\n".join(result)


def display_file(file: Path, library: MaterialLibrary) -> str:
    source = file.read_text(encoding="utf-8-sig")
    if file.suffix.casefold() != ".md":
        return f"<h1>{html.escape(file.name)}</h1><pre><code>{html.escape(source)}</code></pre>"
    parts = re.split(r"^`{3}[^\n]*$", source, flags=re.MULTILINE)
    result = []
    for index, part in enumerate(parts):
        if index % 2:
            result.append(
                "<pre><code>" + html.escape(part.strip("\n")) + "</code></pre>"
            )
        else:
            result.append(_prose(part.splitlines(), file, library))
    return "".join(result)
