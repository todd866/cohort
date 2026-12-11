#include "starter.hpp"

#include <iostream>
#include <string_view>

int main(int argc, char** argv) {
    if (argc == 2 && std::string_view(argv[1]) == "--example") {
        const std::vector<int> observations{8, 3, 5};
        std::cout << "index 1 = " << observations.at(1) << '\n';
        return 0;
    }

    // Distinct values at each position expose a shifted or reversed index.
    const auto result = vector_add({3, 1, 4}, {2, 5, -1});
    if (!result) {
        std::cout << "SKIP: implement vector_add in starter.hpp\n";
        return 0;
    }
    if (*result != std::vector<int>{5, 6, 3} ||
        vector_add({}, {}) != std::vector<int>{}) {
        std::cerr << "FAIL: check equal lengths and position-by-position sums\n";
        return 1;
    }
    try {
        vector_add({1}, {});
    } catch (const std::invalid_argument&) {
        std::cout << "PASS: three entries, empty vectors and a length mismatch\n";
        return 0;
    }
    std::cerr << "FAIL: reject unequal lengths before indexing\n";
    return 1;
}
