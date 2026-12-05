"""Trace importers shared with the computational labs.

Column/file contracts (see labs/python/projects/README.md):
- power traces: CSV with header ``time_s,power_w`` — seconds, watts
- bankroll series: CSV with header ``round,bankroll`` or a bare JSON array
- spike trains: JSON object with keys ``times``, ``voltages``, ``spike_times``

Importers return plain float lists so scenes stay unit-testable without manim.
"""
import csv
import json
import math
from pathlib import Path


def load_power_trace(path):
    """Load a (time_s, power_w) power trace CSV, validated like the lab loader."""
    times, powers = [], []
    with open(path, newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        if tuple(reader.fieldnames or ()) != ("time_s", "power_w"):
            raise ValueError(f"power trace header must be time_s,power_w in {path}")
        for row in reader:
            times.append(float(row["time_s"]))
            powers.append(float(row["power_w"]))
    if not times:
        raise ValueError(f"empty trace: {path}")
    for earlier, later in zip(times, times[1:]):
        if not math.isfinite(later) or later <= earlier:
            raise ValueError(f"timestamps must be finite and strictly increase in {path}")
    if any(not math.isfinite(p) or p < 0 for p in powers):
        raise ValueError(f"power readings must be non-negative finite watts in {path}")
    return times, powers


def load_bankroll_series(path):
    """Load a bankroll series: JSON array of floats, or CSV round,bankroll."""
    path = Path(path)
    if path.suffix == ".json":
        values = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(values, list) or not all(isinstance(v, (int, float)) for v in values):
            raise ValueError("bankroll JSON must be a flat array of numbers")
        if not values:
            raise ValueError(f"empty bankroll series: {path}")
        return [float(v) for v in values]
    rounds, values = [], []
    with open(path, newline="", encoding="utf-8") as handle:
        reader = csv.DictReader(handle)
        if not {"round", "bankroll"} <= set(reader.fieldnames or ()):
            raise ValueError(f"bankroll CSV must have round,bankroll columns in {path}")
        for row in reader:
            rounds.append(int(row["round"]))
            values.append(float(row["bankroll"]))
    if not values:
        raise ValueError(f"empty bankroll series: {path}")
    if rounds != list(range(len(rounds))):
        raise ValueError("rounds must be consecutive and zero-indexed — the labels are the index")
    return values


def load_spike_train(path):
    """Load a spike-train JSON file into a dict of float lists."""
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    required = {"times", "voltages", "spike_times"}
    numeric_lists = isinstance(data, dict) and all(
        isinstance(data.get(key), list)
        and all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in data[key])
        for key in required
    )
    if not isinstance(data, dict) or set(data) != required or not numeric_lists:
        raise ValueError(f"spike train keys must be exactly {sorted(required)} with numeric-list values")
    if len(data["times"]) != len(data["voltages"]):
        raise ValueError("times and voltages must align")
    return {key: [float(v) for v in data[key]] for key in required}
