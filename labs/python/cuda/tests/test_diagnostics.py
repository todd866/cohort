from __future__ import annotations

import sys
from pathlib import Path

LAB_ROOT = Path(__file__).resolve().parents[1]
if str(LAB_ROOT) not in sys.path:
    sys.path.insert(0, str(LAB_ROOT))

from diagnostics import collect_diagnostics  # noqa: E402


def test_diagnostics_report_explicit_hardware_status():
    report = collect_diagnostics()

    assert report["status"] in {"gpu-available", "gpu-unavailable-or-unverified"}
    assert "python" in report
    assert "platform" in report
    assert "nvidia_smi" in report
    assert "numba_cuda" in report
    assert "not a successful GPU execution result" in report["interpretation"]


def test_diagnostics_do_not_claim_success_when_gpu_is_unavailable():
    report = collect_diagnostics()
    if not report["numba_cuda"].get("available"):
        assert report["status"] == "gpu-unavailable-or-unverified"
