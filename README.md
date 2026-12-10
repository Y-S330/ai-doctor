# AI Doctor (MediGuide AI)

A symptom checker in **English and Arabic** for people who tend to put off seeing a doctor.
You describe how you feel; it shows the conditions that best match, explains why, and tells you
**what to do now and when to see a doctor**. It is an assistant, not a doctor: it can be wrong,
it **never names or suggests any medicine**, and every result says so.

The full write-up (problem, design, model, results, limits) is in [`docs/PROJECT_REPORT.md`](docs/PROJECT_REPORT.md).
A short, plain-language tour of how the parts work together: [`docs/HOW_IT_WORKS.md`](docs/HOW_IT_WORKS.md).

## What it does
- **Symptoms three ways:** describe them in your own words ("headache and sore throat but no fever"),
  search (English or Arabic, everyday words, small typos), or browse 244 symptoms by 14 body areas.
- **Result, safest part first:** emergency warning signs (fixed rules, e.g. chest pain + shortness of
  breath), then the urgency (self-care / see a doctor / urgent / emergency), then the top 5 of
  144 conditions with how well they match, *why* (which of your symptoms point to each), what you can do,
  when to see a doctor and which specialist.
- **Honest when unsure:** if no condition matches well, it says so and suggests a general practitioner.
- **Follow-up question:** "Do you also have …?", the one symptom that best tells the top conditions apart.
- **Warnings about the number of symptoms:** with only 1–2 symptoms it says the result is much less certain
  and asks for more; with more than 10 it says one illness rarely causes that many and suggests seeing a doctor.
- **History, print / PDF** summary for a doctor visit, accounts with email verification, full Arabic
  (right-to-left) and phone layouts.
- **Continue as guest:** try it with no email or password. A guest account and its checks are deleted
  after 24 hours (or straight away with "End guest session").

## Parts

| Folder | What it is | Port |
|---|---|---|
| `frontend/` | Website: Next.js 16, React 19, Tailwind, react-i18next (EN/AR) | 3000 |
| `backend/` | API: Laravel 12, Sanctum tokens, SQLite. Accounts, saved checks, the only caller of the ML API | 8000 |
| `ml-api/` | FastAPI: symptom search, prediction, urgency, red flags, follow-up question. Medical texts in `ml-api/knowledge/` | 8002 |
| `ml-model/` | Training pipeline, the trained model (`model/`), reports (`reports/`) | – |
| `datasets/` | Source datasets (the 182 MB one is not in git) | – |
| `scripts/` | Setup, start and test scripts (below) | – |
| `docs/` | Project report, earlier documentation, presentations, demo video | – |

Flow: **website → backend → ML API**. The ML API is never called from the browser.

## Run it (Windows)

Needs Python 3.11+, PHP 8.2+ (extensions: curl, fileinfo, mbstring, openssl, pdo_sqlite, zip, intl),
Composer, Node.js 20+.

```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1       # first time: installs everything, creates .env files and the database
powershell -ExecutionPolicy Bypass -File scripts\start-all.ps1   # opens the three parts in their own windows
```
Then open http://localhost:3000. Until real mail settings are put in `backend\.env`, emails (verification,
password reset) are written to `backend\storage\logs\laravel.log`; open the link from there.

## Test it

```powershell
powershell -ExecutionPolicy Bypass -File scripts\test-all.ps1
```
Runs: ML API tests (pytest), the medical-knowledge checker, backend tests (PHPUnit), website lint and
type check, a check that the English and Arabic texts match, and, when the servers are running (`start-all.ps1 -TestMail`), the 42-step end-to-end API
test `scripts\test-api.ps1` (sign up → verify → sign in → checks → privacy between users → password reset
→ delete account).

## Live demo (free)

**https://ai-doctor-orcin.vercel.app** (live since 10 Dec 2026). Website on Vercel, backend + private ML API
in one container (`Dockerfile`) on Railway's free plan, database on Neon, emails through a Gmail script:
all free, no card. The server sleeps when nobody uses it, so the first visit can take a few seconds.
How it was set up, step by step: [deploy/README.md](deploy/README.md).

## Retrain the model
```powershell
cd ml-model
python -m venv venv; venv\Scripts\pip install -r pipeline\requirements.txt
venv\Scripts\python pipeline\curate.py     # once: builds data\curated.npz from datasets\Final_Augmented_dataset_Diseases_and_Symptoms.csv
venv\Scripts\python pipeline\train.py      # trains, scores on the untouched test split, writes model\ and reports\model_card.md
```
`benchmark.py` and `select_model.py` repeat the model comparison (`reports/benchmark.md`, `reports/selection.md`).

## Model in one paragraph
Bernoulli Naive Bayes (version `nb-2026-12-09`) chosen over logistic regression, random forest, a neural net
and gradient boosting because it was as accurate and the best calibrated (its percentages are honest).
On the untouched test split with typical input (1–4 symptoms, sometimes one unrelated), the right condition is
in the top 3 **77%** of the time; with all symptoms **98%**. On 33 hand-written textbook cases: top-3 **91%**.
The training data is generated from disease statistics, not real patients, so real-world accuracy is lower.
Details: [`ml-model/reports/model_card.md`](ml-model/reports/model_card.md).

## Other notes
- Built as a team graduation project. The code was reviewed and improved with help from an AI coding
  assistant (Claude by Anthropic); commits it helped with say so in a `Co-Authored-By` line.
- Older versions, duplicates and replaced files are in `../extra` (nothing was deleted); every move is listed
  in `../MOVE_LOG.csv`.
- `IMPROVEMENT_PLAN.md` records each batch of work and what was checked.
