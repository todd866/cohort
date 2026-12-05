# Hint 3 — debugging focus

If values disagree, inspect dtype, shape, transpose orientation, and whether gradients were accumulated from a prior backward call. Debug one discrepancy at a time; do not copy an implementation.
