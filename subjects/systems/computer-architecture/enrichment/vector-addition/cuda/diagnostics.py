"""Non-destructive CUDA hardware/runtime diagnostics.

This module reports what is visible; it does not install drivers, alter system
configuration, or treat unavailable hardware as successful execution.
"""

from __future__ import annotations

import json
import platform
import shutil
import subprocess  # nosec B404 - read-only nvidia-smi diagnostic only
import sys
from typing import Any


def _nvidia_smi() -> dict[str, Any]:
    executable = shutil.which("nvidia-smi")
    if executable is None:
        return {"available": False, "reason": "nvidia-smi not found on PATH"}
    try:
        completed = subprocess.run(  # nosec B603 - fixed executable; no shell or user input
            [executable, "--query-gpu=name,driver_version,compute_cap", "--format=csv,noheader"],
            check=False,
            capture_output=True,
            text=True,
            timeout=10,
        )
    except (OSError, subprocess.TimeoutExpired) as exc:
        return {"available": False, "reason": str(exc)}
    return {
        "available": completed.returncode == 0,
        "returncode": completed.returncode,
        "stdout": completed.stdout.strip(),
        "stderr": completed.stderr.strip(),
    }


def _numba_cuda() -> dict[str, Any]:
    try:
        from numba import cuda
    except Exception as exc:  # pragma: no cover - depends on local install
        return {"imported": False, "available": False, "reason": repr(exc)}

    if cuda.config.ENABLE_CUDASIM:
        return {"imported": True, "available": False, "reason": "CUDA simulator enabled"}

    try:
        available = bool(cuda.is_available())
    except Exception as exc:  # pragma: no cover - driver dependent
        return {"imported": True, "available": False, "reason": repr(exc)}

    devices = []
    if available:
        try:
            device = cuda.get_current_device()
            name = device.name.decode() if isinstance(device.name, bytes) else str(device.name)
            devices.append(
                {
                    "name": name,
                    "compute_capability": list(device.compute_capability),
                }
            )
        except Exception as exc:  # pragma: no cover - driver dependent
            return {"imported": True, "available": True, "devices": [], "reason": repr(exc)}
    return {"imported": True, "available": available, "devices": devices}


def collect_diagnostics() -> dict[str, Any]:
    """Collect read-only CUDA environment diagnostics."""
    numba_cuda = _numba_cuda()
    gpu_available = bool(numba_cuda.get("available"))
    return {
        "status": "gpu-available" if gpu_available else "gpu-unavailable-or-unverified",
        "python": sys.version.split()[0],
        "platform": platform.platform(),
        "nvidia_smi": _nvidia_smi(),
        "numba_cuda": numba_cuda,
        "interpretation": (
            "gpu-available means Numba-CUDA sees a device in this exact environment; "
            "gpu-unavailable-or-unverified is not a successful GPU execution result"
        ),
    }


def main() -> None:
    print(json.dumps(collect_diagnostics(), indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
