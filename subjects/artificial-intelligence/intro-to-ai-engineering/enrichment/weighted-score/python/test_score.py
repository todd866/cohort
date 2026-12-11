import unittest

from starter import alert, score


class PredictionTests(unittest.TestCase):
    def call(self, function, *args):
        try:
            return function(*args)
        except NotImplementedError:
            self.skipTest(f"{function.__name__} is unfinished")

    def test_weight_and_bias(self):
        self.assertEqual(self.call(score, (3, 2), (1, -2), 6), 5, "Check the sign of the second contribution.")

    def test_empty_and_mismatched_inputs(self):
        self.assertEqual(self.call(score, (), (), -3), -3)
        with self.assertRaises(ValueError):
            self.call(score, (1, 2), (1,), 0)

    def test_decision_boundary(self):
        self.assertIs(self.call(alert, 5, 5), True, "Equality reaches this threshold.")
        self.assertIs(self.call(alert, 4, 5), False)
