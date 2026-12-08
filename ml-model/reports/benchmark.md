# Model benchmark (validation set)

| Model | Top-1 | Top-3 | Top-5 | Macro-F1 | Log-loss ↓ | Calibration error ↓ | Train | Size |
|---|---|---|---|---|---|---|---|---|
| Bernoulli Naive Bayes | 89.9% | 98.5% | 99.5% | 0.892 | 0.185 | 0.011 | 17s | 0.0 MB |
| Logistic Regression | 90.0% | 98.5% | 99.4% | 0.895 | 0.231 | 0.026 | 8s | 0.3 MB |
| Random Forest | 87.5% | 97.9% | 99.2% | 0.866 | 0.443 | 0.031 | 26s | 176.1 MB |
| Neural net (MLP 256) | 89.4% | 98.4% | 99.4% | 0.889 | 0.208 | 0.026 | 22s | 2.3 MB |
| Gradient Boosting (HGB) | 87.6% | 97.7% | 98.9% | 0.864 | 0.383 | 0.031 | 175s | 11.4 MB |