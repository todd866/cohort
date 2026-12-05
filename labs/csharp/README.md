# C# lab workspace

.NET exercises for the software-engineering courses, plus optional variants
of the mathematics exercises in idiomatic C#. Every project pairs a class
library under `src/` with an xunit contract-test project under `tests/`.

## Prerequisites

- **.NET 8 SDK** — required to build or test. The .NET *runtime* alone is not
  sufficient. Verify with `dotnet --list-sdks`; install from https://dot.net.
- JetBrains Rider (or any editor + the `dotnet` CLI).

## Quickstart

```
cd exercises/calculus/ii/chapter-02/section-2.1/riemann-sums
dotnet test tests/RiemannSums.ContractTests.csproj
```

Unimplemented starter methods (`NotImplementedException`) pass without
checking anything in the harness — the test output notes the skip, but the
run is green; a green run means "nothing failed", not "implemented". Wrong
implementations fail. Implement `src/RiemannSums.cs` yourself —
hints in `hints/` reveal one level at a time.

## Course workspaces

`courses/` reserves buildable shells per course, instantiated as material
becomes available:

- `courses/e080/` — C# fundamentals (console output, types, control flow,
  methods, classes).
- `courses/e084/` — advanced language features (LINQ, generics, async,
  pattern matching).
- `courses/e085/` — ASP.NET Core, REST, and database work (minimal APIs,
  controllers, EF Core).

Each shell is a buildable project pair with a harness smoke test — not an
exercise. Test conventions follow the riemann-sums variant: deterministic
xunit contracts whose expected values are cross-checked against verified
references, with skip-until-implemented semantics for learner stubs.
