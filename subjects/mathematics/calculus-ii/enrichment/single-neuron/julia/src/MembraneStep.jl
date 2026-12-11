"""Passive membrane experiment, with voltage in mV and time in ms."""
module MembraneStep

export passive_step

"""Return the voltage after one Euler step toward rest with no applied current.

voltage and rest are in mV. tau and dt are positive milliseconds.
Reject nonpositive tau or dt with DomainError. Replace missing with your update.
"""
function passive_step(voltage::Real, rest::Real, tau::Real, dt::Real)
    missing
end

end
