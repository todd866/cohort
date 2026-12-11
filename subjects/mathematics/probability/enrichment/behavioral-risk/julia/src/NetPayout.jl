"""A two-outcome fictional probability experiment. See ../README.md."""
module NetPayout

export net_payout

"""Return expected net sparks per round for two outcomes.

probability is the chance of winning, between zero and one inclusive.
win and loss are signed *net* payouts. Reject a probability outside [0, 1]
with DomainError. Replace missing with your own implementation.
"""
function net_payout(probability::Real, win::Real, loss::Real)
    missing
end

end
