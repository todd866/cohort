include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    euler_endpoint,
    [
        1 => 1,
        2 => 0.75,
        4 => 175/256,
    ],
    "If changing n leaves the output fixed, inspect which state you use to evaluate later slopes.",
)
