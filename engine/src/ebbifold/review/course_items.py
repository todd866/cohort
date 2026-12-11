"""Bounded original transfer checks following the web, database and threshold labs."""

from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
from itertools import product

from ebbifold.corpus.learning import AnswerPart


@dataclass(frozen=True)
class NumericCheck:
    id: str
    prompt: str
    labels: tuple[str, ...]
    values: tuple[int | Fraction, ...]
    actions: tuple[str, ...]
    worked: str

    def feedback(self, answer: str, *, worked: bool = False) -> dict:
        parts = answer.split(",")
        if len(parts) != len(self.labels):
            raise ValueError(
                "Enter " + ", ".join(self.labels) + ", separated by commas."
            )
        checks = [
            AnswerPart(label, Fraction(value), Fraction(0)).accepts(part)
            for label, value, part in zip(self.labels, self.values, parts, strict=True)
        ]
        action = next(
            (action for ok, action in zip(checks, self.actions, strict=True) if not ok),
            "The three predictions match. Explain how a changed input could alter one result.",
        )
        result = {"correct": all(checks), "next_action": action}
        if worked:
            result["check_values"] = ", ".join(
                f"{label} {value}"
                for label, value in zip(self.labels, self.values, strict=True)
            )
            result["worked_steps"] = [self.worked]
        return result


def _nav_markup(count: int, hidden: int) -> str:
    links = [
        f'<a href="#s{i}"' + (' class="extra"' if i == hidden else "") + f">S{i}</a>"
        for i in range(1, count + 1)
    ]
    return "<nav>" + "".join(links) + "</nav>"


def _navigation(
    count: int, hidden: int, position: int, viewport: tuple[int, int]
) -> NumericCheck:
    breakpoint, width = viewport
    stops = list(range(1, count + 1))
    rows = 1
    if width <= breakpoint:
        stops.remove(hidden)
        rows = len(stops)
    labels = ("visible links", "rows", "destination number")
    prompt = (
        f"A page contains only this navigation. Its CSS viewport is {width}px wide.\n"
        + _nav_markup(count, hidden)
        + "\nnav { display: flex; flex-direction: row; flex-wrap: nowrap; }\n"
        + f"@media (max-width: {breakpoint}px) "
        + "{ nav { flex-direction: column; } .extra { display: none; } }\n"
        + f"Starting before the first link, press Tab {position} times. Predict the number of visible "
        "links, the number of visual rows, and the destination number focused (enter 3 for S3). "
        "Give three comma-separated numbers. Explain how the viewport and source order affect them."
    )
    return NumericCheck(
        f"nav-v1-{count}-{hidden}-{position}-{breakpoint}-{width}",
        prompt,
        labels,
        (len(stops), rows, stops[position - 1]),
        (
            "Visible-link count differs. Re-evaluate the media condition at this exact width.",
            "Row count differs. Sketch the direction and wrapping of the flex items.",
            "Focus destination differs. Trace each available link in document order.",
        ),
        f"At {width}px the reachable links, in Tab order, are "
        + ", ".join(f"S{i}" for i in stops)
        + f". The navigation occupies {rows} row(s).",
    )


def _reading_tables():
    for repeats, step, missing, base in product((1, 2, 3), (0, 1), (0, 1), (7, 13)):
        readings = [("A", base)] * repeats + [("A", None), ("B", base + step)]
        readings.extend([("B", None)] * missing)
        yield f"{repeats}-{step}-{missing}-{base}", readings


def _joined_values(
    readings: list[tuple[str, int | None]], included: str
) -> list[int | None]:
    return [
        value
        for station in included
        for value in ([v for key, v in readings if key == station] or [None])
    ]


def _sql_value(value: int | None) -> str:
    return "NULL" if value is None else str(value)


def _join(
    name: str, readings: list[tuple[str, int | None]], included: str
) -> NumericCheck:
    rows = _joined_values(readings, included)
    nonnull = [value for value in rows if value is not None]
    labels = ("joined rows", "non-NULL values", "distinct non-NULL values")
    sample = ", ".join(f"({key}, {_sql_value(value)})" for key, value in readings)
    keys = ", ".join(f"'{key}'" for key in included)
    prompt = (
        "station(id) contains A, B and C, each once. reading(station, value) has these rows, "
        f"including any repetitions: {sample}. Predict this SQLite result on paper.\n"
        "SELECT COUNT(*), COUNT(r.value), COUNT(DISTINCT r.value)\n"
        "FROM station s LEFT JOIN reading r ON r.station = s.id\n"
        f"WHERE s.id IN ({keys});\n"
        "Enter the three counts, separated by commas. Explain which rows the join preserves "
        "and what happens to missing and repeated values."
    )
    return NumericCheck(
        f"join-v1-{name}-{included}",
        prompt,
        labels,
        (len(rows), len(nonnull), len(set(nonnull))),
        (
            "Joined-row count differs. Draw a row for every match and inspect unmatched selected stations.",
            "Value count differs. Mark the NULLs in the joined result before counting this column.",
            "Distinct count differs. Check which non-NULL values occur more than once.",
        ),
        "The joined value column contains "
        + ", ".join(map(_sql_value, rows))
        + ". COUNT(*) counts rows, COUNT(value) skips NULL, and DISTINCT collapses equal values.",
    )


def _threshold(cutoff: int, step: int, labels_mask: int) -> NumericCheck:
    scores = (
        cutoff + step,
        cutoff - 2 * step,
        cutoff,
        cutoff - step,
        cutoff + 2 * step,
    )
    actual = tuple((labels_mask >> i) & 1 for i in range(len(scores)))
    alerts = [i for i, score in enumerate(scores) if score >= cutoff]
    tp = sum(actual[i] for i in alerts)
    fp, fn = len(alerts) - tp, sum(actual) - tp
    observations = ", ".join(f"({s}, {a})" for s, a in zip(scores, actual, strict=True))
    labels = ("false positives", "false negatives", "precision")
    prompt = (
        "A detector flags a case when score >= cutoff. Each row below is (score, actual label), "
        f"where 1 means positive: {observations}. Raise the cutoff from {cutoff - step} to {cutoff}. "
        "At the new cutoff, give the false-positive count, false-negative count and exact precision "
        "as three comma-separated numbers. Explain what happened to the case on the old boundary "
        "and identify the denominator you used."
    )
    return NumericCheck(
        f"threshold-v1-{cutoff}-{step}-{labels_mask}",
        prompt,
        labels,
        (fp, fn, Fraction(tp, len(alerts))),
        (
            "False-positive count differs. Compare each raised alert with its actual label.",
            "False-negative count differs. Inspect the actual positive cases that received no alert.",
            "Precision differs. Count how many raised alerts were true positives.",
        ),
        f"Scores {', '.join(str(scores[i]) for i in alerts)} raise alerts. "
        f"These contain {tp} true positive(s) and {fp} false positive(s). "
        f"Of {sum(actual)} actual positive(s), {fn} are missed. Precision is {tp}/{len(alerts)}.",
    )


def _navigation_checks():
    viewports = [(bp, bp + offset) for bp, offset in product((480, 640), (-20, 0, 20))]
    for count in (3, 4, 5):
        for hidden, position, viewport in product(
            range(1, count + 1), range(1, count), viewports
        ):
            yield _navigation(count, hidden, position, viewport)


NAVIGATION = {item.id: item for item in _navigation_checks()}
JOINS = {
    item.id: item
    for item in (
        _join(name, rows, included)
        for name, rows in _reading_tables()
        for included in ("AB", "AC", "BC", "ABC")
    )
}
THRESHOLDS = {
    item.id: item
    for item in (
        _threshold(*args) for args in product((45, 60, 75), (3, 5), range(1, 31))
    )
}
