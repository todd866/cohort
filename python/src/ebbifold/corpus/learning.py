"""Schema, rights, registry, deduplication, and math gates for learning items."""

from __future__ import annotations

import json
import re
import unicodedata
from collections import defaultdict
from dataclasses import dataclass
from fractions import Fraction
from pathlib import Path
from typing import Any

from ebbifold.learning_registry import load_registry

from .e078_checks import CHECKS as E078_CHECKS
from .fingerprint import canonicalize, sha256_json
from .schema import (
    CorpusAdmissionError,
    CorpusSchemaError,
    find_repo_root,
    validate_against_schema,
)

_ITEM_ID = "item ID"
CORPUS_PATH = Path("open-content/calculus/e078-v1.json")
_NUMBER = re.compile(r"[+-]?(?:\d+/\d+|\d*\.\d+|\d+\.?)", re.ASCII)


@dataclass(frozen=True)
class AnswerPart:
    label: str
    value: Fraction
    tolerance: Fraction

    def accepts(self, submitted: str) -> bool:
        text = submitted.strip().replace("−", "-")
        if len(text) > 64 or not _NUMBER.fullmatch(text):
            raise ValueError(f"{self.label} needs an integer, fraction, or decimal")
        try:
            return abs(Fraction(text) - self.value) <= self.tolerance
        except ZeroDivisionError as error:
            raise ValueError(f"{self.label} has a zero denominator") from error


@dataclass(frozen=True)
class LearningItem:
    id: str
    section_id: str
    competency_id: str
    prerequisite_ids: tuple[str, ...]
    mode: str
    difficulty: str
    stem: str
    answers: tuple[AnswerPart, ...]
    misconception_tags: tuple[str, ...]
    hints: tuple[str, ...]
    worked_solution: str
    provenance: dict[str, str]
    verification: dict[str, str]

    @property
    def topics(self) -> tuple[str, ...]:
        return (self.competency_id,)

    @property
    def options(self) -> tuple[()]:
        return ()

    @property
    def ladder_id(self) -> None:
        return None

    def grade(self, responses: list[str]) -> tuple[bool, ...]:
        return tuple(
            part.accepts(value)
            for part, value in zip(self.answers, responses, strict=True)
        )


def _item(record: dict[str, Any]) -> LearningItem:
    return LearningItem(
        id=record["id"],
        section_id=record["sectionId"],
        competency_id=record["competencyId"],
        prerequisite_ids=tuple(record["prerequisiteIds"]),
        mode=record["mode"],
        difficulty=record["difficulty"],
        stem=record["stem"],
        answers=tuple(
            AnswerPart(
                part["label"],
                Fraction(part["value"]),
                Fraction(part.get("absoluteTolerance", 0)),
            )
            for part in record["answers"]
        ),
        misconception_tags=tuple(record["misconceptionTags"]),
        hints=tuple(record["hints"]),
        worked_solution=record["workedSolution"],
        provenance=record["provenance"].copy(),
        verification=record["verification"].copy(),
    )


def _normalize(text: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


def _registry_errors(
    item: LearningItem, sections: dict, prerequisites: dict
) -> list[str]:
    section = sections.get(item.section_id)
    errors = []
    if section is None or item.competency_id not in section["competencyIds"]:
        errors.append(f"{item.id}: competency is outside its registered section")
    if set(item.prerequisite_ids) != prerequisites.get(item.competency_id, set()):
        errors.append(f"{item.id}: prerequisites differ from the registry")
    return errors


def _verification_errors(
    item: LearningItem, raw: dict, digests: dict, course_id: str
) -> list[str]:
    errors = []
    fixture = item.verification["fixture"]
    if (
        f"bank:{course_id.removeprefix('course:')}:{item.section_id.rsplit(':', 1)[-1]}:{fixture}:v1"
        != item.id
    ):
        errors.append(f"{item.id}: ID must match the course, section and fixture")
    check = E078_CHECKS.get(fixture)
    if check is None or check() != tuple(answer.value for answer in item.answers):
        errors.append(
            f"{item.id}: answer key does not match an exact verification fixture"
        )
    if digests.get(item.id) != sha256_json(canonicalize(raw)):
        errors.append(f"{item.id}: verified digest does not match the item")
    if len({_normalize(answer.label) for answer in item.answers}) != len(item.answers):
        errors.append(f"{item.id}: duplicate answer labels")
    return errors


def _sections_and_prerequisites(repo_root: Path, course_id: str) -> tuple[dict, dict]:
    registry = load_registry(repo_root)
    try:
        course = registry.get_course(course_id)
    except KeyError as error:
        raise CorpusAdmissionError(
            [f"unknown learning corpus course {course_id}"]
        ) from error
    sections = {
        section["id"]: section
        for chapter in course["chapters"]
        for section in chapter["sections"]
    }
    prerequisites = defaultdict(set)
    for edge in registry.to_dict()["prerequisiteEdges"]:
        prerequisites[edge["toCompetencyId"]].add(edge["fromCompetencyId"])
    return sections, prerequisites


def _duplicate_errors(item: LearningItem, seen: dict[str, set[str]]) -> list[str]:
    keys = {
        _ITEM_ID: item.id,
        "prompt": _normalize(item.stem),
        "verification fixture": item.verification["fixture"],
    }
    errors = []
    for kind, key in keys.items():
        if key in seen[kind]:
            errors.append(f"{item.id}: duplicate {kind}")
        seen[kind].add(key)
    return errors


def _validate_release_schema(payload: dict, repo_root: Path, source: str) -> None:
    try:
        validate_against_schema(
            payload, "learning-corpus-v1.json", repo_root=repo_root, source=source
        )
    except CorpusSchemaError as error:
        raise CorpusAdmissionError(str(error).splitlines()) from error


def admit_learning_payload(
    payload: dict[str, Any], *, repo_root: Path, source: str
) -> tuple[LearningItem, ...]:
    """Reject the entire release if any item fails admission."""
    _validate_release_schema(payload, repo_root, source)
    course_id = payload["courseId"]
    sections, prerequisites = _sections_and_prerequisites(repo_root, course_id)
    digests = payload["verifiedDigests"]
    errors: list[str] = []
    items: list[LearningItem] = []
    seen: dict[str, set[str]] = {
        _ITEM_ID: set(),
        "prompt": set(),
        "verification fixture": set(),
    }
    for raw in payload["items"]:
        item = _item(raw)
        errors.extend(_duplicate_errors(item, seen))
        errors.extend(_registry_errors(item, sections, prerequisites))
        errors.extend(_verification_errors(item, raw, digests, course_id))
        items.append(item)
    if set(digests) != seen[_ITEM_ID]:
        errors.append(f"{source}: verified digest membership differs from the item IDs")
    if errors:
        raise CorpusAdmissionError(errors)
    return tuple(items)


def load_e078_corpus(repo_root: Path | None = None) -> tuple[LearningItem, ...]:
    root = repo_root or find_repo_root()
    source = root / CORPUS_PATH
    try:
        payload = json.loads(source.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise CorpusAdmissionError(
            [f"{CORPUS_PATH}: could not read release: {error}"]
        ) from error
    return admit_learning_payload(payload, repo_root=root, source=str(CORPUS_PATH))
