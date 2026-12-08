# Model benchmark (validation set)

| Model | Top-1 | Top-3 | Top-5 | Macro-F1 | Log-loss ↓ | Calibration error ↓ | Train | Size |
|---|---|---|---|---|---|---|---|---|
| Bernoulli Naive Bayes | 89.8% | 98.4% | 99.4% | 0.892 | 0.192 | 0.008 | 19s | 0.0 MB |
| Logistic Regression | 89.7% | 98.3% | 99.4% | 0.893 | 0.240 | 0.026 | 11s | 0.3 MB |
| Random Forest | 86.8% | 97.7% | 99.1% | 0.859 | 0.475 | 0.032 | 29s | 175.2 MB |
| Neural net (MLP 256) | 89.1% | 98.2% | 99.4% | 0.884 | 0.222 | 0.026 | 47s | 2.3 MB |
| Gradient Boosting (HGB) | 85.6% | 96.5% | 97.6% | 0.836 | 0.870 | 0.170 | 63s | 2.2 MB |