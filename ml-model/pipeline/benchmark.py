"""
Step A2: benchmark candidate models on the curated split (train -> validation).
The test split is NOT touched here; it is used once, for the final chosen model (A3).

Metrics: top-1/3/5 accuracy, macro-F1, log-loss, ECE (calibration of the top-1 confidence),
training time, prediction time per 1,000 rows, model size.
"""
import io
import json
import time
from pathlib import Path

import joblib
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score, log_loss
from sklearn.naive_bayes import BernoulliNB
from sklearn.neural_network import MLPClassifier

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "ml-model" / "data"
REPORTS = ROOT / "ml-model" / "reports"
SEED = 42


def top_k(proba, y, k):
    top = np.argsort(proba, axis=1)[:, -k:]
    return float(np.mean([y[i] in top[i] for i in range(len(y))]))


def ece(proba, y, bins=15):
    conf = proba.max(axis=1)
    correct = proba.argmax(axis=1) == y
    edges = np.linspace(0, 1, bins + 1)
    total = 0.0
    for lo, hi in zip(edges[:-1], edges[1:]):
        m = (conf > lo) & (conf <= hi)
        if m.any():
            total += m.mean() * abs(correct[m].mean() - conf[m].mean())
    return float(total)


def size_mb(model):
    buf = io.BytesIO()
    joblib.dump(model, buf, compress=3)
    return buf.tell() / 1e6


def main():
    d = np.load(DATA / "curated.npz")
    X_tr, y_tr, X_va, y_va = d["X_tr"], d["y_tr"], d["X_va"], d["y_va"]
    n_classes = len(json.loads((DATA / "classes.json").read_text()))

    models = {
        "Bernoulli Naive Bayes": BernoulliNB(alpha=0.5),
        "Logistic Regression": LogisticRegression(C=1.0, max_iter=300),
        "Random Forest": RandomForestClassifier(n_estimators=200, n_jobs=-1, random_state=SEED),
        "Neural net (MLP 256)": MLPClassifier(hidden_layer_sizes=(256,), early_stopping=True,
                                              max_iter=60, random_state=SEED),
        "Gradient Boosting (HGB)": HistGradientBoostingClassifier(max_iter=60, learning_rate=0.15,
                                                                   early_stopping=True, random_state=SEED),
    }

    results = []
    for name, model in models.items():
        t0 = time.perf_counter()
        model.fit(X_tr, y_tr)
        fit_s = time.perf_counter() - t0

        t0 = time.perf_counter()
        proba = model.predict_proba(X_va)
        pred_ms = (time.perf_counter() - t0) / len(X_va) * 1000 * 1000

        full = np.zeros((len(X_va), n_classes))
        full[:, model.classes_] = proba
        row = {
            "model": name,
            "top1": top_k(full, y_va, 1),
            "top3": top_k(full, y_va, 3),
            "top5": top_k(full, y_va, 5),
            "macro_f1": float(f1_score(y_va, full.argmax(1), average="macro")),
            "log_loss": float(log_loss(y_va, np.clip(full, 1e-12, 1), labels=range(n_classes))),
            "ece": ece(full, y_va),
            "fit_s": fit_s,
            "pred_ms_per_1k": pred_ms,
            "size_mb": size_mb(model),
        }
        results.append(row)
        print(f"{name:26s} top1={row['top1']:.3f} top3={row['top3']:.3f} top5={row['top5']:.3f} "
              f"F1={row['macro_f1']:.3f} logloss={row['log_loss']:.3f} ECE={row['ece']:.3f} "
              f"fit={fit_s:.0f}s size={row['size_mb']:.1f}MB", flush=True)

    REPORTS.mkdir(parents=True, exist_ok=True)
    (REPORTS / "benchmark.json").write_text(json.dumps(results, indent=1))
    lines = ["# Model benchmark (validation set)", "",
             "| Model | Top-1 | Top-3 | Top-5 | Macro-F1 | Log-loss ↓ | Calibration error ↓ | Train | Size |",
             "|---|---|---|---|---|---|---|---|---|"]
    for r in results:
        lines.append(f"| {r['model']} | {r['top1']:.1%} | {r['top3']:.1%} | {r['top5']:.1%} | {r['macro_f1']:.3f} | "
                     f"{r['log_loss']:.3f} | {r['ece']:.3f} | {r['fit_s']:.0f}s | {r['size_mb']:.1f} MB |")
    (REPORTS / "benchmark.md").write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
