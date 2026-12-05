from __future__ import annotations

import sys
from pathlib import Path

import pytest

LAB_ROOT = Path(__file__).resolve().parents[1]
if str(LAB_ROOT) not in sys.path:
    sys.path.insert(0, str(LAB_ROOT))

from benchmark import BenchmarkConfig, benchmark_operation  # noqa: E402


def test_benchmark_runs_warmup_and_repeated_measurements():
    calls = {"count": 0}

    def operation():
        calls["count"] += 1

    result = benchmark_operation(
        operation,
        BenchmarkConfig(label="unit-test", warmup=2, repetitions=5),
    )

    assert calls["count"] == 7
    assert result.repetitions == 5
    assert result.warmup == 2
    assert len(result.times_seconds) == 5
    assert all(time >= 0 for time in result.times_seconds)
    assert result.mean_seconds >= result.min_seconds
    assert result.max_seconds >= result.median_seconds
    assert result.transfer_inclusive is False
    assert result.synchronized is False


def test_benchmark_records_synchronization_and_transfer_boundary():
    calls = {"sync": 0}

    result = benchmark_operation(
        lambda: None,
        BenchmarkConfig(
            label="sync-test",
            warmup=1,
            repetitions=2,
            synchronize=lambda: calls.__setitem__("sync", calls["sync"] + 1),
            transfer_inclusive=True,
        ),
    )

    assert calls["sync"] == 3
    assert result.synchronized is True
    assert result.transfer_inclusive is True
    assert result.to_dict()["repetitions"] == 2


def test_benchmark_rejects_invalid_repetition_counts():
    with pytest.raises(ValueError):
        benchmark_operation(lambda: None, BenchmarkConfig(label="bad", repetitions=0))
    with pytest.raises(ValueError):
        benchmark_operation(lambda: None, BenchmarkConfig(label="bad", warmup=-1))
