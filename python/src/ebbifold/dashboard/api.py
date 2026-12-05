"""Local HTTP surface for the unified learning dashboard.

Follows the repository's review-api pattern: thin FastAPI routes over
canonical data, no fabricated content, everything local. Launch:

    uv run python -m ebbifold.dashboard.api

then open http://127.0.0.1:8765 — the studio and labs remain independent;
this surface only navigates them.
"""
from __future__ import annotations

import argparse
import html

from fastapi import FastAPI
from fastapi.responses import HTMLResponse, JSONResponse

from .navigation import (
    DASHBOARD_SECTIONS,
    degree_tree,
    review_status,
    studio_index,
    workspace_index,
)

app = FastAPI(title="ebbifold learning dashboard", docs_url=None, redoc_url=None)

SECTION_SLUGS = {
    section: {"Mastery Check": "mastery", "Educational Studio": "studio"}.get(
        section, section.lower().replace(" ", "-")
    )
    for section in DASHBOARD_SECTIONS
}

PAGE_STYLE = """
body { font-family: system-ui, sans-serif; margin: 0; color: #17202e; background: #f7f8fa; }
nav { background: #1c2740; padding: 0.6rem 1rem; }
nav a { color: #dbe4ff; margin-right: 1rem; text-decoration: none; }
nav a:focus, nav a:hover { text-decoration: underline; outline: none; }
main { padding: 1rem 1.4rem; max-width: 60rem; }
h1 { font-size: 1.3rem; }
h2 { font-size: 1.05rem; margin-top: 1.4rem; }
.badge { font-size: 0.72rem; padding: 0.1rem 0.45rem; border-radius: 0.6rem; margin-left: 0.5rem; }
.full { background: #d3f9d8; } .structure { background: #fff3bf; } .metadata-only { background: #ffe3e3; }
.empty { color: #862e2e; background: #ffe3e3; padding: 0.5rem 0.8rem; border-radius: 0.4rem; }
code { background: #eceff4; padding: 0.05rem 0.3rem; border-radius: 0.25rem; }
li { margin: 0.2rem 0; }
"""


def esc(value) -> str:
    return html.escape(str(value))


def shell(title: str, body: str) -> str:
    links = "".join(
        f'<a href="/sections/{slug}">{esc(section)}</a>' for section, slug in SECTION_SLUGS.items()
    )
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{esc(title)} — ebbifold dashboard</title>
<style>{PAGE_STYLE}</style>
</head>
<body>
<nav aria-label="Dashboard sections">{links}</nav>
<main>
{body}
</main>
</body>
</html>"""


@app.get("/", response_class=HTMLResponse)
def home() -> str:
    tree = degree_tree()
    sections_list = "".join(
        f'<li><a href="/sections/{slug}">{esc(section)}</a></li>'
        for section, slug in SECTION_SLUGS.items()
    )
    body = f"""
<h1>ebbifold learning dashboard</h1>
<p>{tree["course_count"]} courses &middot; {tree["credit_units"]} credit units in the registry.
Availability badges: <span class="badge full">full</span> section content registered,
<span class="badge structure">structure</span> outline only,
<span class="badge metadata-only">metadata-only</span> no navigable content yet.</p>
<h2>Sections</h2>
<ul>{sections_list}</ul>
"""
    return shell("home", body)


@app.get("/sections/{slug}", response_class=HTMLResponse)
def section_page(slug: str):
    section = next((s for s, sl in SECTION_SLUGS.items() if sl == slug), None)
    if section is None:
        return HTMLResponse(shell("not found", "<h1>unknown section</h1>"), status_code=404)
    body = f"<h1>{esc(section)}</h1>"
    if section == "Learn":
        tree = degree_tree()
        parts = []
        for subject in tree["subjects"]:
            items = "".join(
                f'<li><a href="/courses/{esc(course["id"])}">{esc(course["code"] or course["id"])} — {esc(course["title"])}</a>'
                f'<span class="badge {course["availability"]}">{course["availability"]}</span></li>'
                for course in subject["courses"]
            )
            parts.append(f"<h2>{esc(subject.get('name') or subject['track'])}</h2><ul>{items}</ul>")
        body += "".join(parts)
    elif section in ("Practice", "Implement", "Experiment"):
        index = workspace_index()
        rows = "".join(
            f'<li><strong>{esc(e["title"])}</strong> <code>{esc(e["workspace"])}</code> — {esc(e["kind"])};'
            f' run <code>{esc(e["test_command"])}</code>; starter <code>{esc(e["starter"])}</code></li>'
            for e in index["entries"]
        )
        body += f"<p>Workspaces: {', '.join(index['workspaces'])}</p><ul>{rows}</ul>"
    elif section in ("Review", "Mastery Check"):
        status = review_status()
        if status["state"] == "active":
            body += f"<p>Recorded attempts: {status['total_attempts']}.</p>"
        else:
            body += f'<p class="empty">{esc(status.get("message", "no records"))}</p>'
    elif section == "Educational Studio":
        studio = studio_index()
        if studio["setup_required"]:
            body += '<p class="empty">Studio virtualenv not set up — see studio/README.md.</p>'
        scenes = "".join(f"<li>{esc(s)}</li>" for s in studio["scenes"])
        renders = "".join(f"<li>{esc(r)}</li>" for r in studio["renders"]) or "<li>no renders yet</li>"
        body += f"<h2>Scenes</h2><ul>{scenes}</ul><h2>Render manifests</h2><ul>{renders}</ul>"
    return shell(section, body)


@app.get("/courses/{course_id}", response_class=HTMLResponse)
def course_page(course_id: str) -> str:
    tree = degree_tree()
    course = next(
        (c for s in tree["subjects"] for c in s["courses"] if c["id"] == course_id), None
    )
    if course is None:
        return HTMLResponse(shell("not found", "<h1>unknown course</h1>"), status_code=404)
    body = (
        f'<h1>{esc(course["code"] or course["id"])} — {esc(course["title"])}</h1>'
        f'<p><span class="badge {course["availability"]}">{course["availability"]}</span></p>'
    )
    if course["textbooks"]:
        items = "".join(
            f'<li>{esc(tb.get("title", "textbook"))} — {esc(tb.get("edition", "edition unrecorded"))}</li>'
            for tb in course["textbooks"]
        )
        body += f"<h2>Textbooks</h2><ul>{items}</ul>"
    if course["chapters"]:
        chapters = []
        for chapter in course["chapters"]:
            sections = "".join(
                f'<li>{esc(sec["id"])} {esc(sec["title"] or "")}'
                + ("" if sec["resources"] else ' <span class="badge metadata-only">no local resources</span>')
                + "</li>"
                for sec in chapter["sections"]
            )
            chapters.append(f"<h2>{esc(chapter['title'] or chapter['id'])}</h2><ul>{sections}</ul>")
        body += "".join(chapters)
    else:
        body += '<p class="empty">Registry metadata only — no chapter structure registered yet.</p>'
    return shell(course["title"] or course_id, body)


@app.get("/api/navigation")
def api_navigation() -> JSONResponse:
    return JSONResponse(degree_tree())


@app.get("/api/workspaces")
def api_workspaces() -> JSONResponse:
    return JSONResponse(workspace_index())


@app.get("/api/review/status")
def api_review_status() -> JSONResponse:
    return JSONResponse(review_status())


@app.get("/api/studio")
def api_studio() -> JSONResponse:
    return JSONResponse(studio_index())


def main() -> None:
    parser = argparse.ArgumentParser(description="serve the local learning dashboard")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=args.port)


if __name__ == "__main__":
    main()
