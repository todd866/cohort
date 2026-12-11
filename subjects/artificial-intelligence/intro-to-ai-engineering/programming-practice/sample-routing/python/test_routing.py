"""Synthetic input fixtures for the original sample-routing exercise."""

import unittest

from starter import queue_for, route_samples


class RoutingTests(unittest.TestCase):
    def call_starter(self, function, *args):
        try:
            return function(*args)
        except NotImplementedError:
            self.skipTest(f"implement {function.__name__} in starter.py")

    def test_one_reading(self):
        self.assertEqual(self.call_starter(queue_for, None, 5), "review")
        self.assertEqual(self.call_starter(queue_for, 5, 5), "accepted")
        self.assertEqual(self.call_starter(queue_for, 4, 5), "review")

    def test_empty_input_keeps_output_keys(self):
        self.assertEqual(self.call_starter(route_samples, [], 0),
                         {"accepted": [], "review": [], "duplicates": []})

    def test_order_and_repeated_missing_readings(self):
        records = [("B", None), ("Q", 7), ("B", 8), ("A", 3), ("B", None), ("R", 5)]
        result = self.call_starter(route_samples, records, 5)
        self.assertEqual(result, {"accepted": ["Q", "R"], "review": ["B", "A"],
                                  "duplicates": ["B", "B"]})

    def test_change_only_threshold(self):
        records = [("Z", -2), ("M", 1)]
        result = self.call_starter(route_samples, records, -2)
        self.assertEqual(result["accepted"], ["Z", "M"])
