from pathlib import Path

from fastapi.testclient import TestClient

from ebbifold.review import api, cli


def test_review_cli_and_api_locate_fixtures_from_engine_project(tmp_path, monkeypatch):
    monkeypatch.chdir(Path(__file__).resolve().parents[1])
    db = str(tmp_path / "entrypoints.sqlite3")
    args = cli.build_parser().parse_args(["--db", db, "--script", "A", "--size", "1"])
    assert cli.run(args) == 0
    with TestClient(api.create_app(db=db)) as client:
        assert client.get("/health").is_success
        assert client.post("/sessions").json()["current_item"]["item_id"]
