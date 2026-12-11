include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    weighted_decay,
    [
        0 => 0,
        1 => 1-2/exp(1),
        3 => 1-4/exp(3),
    ],
    "A negative result conflicts with the integrand on this interval. Inspect the sign on the exponential antiderivative.",
)
