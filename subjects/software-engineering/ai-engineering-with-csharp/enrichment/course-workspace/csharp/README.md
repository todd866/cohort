# E080 course workspace — C# fundamentals

This buildable course workspace is enrichment pending a verified chapter mapping. Start with [the .NET toolchain guide](../../../../../../docs/toolchains/csharp.md), then return to this directory for the commands below.

Reserved, buildable starter shell. Exercises land here as course
material becomes available (see the progressive expansion epic).

## Planned coverage

console-output, types, control flow, methods, classes.

## Prerequisites

- .NET 8 SDK (`dotnet --list-sdks`); the runtime alone cannot build.
- JetBrains Rider or the .NET CLI.

## Build and test

```
dotnet build src
dotnet test tests
```

The smoke test only proves the harness; it is not an exercise.
