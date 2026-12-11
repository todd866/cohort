include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    slope_polynomial,
    [
        0 => 1,
        0.5 => 2.75,
        -0.5 => 0.75,
    ],
    "If the output at zero vanishes, find the original term whose derivative is constant.",
)
