# Model selection: accuracy by number of symptoms entered (validation)

| Symptoms given | Model | Top-1 | Top-3 | Top-5 | Calibration error |
|---|---|---|---|---|---|
| 1 | Naive Bayes | 20.5% | 47.4% | 63.2% | 0.039 |
| 1 | Logistic Regression | 17.5% | 42.1% | 57.5% | 0.074 |
| 1 | Blend NB+LR | 20.4% | 45.7% | 61.8% | 0.044 |
| 2 | Naive Bayes | 50.0% | 81.3% | 91.0% | 0.038 |
| 2 | Logistic Regression | 47.8% | 79.6% | 89.7% | 0.148 |
| 2 | Blend NB+LR | 49.5% | 80.4% | 90.2% | 0.077 |
| 3 | Naive Bayes | 69.9% | 93.4% | 97.6% | 0.028 |
| 3 | Logistic Regression | 69.3% | 92.7% | 97.2% | 0.093 |
| 3 | Blend NB+LR | 69.6% | 93.0% | 97.5% | 0.056 |
| 4 | Naive Bayes | 80.9% | 97.0% | 99.1% | 0.020 |
| 4 | Logistic Regression | 80.7% | 96.9% | 99.1% | 0.048 |
| 4 | Blend NB+LR | 80.8% | 96.9% | 99.1% | 0.039 |
| 5 | Naive Bayes | 86.2% | 98.1% | 99.4% | 0.016 |
| 5 | Logistic Regression | 86.2% | 98.1% | 99.4% | 0.036 |
| 5 | Blend NB+LR | 86.2% | 98.1% | 99.4% | 0.028 |
| all | Naive Bayes | 89.9% | 98.5% | 99.5% | 0.011 |
| all | Logistic Regression | 90.1% | 98.5% | 99.5% | 0.025 |
| all | Blend NB+LR | 90.1% | 98.5% | 99.5% | 0.020 |