"""Focused checks shared by the original Calculus II experiments."""
module ExperimentChecks

close_result(actual, expected) = false
close_result(actual::Real, expected::Real) =
    !(actual isa Bool) && isapprox(actual, expected; rtol=1e-10, atol=1e-10)
function close_result(actual::Union{Tuple,AbstractVector}, expected::Tuple)
    return length(actual) == length(expected) && all(close_result.(actual, expected))
end

"""A blank starter reports pending. The first incorrect submitted result exits with an action."""
function check_cases(experiment, cases, feedback)
    pending = 0
    for (input, expected) in cases
        actual = experiment(input)
        if ismissing(actual)
            pending += 1
        elseif !close_result(actual, expected)
            error("For input $input, expected $expected and received $actual. $feedback")
        end
    end
    if pending > 0
        println("PENDING $pending of $(length(cases)) cases. Edit starter.jl and rerun.")
    else
        println("PASS $(length(cases)) cases.")
    end
end

end
