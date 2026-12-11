"""The learner's submitted response, declared contributions and selected handwriting."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

LEARNER_ROLES = ("derivation", "implementation", "interpretation", "teach_back")


def required_text(value: str | None, label: str) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"Supply {label}.")
    return value.strip()


@dataclass(frozen=True)
class Submission:
    answer: str
    explanation: str
    help_used: str
    agent_roles: tuple[str, ...] = ()
    learner_roles: tuple[str, ...] = ()

    @property
    def independent(self) -> bool:
        return self.help_used.strip().casefold() == "none"

    def _validate_roles(self, agents: set[str], learners: set[str]) -> None:
        if (agents | learners).difference(LEARNER_ROLES):
            raise ValueError("Unknown contribution role.")
        if agents.intersection(learners):
            raise ValueError("A role can have only one declared author.")
        if agents and self.independent:
            raise ValueError("Describe the agent help used for this attempt.")

    def owners(self) -> dict[str, str]:
        agents, learners = set(self.agent_roles), set(self.learner_roles)
        self._validate_roles(agents, learners)
        learner_credit = "learner" if self.independent else "learner-with-help"
        return {
            **dict.fromkeys(LEARNER_ROLES, "not-submitted"),
            **dict.fromkeys(("scaffold", "fixtures", "tests"), "agent"),
            **dict.fromkeys({"derivation", "interpretation"} | learners, learner_credit),
            **dict.fromkeys(agents, "agent-created-or-edited"),
        }


@dataclass(frozen=True)
class PaperEntry:
    notebook: str | None = None
    file: Path | None = None
    original_id: int | None = None
    error_note: str | None = None

    def locator(self) -> str | None:
        if self.notebook is not None:
            return required_text(self.notebook, "a notebook locator")
        if self.file is None:
            raise ValueError("Supply a notebook page or select a local file.")
        return None

    def correction(self) -> str | None:
        if self.original_id is not None:
            return required_text(self.error_note, "a sentence explaining the error")
        if self.error_note is not None:
            raise ValueError("Choose an original for this correction.")
        return None

    def attachment(self) -> tuple[str | None, bytes | None]:
        if self.file is None:
            return None, None
        # The CLI accepts a file selected anywhere on the learner's machine.
        # Resolve its actual location and reject directories and devices.
        selected = self.file.expanduser().resolve(strict=True)
        if not selected.is_file():
            raise ValueError("Choose an existing regular handwriting file.")
        with selected.open("rb") as stream:
            return selected.name, stream.read()


def export_new_file(path: Path, contents: bytes) -> None:
    # Only the parent can already exist. Exclusive creation also rejects an
    # existing symlink or an output created by another process meanwhile.
    parent = path.expanduser().parent.resolve(strict=True)
    if not parent.is_dir() or path.name in {"", ".", ".."}:
        raise ValueError("Choose a new file in an existing private directory.")
    destination = parent / path.name
    with destination.open("xb") as stream:
        stream.write(contents)
