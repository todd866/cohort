"""Trace loading, validation, and export plumbing for the GPU-energy lab.

Agent-maintained infrastructure — you implement the numerical integration in
starter.py; this module gets clean, validated data to you and exports results.

Sources: the public `rmems` gaming-hardware telemetry datasets on Hugging
Face (parquet batches). See README.md for exact dataset names. Loading them
requires the optional dependencies `pandas` and `pyarrow`
(`uv pip install pandas pyarrow` or equivalent). The CSV fixture path needs
only the standard library and is what the tests exercise.
"""
import csv
import math
from pathlib import Path

#: Canonical column contract for power traces. Times are seconds since trace
#: start (float), power is watts (float). Export uses this exact header.
TRACE_COLUMNS = ("time_s", "power_w")

#: Hugging Face dataset repositories holding the gaming telemetry batches.
HF_DATASETS = (
    "rmems/gaming-telemetry",
)


def load_csv_trace(path):
    """Load a (time_s, power_w) CSV trace, validated, as lists of floats.

    Raises ValueError on malformed rows, non-monotonic timestamps, or
    negative power readings.
    """
    with open(path, newline="", encoding="utf-8") as handle:
        return read_csv_trace(handle)


def read_csv_trace(handle):
    """Read validated samples from an already selected CSV or standard input."""
    reader = csv.DictReader(handle)
    if tuple(reader.fieldnames or ()) != TRACE_COLUMNS:
        raise ValueError(f"expected CSV columns {TRACE_COLUMNS}")
    times, powers = [], []
    for row in reader:
        if None in row or any(value is None for value in row.values()):
            raise ValueError(f"malformed CSV fields on line {reader.line_num}")
        times.append(float(row["time_s"]))
        powers.append(float(row["power_w"]))
    validate_timestamps(times)
    validate_power(powers)
    return times, powers


def validate_timestamps(times):
    """Timestamps must be non-empty, finite, and strictly increasing."""
    if not times:
        raise ValueError("trace has no samples")
    for value in times:
        if not math.isfinite(value):
            raise ValueError(f"non-finite timestamp: {value}")
    for earlier, later in zip(times, times[1:]):
        if later <= earlier:
            raise ValueError(f"timestamps must strictly increase: {earlier} then {later}")
    return times


def validate_power(powers):
    """Power readings must be non-negative finite watts."""
    for value in powers:
        if not math.isfinite(value) or value < 0:
            raise ValueError(f"invalid power reading: {value}")
    return powers


def export_trace_csv(times, powers, path):
    """Write a trace using the canonical column contract."""
    validate_timestamps(times)
    validate_power(powers)
    if len(times) != len(powers):
        raise ValueError("times and powers must align")
    with open(path, "w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(TRACE_COLUMNS)
        writer.writerows(zip(times, powers))
    return Path(path)


def load_hf_parquet_batch(path_or_url):
    """Load one telemetry parquet batch as a raw pandas DataFrame.

    Returns the unmodified frame for inspection: column names vary between
    telemetry batches, so inspect the schema first, then extract the time
    and power columns yourself and record the mapping in your experiment
    notes. Requires the optional `pandas`/`pyarrow` dependencies — they are
    not part of the core install because the lab is offline-first.
    """
    try:
        import pandas as pd  # noqa: PLC0415 - intentional lazy optional import
    except ImportError as exc:
        raise ImportError(
            "loading parquet telemetry requires the optional dependencies: "
            "uv pip install pandas pyarrow"
        ) from exc
    frame = pd.read_parquet(path_or_url)
    return frame


if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Inspect the input to a GPU energy estimate.")
    parser.add_argument("trace", type=argparse.FileType("r", encoding="utf-8"),
                        help="CSV with time_s,power_w columns, or - for standard input")
    with parser.parse_args().trace as source:
        times, powers = read_csv_trace(source)
    # A timestamp is a position on the clock. Elapsed time spans the two endpoints.
    print(f"samples={len(times)} duration_s={times[-1] - times[0]:g} peak_w={max(powers):g}")
