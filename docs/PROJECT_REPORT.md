# AI Doctor (MediGuide AI): Project Report

*Version of 10 December 2026 · model `nb-2026-12-09`*

## 1. Summary
AI Doctor is a bilingual (English / Arabic) symptom checker for people who delay seeing a doctor. A user
describes their symptoms; the app shows the conditions that best match, explains why, and, most
importantly, says **what to do now and when to see a doctor**. It is built as three services: a Next.js
website, a Laravel API and a Python (FastAPI) model service, around a Naive Bayes model trained on a
curated set of 144 common conditions and 244 symptoms.

It is an assistant, not a doctor. It can be wrong, it never names or suggests any medicine, and it says
so on every result.

## 2. The problem and the users
Many people wait too long before seeing a doctor, or search their symptoms online and get either a
frightening worst case or a long list with no guidance. The target user is not looking for a diagnosis
but for an answer to: *is this something I can watch at home, or should I see someone, and how soon?*
Arabic speakers are poorly served by most symptom checkers, so Arabic is a first-class language here,
not a translation added at the end.

## 3. What it does differently
Compared with a web search or a general chatbot (a design comparison; no head-to-head study was run):

| | AI Doctor |
|---|---|
| **Safety first** | Emergency warning signs are checked by fixed rules (21 rules, e.g. chest pain + shortness of breath, sudden weakness + slurred speech), independent of the model, and shown before anything else. |
| **Honest confidence** | The percentages are calibrated (their average error is about 2 points). When no condition fits well, it says "not a confident match" and suggests a general practitioner instead of naming a guess. |
| **Explains why** | Each condition lists the user's symptoms that point to it. |
| **Asks the right question** | One follow-up question, chosen as the symptom whose answer best separates the top conditions. |
| **No medicine, ever** | Only precautions and when to see a doctor; a checker blocks medicine names in the medical texts. |
| **Arabic built in** | Every name, description and message is written in both languages; search understands Arabic spelling variants and everyday words. |
| **Same answer every time** | The model is deterministic, so the same symptoms always give the same result. |

## 4. Architecture

```
 Browser ──► Website (Next.js, :3000) ──► Backend API (Laravel, :8000) ──► Model service (FastAPI, :8002)
                                              │                                │
                                          SQLite: users,                ml-model/model (Naive Bayes tables)
                                          saved checks                  ml-api/knowledge (EN/AR medical texts)
```

- **Website:** symptom picker, results, history, account pages; English/Arabic with right-to-left layout.
- **Backend:** accounts (sign-up with signed email-verification links, sign-in with Sanctum tokens, password
  reset, profile, account deletion), saved checks, rate limits. It is the only client of the model service.
- **Model service:** symptom search, prediction, urgency, red flags, explanations, follow-up question.
  Kept private when deployed.

### Security and privacy
- Every saved check belongs to one user; asking for someone else's check returns "not found".
- Tokens expire, are revoked on sign-out and on password reset; changing the password needs the current
  one and signs out other devices.
- Email verification links are signed and expire; reset tokens are random and single-use.
- Rate limits on sign-in/sign-up, on predictions and on the public symptom list.
- Deleting the account deletes all its saved checks.
- No third-party translation or analytics services receive health data.

## 5. Data
**Source:** *Disease and Symptoms dataset (2023)*, Mendeley: 246,945 rows, 773 diseases, 377 symptoms.
The rows are **generated from disease–symptom statistics, not real patient records**.

**Curation** (`ml-model/pipeline/curate.py`):
- kept common conditions a person could notice from symptoms, plus emergencies so they can be flagged;
- left out injuries, pregnancy complications, lab-only diagnoses and vague labels;
- merged near-duplicates (154 source labels → **144 conditions**); 244 of the 377 symptoms are used;
- removed 57,298 exact duplicate rows **before** splitting, so no test row also appears in training;
- split 70 / 15 / 15, stratified by condition: 68,801 train / 14,743 validation / 14,744 test.

## 6. Model

### 6.1 Choosing the algorithm
Five models were compared on the validation split (`reports/benchmark.md`):

| Model | Top-1 | Top-3 | Log-loss ↓ | Calibration error ↓ | Size |
|---|---|---|---|---|---|
| **Bernoulli Naive Bayes** | **89.8%** | **98.4%** | **0.192** | **0.008** | < 0.1 MB |
| Logistic Regression | 89.7% | 98.3% | 0.240 | 0.026 | 0.3 MB |
| Neural net (MLP) | 89.1% | 98.2% | 0.222 | 0.026 | 2.3 MB |
| Random Forest | 86.8% | 97.7% | 0.475 | 0.032 | 175 MB |
| Gradient Boosting | 85.6% | 96.5% | 0.870 | 0.170 | 2.2 MB |

![Five models compared: accuracy and calibration error](../ml-model/reports/charts/model_comparison.png)

Real users type 1–3 symptoms, not the ~6 a dataset row has, so the two best models were compared again
with only *k* symptoms kept (`reports/selection.md`). Naive Bayes stayed as accurate as logistic
regression and was much better calibrated at every *k* (e.g. 2 symptoms: error 0.034 vs 0.150). Honest
percentages matter more here than a fraction of a point of accuracy, because the confidence level decides
whether the app names a condition at all. Naive Bayes is also tiny and fast, and easy to explain.

### 6.2 Training (`ml-model/pipeline/train.py`)
1. **Realistic copies:** each training row is also added with only 1–4 of its symptoms.
2. **Tuning on realistic input:** smoothing (alpha = 0.5) and a minimum symptom chance (floor = 0.002) were
   chosen by validation log-loss on 1–4-symptom input, half the time with one unrelated symptom added.
3. **Textbook rows:** the generated data has gaps (it never lists sneezing for the common cold, or fatigue for
   depression). 50 rows per condition are built from each condition's real common symptoms in the knowledge
   layer: the most that lowered validation top-3 by no more than 0.5 points.
4. **Confidence levels**, chosen on validation: *high* ≥ 60% (top guess right ≥ 90% of the time),
   *low* < 35% (below this line the right answer is no longer reliably in the top 3), *medium* between.
5. **One final score** on the untouched test split.

The charts in this report are made from the saved results by `ml-model/pipeline/charts.py`
(run it again after retraining).

The trained model is saved as plain numeric tables (`model/symptom_model.npz` + `model_info.json`), so the
service needs only NumPy to run it.

### 6.3 Results (test split, scored once)

| Input | Top-1 | Top-3 | Top-5 | Calibration error |
|---|---|---|---|---|
| All symptoms of the row | 89.5% | 98.4% | 99.5% | 0.013 |
| 2 symptoms | 51.1% | 81.3% | 91.3% | 0.022 |
| 3 symptoms | 69.8% | 92.8% | 97.4% | 0.022 |
| **Typical user** (1–4 symptoms, sometimes one unrelated) | **53.6%** | **77.4%** | **86.1%** | **0.020** |

![Accuracy by number of symptoms entered](../ml-model/reports/charts/accuracy_by_symptoms.png)

By confidence level (typical-user input):

| Level | Share of cases | Top-1 | Top-3 |
|---|---|---|---|
| high | 41% | 92% | 97% |
| medium | 21% | 45% | 95% |
| low | 38% | 18% | 47% |

![How often each confidence level is right](../ml-model/reports/charts/confidence_levels.png)

The *low* row is why the app does not name a condition when confidence is low.

**Textbook cases:** 33 hand-written cases (`eval/textbook_cases.json`): top-1 **67%**, top-3 **91%**
(52% / 73% before the textbook rows). These cases and the knowledge layer were written by the same author,
so part of this gain measures agreement with the knowledge layer rather than independent accuracy. Most misses are
close neighbours that symptoms alone cannot separate (stroke vs TIA, heart attack vs angina); the red-flag
rules treat these as emergencies anyway.

## 7. Medical knowledge layer (`ml-api/knowledge/`)
Plain JSON files, all in English and Arabic:
- **144 conditions**: short description, common symptoms, what you can do (no medicine), when to see a doctor,
  which specialist (20 kinds), urgency (self-care / see a doctor / urgent / emergency);
- **244 symptoms** in 14 body areas, with 684 everyday words and Arabic variants people actually use;
- **21 red-flag rules** with an emergency or urgent message;
- fixed messages: disclaimer, low-confidence fallback, emergency line, follow-up question.

`check_knowledge.py` checks every file: both languages present, every model symptom and condition covered,
search words unique, no medicine names or treatment advice.

## 8. How an answer is built
1. **Understand the input.** Free text is split into pieces, matched to symptoms by name, synonym or small typo
   (in Arabic too), and negations ("no fever", "بدون حمى") are left out. The user confirms what was found.
2. **Predict.** Naive Bayes gives a chance for every condition; the top 5 are shown.
3. **Explain.** A symptom is listed under "why" when it makes that condition more likely than average
   (likelihood ratio > 1).
4. **Urgency.** The most serious of: the red-flag rules, the top condition's urgency, and "see a doctor" when
   confidence is low.
5. **Follow-up question.** For each symptom not yet asked, the expected drop in uncertainty (entropy) over the
   conditions if the user answered it; the best one is asked. Answering "yes" runs the check again.

## 9. Website
- Symptom picker: own-words box, search, body-area browsing, selected chips; works on phones.
- Result: at the top only a red box for emergencies or an amber one for urgent results (calm results
  keep the top clean), then the follow-up question, a calm one-line "not a diagnosis" note (full
  disclaimer behind "Read more", always in the printout), then the conditions, each with a plain match
  word ("strong / possible / weak match") instead of a percentage, the symptoms it matches, and in its
  details: what to do now, precautions, when to see a doctor and the specialist. The model version is
  still saved with each check, but no longer shown. The home page shows the same one-line note under
  the Start button.
- A gentle warning when only 1–2 symptoms are chosen (results much less certain: with 1 symptom the right
  condition is in the top 3 about half the time) or more than 10 (one illness rarely causes that many; in the
  training data no condition has more than 12, 99% have 10 or fewer), on the picker and on the result.
- "Continue as guest": no email or password; the guest account and its checks are deleted after 24 hours.
- History of saved checks (delete one or all), printable summary for a doctor visit.
- Every page in English and Arabic with right-to-left layout; switching language re-runs the result in it.

## 10. Testing

| What | How | Result |
|---|---|---|
| Model service | 45 pytest checks (21 tests, some run on several inputs: answers, Arabic, negation, symptom names with commas, red flags, no medicine, limits, follow-up) | all pass |
| Medical texts | `check_knowledge.py` | all OK |
| Backend | 42 PHPUnit tests (accounts, guest accounts, email verification and password reset, ownership, password rules, checks, errors from the model service, safe headers) | all pass |
| Whole system | `scripts/test-api.ps1`: 42 end-to-end steps against the running services | all pass |
| Website | ESLint, TypeScript check, production build; manual browser test in EN/AR, desktop and phone | clean |

`scripts/test-all.ps1` runs all of it.

## 11. Limits and ethics
- Trained on **generated** data; real-world accuracy will be lower than the numbers above.
- Knows only its 144 conditions and 244 symptoms; ignores age, sex, how long and how severe.
- With 1–2 vague symptoms the honest answer is often "not confident". The app says so instead of guessing,
  and warns when very few or very many symptoms are chosen.
- Not a medical device and not validated clinically. Every result carries a disclaimer, sign-up asks the
  user to confirm they understand it is not a doctor, and emergencies tell the user to call their local
  emergency number.
- No medicine advice by design, to avoid harm from self-medication.

## 12. Where it started, and what changed
The first version used a Random Forest on 44 symptoms and 10 diseases, English only (Arabic through an
online translation service), and had several security gaps (shared chats between users, weak email
verification and reset tokens). This version rebuilt the data pipeline and model, added the bilingual
knowledge layer, red-flag rules, calibrated confidence and the follow-up question, fixed the security issues,
and rebuilt the website. The step-by-step record is in `IMPROVEMENT_PLAN.md`.

## 13. Future work
- Collect anonymous, consented feedback ("did a doctor confirm this?") to measure real-world accuracy.
- Ask about age, sex and how long the symptoms have lasted, and use them.
- More conditions and a clinician review of the medical texts in both languages.
- A model trained on real (de-identified) clinical data, if such data becomes available.
- "Where to go": nearby clinics and hospitals for the recommended specialist (a pilot for Greater Cairo).
  It needs a reliable, regularly checked list of places, so it was left out of this version.

*This project was built by the team; the code was reviewed and improved with help from an AI coding assistant
(Claude by Anthropic).*

## How to run
See the main [`README.md`](../README.md).
