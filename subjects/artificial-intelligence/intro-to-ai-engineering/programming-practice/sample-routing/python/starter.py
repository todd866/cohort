"""Learner-owned E077 exercise. Start with the paper task in ../README.md."""


def queue_for(reading: float | None, minimum: float) -> str:
    """Return 'accepted' for a known reading at or above minimum, otherwise 'review'."""
    raise NotImplementedError


def route_samples(records: list[tuple[str, float | None]], minimum: float) -> dict[str, list[str]]:
    """Return accepted, review and duplicates, each an ordered list of tags.

    Route each first occurrence using queue_for. Record all later occurrences
    as duplicates. Empty input still returns all three keys with empty lists.
    """
    raise NotImplementedError
