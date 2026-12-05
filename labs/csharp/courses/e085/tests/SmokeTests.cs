// Harness smoke test: proves the project pair builds and xunit runs.
// Real exercise contracts follow the riemann-sums variant layout.
using Xunit;

namespace Ebbifold.Labs.E085Web.Tests;

public class SmokeTests
{
    [Fact]
    public void HarnessBuilds() =>
        Assert.Equal("E085", Ebbifold.Labs.E085Web.AssemblyMarker.CourseCode);
}
