# AI Doctor — Improvement Plan (beginner → intermediate)

**Goal:** a symptom checker people actually use before things get serious: "Should I see a doctor, which kind, and how soon?"
It is an **assistant, not a replacement**. Every result says so, and uncertain results say "we're not sure, see a doctor".

**Rules while doing this:** work in batches; test + commit after each batch; never remove files
(unused things move to `../extra/<label>`; removal only at the very end, with your OK); deployment is last.

---

## Where we start (honest baseline)
- Model: Random Forest, **10 diseases, 44 symptoms**, trained on `dataset.csv`, where **4,616 of 4,920 rows are duplicates** (~300 real rows).
- Confidence is low and not calibrated (24% for a clear fungal infection).
- Symptom list is hard-coded in the frontend; results show one disease; no history; no urgency advice.

## The "slight edge" over ChatGPT / Google
Not "smarter AI", but a better **tool** for this one job:
1. **Asks the right follow-up question** ("Do you also have fever?"), picked by the model to separate the top candidates, the way a doctor narrows things down.
2. **Urgency triage + red flags**: rules that show "Go to emergency now" for dangerous combinations (e.g. chest pain + shortness of breath), whatever the model says.
3. **Calibrated, honest confidence**: when the percentage says 70%, it really is right about 70% of the time, and low confidence shows a clear "uncertain" message.
4. **Explains why**: which of your symptoms pointed to each condition.
5. **Bilingual (EN/AR, right-to-left)**, fast, private, no chat needed, **history** of past checks, and a **printable summary to take to the doctor**.

---

## Phase A: Data and model (ML) — the core
| # | Step | Done when |
|---|---|---|
| A1 | **Curate** the 773-disease dataset: keep conditions a symptom checker should cover; leave out injuries, poisonings, pregnancy complications, substance abuse, and ultra-rare or vague labels; merge near-duplicates; require enough examples. Target **~100–150 common conditions**. Remove duplicates **before** splitting into train/validation/test (no leakage). | curated list + data card |
| A2 | **Benchmark** on the same split: Bernoulli Naive Bayes, Logistic Regression, Random Forest, Gradient Boosting, small neural net (MLP). Metrics: top-1 / top-3 / top-5 accuracy, macro-F1, log-loss, calibration error. Old model as "before". | `ml-model/reports/` with tables + charts |
| A3 | **Pick the winner** (accuracy *and* calibration *and* speed); calibrate probabilities; choose the "uncertain" threshold on the validation set; final score on the untouched test set. Plus a **real-world sanity check**: ~30 hand-written textbook cases (e.g. "burning when peeing + frequent urination" → UTI) scored separately, because the dataset is generated, not from real patients. | model card with honest numbers |
| A4 | **Training pipeline as a script** (`train.py`), reproducible (fixed seed, pinned versions). The presentation notebook moves to Phase G. | one command retrains everything |
| A5 | **After Phase B:** feed each condition's real common symptoms (from the knowledge layer) back into training, to fill gaps in the generated dataset (e.g. it never lists sneezing for the common cold). Also merge the duplicate symptom columns "gum pain" / "pain in gums" (found by the Batch 3 checker). Re-check textbook cases. | textbook top-3 clearly above 73% |

## Phase B: Medical knowledge layer (EN + AR)
| # | Step |
|---|---|
| B1 | Per condition: name, short description, common symptoms, self-care tips, "see a doctor if…", **specialist**, **urgency level** (self-care / see a doctor soon / urgent / emergency), all in English and Arabic. Descriptions based on public NIH/MedlinePlus material (MedQuAD, already in `datasets/`). |
| B2 | Symptom catalogue: every symptom gets EN/AR names, a body-system category, and synonyms (for search and "describe in your own words"). |
| B3 | Red-flag rules (emergency combinations), reviewed against public triage guidance. |
| B4 | Automatic checks: every condition and symptom has both languages and all fields; no missing text. |

## Phase C: ML API (FastAPI)
| # | Step |
|---|---|
| C1 | `/predict` → top-5 with calibrated %, confidence band (high / medium / low), urgency, red flags, "why" symptoms, disclaimer text, model version. |
| C2 | `/next-question` → best follow-up symptom to ask. `/symptoms` → categories + bilingual names + synonyms. |
| C3 | Free-text input (EN/AR) → matched symptoms (synonyms + fuzzy matching), shown to the user for confirmation. |
| C4 | Input validation, clear errors, health endpoint, `pytest` tests. |

## Phase D: Backend (Laravel)
| # | Step |
|---|---|
| D1 | Save each check as structured data (symptoms, results, language, model version). History endpoints: list, view, delete one, delete all. |
| D2 | Clean code: form-request validation, consistent JSON errors, API resources; PHPUnit feature tests (auth, ownership, history). |
| D3 | Keep everything configurable by `.env` (ready for hosting later). |
| D4 | Delete old test users from the dev database (the API test now cleans up after itself). |

## Phase E: Frontend / UI (Next.js)
| # | Step |
|---|---|
| E1 | New symptom picker for all symptoms: search in EN/AR (with synonyms), body-area categories, selected chips. The hard-coded list goes. |
| E2 | New results page: urgency banner, red-flag emergency banner, top conditions with confidence bands in plain words, "why", specialist, self-care, follow-up questions that refine the result, disclaimer. |
| E3 | History page + printable/PDF summary for the doctor. |
| E4 | Full EN/AR + RTL check of every page, mobile layout, loading/error states, accessibility basics, no debug logs. Profile stats show real numbers. |

## Phase F: Safety wording (everywhere, EN + AR)
- Fixed disclaimer: "AI Doctor is an assistant, not a doctor. It can be wrong. Always confirm with a healthcare professional."
- Low-confidence fallback: "We couldn't match your symptoms confidently. Please see a general practitioner."
- Emergency: "If symptoms are severe or getting worse, call your local emergency number now."
- Words like "diagnosis" are replaced by "possible conditions".
- **No medicine, ever** (product rule): AI Doctor never names, suggests or recommends any medicine or pharmacy
  product. It gives only precautions (what you can do, what to avoid) and when to see a doctor. Enforced by
  `ml-api/knowledge/check_knowledge.py` (forbidden-word check in EN and AR) and repeated in the UI disclaimer.
- Remove unproven marketing claims on the landing page (e.g. "95% Accuracy", "30 Seconds"); show the real, measured numbers instead.

## Phase G: Quality and tooling
- `start-all.bat` (starts everything), README, all tests runnable with one command.
- Evaluation report + charts for the graduation presentation (before vs after).
- Unused files moved to `../extra/unused-YYYY-MM-DD/` with a note of where each came from.

## Phase H: Deploy as a public website (last)
- Only the frontend and the Laravel API are public; the ML API stays private (reachable only from the backend).
- Production `.env`: `APP_DEBUG=false`, real `APP_URL`/`FRONTEND_URL`, HTTPS, trusted proxies set for the host.
- A real database (MySQL/Postgres) instead of SQLite if the host needs it; mail through the host's SMTP.
- Large tracked media: checked, nothing to do. The biggest files are 27 MB (video) and 22 MB (MedQuAD CSV); GitHub only
  blocks files over 100 MB (warns over 50 MB), and the video is already in the first commit anyway.
- HTTPS must use hybrid post-quantum key exchange (X25519MLKEM768) and a certificate chain that does not rely on
  P-256 CA keys (Chrome/Edge stop trusting those from 15 March 2027). Checked on the live site after deploy.
- Passwords hashed with Argon2id (OWASP's first choice; old bcrypt hashes upgrade on next sign-in).
- **Zero cost (user's rule, 2026-12-09):** free hosting and free subdomains only; nothing that needs paying.
  "Continue with Google" is dropped for this reason (it needs a domain to work for the public).
  The privacy policy page was kept (done in H1).

## Future plans (asked for by the user on 2026-12-09, after Batch G)
| # | Plan | Notes |
|---|---|---|
| I | **What to do next / where to go**: for each result, which hospital department or clinic to visit (EN/AR), how soon, and what to tell the doctor (your symptoms, since when). | Extends "who to see". No medicine, as always. |
| J | **Care near you, pilot ("under development")**: one region first, Greater Cairo and its neighbours (e.g. Cairo, Giza, Qalyubia, Sharqiya). A few hub areas spread like a triangle over the region; for each, the top 3 places for the needed department, so people see what is nearest. Not the whole country. | Needs a real, licensed data source (no invented doctors). "Top" needs an honest rule (e.g. nearest, or has the department). Decide before building. |
| K | **Security review**: look for exploits and bugs an attacker could use (sign-in and tokens, who can see what, injection, XSS, rate limits, secrets, outdated packages), possibly AI-assisted, then fix. | For the future, even though the demo is not for real patients. |
| L | ~~Sign in with Google~~ | Dropped (zero-cost rule). Privacy page done in H1. |

---

## Order and why
A → B → C → D → E, with F and G running alongside. B needs A's final disease list; C needs A's model and B's content;
D and E need C's response format. Each batch: build → test → commit → short report.

## Batches
1. Move unused files; A1 + A2 (curate data, benchmark models). **Report numbers before choosing.**
2. A3 + A4 (final model, pipeline, model card).
3. B (knowledge layer, EN/AR).
4. C (new ML API + tests).
5. D (backend history + tests).
6. E1–E2 (symptom picker, results page).
7. E3–E4 + F (history, PDF, polish, safety wording).
8. G (scripts, report, README). Then H.

## Review (before Batch 2) — what was checked and fixed
- **Security updates**: Laravel 12.76 (`composer audit` clean: fixed a critical Sanctum token bypass and signed-URL expiry bugs); Next.js 16.5.1 + `npm audit fix` (only unused `nodemailer` left, removed in the final cleanup).
- **Backend**: login tokens now expire (7 days, `SANCTUM_EXPIRATION`); login checks the password directly instead of starting a web session; a mail-server failure no longer returns 500 after the account is created (logged, user can resend); `/api/test-ai` is rate-limited.
- **ML API**: request size is bounded (≤ 50 symptoms, ≤ 100 characters each).
- **Frontend**: 0 lint errors (was 4): no setState inside effects, no ref reads during render, router navigation instead of `window.location`, no debug `console.log`, alt text on images; browser console clean (no hydration errors).
- **ML pipeline**: shared `common.py` (paths + metrics, no duplicate code); the duplicated `regurgitation` column is merged (245 symptoms); HGB benchmark uses the stable learning rate.
- **Tests**: API test grew to 30 checks (deleting an account also deletes its chats; test users are removed).

## Batch 2 result (A3 + A4) — done
- `ml-model/pipeline/train.py`: one command; model saved as plain number tables (`ml-model/model/`), no pickle.
- Bernoulli Naive Bayes + realistic 1-4 symptom training copies + a probability floor (fixes ~0% "vetoes").
- Test split, typical-user input: top-1 53.5%, top-3 77.6%; all symptoms: top-1 89.6%, top-3 98.4%.
- Confidence levels: high ≥ 60% (right 91% of the time on test), low < 30% → "not confident, see a GP".
- Textbook cases: top-1 48%, top-3 73% — honest gap vs generated data; A5 addresses it. Details: `ml-model/reports/model_card.md`.

## Batch 3 result (Phase B) — done
- `ml-api/knowledge/`: 245 symptoms (EN/AR name, body area, other words people use), 144 conditions in 9 body-area
  files (name, about, common symptoms, what you can do, when to see a doctor, specialist, urgency), 4 urgency
  levels, 20 specialists, 14 body areas, 21 red-flag rules.
- `check_knowledge.py`: completeness + both languages + exact model names + no shared search words + red-flag
  self-test (textbook emergencies must alarm; mild cases must not). `loader.py`: one shared copy of the rule logic.
- Follow-up: all advice rewritten as precautions only (no medicine, see Phase F); the checker now fails on any
  medicine word in EN or AR.

## A5 result (knowledge fed back into training) — done
- Duplicate symptom "pain in gums" merged into "gum pain" in `curate.py` (now 244 symptoms, 98,288 unique rows).
- `train.py` step 3b: adds "textbook" rows per condition, each with 2-4 of its real common symptoms from the
  knowledge layer. Amount chosen on validation: the largest that costs at most 0.5 points of typical-user top-3
  → **50 rows per condition** (100 cost 0.9 points).
- Textbook cases: top-1 48% → **67%**, top-3 73% → **91%**. Test split, typical user: top-1 53.5% → 53.6%,
  top-3 77.6% → 77.4% (unchanged within noise). Confidence levels now: low < 35%, high ≥ 60% (right 92% on test).
- Honest caveat: the textbook cases and the knowledge lists were written by the same author, so part of the gain
  is agreement with the knowledge layer, not independent accuracy. Stated in the model card.

## Batch C result (new ML API) — done
- `ml-api/main.py` rewritten on the new model: `/predict` (top 5 with chance, confidence level, overall urgency,
  red flags, "why" symptoms, precautions, when to see a doctor, specialist, disclaimer, model version),
  `/next-question` (the symptom whose answer clears up the result most), `/symptoms`, `/match`, `/health`.
- `symptom_model.py`: numpy-only model (no pickle, no scikit-learn), `text_match.py`: English/Arabic search with
  synonyms, Arabic spelling variants, typos, whole sentences, and denials ("no fever", "بدون حمى").
- Field names the current result page reads are kept, so the app keeps working until the new UI (Batch E).
- Safety: low confidence → "see a general practitioner"; any red flag or emergency guess → emergency message;
  the checker now also scans condition names/descriptions for medicine (2 treatment mentions rewritten).
- Tests: `pytest` 31 checks (incl. both `predict_proba` copies agree on every textbook case); API test 30/30.
- Old Random Forest API moved to `../extra/old-ml-api-2026-12-09/` (not deleted).
- Known limit: a few everyday words have no model symptom (weight loss, thirst, confusion), so they are
  reported as "not recognised" instead of guessed.

## Batch D result (backend history + tests) — done
- New `checks` table: one row per symptom check (symptoms, language, model version, best guess, confidence,
  urgency, and the full ML API answer so a past result can be shown again exactly).
- Endpoints (logged in, own data only): `POST /api/checks`, `GET /api/checks` (newest first, 20 per page),
  `GET /api/checks/{id}`, `DELETE /api/checks/{id}`, `DELETE /api/checks`, `POST /api/checks/next-question`,
  `POST /api/symptoms/match`; public `GET /api/symptoms` (cached 1 hour). The ML API is reached only through
  the backend (`App\Services\MlApi`), so it can stay private when deployed.
- The current chat endpoint also saves each answer as a check, so history works with today's UI.
  Profile "analyses completed" now counts checks.
- Clear errors: unrecognised symptoms → 422 with the ML API's message; ML API down → 503; nothing is saved then.
  Form requests for the new endpoints; API resources for the history list and a single check.
- PHPUnit: 26 tests (auth, checks, history, ownership, errors, cascade delete) with a real saved ML API answer.
  End-to-end API test: 37 checks.
- D4 (old test users in the dev database): waiting for the user's OK; a copy of the database is in
  `../extra/database-before-checks-2026-12-09.sqlite`.
- D4 done: the 10 leftover test accounts were removed with the user's OK (copy kept in `../extra`).

## Batch E1-E2 result (symptom picker + results page) — done
- Symptom picker: all 244 symptoms from the backend, 14 body areas, search in English and Arabic (everyday
  words and Arabic spelling variants), "describe it in your own words" with tap-to-confirm (denials like
  "no fever" are left out), selected chips, "edit symptoms" from a result.
- Analyzing page saves the check (`POST /api/checks`) and opens `/result?id=..`; clear messages when no
  symptom is recognised or the service is down.
- Results page: what to do now first (one red emergency box with the red-flag reasons; urgency; honest
  "not a confident match" fallback), follow-up questions (Yes re-runs the check; No / Not sure asks the next
  one; hidden for emergencies), top 5 conditions with match strength in plain words, "why", what you can do,
  when to see a doctor, who to see, disclaimer, model version. Switching language re-runs the check in it.
  Refinements replace the earlier check, so the history keeps one entry per check.
- Shared helpers: `src/lib/api.ts`, `src/lib/types.ts` (LINKED to the API answers), `src/lib/symptoms.ts`
  (search rules LINKED to `ml-api/knowledge/loader.py`), `src/components/AppHeader.tsx`.
- Old picker pieces (hard-coded 34-symptom list) moved to `../extra/unused-frontend-2026-12-09/`.
- Checked in the browser (EN + AR/RTL, follow-up, emergency, error, logged-out); lint 0 errors; production
  build passes. The `/api/chat/*` endpoints are no longer used by the UI (kept until the final cleanup).

## Batch 7 result (E3 + E4 + F: history, print, EN/AR + mobile, safety wording) — done
- History page (`/history`): past checks newest first (date, urgency, best match, symptoms), open one,
  delete one or all, "show more" (safe after deletes). Linked from the landing page, profile and results.
- Printable summary: "Print / save as PDF" on the result page; the printed page drops buttons and the
  follow-up, opens every condition's details and says it is a summary for the doctor, not a diagnosis.
- Language and direction are set once on `<html>` (providers.tsx), so every page is right-to-left in Arabic.
- Landing page rewritten: removed "95% Accuracy", "30 Seconds" and "HIPAA Compliant" (not true / not
  measured); honest cards, "How it works" in 3 steps, safety section with the emergency note; fits phones.
- Sign in, sign up, verify email, forgot/reset password and profile rewritten on one shared layout
  (`src/components/AuthLayout.tsx`), fully in English and Arabic, clear messages instead of pop-ups.
  Fixed: sign up refused Arabic names; fake "remember me", Terms/Privacy links, date of birth, "Health
  Insights" stat and empty Security/Notifications tabs removed; sign up now asks the user to confirm that
  AI Doctor is not a doctor; deleting the account asks for the password in the page.
- Old versions moved to `../extra/unused-frontend-2026-12-09/`. Browser-checked EN + AR at phone and
  desktop width; lint 0 problems; production build passes.
- Final cleanup list grows: unused `react-hook-form`, `react-icons`; 40 old unused translation keys.
- Noted, not changed: `PUT /api/profile` can change the password without the current one (the new
  profile page does not offer it; password changes go through "forgot password").

## Batch G result (scripts, README, report, password fix) — done
- Security: `PUT /api/profile` now needs `current_password` to set a new password, and signs out the other
  devices (new PHPUnit test; 27 backend tests).
- Scripts: `scripts/setup.ps1` (first-time install; skips what is there; works without Composer on PATH when
  `vendor/` exists), `scripts/start-all.ps1` (three windows, `-TestMail`, skips ports already in use),
  `scripts/test-all.ps1` (pytest, knowledge check, PHPUnit, lint, type check, end-to-end when servers run;
  summary + exit code). All three run here.
- Docs: new main `README.md`, `frontend/README.md`, `backend/README.md` (endpoints, settings) and
  `docs/PROJECT_REPORT.md` (problem, design, data, model choice and results, knowledge layer, testing, limits).
  Every number in them is taken from `ml-model/reports` or the test runs.
- Old Random Forest files (notebook, Streamlit app, pickles, CSVs) moved from `ml-model/` to
  `../extra/old-rf-model-2026-12-09/`; old READMEs to `../extra/old-readmes-2026-12-09/` (logged in MOVE_LOG.csv).

## Verification pass (before Phase H) — done
- Whole app walked in the browser on a phone-sized screen in EN and AR: own words -> symptoms found ->
  analyze -> result -> follow-up -> my checks -> profile -> sign out; signed-out pages send to sign in.
- Picker: body areas are one sideways-swipe row on phones (wrap on wider screens) and hide while searching,
  so search, areas and the list never cover each other; the own-words box is two lines tall.
- Security: a new email now also needs the current password (stops a takeover from a phone left signed in);
  the verify-email page only calls an exact `/api/email/verify/<id>/<hash>` link on our own API.
- Backend ML API client: a non-JSON answer or a text error from the ML API now gives a clean 503/422.
- Phase G charts: `ml-model/pipeline/charts.py` -> `ml-model/reports/charts/` (models compared, accuracy by
  number of symptoms, confidence levels), shown in `docs/PROJECT_REPORT.md`. The "before" is the Random
  Forest row (the old model's algorithm) on the same split.
- Tidy-up: `frontend/components/` folded into `src/`, 12 unused files moved to `../extra`, `imges` -> `images`.
- Results: test-all.ps1 6/6 (incl. end-to-end), production build 15 pages.

## Batch H1 result (deploy preparation, any host) — done
- Passwords: Argon2id (`config/hashing.php`, 64 MiB, ~190 ms here). Old bcrypt hashes still work and are re-hashed
  at the next sign-in; an unknown email runs the same password check, so timing does not reveal accounts. 2 new tests.
- Account deletion now also removes any open password-reset code.
- Privacy policy page `/privacy` (EN/AR, plain words, each sentence checked against the code), linked from the
  landing page footer and the register form.
- Headers: backend `SecurityHeaders` (nosniff, no framing, no referrer, JSON-only CSP on the API, HSTS over HTTPS;
  new test) and the same basics in `frontend/next.config.ts` (+ no "powered by"). `TRUSTED_PROXIES` for the host.
- `backend/.env.production.example`: every production setting in one place (debug off, CORS to the real site,
  SMTP, private ML API).
- Next (H2): free host, deploy, then check HTTPS (post-quantum key exchange, certificate chain). See "Batch H2 result".

## Full review before H2 (asked for by the user: "do not skip anything, do not take shortcuts")
Done in a separate copy of the project (`.claude/worktrees/mediguide-full-review-633e62`, branch
`claude/mediguide-full-review-633e62`); merged into `main` only with the user's OK.

| Part | What | Status |
|---|---|---|
| 1 | Old fixes from the previous session tested and committed (matcher, no-medicine check, model card) | done, `0ff6e3e` (in main) |
| 2 | ML API and every medical text (EN/AR): symptom ids with commas broke the picker -> ids joined with "\|"; wider no-medicine list; "AND" in capitals | done, `73e58f6` |
| 3 | Backend, every file: TRUSTED_PROXIES was never read; emails in lower case; reset-email limit; tests can no longer touch a real database or send mail; EN/AR emails; seeder safe; "/" answers JSON; starter files moved to ../extra. Backend tests 31 -> 36, end-to-end 37 -> 39 | done, `3af996a` |
| 4 | Website, every file: profile said "already registered" for an invalid email; profile shows the email as saved; free-text adds respect the 50-symptom limit; login reads the one real token field; clearer texts ("Details and what to do", Arabic symptom count, app name in Arabic); search box uses start/end sides. EN/AR: 226 keys in both, 40 unused (cleanup list). Unused packages (cleanup list, nothing moved): @radix-ui/react-progress, axios, clsx, google-translate-api-x, nodemailer, react-hook-form, react-icons, react-router-dom, tailwind-merge, @types/react-i18next. Browser: comma symptoms -> result, follow-up "No", edit symptoms, Arabic, profile; no console errors | done, `16b1b39` |
| 5 | README, project report, 4 sub-READMEs, 4 model reports: every number checked against ml-model/reports and model_info.json, every claim against the code, every link and file path checked (all exist). Fixed: report said 31 ML API tests (45); textbook-row rule said "did not lower accuracy" (it is "at most 0.5 points of top-3"); website README missed `auth.ts`. The old Word/PDF/PowerPoint files in docs/ describe the first version and were left as they are | done, `38dbed1` |
| 6 | Cross-checks. LINKED: all 87 checked: every partner exists and the numbers agree on both sides (50 symptoms, 100/1000 characters, 250 asked, 20 per page, 8-character passwords, 60 minutes, confidence levels); 11 missing links back added at real contracts (tests and scripts point one way, by design). EN/AR: website 226 texts, medical texts 888 pairs, {symptom} placeholder, both emails: all complete, Arabic really Arabic; page description now names both languages. No medicine: every project file searched with the checker's EN/AR word list; only "never suggests medicine" statements, medicine as a cause (e.g. "reaction to a medicine") and "حبوب" meaning pimples | done, `1a99a62` |
| 7 | Final check: ML API and backend restarted from the latest code; all 6 test suites pass (pytest 45, knowledge ALL OK, PHPUnit 36, ESLint, tsc, end-to-end 39/39); production build 16 pages. Browser, phone width, through the website only: sign up (with the "not a doctor" box) -> email link -> verified -> sign in with capitals -> own words "sore throat, fever and swollen glands but no cough" (cough left out) -> result -> Arabic (re-run, all Arabic) -> history (one check, right-to-left) -> profile -> delete account (0 users, 0 checks, 0 tokens left); no console errors | done, `8c4cb32` |

**Merged into main** (fast-forward, 10 Dec 2026, with the user's OK). After the merge, from the main folder: all 6 test suites pass (end-to-end 39/39 with the servers started from the main folder) and the normal Turbopack build makes all 16 pages. Two files the merge removed (`backend/vite.config.js`, `backend/tests/Unit/ExampleTest.php`) were already moved to `../extra/unused-backend-2026-12-09/` and logged in `../MOVE_LOG.csv`. Batch H2 still waits for the user's OK.

**Final cleanup** (10 Dec 2026, with the user's OK; nothing deleted, see `../extra/final-cleanup-2026-12-10/NOTE.md` and `../MOVE_LOG.csv`):
- Old chat endpoints (`/api/chat/*`, `/api/test-ai`) removed: ChatController, Chat and Message models and their two migrations moved to extra; a new migration drops the two (empty) tables from older databases; `MlApi::health()` (used only by `/api/test-ai`) removed. The end-to-end test's English/Arabic answer and privacy steps now use `/api/checks` (37 steps); PHPUnit 34 tests (chat tests out, one test that the old endpoints and tables are gone in).
- 10 unused website packages removed from package.json and the lock file (no other package changed version; old files kept in extra). After the merge, `npm prune` in the main folder removes their installed files.
- 40 unused website texts removed from en.json and ar.json (kept in extra as `removed_texts.json`); the 16 privacy texts the code builds as `privacy${n}Title/Text` are in use and stay.
- Checked after: all 6 test suites pass, production build 16 pages.

**Before the first upload to GitHub** (10 Dec 2026, user's choice): the Gmail address on all 32 saved versions was replaced by GitHub's private address (`…@users.noreply.github.com`); files unchanged, so every version ID changed (IDs in this file updated). Backup of the old history: local marker `refs/backup/before-email-hide-2026-12-10` (never uploaded).

## Batch H2 result (deploy, 10 Dec 2026) — prepared, not live yet
- **GitHub:** public repository https://github.com/Y-S330/ai-doctor (uploaded with a one-repository token the user
  made; the user's Gmail is hidden in the history, see above).
- **Ready to deploy** (`deploy/README.md`, step by step in plain words):
  - `Dockerfile` + `deploy/start.sh`: backend and the private ML API (127.0.0.1 only) in one container for any
    container host; runs as a normal user, port from `PORT`; sized for 256 MB (opcache 32 MB, Argon2id at OWASP's
    minimum 19 MiB / 2 passes, checked). Database: Neon Postgres via `DB_URL` (Laravel reads it, `sslmode=require`).
  - Emails through a Gmail Apps Script (`deploy/gmail-script.gs`, `MAIL_MAILER=gmail_script`,
    `app/Mail/GmailScriptTransport.php`, 2 new tests), because free hosts block email ports. The script only sends
    with the right key, only AI Doctor emails, to one address.
  - Unused `stichoza/google-translate-php` removed (old composer files in extra).
- **Why not live:** zero cost and no card (user's rule; the user has no card of their own). Checked: Render free asks
  for a card; Hugging Face Docker Spaces need the paid PRO plan; Back4app's free address lives 60 minutes; Koyeb asks
  for a card; Azure for Students needs the user's university account, which is locked (only university IT can reset).
  The team's earlier version ran on a PC through ngrok (only while the PC is on).
- **Next, when the user wants:** GitHub Student Pack (student ID photo) → Azure for Students, or a small card of the
  user's own → Render, or the user's PC + ngrok for demos. Then Vercel for the website and the HTTPS checks (Phase H).
- Host-specific files that were not needed (render.yaml, the Hugging Face version) are in
  `../extra/h2-deploy-2026-12-10/` and logged in `../MOVE_LOG.csv`.
- Checked: all 6 test suites pass (PHPUnit 36 with the 2 email tests, pytest 45, end-to-end 37 steps).

## Batch I (10 Dec 2026) — guest option, symptom-count warnings, clearer disclaimer, guide
- **Continue as guest** (so anyone can try it without an email): `POST /api/guest` (`AuthController@guest`, new
  `is_guest` column). The guest's sign-in ends after 24 hours; guests older than 24 hours and their checks are removed
  when a new guest starts. A guest cannot change the profile, gets no emails, and ends the session (deletes
  everything) without a password. Website: `GuestButton.tsx` on the sign-in page (with the "not a doctor" tick box),
  guest view on the profile page. Privacy page updated. 6 new backend tests, 5 new end-to-end steps.
- **Symptom-count warnings** (`SymptomCountNote.tsx`, picker and result, EN/AR): 1–2 symptoms → "results much less
  certain, add more"; more than 10 → "one illness rarely causes that many; see a doctor". Numbers from the model's
  own test (1 symptom: right condition in top 3 only 48%; 3+: over 90%) and the data (max 12 symptoms per case,
  99% have 10 or fewer).
- **Clearer disclaimer** on every result (`ml-api/knowledge/messages.json`): information to help decide the next
  step, not a diagnosis; can be wrong; no medicine; a doctor who can examine you is always safest; severe or getting
  worse → don't wait.
- **Fixed:** the first check after the website server started could be saved twice (development only: the page
  loaded again and the guard was lost). The guard now lives in sessionStorage.
- **New check:** `scripts/check-i18n.mjs` (English and Arabic texts have the same keys, none empty), run by `test-all.ps1`.
- **Docs:** `docs/HOW_IT_WORKS.md` (plain-language tour for the team); README and report say the code was reviewed
  and improved with help from an AI coding assistant.
- **Not added, on purpose:** named doctors or hospitals. It needs a list someone checks regularly; kept as the
  "where to go" future plan. The result already names the kind of specialist and when to go.
- Checked: PHPUnit 42, pytest 45, medical texts OK, EN = AR texts (197), lint and types clean, end-to-end 42 steps,
  production build 16 pages; in the browser (EN and AR, phone size): guest sign-in with and without the tick box,
  both warnings, guest profile, ending the guest session (guest and its checks gone from the database).

## Risks, handled up front
- **Generated (not real-patient) data**: stated openly in the model card; the confidence and red-flag rules compensate.
- **Medical text quality**: plain, conservative wording from public NIH sources; nothing prescribes medication.
- **More classes = lower top-1 accuracy**: expected; top-3 and calibration matter more for a "should I see a doctor" tool.
- **Breaking what works**: the current model stays until the new one beats it on the same test; the API test script runs every batch.
