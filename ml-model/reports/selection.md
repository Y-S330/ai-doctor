# Model selection: accuracy by number of symptoms entered (validation)

| Symptoms given | Model | Top-1 | Top-3 | Top-5 | Calibration error |
|---|---|---|---|---|---|
| 1 | Naive Bayes | 20.4% | 46.9% | 62.5% | 0.041 |
| 1 | Logistic Regression | 17.0% | 41.9% | 57.6% | 0.069 |
| 1 | Blend NB+LR | 19.9% | 45.3% | 60.8% | 0.038 |
| 2 | Naive Bayes | 50.2% | 80.6% | 90.7% | 0.034 |
| 2 | Logistic Regression | 48.1% | 79.1% | 89.6% | 0.150 |
| 2 | Blend NB+LR | 49.4% | 80.1% | 90.3% | 0.074 |
| 3 | Naive Bayes | 70.3% | 93.1% | 97.6% | 0.024 |
| 3 | Logistic Regression | 69.5% | 92.9% | 97.4% | 0.095 |
| 3 | Blend NB+LR | 70.2% | 93.0% | 97.4% | 0.053 |
| 4 | Naive Bayes | 81.2% | 97.1% | 99.0% | 0.017 |
| 4 | Logistic Regression | 80.7% | 96.8% | 99.1% | 0.052 |
| 4 | Blend NB+LR | 81.0% | 96.9% | 99.1% | 0.037 |
| 5 | Naive Bayes | 86.7% | 98.1% | 99.3% | 0.010 |
| 5 | Logistic Regression | 86.6% | 98.1% | 99.3% | 0.034 |
| 5 | Blend NB+LR | 86.5% | 98.1% | 99.4% | 0.024 |
| all | Naive Bayes | 89.8% | 98.4% | 99.4% | 0.008 |
| all | Logistic Regression | 89.7% | 98.3% | 99.4% | 0.026 |
| all | Blend NB+LR | 89.7% | 98.3% | 99.4% | 0.019 |