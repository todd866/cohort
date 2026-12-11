# Riemann sums in Python

Open [starter.py](starter.py) after making your prediction in the [shared lesson](../README.md). Start with [your first Python session](../../../../../../docs/toolchains/python.md). All commands here run in this directory.

| Function | What your caller supplies | What your caller gets |
| --- | --- | --- |
| `sigma_sum` | An iterable, including a one-use generator | One total, with zero for empty input |
| `evaluate_function` | A callable and one x-coordinate | The value returned by the callable there |
| `partition_width` | Bounds and a positive integer count | The width of one equal subinterval |
| `partition_points` | The same bounds and count | A tuple of all boundaries in order, including both endpoints |
| `sample_point` | Bounds, count, zero-based rectangle index and sampling rule | One x-coordinate inside that rectangle |
| `rectangle_area` | Function, rectangle bounds and sample coordinate | Signed area in horizontal units times vertical units |
| `riemann_sum` | Function, full interval, count and sampling rule | One signed estimate across all rectangles |

The [starter docstrings](starter.py) specify invalid inputs. Try each small contract before combining them. In the shell run `python -m unittest discover -s tests -v`. A skip identifies unfinished work. Use the first mismatching case to trace one input by hand. The tests include a separate reference check for repository maintenance. You can restrict your run to your own contracts with `python -m unittest discover -s tests -p test_e078_riemann_sum.py -v`.

Need a first hint? Open [level 1](hints/level-1.md) after recording your attempt. Bring your observations back to the shared lesson for the teach-back.

Contract guide by OpenAI Codex, 2026-12-09. The seven starter functions and your interpretation belong to you.
