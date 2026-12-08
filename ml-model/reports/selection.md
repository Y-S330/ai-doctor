# Model selection: accuracy by number of symptoms entered (validation)

| Symptoms given | Model | Top-1 | Top-3 | Top-5 | Calibration error |
|---|---|---|---|---|---|
| 1 | Naive Bayes | 20.3% | 47.1% | 63.0% | 0.045 |
| 1 | Logistic Regression | 17.4% | 41.7% | 57.2% | 0.072 |
| 1 | Blend NB+LR | 20.2% | 45.5% | 61.7% | 0.040 |
| 2 | Naive Bayes | 49.5% | 80.6% | 90.7% | 0.040 |
| 2 | Logistic Regression | 47.3% | 79.1% | 89.1% | 0.144 |
| 2 | Blend NB+LR | 49.0% | 79.9% | 89.9% | 0.073 |
| 3 | Naive Bayes | 70.3% | 93.0% | 97.5% | 0.026 |
| 3 | Logistic Regression | 69.5% | 92.8% | 97.2% | 0.096 |
| 3 | Blend NB+LR | 69.9% | 93.0% | 97.3% | 0.057 |
| 4 | Naive Bayes | 80.9% | 97.0% | 99.1% | 0.021 |
| 4 | Logistic Regression | 80.5% | 97.0% | 99.1% | 0.050 |
| 4 | Blend NB+LR | 80.7% | 97.0% | 99.1% | 0.041 |
| 5 | Naive Bayes | 86.5% | 98.2% | 99.4% | 0.014 |
| 5 | Logistic Regression | 86.4% | 98.2% | 99.4% | 0.035 |
| 5 | Blend NB+LR | 86.6% | 98.2% | 99.4% | 0.028 |
| all | Naive Bayes | 89.9% | 98.5% | 99.5% | 0.011 |
| all | Logistic Regression | 90.0% | 98.5% | 99.4% | 0.026 |
| all | Blend NB+LR | 90.0% | 98.5% | 99.5% | 0.019 |