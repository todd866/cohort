include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    sequence_term,
    [
        1 => 2.5,
        3 => 2.25,
        9 => 2.1,
    ],
    "If early terms are already 2, check whether the implementation rounds before division.",
)
