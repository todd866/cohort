# Your first C++ session

Start in a terminal at the repository root. Install a compiler with C++17 support, such as GCC. In WSL run these commands from the WSL path to the checkout.

```sh
cd subjects/systems/computer-architecture/enrichment/vector-addition/cpp
g++ --version
g++ -std=c++17 -Wall -Wextra -pedantic check.cpp -o vector-check
./vector-check --example
./vector-check
```

The compiler reads [check.cpp](../../subjects/systems/computer-architecture/enrichment/vector-addition/cpp/check.cpp), which includes your [starter.hpp](../../subjects/systems/computer-architecture/enrichment/vector-addition/cpp/starter.hpp), and writes an executable. The example prints `index 1 = 3` and exits. The normal run reports an intentional skip until you implement the function. A wrong result prints a failure and returns a nonzero status. After editing, compile again before rerunning the executable from a fresh terminal here. An old executable will still run the previous code.

With MSVC installed, use a Developer PowerShell. In the same directory run `cl /nologo /EHsc /std:c++17 check.cpp /Fe:vector-check.exe` followed by `.\vector-check.exe --example` and then `.\vector-check.exe`. If the shell cannot find `cl`, open the Developer PowerShell supplied with Visual Studio. [GCC, C++ dialect options](https://gcc.gnu.org/onlinedocs/gcc/C_002b_002b-Dialect-Options.html) and [MSVC, compiling a native C++ program](https://learn.microsoft.com/en-us/cpp/build/walkthrough-compiling-a-native-cpp-program-on-the-command-line) (accessed 2026-12-09).

Original examples, instructions and new checks by OpenAI Codex, 2026-12-09. Learner-owned functions remain unfinished.
