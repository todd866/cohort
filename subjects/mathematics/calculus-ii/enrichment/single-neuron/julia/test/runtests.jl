using Test
include("../src/MembraneStep.jl")
using .MembraneStep

@testset "MembraneStep learner contract" begin
    @test applicable(passive_step, -55, -65, 10, 1)
    # Begin with a simple case so a wrong answer and an untouched stub have distinct outcomes.
    for (arguments, expected) in (
        ((-65, -65, 10, 1), -65.0),
        ((-55, -65, 10, 1), -56.0),
        ((-55, -65, 10, 0.5), -55.5),
        ((-70, -65, 10, 1), -69.5),
    )
        result = passive_step(arguments...)
        if ismissing(result)
            @test_skip result ≈ expected
        else
            @test result ≈ expected
        end
    end
    for arguments in ((-55, -65, 0, 1), (-55, -65, 10, 0))
        outcome = try
            passive_step(arguments...)
        catch err
            err
        end
        if ismissing(outcome)
            @test_skip outcome isa DomainError
        else
            @test outcome isa DomainError
        end
    end
end
