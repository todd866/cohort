"""Behavioral-risk measurement — scaffold for a later module (learner-owned).

Tools for studying gambling-adjacent harm patterns in offline, fictional
session data: near misses and loss chasing. Implement when you reach this
module; the tests skip until then.
"""


def near_miss_count(outcome_stream, window=1):
    """Count losing outcomes within `window` positions of a win.

    outcome_stream: iterable of (net_payout, distance) pairs, where distance
    is how many positions the displayed result stopped from the nearest
    winning combination on the fixture's reel strip. A near miss is a round
    with net_payout < 0 and 0 < distance <= window.
    """
    raise NotImplementedError


def loss_chasing_markers(bankroll_series, wagers):
    """Indices where the wager rose immediately after a losing round.

    wagers: per-round wager sizes aligned with the bankroll series. A marker
    is an index i where round i lost and wagers[i+1] > wagers[i].
    """
    raise NotImplementedError
