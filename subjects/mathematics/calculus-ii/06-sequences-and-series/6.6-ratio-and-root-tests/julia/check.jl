include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    successive_ratio,
    [
        1 => 4/3,
        2 => 3/4,
        3 => 16/27,
    ],
    "If the numerical result goes to zero, check whether you returned a term rather than a ratio.",
)
