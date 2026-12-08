"""Shared paths and evaluation metrics for the ML pipeline scripts."""
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "ml-model" / "data"
REPORTS = ROOT / "ml-model" / "reports"
SEED = 42


def top_k(proba, y, k):
    """Share of rows whose true class is among the k most likely classes."""
    top = np.argsort(proba, axis=1)[:, -k:]
    return float((top == np.asarray(y)[:, None]).any(axis=1).mean())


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
