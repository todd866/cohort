import json
import re
import shutil
from datetime import date

import pytest
from fastapi.testclient import TestClient

from ebbifold.dashboard.api import app
from ebbifold.dashboard.materials import MaterialLibrary, material_url
from ebbifold.dashboard.navigation import (
    REPO_ROOT,
    course_materials,
    review_status,
    study_route,
)
from ebbifold.dashboard.reader import display_file
from ebbifold.review.daily_items import PILOT
from ebbifold.review.daily_store import DailyStudy


@pytest.fixture
def web(tmp_path, monkeypatch):
    monkeypatch.setenv("EBBIFOLD_REVIEW_DB", str(tmp_path / "dashboard.sqlite3"))
    with TestClient(app) as client:
        yield client


def token(response):
    return re.search(r'name="token" value="([^"]+)"', response.text)[1]


def test_pilot_switches_language_without_losing_the_topic_or_starter(web):
    entries = web.get("/api/workspaces").json()["entries"]
    variants = [entry for entry in entries if entry["topic_id"] == PILOT]
    assert len(variants) == 6
    assert "julia (recommended)" in web.get(f"/topics/{PILOT}").text
    for variant in variants:
        page = web.get(f"/topics/{PILOT}", params={"implementation": variant["id"]})
        assert variant["working_dir"] in page.text
        assert material_url(variant["starter"]) in page.text
        assert web.get(material_url(variant["starter"])).is_success
    assert (
        web.get(
            f"/topics/{PILOT}", params={"implementation": "CASINO-PROBABILITY"}
        ).status_code
        == 404
    )
    assert "GPU gaming-energy" in web.get("/topics/GPU-ENERGY-INTEGRATION").text
    assert "workspace" in web.get("/api/navigation").text


def test_warmup_commits_predictions_before_optional_feedback(web):
    form = web.get("/daily/warmup")
    day = re.search(r'name="date" value="([^"]+)"', form.text)[1]
    feedback = f"/daily/warmup/feedback?day={day}"
    assert web.get(feedback).status_code == 400
    responses = {
        "date": day,
        "help": "none",
        "arithmetic": "0",
        "estimation": "0",
        "algebra": "0,0",
    }
    responses.update(
        {
            kind + "_reason": "Synthetic reasoning"
            for kind in ("arithmetic", "estimation", "algebra")
        }
    )
    assert web.post("/daily/warmup", data=responses).status_code == 403
    saved = web.post("/daily/warmup", data={**responses, "token": token(form)})
    assert "Predictions saved" in saved.text
    assert "incorrect" not in saved.text
    assert "incorrect" in web.get(feedback).text


def test_dashboard_skill_check_withholds_keys_and_keeps_assisted_retry_separate(web):
    home = web.get("/")
    csrf = token(home)
    response = web.post(
        "/daily/check/open", data={"token": csrf, "exercise": f"{PILOT}-JULIA"}
    )
    submit_url = re.search(r'action="(/daily/check/[^"]+/submit)"', response.text)[1]
    feedback_url = submit_url.replace("/submit", "/feedback")
    assert web.get(feedback_url + "?worked=true").status_code == 400
    saved = web.post(
        submit_url,
        data={
            "token": csrf,
            "answer": "0,0,over",
            "explanation": "Synthetic boundary error",
            "help": "none",
        },
    )
    assert "Width check failed" in saved.text
    assert "height " in web.get(feedback_url + "?worked=true").text
    data = web.get("/api/review/status").json()
    assert [row["day"] for row in data["retests"]] == [1, 7, 30]
    assert data["skill_results"][0]["exercise_id"] == f"{PILOT}-JULIA"
    retry = web.post(
        "/daily/check/open", data={"token": csrf, "retry": submit_url.split("/")[3]}
    )
    retry_url = re.search(r'action="(/daily/check/[^"]+/submit)"', retry.text)[1]
    assert retry_url != submit_url
    assert web.post(
        retry_url,
        data={
            "token": csrf,
            "answer": "0,0,over",
            "explanation": "Retry",
            "help": "Synthetic AI explanation",
            "agent_roles": "interpretation",
        },
    ).is_success
    assert "assisted 1" in web.get(f"/topics/{PILOT}").text


def test_review_status_is_read_only_and_derived_from_actual_dates(tmp_path):
    db = tmp_path / "private.sqlite3"
    assert review_status(db)["state"] == "no-records"
    assert not db.exists()
    day = date(2026, 1, 1)
    study = DailyStudy(db, lambda: day)
    item = study.start()
    study.submit(
        item["item_id"],
        answer="0,0,over",
        explanation="Original synthetic calculation",
        help_used="none",
    )
    status = review_status(db, today=date(2026, 1, 10))
    assert status["due_count"] == 2
    assert [r["status"] for r in status["retests"]] == ["missed", "missed", "pending"]


def test_rendering_prose_and_rectangles_preserves_the_feedback_when_reopened(web, monkeypatch):
    result = {
        "next_action": "Compare these records.",
        "check_values": "Synthetic combined feedback",
        "worked_steps": ["Read the height."],
        "rectangles": [{"sample": "0", "height": "1", "area": "2"}],
    }
    monkeypatch.setattr(DailyStudy, "feedback", lambda self, item_id, *, worked: result)
    for _ in range(2):
        page = web.get("/daily/check/synthetic/feedback?worked=true")
        assert page.text.count("At 0, height 1, area 2") == 1
        assert page.text.count("Read the height.") == 1
    assert result["worked_steps"] == ["Read the height."]


def test_materials_protect_private_records_and_display_starters_as_inert_text(web):
    starters = web.get("/api/workspaces").json()["entries"]
    pilot = next(e for e in starters if e["id"] == PILOT)
    topic = pilot["topic_path"]
    guide = web.get(material_url(topic + "/README.md")).text
    assert "<details>" in guide
    assert "<summary>" in guide
    assert material_url(pilot["starter"]) in guide
    handoff = material_url("studio/riemann-handoff.md")
    assert handoff in guide
    assert material_url("studio/README.md") in web.get(handoff).text
    for url in (
        "curriculum/catalog-202607.json",
        "labs/python/solutions/e078_riemann_sum.py",
        topic + "/.attempts/original.md",
    ):
        assert web.get(material_url(url)).status_code == 404
    assert web.get("/", headers={"Host": "external.invalid"}).status_code == 400


def test_transfer_guides_open_from_their_owning_lessons(web):
    lessons = {
        "subjects/software/web-development-foundations": "portfolio-handoff.md",
        "subjects/mathematics/probability/enrichment/behavioral-risk": "julia/variation.md",
        "subjects/mathematics/calculus-ii/enrichment/single-neuron": "julia/variation.md",
        "subjects/mathematics/calculus-ii/enrichment/gpu-energy": "variation.md",
    }
    for lesson, guide in lessons.items():
        url = material_url(f"{lesson}/{guide}")
        assert url in web.get(material_url(f"{lesson}/README.md")).text
        assert web.get(url).is_success


def test_e077_course_opens_reading_ledgers_and_competency_practice(web):
    course = "subjects/artificial-intelligence/intro-to-ai-engineering"
    overview = web.get(material_url(f"{course}/README.md"))
    assert overview.is_success
    for ledger in ("COVERAGE.md", "READINGS.md"):
        url = material_url(f"{course}/{ledger}")
        assert url in overview.text
        assert web.get(url).is_success

    for practice in (
        "programming-practice/sample-routing",
        "mathematics-practice/sensor-evidence",
    ):
        guide_url = material_url(f"{course}/{practice}/README.md")
        assert guide_url in overview.text
        guide = web.get(guide_url)
        assert guide.is_success
        for name in ("python/starter.py", "variation.md"):
            url = material_url(f"{course}/{practice}/{name}")
            assert url in guide.text
            assert web.get(url).is_success
    suite = material_url(
        f"{course}/programming-practice/sample-routing/python/test_routing.py"
    )
    assert web.get(suite).status_code == 404


def test_curated_course_ledgers_open_readings_and_unregistered_local_starters(tmp_path):
    for relative in ("curriculum/catalog-202607.json", "labs/manifest.json"):
        target = tmp_path / relative
        target.parent.mkdir(exist_ok=True)
        shutil.copyfile(REPO_ROOT / relative, target)
    course = "subjects/data/data-management-foundations"
    section = tmp_path / course / "01-databases/1.1-keys"
    (section / "sql").mkdir(parents=True)
    (tmp_path / course / "README.md").write_text(
        "# Data\n[Ledger](01-databases/README.md)"
    )
    (section.parent / "README.md").write_text("# Databases\n[Keys](1.1-keys/README.md)")
    (section / "README.md").write_text("# Keys\n[Open starter](sql/starter.sql)")
    (section / "sql/starter.sql").write_text("-- Original learner SQL")
    route = {
        "status": "provisional",
        "current": ["D426"],
        "selected": ["E078"],
        "remaining_count": None,
        "course_paths": {"D426": course},
    }
    (tmp_path / "curriculum/study-route.json").write_text(json.dumps(route))
    library = MaterialLibrary(tmp_path)
    resources = course_materials(tmp_path, "D426")
    assert resources["guide"] == course + "/README.md"
    assert resources["chapters"][0]["title"] == "Databases"
    assert study_route(tmp_path)["current"][0]["code"] == "D426"
    starter = (section / "sql/starter.sql").relative_to(tmp_path).as_posix()
    assert material_url(starter) in display_file(section / "README.md", library)
    assert "Original learner SQL" in display_file(library.file(starter), library)
    assert library.file("../unrelated.md") is None
