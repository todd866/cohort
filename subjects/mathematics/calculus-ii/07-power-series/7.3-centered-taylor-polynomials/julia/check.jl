include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    log_cubic,
    [
        0 => 0,
        0.5 => 5/12,
        -0.5 => -2/3,
    ],
    "If the approximation at h = 0 is nonzero, check the constant coefficient against log(1).",
)
