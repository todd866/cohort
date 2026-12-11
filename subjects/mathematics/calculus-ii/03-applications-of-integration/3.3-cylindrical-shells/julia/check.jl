include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    shell_volume,
    [
        0 => 0,
        1 => 7pi/3,
        3 => 9pi,
    ],
    "If the outermost shell at R = 3 adds appreciable volume per unit thickness, inspect its height.",
)
