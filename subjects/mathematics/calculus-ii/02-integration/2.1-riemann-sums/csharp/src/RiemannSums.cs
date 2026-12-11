// See the first-session guide in the project README for .NET commands.
// E078 section 2.1 Riemann sums — independent C# variant (starter).
//
// Learner-owned exercise: implement each method so `dotnet test` passes.
// Hints live in hints/level-{1,2,3}.md; reveal one at a time.
namespace Ebbifold.Labs.Calculus;

public enum SampleMethod { Left, Right, Midpoint }

public static class RiemannSums
{
    /// <summary>Width of one subinterval when [a, b] is split into n equal parts.</summary>
    public static double PartitionWidth(double a, double b, int n) =>
        throw new NotImplementedException();

    /// <summary>The n + 1 boundary points of the equal partition, ascending.</summary>
    public static IReadOnlyList<double> PartitionPoints(double a, double b, int n) =>
        throw new NotImplementedException();

    /// <summary>Sample coordinate inside the index-th (0-based) subinterval.</summary>
    public static double SamplePoint(double a, double b, int n, int index, SampleMethod method) =>
        throw new NotImplementedException();

    /// <summary>Area of one rectangle: width times the function value at the sample.</summary>
    public static double RectangleArea(Func<double, double> f, double left, double right, double sample) =>
        throw new NotImplementedException();

    /// <summary>Riemann sum of f over [a, b] with n subintervals.</summary>
    public static double RiemannSum(Func<double, double> f, double a, double b, int n, SampleMethod method) =>
        throw new NotImplementedException();
}
