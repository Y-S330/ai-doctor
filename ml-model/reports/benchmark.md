# Model benchmark (validation set, all symptoms of each row)

| Model | Top-1 | Top-3 | Top-5 | Macro-F1 | Log-loss (lower = better) | Calibration error (lower = better) | Train time | File size |
|---|---|---|---|---|---|---|---|---|
| Bernoulli Naive Bayes | 89.9% | 98.5% | 99.5% | 0.893 | 0.185 | 0.011 | 15s | 0.03 MB |
| Neural net (MLP 256) | 89.7% | 98.3% | 99.4% | 0.893 | 0.219 | 0.022 | 21s | 2.32 MB |
| Logistic Regression | 90.1% | 98.5% | 99.5% | 0.897 | 0.230 | 0.025 | 9s | 0.27 MB |
| Gradient Boosting (HGB, lr 0.05) | 88.5% | 98.0% | 99.2% | 0.878 | 0.250 | 0.035 | 353s | 14.83 MB |
| Random Forest | 87.4% | 97.9% | 99.2% | 0.867 | 0.426 | 0.031 | 25s | 175.84 MB |

Note: a first gradient-boosting run (learning rate 0.15) diverged (20% top-1); the row above is the rerun with learning rate 0.05.

Old model for comparison: Random Forest on 10 diseases / 44 symptoms, trained on 304 unique rows (no held-out test).

See selection.md for accuracy when only 1-5 symptoms are entered.