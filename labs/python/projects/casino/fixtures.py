"""Fictional game fixtures for the casino lab.

Everything here is invented: the games do not replicate any real casino
product, and the currency ("sparks") is fictional. Fixtures are deterministic
data only — no randomness, no simulation logic.
"""

#: Even-money coin-flip-style game, fair. Net payouts per unit wagered.
COINFLIP_FAIR = {
    "name": "cointoss",
    "currency": "sparks",
    "payouts": [(+1.0, 0.5), (-1.0, 0.5)],
}

#: Fictional wheel game "emberwheel": 38 equal pockets, a straight-up bet on
#: one pocket pays 35-for-1 net. The house edge emerges from the gap between
#: the payout odds and the true odds — this is the arithmetic the first
#: video explains.
EMBERWHEEL_STRAIGHT_UP = {
    "name": "emberwheel-straight-up",
    "currency": "sparks",
    "pockets": 38,
    "payouts": [(+35.0, 1.0 / 38.0), (-1.0, 37.0 / 38.0)],
}

#: Scripted round outcomes (+1 win / -1 loss per unit wagered) for the
#: deterministic random-walk tests. Not random — a fixed teaching sequence.
SCRIPTED_STREAM = [+1.0, -1.0, +1.0, +1.0, -1.0, -1.0, +1.0, -1.0]

#: Longer scripted stream that ends in ruin for a small bankroll.
RUIN_STREAM = [-1.0] * 5 + [+1.0] * 2 + [-1.0] * 8
