# Knowledge layer (English + Arabic)

Plain data files the ML API reads to explain a prediction. No code runs here except the checker.

| File | What it holds |
|---|---|
| `categories.json` | Body areas used to group symptoms in the symptom picker. |
| `specialists.json` | Which kind of doctor to see, in English and Arabic. |
| `urgency.json` | The 4 urgency levels: short label and what each one tells the user. |
| `messages.json` | Fixed texts sent with every answer: disclaimer, low-confidence fallback, emergency line, follow-up question. |
| `symptoms.json` | Every symptom the model knows: display name EN/AR, body area, other words people use. |
| `conditions/*.json` | Every condition, one file per body area: name, short description, common symptoms, what you can do, when to see a doctor, specialist, urgency. |
| `red_flags.json` | Emergency rules: symptom combinations that mean "get help now", whatever the model says. |
| `loader.py` | Reads all of the above; red-flag rule logic; `normalize()` for search words (shared with the API). |
| `check_knowledge.py` | Automatic check that everything above is complete and consistent. Run it after any edit. |

## Rules for editing
- **Keys must match the model exactly.** Symptom keys = `ml-model/data/symptoms.json`, condition keys =
  `ml-model/data/classes.json` (written by `ml-model/pipeline/curate.py`). The checker fails if one is missing or misspelled.
- Every text has both `en` and `ar`.
- Wording is plain and careful: "possible condition", never "you have".
- **No medicine, ever.** AI Doctor only gives precautions (what you can do, what to avoid) and when to see a
  doctor. It never names or suggests a medicine or pharmacy product. The checker enforces this with a
  forbidden-words list (English + Arabic) - keep it when editing.
- Content is general health information in plain words, in line with public sources such as MedlinePlus and
  the NHS. It is not medical advice and was not reviewed by a doctor (stated in the app).

## Who reads these files
- `ml-api/main.py` — shows names, advice, urgency and red flags to the user; `symptoms.json` also powers the search.
- `ml-model/pipeline/train.py` (step A5) — uses each condition's `common_symptoms` to fill gaps in the dataset.
- The website (LINKED, keep the same ids): the 4 urgency ids of `urgency.json` (`frontend/src/app/result/UrgencyBanner.tsx`)
  and the body-area ids of `categories.json` (icons in `frontend/src/app/symptoms/CategoryChips.tsx`).

```
cd ml-api
venv\Scripts\python knowledge\check_knowledge.py
```
