include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    tail_bounds,
    [
        1 => (1/8,1/2),
        2 => (1/18,1/8),
        4 => (1/50,1/32),
    ],
    "If the lower bound exceeds the upper bound, revisit which interval starts earlier.",
)
