"""Reusable measurement scaffolding for CUDA learning experiments.

The runner measures exactly the callable it is given. If host/device copies are
inside that callable, the result is transfer-inclusive; if copies happen outside
it, the result is kernel-only or compute-only. The runner never infers speedup
or success from unavailable hardware.
"""

from __future__ import annotations

import statistics
import time
from collections.abc import Callable
from dataclasses import dataclass


@dataclass(frozen=True)
class BenchmarkConfig:
    label: str
    warmup: int = 3
    repetitions: int = 10
    synchronize: Callable[[], None] | None = None
    transfer_inclusive: bool = False


@dataclass(frozen=True)
class BenchmarkResult:
    label: str
    times_seconds: tuple[float, ...]
    warmup: int
    repetitions: int
    transfer_inclusive: bool
    synchronized: bool

    @property
    def mean_seconds(self) -> float:
        return statistics.fmean(self.times_seconds)

    @property
    def median_seconds(self) -> float:
        return statistics.median(self.times_seconds)

    @property
    def min_seconds(self) -> float:
        return min(self.times_seconds)

    @property
    def max_seconds(self) -> float:
        return max(self.times_seconds)

    @property
    def stdev_seconds(self) -> float:
        if len(self.times_seconds) < 2:
            return 0.0
        return statistics.stdev(self.times_seconds)

    def to_dict(self) -> dict[str, object]:
        return {
            "label": self.label,
            "times_seconds": list(self.times_seconds),
            "warmup": self.warmup,
            "repetitions": self.repetitions,
            "transfer_inclusive": self.transfer_inclusive,
            "synchronized": self.synchronized,
            "mean_seconds": self.mean_seconds,
            "median_seconds": self.median_seconds,
            "min_seconds": self.min_seconds,
            "max_seconds": self.max_seconds,
            "stdev_seconds": self.stdev_seconds,
        }


def cuda_synchronize() -> None:
    """Synchronize the current CUDA device when Numba-CUDA is available."""
    from numba import cuda

    cuda.synchronize()


def _validate_config(config: BenchmarkConfig) -> None:
    if config.warmup < 0:
        raise ValueError("warmup must be non-negative")
    if config.repetitions < 1:
        raise ValueError("repetitions must be at least one")


def _execute_once(operation: Callable[[], None], synchronize: Callable[[], None] | None) -> None:
    operation()
    if synchronize is not None:
        synchronize()


def _time_once(operation: Callable[[], None], synchronize: Callable[[], None] | None) -> float:
    started = time.perf_counter()
    _execute_once(operation, synchronize)
    return time.perf_counter() - started


def benchmark_operation(operation: Callable[[], None], config: BenchmarkConfig) -> BenchmarkResult:
    """Benchmark an operation using an explicit measurement configuration.

    `operation` is measured once per repetition and must include all work
    intended to be measured. Pass `cuda_synchronize` in the config for GPU work.
    Set `transfer_inclusive` when the measured callable includes host/device
    transfers.
    """
    _validate_config(config)
    for _ in range(config.warmup):
        _execute_once(operation, config.synchronize)
    times = tuple(_time_once(operation, config.synchronize) for _ in range(config.repetitions))
    return BenchmarkResult(
        label=config.label,
        times_seconds=times,
        warmup=config.warmup,
        repetitions=config.repetitions,
        transfer_inclusive=config.transfer_inclusive,
        synchronized=config.synchronize is not None,
    )
