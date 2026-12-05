"""Sportsbook mathematics — scaffold for a later module (learner-owned).

Fictional odds, fictional sparks, offline only. Nothing here is betting
advice or a wagering integration. Implement when you reach this module;
the tests skip until then.
"""


def implied_probability(decimal_odds):
    """Implied probability of decimal odds: the break-even win frequency."""
    raise NotImplementedError


def bookmaker_margin(outcome_odds):
    """Overround: sum of implied probabilities minus 1 for a full market.

    outcome_odds: iterable of decimal odds covering every outcome.
    """
    raise NotImplementedError


def settle_back_bet(stake, decimal_odds, won):
    """Net settlement in sparks for a fixed-odds back bet."""
    raise NotImplementedError
