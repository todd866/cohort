include("starter.jl")
include("../../../checks.jl")

# These fixed calibration inputs probe how the result changes with one parameter.
ExperimentChecks.check_cases(
    ellipse_position,
    [
        0 => (-5,1),
        pi/2 => (-2,3),
        pi => (1,1),
        3pi/2 => (-2,-1),
    ],
    "If the landmarks match in reverse order, check which direction the vertical coordinate initially moves.",
)
