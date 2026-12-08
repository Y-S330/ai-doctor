"""Shared paths and evaluation metrics for the ML pipeline scripts."""
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "ml-model" / "data"
REPORTS = ROOT / "ml-model" / "reports"
SEED = 42


def in_top_k(proba, y, k):
    """For each row: True if the true class is among the k most likely classes."""
    top = np.argsort(proba, axis=1)[:, -k:]
    return (top == np.asarray(y)[:, None]).any(axis=1)


def top_k(proba, y, k):
    """Share of rows whose true class is among the k most likely classes."""
    return float(in_top_k(proba, y, k).mean())


def ece(proba, y, bins=15):
    """Expected calibration error: how far the top-1 confidence is from its real accuracy."""
    conf = proba.max(axis=1)
    correct = proba.argmax(axis=1) == np.asarray(y)
    edges = np.linspace(0, 1, bins + 1)
    total = 0.0
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (conf > lo) & (conf <= hi)
        if m.any():
            total += m.mean() * abs(correct[m].mean() - conf[m].mean())
    return float(total)


def keep_some_symptoms(X, rng, k_min, k_max):
    """Copy of X where each row keeps only k random symptoms (k between k_min and k_max).

    Real users mention 1-4 symptoms, while dataset rows list ~6. This imitates a user.
    Used two ways: to test the model under realistic input, and (train.py) to add
    realistic rows to the training data.
    """
    out = np.zeros_like(X)
    for i, row in enumerate(X):
        present = np.flatnonzero(row)
        if len(present) == 0:
            continue
        k = min(int(rng.integers(k_min, k_max + 1)), len(present))
        out[i, rng.choice(present, size=k, replace=False)] = 1
    return out
