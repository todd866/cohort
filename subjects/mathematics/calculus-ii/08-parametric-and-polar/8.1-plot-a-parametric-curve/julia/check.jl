include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    position,
    [
        -1 => (0,-2),
        0 => (-1,0),
        1 => (0,2),
        2 => (3,4),
    ],
    "If the trace looks folded the wrong way, label the first coordinate horizontal and the second vertical.",
)
