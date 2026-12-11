import os
import subprocess
import sys
from pathlib import Path


def test_redirected_daily_route_preserves_math_symbols(tmp_path):
    engine = Path(__file__).resolve().parents[1]
    env = {
        **os.environ,
        "LC_ALL": "C",
        "PYTHONCOERCECLOCALE": "0",
        "PYTHONUTF8": "0",
        "PYTHONPATH": str(engine / "src"),
    }
    env.pop("PYTHONIOENCODING", None)
    output = subprocess.check_output(
        [sys.executable, "-m", "ebbifold.study", "daily", "--db", str(tmp_path / "study.db")],
        cwd=engine,
        env=env,
    ).decode("utf-8")
    assert "×" in output
    assert all(code in output for code in ("E078", "D276", "D426", "E077"))
