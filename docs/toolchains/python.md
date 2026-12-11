# Your first Python session

Install Python 3.12 or newer and open a terminal at the repository root. This starter uses the standard library.

```sh
cd subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/python
python --version
python
```

At Python's `>>>` prompt, enter the expressions shown. The unprefixed lines are expected output.

```pycon
>>> 2 ** 3
8
>>> import starter
>>> starter.sigma_sum.__name__
'sigma_sum'
>>> exit()
```

Open [starter.py](../../subjects/mathematics/calculus-ii/02-integration/2.1-riemann-sums/python/starter.py). From a fresh terminal in its directory run the module, then the local checks.

```sh
python starter.py
python -m unittest discover -s tests -v
```

The module defines functions and exits quietly. A skipped check names a function awaiting your work. If `import starter` fails, check that your terminal is in the directory containing this `starter.py`. If your installation names its executable `python3`, use that name for each command. [Python 3.12 tutorial, Using the Python Interpreter](https://docs.python.org/3.12/tutorial/interpreter.html) (accessed 2026-12-09).

First-session instructions and sample commands by OpenAI Codex, 2026-12-09. You own the exercise implementation and explanation.
