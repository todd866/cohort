"""Evaluate one binary threshold on a finite sequence of observations."""


def confusion(rows, threshold):
    """Return (TP, FP, TN, FN). Each (score, label) uses 0/1 truth and >= threshold."""
    raise NotImplementedError


def metrics(counts):
    """Return (precision, recall); use None for any ratio with zero denominator."""
    raise NotImplementedError
