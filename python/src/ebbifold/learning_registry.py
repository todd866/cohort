"""Versioned curriculum registry loading, validation, and navigation."""

from __future__ import annotations

import copy
import json
from collections import defaultdict, deque
from functools import lru_cache
from pathlib import Path
from typing import Any

import jsonschema

REGISTRY_SCHEMA = "course-competency-registry-v1.json"
REGISTRY_DATA = Path("curriculum/catalog-202607.json")


class RegistryValidationError(ValueError):
    """Fail-closed rejection of an invalid learning registry."""

    def __init__(self, errors: list[str]):
        self.errors = errors
        super().__init__("\n".join(errors[:20]))


def _contains_registry(path: Path) -> bool:
    return (path / "schemas" / REGISTRY_SCHEMA).is_file() and (path / REGISTRY_DATA).is_file()


def _find_repo_root(start: Path | None = None) -> Path:
    current = (start or Path(__file__)).resolve()
    if current.is_file():
        current = current.parent
    for candidate in (current, *current.parents):
        if _contains_registry(candidate):
            return candidate
    packaged = Path(__file__).resolve().parent / "data"
    if _contains_registry(packaged):
        return packaged
    raise FileNotFoundError("could not locate the ebbifold curriculum registry")


@lru_cache(maxsize=8)
def _validator_for(path_text: str) -> jsonschema.Draft202012Validator:
    schema = json.loads(Path(path_text).read_text(encoding="utf-8"))
    jsonschema.Draft202012Validator.check_schema(schema)
    return jsonschema.Draft202012Validator(
        schema, format_checker=jsonschema.FormatChecker()
    )


def _check_section_competencies(context: dict[str, Any], course: dict, section: dict) -> None:
    for competency_id in section["competencyIds"]:
        competency = context["competencies"].get(competency_id)
        if competency is None:
            context["errors"].append(f"{context['source']}: section {section['id']} has unknown competency {competency_id}")
        elif competency["courseId"] != course["id"]:
            context["errors"].append(f"{context['source']}: section {section['id']} references competency {competency_id} from another course")


def _check_section_resources(context: dict[str, Any], course: dict, section: dict) -> None:
    for resource_id in section["resourceIds"]:
        resource = context["resources"].get(resource_id)
        if resource is None:
            context["errors"].append(f"{context['source']}: section {section['id']} has unknown resource {resource_id}")
        elif resource["sectionId"] != section["id"]:
            context["errors"].append(f"{context['source']}: section {section['id']} has mismatched resource {resource_id}")
        elif resource["courseId"] != course["id"]:
            context["errors"].append(f"{context['source']}: section {section['id']} has mismatched resource {resource_id}")


def _check_section(context: dict[str, Any], course: dict, chapter: dict, section: dict) -> None:
    context["register"](section, f"chapter {chapter['id']} section")
    context["sections"][section["id"]] = (course["id"], chapter["id"], section)
    _check_section_competencies(context, course, section)
    _check_section_resources(context, course, section)


def _check_chapter(context: dict[str, Any], course: dict, chapter: dict) -> None:
    context["register"](chapter, f"course {course['id']} chapter")
    for section in chapter["sections"]:
        _check_section(context, course, chapter, section)
    for path in chapter["learningPaths"]:
        context["register"](path, f"chapter {chapter['id']} learning path")
        for section_id in path["sectionIds"]:
            section = context["sections"].get(section_id)
            if section is None or section[1] != chapter["id"]:
                context["errors"].append(f"{context['source']}: learning path {path['id']} has unknown or out-of-chapter section {section_id}")


def _check_course(context: dict[str, Any], course: dict) -> None:
    errors, source = context["errors"], context["source"]
    if course["code"] in context["course_codes"]:
        errors.append(f"{source}: duplicate course code {course['code']!r}")
    context["course_codes"].add(course["code"])
    track = context["tracks"].get(course["trackId"])
    if track is None:
        errors.append(f"{source}: course {course['id']} has unknown track {course['trackId']}")
    elif track["kind"] != "curriculum-grouping":
        errors.append(f"{source}: course {course['id']} has non-curriculum track {course['trackId']}")
    if course["seriesId"] not in context["series"]:
        errors.append(f"{source}: course {course['id']} has unknown series {course['seriesId']}")
    for chapter in course["chapters"]:
        _check_chapter(context, course, chapter)


def _register_and_check_courses(context: dict[str, Any]) -> None:
    payload = context["payload"]
    for collection in ("tracks", "series", "courses", "competencies", "prerequisiteEdges", "lessons", "practiceSessions", "labs", "mediaAssets", "resources", "assessments"):
        for index, record in enumerate(payload[collection]):
            context["register"](record, f"{collection}[{index}]")
    for index, textbook in enumerate(payload.get("textbooks", [])):
        context["register"](textbook, f"textbooks[{index}]")
    for course in payload["courses"]:
        _check_course(context, course)


def _check_competencies_and_resources(context: dict[str, Any]) -> None:
    payload = context["payload"]
    source = context["source"]
    errors = context["errors"]
    courses = context["courses"]
    for competency in payload["competencies"]:
        if competency["courseId"] not in courses:
            errors.append(
                f"{source}: competency {competency['id']} has unknown course {competency['courseId']}"
            )
    for resource in payload["resources"]:
        _check_resource(context, resource)


def _check_resource(context: dict[str, Any], resource: dict) -> None:
    if resource["contentCoverage"] == "published":
        _check_published_resource(context, resource)
    _check_resource_links(context, resource)


def _check_published_resource(context, resource):
    if resource["contentRef"]:
        return
    if resource["mediaAssetId"]:
        return
    context["errors"].append(f"{context['source']}: published resource {resource['id']} has no content reference")


def _check_resource_links(context: dict[str, Any], resource: dict) -> None:
    source = context["source"]
    errors = context["errors"]
    sections = context["sections"]
    media_assets = context["media_assets"]
    section = sections.get(resource["sectionId"])
    if section is None or section[0] != resource["courseId"]:
        errors.append(
            f"{source}: resource {resource['id']} has unknown or mismatched "
            f"section {resource['sectionId']}"
        )
    elif resource["id"] not in section[2]["resourceIds"]:
        errors.append(
            f"{source}: resource {resource['id']} is not linked from "
            f"section {resource['sectionId']}"
        )
    asset_id = resource["mediaAssetId"]
    if asset_id is not None and asset_id not in media_assets:
        errors.append(
            f"{source}: resource {resource['id']} has unknown media asset {asset_id}"
        )


def _check_learning_records(context: dict[str, Any]) -> None:
    payload = context["payload"]
    for collection in ("lessons", "practiceSessions", "labs", "assessments"):
        for record in payload[collection]:
            _check_learning_record(context, collection, record)


def _check_learning_record(context: dict[str, Any], collection: str, record: dict) -> None:
    source = context["source"]
    errors = context["errors"]
    courses = context["courses"]
    sections = context["sections"]
    section = sections.get(record["sectionId"])
    if record["courseId"] not in courses:
        errors.append(
            f"{source}: {collection[:-1]} {record['id']} has unknown course {record['courseId']}"
        )
    if section is None or section[0] != record["courseId"]:
        errors.append(
            f"{source}: {collection[:-1]} {record['id']} has unknown or mismatched "
            f"section {record['sectionId']}"
        )
    _check_record_competencies(context, collection, record, section)


def _check_record_competencies(context, collection, record, section):
    source = context["source"]
    errors = context["errors"]
    competencies = context["competencies"]
    for competency_id in record.get("competencyIds", []):
        competency = competencies.get(competency_id)
        if competency is None:
            errors.append(
                f"{source}: {collection[:-1]} {record['id']} has "
                f"unknown competency {competency_id}"
            )
        elif competency["courseId"] != record["courseId"]:
            errors.append(
                f"{source}: {collection[:-1]} {record['id']} references "
                f"competency {competency_id} from another course"
            )
        elif section is not None and competency_id not in section[2]["competencyIds"]:
            errors.append(
                f"{source}: {collection[:-1]} {record['id']} references "
                f"competency {competency_id} outside section {record['sectionId']}"
            )


def _check_outline_node(
    context: dict[str, Any],
    textbook: dict,
    node: dict,
    node_ids: set[str],
) -> None:
    source = context["source"]
    errors = context["errors"]
    if node["id"] in node_ids:
        errors.append(f"{source}: textbook {textbook['id']} has duplicate outline node {node['id']}")
    node_ids.add(node["id"])
    section_id = node["sectionId"]
    if section_id is not None:
        section = context["sections"].get(section_id)
        if section is None:
            errors.append(
                f"{source}: outline node {node['id']} links unknown section {section_id}"
            )
        elif section[0] not in textbook["courseIds"]:
            errors.append(
                f"{source}: outline node {node['id']} links section {section_id} "
                f"outside the textbook's courses"
            )
    start, end = node["pages"]["start"], node["pages"]["end"]
    if start is not None and end is not None and end < start:
        errors.append(
            f"{source}: outline node {node['id']} has page end {end} before start {start}"
        )
    for child in node["children"]:
        if child["kind"] == "chapter" and node["kind"] != "unit":
            errors.append(
                f"{source}: outline node {node['id']} nests a chapter inside a {node['kind']}"
            )
    for child in node["children"]:
        _check_outline_node(context, textbook, child, node_ids)


def _check_textbooks(context: dict[str, Any]) -> None:
    source = context["source"]
    errors = context["errors"]
    for textbook in context["payload"].get("textbooks", []):
        for course_id in textbook["courseIds"]:
            if course_id not in context["courses"]:
                errors.append(
                    f"{source}: textbook {textbook['id']} has unknown course {course_id}"
                )
        node_ids: set[str] = set()
        for node in textbook["outline"]:
            _check_outline_node(context, textbook, node, node_ids)


def _check_prerequisites(context: dict[str, Any]) -> None:
    payload = context["payload"]
    source = context["source"]
    errors = context["errors"]
    competencies = context["competencies"]
    payload["prerequisiteEdges"]
    graph: dict[str, set[str]] = defaultdict(set)
    indegree = {competency_id: 0 for competency_id in competencies}
    _add_prerequisite_edges(context, graph, indegree)
    if _has_cycle(graph, indegree):
        errors.append(f"{source}: prerequisite references contain a cycle")


def _add_prerequisite_edges(context, graph, indegree):
    edges = context["payload"]["prerequisiteEdges"]
    competencies = context["competencies"]
    source = context["source"]
    errors = context["errors"]
    for edge in edges:
        before = edge["fromCompetencyId"]
        after = edge["toCompetencyId"]
        if before not in competencies:
            errors.append(f"{source}: prerequisite {edge['id']} has unknown competency {before}")
        if after not in competencies:
            errors.append(f"{source}: prerequisite {edge['id']} has unknown competency {after}")
        if before not in competencies or after not in competencies:
            continue
        if after not in graph[before]:
            graph[before].add(after)
            indegree[after] += 1


def _has_cycle(graph, indegree):
    ready = deque(node for node, degree in indegree.items() if degree == 0)
    visited = 0
    while ready:
        node = ready.popleft()
        visited += 1
        for successor in graph[node]:
            indegree[successor] -= 1
            if indegree[successor] == 0:
                ready.append(successor)
    return visited != len(indegree)


def _check_catalog_totals(context: dict[str, Any]) -> None:
    payload = context["payload"]
    source = context["source"]
    errors = context["errors"]
    courses = context["courses"]
    if len(courses) != payload["catalog"]["courseCount"]:
        errors.append(
            f"{source}: catalog declares {payload['catalog']['courseCount']} courses "
            f"but contains {len(courses)}"
        )
    total_credits = sum(course["creditUnits"] for course in payload["courses"])
    if total_credits != payload["catalog"]["creditUnitTotal"]:
        errors.append(
            f"{source}: catalog declares {payload['catalog']['creditUnitTotal']} credit units "
            f"but contains {total_credits}"
        )


def _validate_schema(payload: dict, repo_root: Path | None, source: str) -> None:
    root = repo_root or _find_repo_root()
    schema_path = root / "schemas" / REGISTRY_SCHEMA
    validator = _validator_for(str(schema_path))
    schema_errors = sorted(
        validator.iter_errors(payload), key=lambda error: list(error.absolute_path)
    )
    if schema_errors:
        details = []
        for error in schema_errors:
            location = ".".join(str(part) for part in error.absolute_path) or "(root)"
            details.append(
                f"{source}: {location}: schema constraint {error.validator!r} failed"
            )
        raise RegistryValidationError(details)


def _registry_context(payload, source, errors, register):
    context = {"payload": payload, "source": source, "errors": errors, "register": register,
               "sections": {}, "course_codes": set()}
    for name, key in (("tracks", "tracks"), ("series", "series"), ("courses", "courses"),
                      ("competencies", "competencies"), ("resources", "resources"), ("media_assets", "mediaAssets")):
        context[name] = {item["id"]: item for item in payload[key]}
    return context


def validate_registry(
    payload: dict[str, Any],
    *,
    repo_root: Path | None = None,
    source: str = "<memory>",
) -> None:
    """Validate a registry's schema, identifiers, references, totals, and DAG."""
    _validate_schema(payload, repo_root, source)

    errors: list[str] = []
    ids: set[str] = set()

    def register(record: dict[str, Any], location: str) -> None:
        record_id = record["id"]
        if record_id in ids:
            errors.append(f"{source}: duplicate id {record_id!r} at {location}")
        ids.add(record_id)

    context = _registry_context(payload, source, errors, register)
    _register_and_check_courses(context)
    _check_competencies_and_resources(context)
    _check_learning_records(context)
    _check_textbooks(context)
    _check_prerequisites(context)
    _check_catalog_totals(context)

    if errors:
        raise RegistryValidationError(errors)


class LearningRegistry:
    """Validated read-only-by-convention view for curriculum consumers."""

    def __init__(self, payload: dict[str, Any]):
        self._data = copy.deepcopy(payload)

    @property
    def catalog(self) -> dict[str, Any]:
        return copy.deepcopy(self._data["catalog"])

    def to_dict(self) -> dict[str, Any]:
        return copy.deepcopy(self._data)

    def list_courses(self, *, track_id: str | None = None) -> list[dict[str, Any]]:
        return [
            copy.deepcopy(course)
            for course in self._data["courses"]
            if track_id is None or course["trackId"] == track_id
        ]

    def get_course(self, course_id_or_code: str) -> dict[str, Any]:
        for course in self._data["courses"]:
            if course["id"] == course_id_or_code or course["code"] == course_id_or_code:
                return copy.deepcopy(course)
        raise KeyError(course_id_or_code)

    def get_section(self, section_id: str) -> dict[str, Any]:
        for course in self._data["courses"]:
            match = self._find_course_section(course, section_id)
            if match is not None:
                return match
        raise KeyError(section_id)

    def _find_course_section(self, course: dict, section_id: str) -> dict | None:
        for chapter in course["chapters"]:
            for section in chapter["sections"]:
                if section["id"] == section_id:
                    return self._section_view(course, chapter, section)
        return None

    def _section_view(self, course: dict, chapter: dict, section: dict) -> dict[str, Any]:
        section_id = section["id"]
        competency_ids = set(section["competencyIds"])
        resource_ids = set(section["resourceIds"])
        resources = [item for item in self._data["resources"] if item["id"] in resource_ids]
        asset_ids = {item["mediaAssetId"] for item in resources}
        result = {
            "course": {key: value for key, value in course.items() if key != "chapters"},
            "chapter": {key: value for key, value in chapter.items() if key != "sections"},
            "section": section,
            "competencies": [item for item in self._data["competencies"] if item["id"] in competency_ids],
            "resources": resources,
            "mediaAssets": [item for item in self._data["mediaAssets"] if item["id"] in asset_ids],
            "prerequisiteEdges": self._section_edges(competency_ids),
            "learningPaths": self._section_paths(chapter, section_id),
        }
        result.update(self._section_records(section_id))
        return copy.deepcopy(result)

    def _section_records(self, section_id: str) -> dict:
        return {collection: [item for item in self._data[collection] if item["sectionId"] == section_id]
                for collection in ("lessons", "practiceSessions", "labs", "assessments")}

    def _section_edges(self, competency_ids: set[str]) -> list[dict]:
        return [edge for edge in self._data["prerequisiteEdges"]
                if edge["fromCompetencyId"] in competency_ids
                or edge["toCompetencyId"] in competency_ids]

    def _section_paths(self, chapter: dict, section_id: str) -> list[dict]:
        return [path for path in chapter["learningPaths"] if section_id in path["sectionIds"]]

    def list_subjects(self) -> list[dict[str, Any]]:
        """Human-readable subject groupings (curriculum tracks) in catalog order."""
        return [
            copy.deepcopy(track)
            for track in self._data["tracks"]
            if track["kind"] == "curriculum-grouping"
        ]

    def list_textbooks(self, course_id_or_code: str | None = None) -> list[dict[str, Any]]:
        textbooks = self._data.get("textbooks", [])
        if course_id_or_code is None:
            return copy.deepcopy(textbooks)
        course = self.get_course(course_id_or_code)
        return copy.deepcopy(
            [textbook for textbook in textbooks if course["id"] in textbook["courseIds"]]
        )

    def get_textbook(self, textbook_id: str) -> dict[str, Any]:
        for textbook in self._data.get("textbooks", []):
            if textbook["id"] == textbook_id:
                return copy.deepcopy(textbook)
        raise KeyError(textbook_id)

    def subject_path(self, course_id_or_code: str) -> dict[str, Any]:
        """Resolve subject -> course navigation with the human-readable names."""
        course = self.get_course(course_id_or_code)
        track = next(
            (track for track in self._data["tracks"] if track["id"] == course["trackId"]),
            None,
        )
        return {
            "subject": copy.deepcopy(track) if track else None,
            "course": {key: value for key, value in course.items() if key != "chapters"},
            "textbooks": self.list_textbooks(course["id"]),
        }


def load_registry(repo_root: Path | None = None) -> LearningRegistry:
    """Load and validate the committed catalog manifest."""
    root = repo_root or _find_repo_root()
    path = root / REGISTRY_DATA
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise RegistryValidationError([f"{path}: could not read registry: {error}"]) from error
    validate_registry(payload, repo_root=root, source=str(path))
    return LearningRegistry(payload)
