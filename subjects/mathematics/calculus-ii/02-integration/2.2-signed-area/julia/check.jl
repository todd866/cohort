include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    displacement,
    [
        0 => 0,
        1 => -0.5,
        4 => 4,
    ],
    "A distance and displacement that always agree suggest that a negative patch lost its sign. Recompute just that patch.",
)
