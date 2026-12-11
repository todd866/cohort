include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    cutoff_area,
    [
        1 => 0,
        4 => 1,
        16 => 1.5,
    ],
    "If the finite values plateau instantly, make sure the function still depends on the cutoff.",
)
