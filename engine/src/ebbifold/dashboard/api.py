"""The local course and topic dashboard. Launch with python -m ebbifold.dashboard.api."""

from __future__ import annotations

import argparse

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from ebbifold.review.check_catalog import BY_COURSE
from ebbifold.review.daily_items import PILOT

from . import daily_web
from .layout import SECTION_SLUGS, esc, link, material, shell, topic_url
from .materials import MaterialLibrary
from .navigation import (
    REPO_ROOT,
    course_materials,
    degree_tree,
    review_status,
    studio_index,
    study_route,
    topic_index,
    workspace_index,
)
from .reader import display_file

app = FastAPI(title="Ebbifold learning dashboard", docs_url=None, redoc_url=None)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["127.0.0.1", "localhost", "testserver"]
)
app.include_router(daily_web.router)


@app.exception_handler(ValueError)
async def invalid_submission(request: Request, error: ValueError):
    return HTMLResponse(
        shell(
            "Study input",
            "<h1>Study input</h1><p>" + esc(error) + "</p>" + link("Daily study", "/"),
        ),
        status_code=400,
    )


def _courses(rows: list[dict]) -> str:
    items = [
        f"<li>{link(c['subject_name'], '/subjects/' + c['subject_id'])} / "
        f"{link(c['code'] + ' · ' + c['title'], '/courses/' + c['id'])}</li>"
        for c in rows
    ]
    return "<ul>" + "".join(items) + "</ul>"


def _route_body() -> str:
    route = study_route()
    body = "<h2>Current courses</h2>" + _courses(route["current"])
    if route["selected"]:
        body += (
            "<details><summary>Other selected courses</summary>"
            + _courses(route["selected"])
            + "</details>"
        )
    remaining = (
        "Remaining requirements unconfirmed."
        if route["remaining_count"] is None
        else f"Remaining requirements: {esc(route['remaining_count'])}."
    )
    return (
        body
        + f"<p>Study route: {esc(route['status'])}. {remaining} "
        + link("Full catalog reference", "/catalog")
        + "</p>"
    )


@app.get("/", response_class=HTMLResponse)
def home() -> str:
    status = review_status()
    body = (
        "<h1>Daily study</h1>"
        + link("Start the calculator-free warm-up", "/daily/warmup")
        + daily_web.paper_prompt()
    )
    body += (
        link("E078 · Riemann sums lesson and Julia starter", topic_url(PILOT))
        + " · "
        + material("Preserve your handwriting", "docs/daily-study.md")
    )
    body += (
        "<h2>Independent review</h2>"
        + daily_web.retests(status)
        + daily_web.independent_start()
    )
    return shell("Daily study", body + _route_body())


@app.get("/catalog", response_class=HTMLResponse)
def catalog_page() -> str:
    tree = degree_tree()
    body = f"<h1>Degree catalog</h1><p>{tree['course_count']} courses · {tree['credit_units']} catalog credit units.</p>"
    body += "".join(
        "<h2>"
        + link(s["name"], "/subjects/" + s["track"] + "?catalog=true")
        + "</h2>"
        + _courses(s["courses"])
        for s in tree["subjects"]
    )
    return shell("Degree catalog", body)


@app.get("/subjects/{subject_id}", response_class=HTMLResponse)
def subject_page(subject_id: str, catalog: bool = False):
    subject = next(
        (s for s in degree_tree()["subjects"] if s["track"] == subject_id), None
    )
    if subject is None:
        raise HTTPException(404, "Unknown subject.")
    body = "<h1>" + esc(subject["name"]) + "</h1>"
    if catalog:
        body += _courses(subject["courses"])
    else:
        route = study_route()
        selected = [
            c
            for c in route["current"] + route["selected"]
            if c["subject_id"] == subject_id
        ]
        body += _courses(selected) + link(
            "All courses in this catalog subject",
            "/subjects/" + subject_id + "?catalog=true",
        )
    return shell(subject["name"], body)


def _implement(language: str | None) -> str:
    index = workspace_index()
    options = "".join(
        f'<option value="{esc(lang)}" {"selected" if lang == language else ""}>{esc(lang)}</option>'
        for lang in index["workspaces"]
    )
    form = f'<form method="get"><label>Language <select name="language"><option value="">All</option>{options}</select></label><button>Filter</button></form>'
    rows = [
        link(e["title"] + " · " + e["language"], topic_url(e["topic_id"], e["id"]))
        for e in index["entries"]
        if not language or e["language"] == language
    ]
    return form + "<ul>" + "".join("<li>" + row + "</li>" for row in rows) + "</ul>"


def _portfolio() -> str:
    body = "<h2>Private portfolio evidence</h2>"
    if "GPU-ENERGY-INTEGRATION" in topic_index():
        body += link(
            "GPU energy integration candidate", topic_url("GPU-ENERGY-INTEGRATION")
        )
    return (
        body
        + "<p>Record your own prediction, changed input, design choice and limitation before requesting publication.</p>"
    )


def _studio() -> str:
    index = studio_index()
    body = "<h2>Public teaching</h2><p>Publication follows human review of the source, narration and captions.</p>"
    body += " · ".join(
        link(name, f"https://github.com/rmems/ebbifold/issues/{n}")
        for n, name in ((35, "Animation"), (36, "Narration"), (37, "Publication"))
    )
    body += (
        "<h2>Local scenes</h2><ul>"
        + "".join(f"<li>{esc(scene)}</li>" for scene in index["scenes"])
        + "</ul>"
    )
    if index["setup_required"]:
        body += "<p>Studio setup is available in studio/README.md.</p>"
    return body


def _practice() -> str:
    return (
        link("Calculator-free warm-up", "/daily/warmup")
        + "<p>Original practice and one-at-a-time hints are available in the "
        + link("Riemann sums lesson", topic_url(PILOT))
        + ".</p>"
    )


@app.get("/sections/{slug}", response_class=HTMLResponse)
def section_page(slug: str, language: str | None = None):
    names = {value: key for key, value in SECTION_SLUGS.items()}
    if slug not in names:
        raise HTTPException(404, "Unknown study mode.")
    actions = {
        "learn": lambda: _route_body() + link("E078 · Riemann sums", topic_url(PILOT)),
        "practice": _practice,
        "implement": lambda: _implement(language),
        "experiment": lambda: (
            link("Riemann sums visualization guide", topic_url(PILOT)) + _portfolio()
        ),
        "review": lambda: (
            daily_web.retests(review_status()) + daily_web.independent_start()
        ),
        "mastery": lambda: (
            daily_web.independent_start() + daily_web.retests(review_status())
        ),
        "studio": _studio,
    }
    return shell(names[slug], "<h1>" + esc(names[slug]) + "</h1>" + actions[slug]())


def _section_list(chapter: dict) -> str:
    rows = []
    for section in chapter["sections"]:
        topics = " ".join(
            link(t["title"], topic_url(t["id"])) for t in section["topics"]
        )
        rows.append("<li>" + esc(section["title"]) + " " + topics + "</li>")
    return "<h2>" + esc(chapter["title"]) + "</h2><ul>" + "".join(rows) + "</ul>"


def _resources(resources: dict) -> str:
    body = (
        material("Open course guide and source coverage", resources["guide"])
        if resources["guide"]
        else ""
    )
    body += "".join(
        "<p>" + material(ch["title"] + " · section ledger", ch["path"]) + "</p>"
        for ch in resources["chapters"]
    )
    return body + "".join(
        "<p>" + link(t["title"], topic_url(t["id"])) + "</p>"
        for t in resources["topics"]
    )


def _course_check(code: str) -> str:
    collection = BY_COURSE.get(code)
    if collection is None:
        return ""
    body = "<h2>" + esc(collection.title) + "</h2><p>" + esc(collection.scope) + "</p>"
    if MaterialLibrary(REPO_ROOT).file(collection.lesson):
        body += material("Open the practice lesson", collection.lesson)
    status = review_status()
    if status["state"] != "unreadable":
        records = [r for r in status["skill_results"] if r["competency_id"] == collection.competency]
        body += "<p>" + _skill_summary(records) + "</p>"
    slots = [s for s in status["retests"] if s["competency_id"] == collection.competency]
    return body + daily_web.retests({**status, "retests": slots}) + daily_web.independent_start(collection)


@app.get("/courses/{course_id}", response_class=HTMLResponse)
def course_page(course_id: str):
    tree = degree_tree()
    course = next(
        (c for s in tree["subjects"] for c in s["courses"] if c["id"] == course_id),
        None,
    )
    if course is None:
        raise HTTPException(404, "Unknown course.")
    resources = course_materials(REPO_ROOT, course["code"])
    body = "<h1>" + esc(course["code"] + " · " + course["title"]) + "</h1>"
    body += link(course["subject_name"], "/subjects/" + course["subject_id"])
    body += _resources(resources)
    body += _course_check(course["code"])
    body += "".join("<p>" + esc(t["title"]) + "</p>" for t in course["textbooks"])
    body += "".join(_section_list(chapter) for chapter in course["chapters"])
    if course["availability"] == "metadata-only":
        body += "<p>Catalog metadata only. A local lesson has not been registered.</p>"
    return shell(course["title"], body)


def _implementation(entry: dict, library: MaterialLibrary) -> str:
    body = (
        "<h2>"
        + esc(entry["language"])
        + "</h2><p>Open "
        + material(entry["starter"], entry["starter"])
        + " in your editor.</p>"
    )
    body += f"<p>Working directory <code>{esc(entry['working_dir'])}</code></p><pre><code>{esc(entry['test_command'])}</code></pre>"
    for label, path in (
        ("Implementation guide", entry["working_dir"] + "/README.md"),
        ("First session and setup", "docs/toolchains/" + entry["language"] + ".md"),
    ):
        if library.file(path):
            body += "<p>" + material(label, path) + "</p>"
    return body


def _older_attempts(topic: dict, records: list[dict]) -> int:
    ids = {entry["id"] for entry in topic["implementations"]}
    return sum(
        r["count"]
        for r in records
        if r["item_id"] in ids or r["concept_at_attempt"] in topic["competencies"]
    )


def _skill_summary(records: list[dict]) -> str:
    independent = sum(r["count"] for r in records if r["independent"])
    correct = sum(r["count"] for r in records if r["independent"] and r["correct"])
    assisted = sum(r["count"] for r in records if not r["independent"])
    return f"Independent submissions {independent}, independently correct {correct}, assisted {assisted}."


def _topic_progress(topic: dict, selected: dict) -> str:
    status = review_status()
    if status["state"] == "unreadable":
        return "<p>" + esc(status["message"]) + "</p>"
    records = status["skill_results"]
    shared = [row for row in records if row["competency_id"] in topic["competencies"]]
    variant = sum(r["count"] for r in shared if r["exercise_id"] == selected["id"])
    previous = _older_attempts(topic, status["bank_results"])
    return (
        f"<h2>Private competency history</h2><p>{_skill_summary(shared)} "
        f"Submissions recording this implementation: {variant}. Earlier review records: {previous}.</p>"
    )


def _selection(choices: list[dict], implementation: str | None) -> dict:
    if not choices:
        raise HTTPException(404, "This topic has no runnable implementations.")
    if implementation is None:
        return choices[0]
    for row in choices:
        if row["id"] == implementation:
            return row
    raise HTTPException(404, "This implementation belongs to a different topic.")


@app.get("/topics/{topic_id}", response_class=HTMLResponse)
def topic_page(topic_id: str, implementation: str | None = None):
    topic = topic_index().get(topic_id)
    if topic is None:
        raise HTTPException(404, "Unknown topic.")
    choices = topic["implementations"]
    selected = _selection(choices, implementation)
    body = "<h1>" + esc(topic["title"]) + "</h1>"
    if topic["section"] is None:
        body += (
            "<p>Independent enrichment. Textbook chapter alignment is unverified.</p>"
        )
    if topic["guide"]:
        body += material("Open the shared lesson", topic["guide"])
    if topic["prerequisites"]:
        body += "<p>Prerequisites: " + esc(", ".join(topic["prerequisites"])) + ".</p>"
    languages = [
        link(
            row["language"] + (" (recommended)" if row["recommended"] else ""),
            topic_url(topic_id, row["id"]),
        )
        for row in choices
    ]
    body += "<h2>Choose an implementation</h2><p>" + " · ".join(languages) + "</p>"
    body += _implementation(selected, MaterialLibrary(REPO_ROOT)) + _topic_progress(
        topic, selected
    )
    if topic["id"] == PILOT:
        body += daily_web.form(
            "/daily/check/open",
            f'<input type="hidden" name="exercise" value="{esc(selected["id"])}">',
            "Start check using this implementation",
        )
    return shell(topic["title"], body)


@app.get("/materials/{relative:path}", response_class=HTMLResponse)
def read_material(relative: str):
    library = MaterialLibrary(REPO_ROOT)
    selected = library.file(relative)
    if selected is None:
        raise HTTPException(404, "Unknown study material.")
    return shell(selected.name, display_file(selected, library))


@app.get("/api/navigation")
def api_navigation():
    return degree_tree()


@app.get("/api/study-route")
def api_study_route():
    return study_route()


@app.get("/api/workspaces")
def api_workspaces():
    return workspace_index()


@app.get("/api/topics/{topic_id}")
def api_topic(topic_id: str):
    topic = topic_index().get(topic_id)
    if topic is None:
        raise HTTPException(404, "Unknown topic.")
    return topic


@app.get("/api/review/status")
def api_review_status():
    return review_status()


@app.get("/api/studio")
def api_studio():
    return studio_index()


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve the local learning dashboard")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=args.port)


if __name__ == "__main__":
    main()
