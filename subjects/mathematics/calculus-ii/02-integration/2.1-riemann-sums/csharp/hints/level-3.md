# Level 3 — assembly

`RiemannSum` should not re-implement the geometry: compose the pieces you
already wrote. Loop over subinterval indices, ask `SamplePoint` for the
coordinate, evaluate the function there, multiply by the width, accumulate.
Check `n == 0` before anything else — what should happen when there are no
rectangles?
