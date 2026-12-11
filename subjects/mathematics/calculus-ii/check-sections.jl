# A fresh Julia process gives each learner file the same entry point as its published command.
checks = sort([joinpath(dir, "check.jl") for (dir, _, files) in walkdir(@__DIR__)
               if basename(dir) == "julia" && "check.jl" in files])
isempty(checks) && error("No section checks discovered")
for path in checks
    println(relpath(path, @__DIR__))
    run(Cmd(`$(Base.julia_cmd()) --startup-file=no check.jl`; dir=dirname(path)))
end
println("Ran ", length(checks), " section checks. PENDING marks unfinished learner work.")
