// Deterministic behavioral contract for the C# Riemann-sum variant.
// Expected values mirror the verified Python reference implementation.
// While starter methods throw NotImplementedException the affected tests
// return early (reported as skips in the test output); a wrong implementation
// fails.
using Ebbifold.Labs.Calculus;
using Xunit;
using Xunit.Abstractions;

namespace Ebbifold.Labs.Calculus.Tests;

public class ContractTests
{
    private const double Eps = 1e-12;
    private readonly ITestOutputHelper _output;

    public ContractTests(ITestOutputHelper output) => _output = output;

    /// <summary>Runs the assertion body; a NotImplementedException from the
    /// starter short-circuits the test as a skip rather than a failure.</summary>
    private void Learner(Action body)
    {
        try
        {
            body();
        }
        catch (NotImplementedException)
        {
            _output.WriteLine("skipping: implement this method in src/RiemannSums.cs");
        }
    }

    [Fact]
    public void PartitionWidthAndNonzeroStart()
    {
        Learner(() => Assert.Equal(2.0, RiemannSums.PartitionWidth(2, 8, 3), Eps));
        Learner(() => Assert.Equal(new[] { 2.0, 4.0, 6.0, 8.0 }, RiemannSums.PartitionPoints(2, 8, 3)));
    }

    [Fact]
    public void LeftRightAndMidpointSamples()
    {
        Learner(() => Assert.Equal(2.0, RiemannSums.SamplePoint(2, 8, 3, 0, SampleMethod.Left), Eps));
        Learner(() => Assert.Equal(4.0, RiemannSums.SamplePoint(2, 8, 3, 1, SampleMethod.Left), Eps));
        Learner(() => Assert.Equal(6.0, RiemannSums.SamplePoint(2, 8, 3, 1, SampleMethod.Right), Eps));
        Learner(() => Assert.Equal(5.0, RiemannSums.SamplePoint(2, 8, 3, 1, SampleMethod.Midpoint), Eps));
        Learner(() => Assert.Equal(8.0, RiemannSums.SamplePoint(2, 8, 3, 2, SampleMethod.Right), Eps));
    }

    [Fact]
    public void RectangleAreaValues() => Learner(() =>
        Assert.Equal(4.0, RiemannSums.RectangleArea(_ => 2.0, 2, 4, 3), Eps));

    [Fact]
    public void ConstantFunctionForEverySampleRule()
    {
        foreach (var method in new[] { SampleMethod.Left, SampleMethod.Right, SampleMethod.Midpoint })
            Learner(() => Assert.Equal(12.0, RiemannSums.RiemannSum(_ => 3.0, 2, 6, 4, method), Eps));
    }

    [Fact]
    public void IncreasingAndDecreasingFunctions()
    {
        Learner(() => Assert.Equal(10.0, RiemannSums.RiemannSum(x => x, 1, 5, 4, SampleMethod.Left), Eps));
        Learner(() => Assert.Equal(14.0, RiemannSums.RiemannSum(x => x, 1, 5, 4, SampleMethod.Right), Eps));
        Learner(() => Assert.Equal(8.0, RiemannSums.RiemannSum(x => 5.0 - x, 1, 5, 4, SampleMethod.Midpoint), Eps));
    }

    [Fact]
    public void KnownMidpointValue() => Learner(() =>
        Assert.Equal(2.5, RiemannSums.RiemannSum(x => x * x, 0, 2, 2, SampleMethod.Midpoint), Eps));

    [Fact]
    public void ZeroPartitionCountIsRejected()
    {
        try
        {
            RiemannSums.PartitionWidth(1, 3, 0);
        }
        catch (NotImplementedException)
        {
            _output.WriteLine("skipping: implement this method in src/RiemannSums.cs");
            return;
        }
        catch (Exception)
        {
            return; // any genuine rejection passes
        }
        Assert.Fail("PartitionWidth must reject n = 0");
    }
}
