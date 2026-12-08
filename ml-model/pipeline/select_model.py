"""
Step A3 (part 1): compare the best candidates under realistic input.

Real users rarely enter 5-6 symptoms; they enter 1-3. So each validation row is also tested with only
k randomly kept symptoms (k = 1..5). Also tests a blend of Naive Bayes + Logistic Regression.
Validation only; the test split stays untouched until the final model is chosen.
"""
import json

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import BernoulliNB

from common import DATA, REPORTS, SEED, ece, top_k

rng = np.random.default_rng(SEED)


def keep_k(X, k):
    """Keep at most k of each row's symptoms (random), like a user who mentions only a few."""
    out = np.zeros_like(X)
    for i, row in enumerate(X):
        on = np.flatnonzero(row)
        if len(on):
            out[i, rng.choice(on, size=min(k, len(on)), replace=False)] = 1
    return out


def main():
    d = np.load(DATA / "curated.npz")
    X_tr, y_tr, X_va, y_va = d["X_tr"], d["y_tr"], d["X_va"], d["y_va"]

    nb = BernoulliNB(alpha=0.5).fit(X_tr, y_tr)
    lr = LogisticRegression(C=1.0, max_iter=300).fit(X_tr, y_tr)
    models = {
        "Naive Bayes": nb.predict_proba,
        "Logistic Regression": lr.predict_proba,
        "Blend NB+LR": lambda X: 0.5 * nb.predict_proba(X) + 0.5 * lr.predict_proba(X),
    }

    rows = []
    for k in [1, 2, 3, 4, 5, None]:
        Xk = X_va if k is None else keep_k(X_va, k)
        for name, f in models.items():
            p = f(Xk)
            rows.append({"symptoms_given": "all" if k is None else k, "model": name,
                         "top1": top_k(p, y_va, 1), "top3": top_k(p, y_va, 3), "top5": top_k(p, y_va, 5),
                         "ece": ece(p, y_va), "median_top1_conf": float(np.median(p.max(1)))})
            r = rows[-1]
            print(f"k={str(r['symptoms_given']):>3}  {name:20s} top1={r['top1']:.3f} top3={r['top3']:.3f} "
                  f"top5={r['top5']:.3f} ECE={r['ece']:.3f} median_conf={r['median_top1_conf']:.2f}", flush=True)

    (REPORTS / "selection.json").write_text(json.dumps(rows, indent=1))
    lines = ["# Model selection: accuracy by number of symptoms entered (validation)", "",
             "| Symptoms given | Model | Top-1 | Top-3 | Top-5 | Calibration error |", "|---|---|---|---|---|---|"]
    lines += [f"| {r['symptoms_given']} | {r['model']} | {r['top1']:.1%} | {r['top3']:.1%} | {r['top5']:.1%} | {r['ece']:.3f} |"
              for r in rows]
    (REPORTS / "selection.md").write_text("\n".join(lines), encoding="utf-8")


if __name__ == "__main__":
    main()
