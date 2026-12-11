include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    four_term_sum,
    [
        2 => 1,
        3 => 40/27,
        -1 => 0,
        5 => 4,
    ],
    "If either endpoint raises an error, remember the requested output is a finite polynomial at every real x.",
)
