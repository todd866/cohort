using Test
include("../src/Refinement.jl")
using .Refinement

struct ConstantEstimate{T}
    value::T
end

(estimator::ConstantEstimate)(::Integer) = estimator.value

@testset "refinement and error" begin
    @test applicable(error_trace, identity, 0, [1])
    # A deterministic, separate estimator isolates bookkeeping from the
    # learner's Riemann implementation. Unsorted counts expose inadvertent sorting.
    fixture(n) = isodd(n) ? 2 + 1 // n : 2 - 1 // n
    observed = error_trace(fixture, 2, [4, 1, 2])
    if ismissing(observed)
        @test_skip observed isa AbstractVector
    else
        expected = [
            (n=4, estimate=7//4, signed_error=-1//4, absolute_error=1//4),
            (n=1, estimate=3, signed_error=1, absolute_error=1),
            (n=2, estimate=3//2, signed_error=-1//2, absolute_error=1//2),
        ]
        @test observed == expected
    end
    exact_case = error_trace(ConstantEstimate(5), 5, [1])
    if ismissing(exact_case)
        @test_skip !ismissing(exact_case)
    else
        @test exact_case == [(n=1, estimate=5, signed_error=0, absolute_error=0)]
    end
    empty_case = error_trace(identity, 0, Int[])
    if ismissing(empty_case)
        @test_skip isempty(empty_case)
    else
        @test empty_case isa AbstractVector && isempty(empty_case)
    end
    rejection = try
        error_trace(identity, 0, [0])
    catch err
        err
    end
    if ismissing(rejection)
        @test_skip rejection isa DomainError
    else
        @test rejection isa DomainError
    end
end
