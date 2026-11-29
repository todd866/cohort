from __future__ import annotations

import copy
from pathlib import Path

import pytest

from ebbifold.learning_registry import (
    RegistryValidationError,
    load_registry,
    validate_registry,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
BASELINE_CREDIT_UNITS = {
    "E067": 4,
    "E078": 3,
    "E079": 3,
    "C955": 3,
    "E071": 3,
    "C960": 4,
    "E082": 3,
    "E083": 3,
    "E077": 3,
    "E081": 3,
    "D499": 3,
    "E087": 3,
    "E088": 3,
    "E089": 3,
    "E090": 3,
    "E066": 3,
    "D276": 3,
    "D197": 1,
    "E080": 3,
    "E084": 3,
    "E085": 3,
    "C949": 4,
    "C950": 4,
    "D284": 4,
    "D426": 3,
    "D495": 4,
    "D494": 2,
    "D501": 2,
    "D315": 3,
    "C952": 3,
    "D430": 3,
    "E086": 3,
    "D459": 3,
    "D843": 3,
    "D844": 1,
    "E068": 3,
    "C458": 4,
    "D270": 3,
    "D268": 3,
    "C963": 3,
}


def _payload() -> dict:
    return load_registry(REPO_ROOT).to_dict()


def _edge(edge_id: str, before: str, after: str) -> dict:
    return {
        "id": edge_id,
        "fromCompetencyId": before,
        "toCompetencyId": after,
        "provenance": {"source": "test fixture", "locator": "test", "url": None},
    }


def test_catalog_is_complete_and_tracks_are_data_driven() -> None:
    registry = load_registry(REPO_ROOT)
    courses = registry.list_courses()
    assert registry.catalog["version"] == "202607"
    assert len(courses) == 40
    assert len({course["code"] for course in courses}) == 40
    assert sum(course["creditUnits"] for course in courses) == 121
    assert {course["code"]: course["creditUnits"] for course in courses} == BASELINE_CREDIT_UNITS
    assert len(registry.list_courses(track_id="track:mathematics")) == 8
    assert {
        track["id"]
        for track in registry.to_dict()["tracks"]
        if track["kind"] == "independent-enrichment"
    } == {
        "track:python",
        "track:rust",
        "track:julia",
        "track:sql",
        "track:csharp",
        "track:web",
    }


def test_registry_navigation_reaches_e078_section_resources_and_learning_contracts() -> None:
    registry = load_registry(REPO_ROOT)
    course = registry.get_course("E078")
    section = registry.get_section("section:e078:2.1")

    assert course["id"] == "course:e078"
    assert section["chapter"]["title"] == "Integration"
    assert section["section"]["title"] == "Approximating Areas"
    assert {resource["type"] for resource in section["resources"]} == {
        "study-notes",
        "worked-example",
        "practice-problem",
        "flashcards",
        "mastery-check",
        "programming-exercise",
        "visualization",
    }
    for resource in section["resources"]:
        if resource["type"] == "flashcards":
            assert resource["contentCoverage"] == "planned"
        else:
            assert resource["contentCoverage"] == "verified"
            path = resource["contentRef"].split("#", 1)[0]
            assert (REPO_ROOT / path).is_file()
    assert len(section["competencies"]) == 9
    assert section["labs"][0]["language"] == "python"
    assert section["practiceSessions"][0]["assistedCompletionSeparate"] is True
    assert section["assessments"][0]["independentMastery"] is True
    assert section["learningPaths"][0]["orderingSemantics"] == "source-outline"


def test_registry_fails_closed_for_duplicate_ids() -> None:
    payload = _payload()
    payload["courses"][1]["id"] = payload["courses"][0]["id"]

    with pytest.raises(RegistryValidationError, match="duplicate id"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_fails_closed_for_dangling_competencies() -> None:
    payload = _payload()
    payload["courses"][1]["chapters"] = [
        {
            "id": "chapter:test",
            "title": "Test",
            "provenance": {"source": "test fixture", "locator": "test", "url": None},
            "sectionsCoverage": "known",
            "sections": [
                {
                    "id": "section:test",
                    "title": "Test",
                    "contentCoverage": "planned",
                    "competencyIds": ["competency:missing"],
                    "resourceIds": [],
                }
            ],
            "learningPaths": [],
        }
    ]
    payload["courses"][1]["chapterCoverage"] = "known"

    with pytest.raises(RegistryValidationError, match="unknown competency"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_fails_closed_for_prerequisite_cycles() -> None:
    payload = _payload()
    first, second = [item["id"] for item in payload["competencies"][:2]]
    payload["prerequisiteEdges"] = [
        _edge("prerequisite:test:1", first, second),
        _edge("prerequisite:test:2", second, first),
    ]

    with pytest.raises(RegistryValidationError, match="contain a cycle"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_fails_closed_for_cross_course_lesson_competencies() -> None:
    payload = _payload()
    payload["competencies"].append(
        {
            "id": "competency:e077:test",
            "courseId": "course:e077",
            "title": "Foreign course competency",
            "contentCoverage": "planned",
            "officialAlignment": "unknown",
            "provenance": {"source": "test fixture", "locator": "test", "url": None},
        }
    )
    payload["lessons"][0]["competencyIds"] = ["competency:e077:test"]

    with pytest.raises(RegistryValidationError, match="another course"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_fails_closed_for_dangling_resource_sections() -> None:
    payload = _payload()
    payload["resources"][0]["sectionId"] = "section:missing"

    with pytest.raises(RegistryValidationError, match="unknown or mismatched section"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_schema_rejects_unknown_chapter_details() -> None:
    payload = copy.deepcopy(_payload())
    index = next(i for i, course in enumerate(payload["courses"]) if course["code"] == "E078")
    payload["courses"][index]["chapterCoverage"] = "unknown"

    with pytest.raises(RegistryValidationError, match=rf"courses\.{index}\.chapters"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_rejects_unusable_published_resource():
    payload = _payload()
    payload["resources"][0]["contentCoverage"] = "published"
    payload["resources"][0]["contentRef"] = None
    with pytest.raises(RegistryValidationError, match="no content reference"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_rejects_independent_track_for_catalog_course():
    payload = _payload()
    payload["courses"][0]["trackId"] = "track:python"
    with pytest.raises(RegistryValidationError, match="non-curriculum track"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_rejects_wrong_section_resource():
    payload = _payload()
    course = next(course for course in payload["courses"] if course["code"] == "E078")
    chapter = next(chapter for chapter in course["chapters"] if chapter["sections"])
    section = chapter["sections"][0]
    duplicate = copy.deepcopy(section)
    duplicate["id"] = "section:e078:other"
    chapter["sections"].append(duplicate)
    with pytest.raises(RegistryValidationError, match="mismatched resource"):
        validate_registry(payload, repo_root=REPO_ROOT)



def test_registry_accepts_new_version_with_consistent_totals():
    payload = _payload()
    payload["catalog"]["version"] = "202610"
    validate_registry(payload, repo_root=REPO_ROOT)
