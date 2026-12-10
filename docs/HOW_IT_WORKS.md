# How AI Doctor works (plain-language guide)

A short tour for the team: what happens when someone uses the site, and where each part lives.
For the full details see [`PROJECT_REPORT.md`](PROJECT_REPORT.md).

## The three parts

Think of a small clinic:

| Part | Like… | What it does | Folder |
|---|---|---|---|
| **Website** | the front desk | The pages people see, in English or Arabic | `frontend/` |
| **Backend** | the records office | Accounts, sign-in, saving each check, emails | `backend/` |
| **ML API** | the specialist in a back room | Reads the symptoms and finds the closest conditions | `ml-api/` |

The website only talks to the backend. Only the backend talks to the ML API. The browser never reaches the
ML API directly, so nobody can use it without an account.

## One symptom check, step by step

1. **Sign in, or continue as a guest.** A normal account needs an email (verified by a link) and a password.
   A guest needs nothing; the guest account and its checks are deleted after 24 hours.
   *(Website: `src/app/login/`, `src/components/GuestButton.tsx`. Backend: `AuthController.php`.)*
2. **Choose symptoms.** Three ways: type them in your own words ("headache but no fever"), search, or browse
   by body area. If only 1–2 are chosen, or more than 10, a yellow note explains why the result may be less
   reliable. *(Website: `src/app/symptoms/`, `src/components/SymptomCountNote.tsx`.)*
3. **Analyze.** The website sends the symptom list to the backend, which checks the user is signed in and
   passes the list to the ML API. *(Website: `src/app/analyzing/`. Backend: `CheckController.php`,
   `Services/MlApi.php`.)*
4. **The ML API answers.** *(Folder `ml-api/`.)*
   - **Emergency rules first:** fixed rules, not the model. For example, chest pain together with shortness of
     breath always gives "call emergency" (`knowledge/red_flags.json`).
   - **The model:** a Naive Bayes model compares the symptoms with 144 conditions and gives each a score
     (`symptom_model.py`, trained file in `ml-model/model/`).
   - **The medical texts:** for each condition, what it is, what you can do, when to see a doctor and which
     specialist, in both languages (`knowledge/`). There is never any medicine in these texts, and a checker
     (`knowledge/check_knowledge.py`) fails if one is ever added.
5. **Save and show.** The backend saves the check to the user's history and the website shows the result:
   what to do now, a follow-up question ("Do you also have …?"), the top 5 conditions with the reasons, and
   the reminder that this is not a diagnosis. *(Website: `src/app/result/`.)*

## What the result does and doesn't do

- It **does** say how urgent it looks, which kind of doctor to see (for example a general practitioner or a
  dermatologist) and when to go.
- It **does not** name medicines, give a diagnosis, or recommend specific doctors or hospitals.
  Recommending real places would need a list that someone checks regularly, so it is kept as future work.
- The percentages show how well the symptoms match each condition **compared with the others**. A low top
  percentage means "not a confident match", and the page says so.

## Languages

Every page text lives in two files: `frontend/src/app/i18n/en.json` and `ar.json`. They must have the same
keys (`scripts/check-i18n.mjs` checks this). Medical texts are in `ml-api/knowledge/`, also in both languages.

## Running and testing

- Start everything: `scripts\start-all.ps1` (after `scripts\setup.ps1` the first time). Then open
  http://localhost:3000.
- Test everything: `scripts\test-all.ps1`. It runs the ML API tests, the medical-text checker, the backend
  tests, the website checks and, when the servers are running, a full end-to-end test.

## Code conventions

- **LINKED comments:** when two places in the code depend on each other (for example a number used by both the
  website and the backend), each place has a `LINKED:` comment naming the other. Change one, check the other.
- **Nothing is deleted:** old files are moved to `../extra/` and listed in `../MOVE_LOG.csv`.
- `IMPROVEMENT_PLAN.md` records every batch of work and what was checked.
