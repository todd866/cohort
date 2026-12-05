"""Knowt export parsing — authorized learner study materials only.

Knowt flashcard exports are TSV: one card per line, ``term<TAB>definition``,
LaTeX inline in single dollars. Notes exports are markdown. Parsing is
format-tolerant but provenance-strict: every record carries its source file,
line number, and the authorization note — unprovenanced content is refused
at admission time (see ingest.lessons.admit_resource).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path


@dataclass
class Flashcard:
    term: str
    definition: str
    source_file: str
    line: int
    provenance: dict = field(default_factory=dict)


def parse_flashcard_tsv(path, authorization: str) -> list[Flashcard]:
    """Parse a Knowt TSV export into flashcard records.

    ``authorization`` is required and recorded verbatim in every card's
    provenance — the caller certifies how this export is authorized (for
    example "learner-exported from my own Knowt folder"); nothing is
    certified by default. Raises ValueError on malformed lines (missing tab
    separator) so format drift surfaces loudly instead of dropping cards.
    """
    path = Path(path)
    cards: list[Flashcard] = []
    for number, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = raw.strip("\n")
        if not line.strip():
            continue
        if "\t" not in line:
            raise ValueError(f"{path.name}:{number}: no tab separator — not a Knowt TSV line")
        term, definition = line.split("\t", 1)
        if not term.strip() or not definition.strip():
            raise ValueError(f"{path.name}:{number}: empty term or definition")
        cards.append(Flashcard(
            term=term.strip(),
            definition=definition.strip(),
            source_file=path.name,
            line=number,
            provenance={"format": "knowt-tsv", "authorization": authorization},
        ))
    return cards


def parse_notes_markdown(path, authorization: str) -> dict:
    """Parse a Knowt notes markdown export into a sectioned outline.

    Returns {"title", "sections": [{"heading", "level", "body", "line",
    "provenance"}]} preserving original ordering — note structure often
    mirrors textbook structure and informs section numbering recovery.
    ``authorization`` is required and recorded per section, as with
    flashcards. Lines inside fenced code blocks are never headings, and a
    heading requires the hash to be followed by a space.
    """
    path = Path(path)
    sections = []
    title = path.stem
    current = None
    preamble = ""
    in_fence = False
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        if line.lstrip().startswith("```"):
            in_fence = not in_fence
        stripped = line.lstrip("#")
        is_heading = (
            not in_fence
            and line.startswith("#")
            and stripped.startswith(" ")
            and stripped.strip()
        )
        if is_heading:
            level = len(line) - len(line.lstrip("#"))
            heading = stripped.strip()
            if current is None and level == 1 and not sections:
                title = heading
            current = {
                "heading": heading,
                "level": level,
                "body": "",
                "line": number,
                "provenance": {
                    "format": "knowt-markdown",
                    "authorization": authorization,
                    "source_file": path.name,
                    "line": number,
                },
            }
            sections.append(current)
        elif current is not None:
            current["body"] += line + "\n"
        else:
            preamble += line + "\n"
    result = {"title": title, "sections": sections, "source_file": path.name}
    if preamble.strip():
        result["preamble"] = preamble
    return result
