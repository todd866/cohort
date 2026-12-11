"""Public course guides and starters that the local dashboard may display."""

from __future__ import annotations

import json
import re
from pathlib import Path, PurePosixPath, PureWindowsPath
from urllib.parse import quote, unquote, urlsplit

from ebbifold.workspaces import ExerciseIndex

LINK = re.compile(r"\[([^\]\n]+)\]\(([^)\n]+)\)")
EXCLUDED = {
    "solutions",
    "reference-solutions",
    "private",
    "attempts",
    "tests",
    "test",
    "hints",
}
SOURCE_SUFFIXES = {
    ".py",
    ".jl",
    ".rs",
    ".cs",
    ".sql",
    ".html",
    ".css",
    ".js",
    ".lean",
    ".r",
    ".cu",
    ".c",
    ".cpp",
}
COURSE_SUPPLEMENTS = {
    "D276": ("portfolio-handoff.md",),
    "C955": ("julia/variation.md",),
    "E078": (
        "enrichment/gpu-energy/variation.md",
        "enrichment/single-neuron/julia/variation.md",
    ),
    "E077": (
        "COVERAGE.md",
        "READINGS.md",
        "programming-practice/sample-routing/README.md",
        "programming-practice/sample-routing/variation.md",
        "mathematics-practice/sensor-evidence/README.md",
        "mathematics-practice/sensor-evidence/variation.md",
    )
}


def route_data(root: Path) -> dict:
    source = root / "curriculum/study-route.json"
    if source.is_file():
        return json.loads(source.read_text(encoding="utf-8"))
    return {
        "status": "unavailable",
        "current": [],
        "selected": [],
        "remaining_count": None,
        "course_paths": {},
    }


def material_url(relative: str) -> str:
    return "/materials/" + quote(relative, safe="/")


def _visible(parts: tuple[str, ...]) -> bool:
    return all(
        not part.startswith(".") and part.casefold() not in EXCLUDED for part in parts
    )


def _safe_spelling(relative: str) -> bool:
    pieces = PurePosixPath(relative).parts
    invalid = (
        not pieces,
        bool(PureWindowsPath(relative).anchor),
        "\\" in relative,
        not _visible(pieces),
    )
    return not any(invalid)


def _heading(file: Path) -> str:
    with file.open(encoding="utf-8-sig") as stream:
        return next(
            (line[2:].strip() for line in stream if line.startswith("# ")),
            file.parent.name,
        )


class MaterialLibrary:
    def __init__(self, root: Path):
        self.root = root.resolve()
        self.index = ExerciseIndex(self.root)
        route = route_data(self.root)
        self.course_paths = dict(route.get("course_paths", {}))
        self.registered = {
            "docs/daily-study.md",
            "docs/study-history.md",
            "docs/policy/educational-languages.md",
            "open-content/calculus/README.md",
            "subjects/README.md",
            "studio/README.md",
            "studio/riemann-handoff.md",
        }
        self.registered.update(
            file.relative_to(self.root).as_posix()
            for file in (self.root / "docs/toolchains").glob("*.md")
        )
        for entry in self.index.by_id.values():
            self._register(entry)
        self._register_course_supplements()
        engine = Path(__file__).resolve().parents[1] / "labs"
        if engine.is_relative_to(self.root):
            for name in ("riemann.py", "riemann_app.py", "riemann_svg.py"):
                self.registered.add((engine / name).relative_to(self.root).as_posix())

    def _register_course_supplements(self) -> None:
        for code, directory in self.course_paths.items():
            guides = COURSE_SUPPLEMENTS.get(code, ())
            self.registered.update(f"{directory}/{guide}" for guide in guides)

    def _register(self, entry: dict) -> None:
        self.registered.add(entry["starter"])
        self.registered.add(entry["working_dir"] + "/README.md")
        if not entry["topic_path"]:
            return
        topic = PurePosixPath(entry["topic_path"])
        self.registered.update(
            str(topic / name) for name in ("README.md", "lesson.json")
        )
        if len(topic.parts) >= 3 and topic.parts[0] == "subjects":
            self.course_paths.setdefault(
                entry["course_code"], "/".join(topic.parts[:3])
            )

    def relative(self, candidate: Path) -> str | None:
        resolved = candidate.resolve()
        if not resolved.is_relative_to(self.root) or not resolved.is_file():
            return None
        return resolved.relative_to(self.root).as_posix()

    def course_files(self, course_code: str) -> list[dict]:
        directory = self.course_paths.get(course_code)
        if not directory:
            return []
        course = self.root / directory
        result = []
        for guide in sorted(course.glob("*/README.md")):
            if self._chapter(guide.parent.name) and self._published_in_place(guide):
                result.append(self._guide(guide))
        return result

    def _published_in_place(self, path: Path) -> bool:
        relative = self.relative(path)
        return (
            relative is not None and relative == path.relative_to(self.root).as_posix()
        )

    def _guide(self, file: Path) -> dict:
        return {"path": self.relative(file), "title": _heading(file)}

    @staticmethod
    def _chapter(name: str) -> bool:
        return bool(re.match(r"^\d+[-.]", name)) or name == "enrichment"

    def _course_guide(self, file: PurePosixPath, course: PurePosixPath) -> bool:
        if file.parent == course and file.name in {
            "first-session.md",
            "coverage.md",
            "sources.md",
        }:
            return True
        if file.name != "README.md":
            return False
        if file.parent in (course, course.parent):
            return True
        if not file.is_relative_to(course):
            return False
        within = file.relative_to(course).parts
        return 2 <= len(within) <= 4 and self._chapter(within[0])

    def _linked_source(self, file: Path, course: Path) -> bool:
        if file.suffix.lower() not in SOURCE_SUFFIXES or not file.is_relative_to(
            course
        ):
            return False
        # Reading a source requires an explicit link in its local lesson or course.
        for parent in file.parents:
            guide = parent / "README.md"
            if self._published_in_place(guide) and self._links_to(guide, file):
                return True
            if parent == course:
                break
        return False

    @staticmethod
    def _links_to(guide: Path, target: Path) -> bool:
        for _, href in LINK.findall(guide.read_text(encoding="utf-8-sig")):
            parts = urlsplit(href)
            if parts.scheme or parts.netloc:
                continue
            if (guide.parent / unquote(parts.path)).resolve() == target:
                return True
        return False

    def file(self, relative: str) -> Path | None:
        posix = PurePosixPath(relative)
        if not _safe_spelling(relative):
            return None
        file = self.root / relative
        canonical = self.relative(file)
        if canonical is None or canonical != relative:
            return None
        if relative in self.registered:
            return file
        for directory in self.course_paths.values():
            course = PurePosixPath(directory)
            if self._course_guide(posix, course) or self._linked_source(
                file, self.root / course
            ):
                return file
        return None

    def href(self, guide: Path, href: str) -> str | None:
        parts = urlsplit(href)
        if parts.scheme in {"http", "https"} and parts.netloc:
            return href
        if parts.scheme or parts.netloc:
            return None
        target = guide if not parts.path else guide.parent / unquote(parts.path)
        if target.is_dir():
            target = target / "README.md"
        relative = self.relative(target)
        if not relative or not self.file(relative):
            return None
        anchor = "#" + quote(parts.fragment) if parts.fragment else ""
        return material_url(relative) + anchor
