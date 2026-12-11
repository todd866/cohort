include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    fraction_integral,
    [
        0 => 0,
        1 => log(1.5)/2,
        3 => log(2)/2,
    ],
    "If the logs have the same sign, recombine the derivative of your result and compare its numerator.",
)
