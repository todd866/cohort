"""Casino mathematics — learner-owned starter (fictional currency, offline only).

This is your first major independent programming project. Implement every
function below so the deterministic tests pass. Work in fictional "spark"
units; nothing here touches real money, live wagering, or betting advice.

Mathematical prerequisites are listed in README.md. Hints live in
hints/level-{1,2,3}.md — reveal one at a time, and only when stuck.

Plot-ready output contracts (feed straight into matplotlib):
- random_walk(...) -> list[float] of bankroll values, index = round number
- drawdown_series(...) -> list[float] of drawdown magnitudes per index
Both are plain sequences of floats with no plotting dependency.
"""


def expected_value(payouts):
    """Expected net payout per round.

    payouts: iterable of (net_payout, probability) pairs in spark units,
    where probabilities sum to 1. Net payout already accounts for the stake:
    winning even money is +1, losing is -1.
    """
    raise NotImplementedError


def payout_variance(payouts):
    """Variance of the net payout per round: E[X^2] - E[X]^2."""
    raise NotImplementedError


def house_edge(payouts):
    """House edge as a fraction of the unit stake.

    Positive when the house profits on average. Express as the negative of
    the player's expected net payout per unit wagered.
    """
    raise NotImplementedError


def random_walk(outcome_stream, initial_bankroll, wager):
    """Bankroll trajectory consuming a deterministic outcome stream.

    outcome_stream: iterable of per-round net payout multipliers relative to
    the wager (e.g. +1.0 for an even-money win, -1.0 for a loss, +35.0 for a
    straight-up emberwheel hit). The walk stops when the stream is exhausted
    or the bankroll cannot cover the next wager.

    Returns the list of bankroll values starting with initial_bankroll
    (length = rounds played + 1).
    """
    raise NotImplementedError


def drawdown_series(bankroll_series):
    """Drawdown magnitude at each index: running peak minus current value."""
    raise NotImplementedError


def max_drawdown(bankroll_series):
    """Largest peak-to-trough decline in the series."""
    raise NotImplementedError


def gambler_ruin_probability(p_win, initial_units, target_units):
    """Exact ruin probability for even-money play with fixed unit bets.

    Each round the player wins one unit with probability p_win or loses one
    with probability q = 1 - p_win. Play ends at 0 units (ruin) or
    target_units (goal). Derive or look up the classic gambler's ruin
    formula — handle the fair case p_win == 0.5 separately from the unfair
    case. initial_units and target_units are integers in betting units.
    """
    raise NotImplementedError
