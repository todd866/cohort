# Your first .NET session

Install a .NET SDK that can build `net8.0` and the .NET 8 runtime. The first test run restores NuGet packages. Start in a terminal at the repository root. [Microsoft Learn, dotnet run and project selection](https://learn.microsoft.com/en-us/dotnet/core/tools/dotnet-run) (accessed 2026-12-09).

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/csharp
dotnet --list-sdks
dotnet --list-runtimes
dotnet build src/RiemannSums.csproj
dotnet run --project example/FirstSession.csproj
dotnet test tests/RiemannSums.ContractTests.csproj
```

The example prints `Sampling rule: Left` and exits. Open [src/RiemannSums.cs](../../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/csharp/src/RiemannSums.cs), implement one contract, and run the same test command from a fresh terminal here. To show the harness messages use `dotnet test tests/RiemannSums.ContractTests.csproj --logger "console;verbosity=detailed"`. Assertions that hit the starter's `NotImplementedException` return early and can appear as passed in the totals. A wrong value fails the assertion. If .NET says the target framework is missing, inspect `dotnet --list-runtimes` for `Microsoft.NETCore.App 8.0`.

First-session instructions and sample commands by OpenAI Codex, 2026-12-09. You own the exercise implementation and explanation.
