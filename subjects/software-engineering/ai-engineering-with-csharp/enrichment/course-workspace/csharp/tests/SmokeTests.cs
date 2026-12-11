// Harness smoke test: proves the project pair builds and xunit runs.
// Real exercise contracts follow the riemann-sums variant layout.
using Xunit;

namespace Ebbifold.Labs.E080Fundamentals.Tests;

public class SmokeTests
{
    [Fact]
    public void HarnessBuilds() =>
        Assert.Equal("E080", Ebbifold.Labs.E080Fundamentals.AssemblyMarker.CourseCode);
}
