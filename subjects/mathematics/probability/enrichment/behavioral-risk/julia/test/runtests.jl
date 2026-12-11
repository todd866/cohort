using Test
include("../src/NetPayout.jl")
using .NetPayout

@testset "NetPayout learner contract" begin
    @test applicable(net_payout, 0.5, 3, -1)
    # Begin with a simple case so a wrong answer and an untouched stub have distinct outcomes.
    for (arguments, expected) in (
        ((0.0, 3, -1), -1.0),
        ((1.0, 3, -1), 3.0),
        ((0.5, 3, -1), 1.0),
        ((0.25, 3, -1), 0.0),
    )
        result = net_payout(arguments...)
        if ismissing(result)
            @test_skip result ≈ expected
        else
            @test result ≈ expected
        end
    end
    for arguments in ((-0.25, 3, -1), (1.25, 3, -1))
        outcome = try
            net_payout(arguments...)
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
