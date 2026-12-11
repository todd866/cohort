"""Shared parsing and manifest helpers for corpus loaders."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from pydantic import ValidationError

from .schema import REVIEW_FIXTURE_ROOT, find_repo_root

JSON_GLOB = "*.json"


def open_content_root(root: str | Path | None = None) -> Path:
    if root is None:
        return find_repo_root() / REVIEW_FIXTURE_ROOT
    path = Path(root).resolve()
    repo = path.parent if path.name == "open-content" else path
    # Preserve callers that pass an older checkout or a standalone corpus.
    for candidate in (repo / REVIEW_FIXTURE_ROOT, path, path / "open-content"):
        if review_bank_root(candidate).is_dir() and (candidate / "modules").is_dir():
            return candidate
    raise FileNotFoundError(f"{path} is not an Ebbifold repository or review corpus directory")


def review_bank_root(content_root: Path) -> Path:
    bank = content_root / "question-bank"
    return bank if bank.is_dir() else content_root / "usmle" / "step1"


def _repo_relative(path: Path, repo_root: Path) -> str:
    relative = path.relative_to(repo_root).as_posix()
    prefix = "open-content/question-bank/"
    if relative.startswith(prefix):
        # Release fingerprints use the original logical source path.
        return "open-content/usmle/step1/" + relative.removeprefix(prefix)
    return relative

def _read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))

def _validation_error_messages(source: str, error: ValidationError) -> list[str]:
    messages = []
    for issue in error.errors():
        location = ".".join(str(part) for part in issue.get("loc", ())) or "(root)"
        messages.append(f"{source}: {location}: {issue.get('msg', 'invalid value')}")
    return messages

def _expect_manifest_object(raw: Any, path: Path, version: int) -> list[str]:
    if not isinstance(raw, dict):
        return [f"{path}: expected manifest object"]
    if raw.get("schemaVersion") != version:
        return [f"{path}: expected schemaVersion {version}"]
    return []

def _non_empty_string(value: Any) -> bool:
    return isinstance(value, str) and bool(value)


def _valid_id_list(value: Any) -> bool:
    if not isinstance(value, list) or not value:
        return False
    return all(_non_empty_string(item) for item in value)


def _id_list(raw: Any, key: str, path: Path) -> tuple[list[str], list[str]]:
    if not isinstance(raw, dict):
        return [], [f"{path}: {key} is unavailable because the manifest is not an object"]
    value = raw.get(key)
    if not _valid_id_list(value):
        return [], [f"{path}: {key} must be a non-empty string array"]
    duplicates = sorted({item for item in value if value.count(item) > 1})
    errors = [f"{path}: duplicate {key} entry {item}" for item in duplicates]
    return list(value), errors

def _read_question_manifest(
    path: Path, version: int, invalid_label: str
) -> tuple[Any, list[str], list[str]]:
    try:
        raw = _read_json(path)
    except (OSError, json.JSONDecodeError) as error:
        return {}, [], [f"{path}: invalid {invalid_label} ({error})"]
    errors = _expect_manifest_object(raw, path, version)
    question_ids, id_errors = _id_list(raw, "questionIds", path)
    errors.extend(id_errors)
    return raw, question_ids, errors
