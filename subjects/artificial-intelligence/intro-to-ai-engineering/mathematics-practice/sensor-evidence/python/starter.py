"""Four learner-owned contracts for a synthetic multi-channel decision."""


def shared_channels(first: set[str], second: set[str]) -> set[str]:
    """Return channels present in both instruments; an empty overlap is valid."""
    raise NotImplementedError


def row_scores(rows: list[list[float]], weights: list[float]) -> list[float]:
    """Return one weighted score per row, preserving row order.

    Each row must have one entry per weight. Reject a mismatch with ValueError.
    An empty list of rows returns an empty list.
    """
    raise NotImplementedError


def flagged_fraction(reports: list[bool | None]) -> float | None:
    """Return the fraction flagged among known reports, or None if all are missing."""
    raise NotImplementedError


def trigger(score: float, cutoff: float, confirmed: bool) -> bool:
    """Return whether the score reaches the inclusive cutoff and review is confirmed."""
    raise NotImplementedError
