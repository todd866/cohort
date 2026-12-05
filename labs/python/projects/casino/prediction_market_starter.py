"""Prediction-market mathematics — scaffold for a later module (learner-owned).

Fictional contracts denominated in sparks, offline only. Implement when you
reach this module; the tests skip until then.
"""


def contract_implied_probability(price):
    """Probability implied by a binary contract price in [0, 1] sparks."""
    raise NotImplementedError


def trading_fee(notional, fee_rate):
    """Fee in sparks on a notional amount at a fractional rate."""
    raise NotImplementedError


def settlement_value(position_yes_shares, outcome_yes):
    """Settlement in sparks of yes-shares at resolution."""
    raise NotImplementedError
