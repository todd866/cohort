include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    omitted_bound,
    [
        0 => 0.5,
        1 => 1/8,
        3 => 1/384,
    ],
    "If degree zero produces bound 1, inspect the index of the first omitted term.",
)
