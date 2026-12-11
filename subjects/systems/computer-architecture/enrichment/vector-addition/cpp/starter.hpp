#pragma once

#include <optional>
#include <stdexcept>
#include <vector>

// Learner-owned CPU baseline. Match entries by zero-based position. Return a
// vector of sums for equal-length inputs or throw std::invalid_argument if
// their lengths differ. An untouched starter returns std::nullopt.

inline std::optional<std::vector<int>> vector_add(const std::vector<int>& left,
                                                  const std::vector<int>& right) {
    (void)left;
    (void)right;
    return std::nullopt;
}
