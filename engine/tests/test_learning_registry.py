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


def test_pytorch_and_cuda_enrichment_competencies_are_registered_without_official_alignment() -> None:
    registry = load_registry(REPO_ROOT)
    competencies = {item["id"]: item for item in registry.to_dict()["competencies"]}
    expected = {
        "competency:e077:enrichment:pytorch-tensor-operations": "course:e077",
        "competency:e077:enrichment:pytorch-autograd": "course:e077",
        "competency:c952:enrichment:cuda-thread-indexing": "course:c952",
        "competency:c952:enrichment:gpu-memory-transfers": "course:c952",
        "competency:c952:enrichment:cuda-benchmarking": "course:c952",
    }
    for competency_id, course_id in expected.items():
        assert competencies[competency_id]["courseId"] == course_id
        assert competencies[competency_id]["officialAlignment"] == "unknown"
        assert "independent enrichment" in competencies[competency_id]["title"].lower()

    edges = registry.to_dict()["prerequisiteEdges"]
    assert any(
        edge["fromCompetencyId"] == "competency:e077:enrichment:pytorch-tensor-operations"
        and edge["toCompetencyId"] == "competency:e077:enrichment:pytorch-autograd"
        for edge in edges
    )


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


def _textbook(textbook_id: str, course_ids: list[str], outline: list[dict]) -> dict:
    return {
        "id": textbook_id,
        "title": "Test textbook",
        "courseIds": course_ids,
        "edition": {
            "designation": "test edition",
            "publisher": None,
            "publicationYear": None,
            "verification": "unknown",
        },
        "accessRights": {"redistribution": "restricted", "note": "test fixture"},
        "provenance": {"source": "test fixture", "locator": "test", "url": None},
        "outlineCoverage": "partial",
        "outline": outline,
    }


def _node(
    node_id: str,
    kind: str,
    source_number: str,
    *,
    section_id: str | None = None,
    children: list[dict] | None = None,
    start: int | None = None,
    end: int | None = None,
) -> dict:
    return {
        "id": node_id,
        "kind": kind,
        "sourceNumber": source_number,
        "title": node_id,
        "verification": "verified",
        "sectionId": section_id,
        "pages": {"start": start, "end": end, "verification": "unknown"},
        "children": children or [],
    }


def test_e078_textbook_outline_is_verified_and_linked() -> None:
    registry = load_registry(REPO_ROOT)
    textbooks = registry.list_textbooks("E078")
    assert len(textbooks) == 1
    textbook = textbooks[0]
    assert textbook["id"] == "textbook:e078:zybooks-calculus-ii"
    assert textbook["accessRights"]["redistribution"] == "restricted"
    assert textbook["outlineCoverage"] == "partial"
    chapters = textbook["outline"]
    assert [chapter["sourceNumber"] for chapter in chapters] == list("2345678")
    assert all(chapter["kind"] == "chapter" for chapter in chapters)
    chapter2 = chapters[0]
    assert chapter2["title"] == "Integration"
    section21 = chapter2["children"][0]
    assert section21["sourceNumber"] == "2.1"
    assert section21["title"] == "Approximating Areas"
    assert section21["verification"] == "verified"
    assert section21["sectionId"] == "section:e078:2.1"
    # every outline section link resolves to a canonical registry section
    linked = [
        child["sectionId"]
        for chapter in chapters
        for child in chapter["children"]
        if child["sectionId"] is not None
    ]
    for section_id in linked:
        assert registry.get_section(section_id)["section"]["id"] == section_id
    # page-level data is honestly unknown for rasterized prints
    assert section21["pages"]["verification"] == "unknown"
    assert section21["pages"]["start"] is None


def test_subject_navigation_uses_readable_names() -> None:
    registry = load_registry(REPO_ROOT)
    subjects = registry.list_subjects()
    names = [subject["name"] for subject in subjects]
    assert "Mathematics" in names
    path = registry.subject_path("E078")
    assert path["subject"]["name"] == "Mathematics"
    assert path["course"]["code"] == "E078"
    assert path["course"]["title"] == "Calculus II for Engineers"
    assert len(path["textbooks"]) == 1


def test_registry_accepts_nested_subsections_and_multiple_textbooks() -> None:
    payload = _payload()
    deep = _node(
        "outline:test:2.1", "section", "2.1",
        section_id="section:e078:2.1",
        children=[
            _node(
                "outline:test:2.1.1", "subsection", "2.1.1",
                children=[_node("outline:test:2.1.1.1", "subsection", "2.1.1.1")],
            )
        ],
    )
    chapter = _node("outline:test:2", "chapter", "2", children=[deep])
    payload.setdefault("textbooks", []).append(
        _textbook("textbook:test:second-e078-source", ["course:e078"], [chapter])
    )
    validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_rejects_chapter_nested_inside_section() -> None:
    payload = _payload()
    section_with_chapter = _node(
        "outline:test:9.1", "section", "9.1",
        section_id="section:e078:2.1",
        children=[_node("outline:test:9.1.x", "chapter", "X")],
    )
    chapter = _node("outline:test:9", "chapter", "9", children=[section_with_chapter])
    payload.setdefault("textbooks", []).append(
        _textbook("textbook:test:nested-chapter-source", ["course:e078"], [chapter])
    )
    with pytest.raises(RegistryValidationError, match="nests a chapter inside a section"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_fails_closed_for_duplicate_outline_nodes() -> None:
    payload = _payload()
    child = _node("outline:test:dup", "section", "2.1", section_id="section:e078:2.1")
    chapter = _node("outline:test:2", "chapter", "2", children=[child, copy.deepcopy(child)])
    payload.setdefault("textbooks", []).append(
        _textbook("textbook:test:dup", ["course:e078"], [chapter])
    )
    with pytest.raises(RegistryValidationError, match="duplicate outline node"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_fails_closed_for_unknown_outline_section_link() -> None:
    payload = _payload()
    child = _node("outline:test:bad", "section", "9.9", section_id="section:e078:9.9")
    chapter = _node("outline:test:9", "chapter", "9", children=[child])
    payload.setdefault("textbooks", []).append(
        _textbook("textbook:test:bad-link", ["course:e078"], [chapter])
    )
    with pytest.raises(RegistryValidationError, match="links unknown section"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_fails_closed_for_cross_course_outline_link() -> None:
    payload = _payload()
    child = _node("outline:test:x", "section", "2.1", section_id="section:e078:2.1")
    chapter = _node("outline:test:2", "chapter", "2", children=[child])
    payload.setdefault("textbooks", []).append(
        _textbook("textbook:test:cross-course", ["course:e077"], [chapter])
    )
    with pytest.raises(RegistryValidationError, match="outside the textbook's courses"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_fails_closed_for_inverted_page_ranges() -> None:
    payload = _payload()
    child = _node(
        "outline:test:pages", "section", "2.1",
        section_id="section:e078:2.1", start=120, end=100,
    )
    chapter = _node("outline:test:2", "chapter", "2", children=[child])
    payload.setdefault("textbooks", []).append(
        _textbook("textbook:test:pages", ["course:e078"], [chapter])
    )
    with pytest.raises(RegistryValidationError, match="page end 100 before start 120"):
        validate_registry(payload, repo_root=REPO_ROOT)


def test_registry_fails_closed_for_unknown_textbook_course() -> None:
    payload = _payload()
    payload.setdefault("textbooks", []).append(
        _textbook("textbook:test:no-course", ["course:nonexistent"], [])
    )
    with pytest.raises(RegistryValidationError, match="unknown course"):
        validate_registry(payload, repo_root=REPO_ROOT)
