include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    integrated_response,
    [
        0 => 0,
        1 => 0.5,
        3 => 0.9,
    ],
    "If the answer shrinks as T grows, check your antiderivative’s sign against the nonnegative integrand.",
)
