include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    panel_force,
    [
        0 => 0,
        0.5 => 2.5,
        1 => 10,
        3 => 90,
    ],
    "If your estimate uses bottom pressure everywhere, compute the top and bottom strip forces separately.",
)
