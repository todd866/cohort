include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    comparison_ratio,
    [
        1 => 4/3,
        2 => 2.8,
        4 => 104/33,
    ],
    "If your numerical ratio approaches 1/3, check the declared numerator and denominator order.",
)
