include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    cartesian_point,
    [
        0 => (-2,0),
        pi/2 => (0,-2),
        pi => (2,0),
    ],
    "If a point appears in the opposite quadrant, account for the sign of its directed radius.",
)
