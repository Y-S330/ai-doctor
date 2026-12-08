# Model card: AI Doctor symptom model

- **Version:** `nb-2026-12-09`  ·  made by `ml-model/pipeline/train.py`
- **Algorithm:** Bernoulli Naive Bayes (alpha=0.25, floor=0.002), trained with realistic 1-4 symptom copies
- **Covers:** 144 conditions, 245 symptoms
- **Validation log-loss (typical-user input):** 1.243
- **Typical-user input** = 1-4 symptoms, and for 50% of users one unrelated symptom too.

## What it is for
Given the symptoms a person has, list the conditions that most often match, with a confidence
level, to help them decide whether to see a doctor. **It is not a diagnosis** and can be wrong.

## Data
Mendeley *Disease and Symptoms dataset (2023)*, curated to common conditions (see `data_card.md`).
The rows are **generated from disease-symptom statistics, not real patient records**. That is why
the model is also tested on hand-written textbook cases below.

## Results on the untouched test split (scored once)
| Input | Top-1 | Top-3 | Top-5 | Calibration error |
|---|---|---|---|---|
| all symptoms | 89.6% | 98.4% | 99.4% | 0.009 |
| 1 symptom | 22.4% | 49.1% | 64.7% | 0.029 |
| 2 symptoms | 50.9% | 81.8% | 91.3% | 0.024 |
| 3 symptoms | 70.4% | 93.4% | 97.4% | 0.017 |
| 4 symptoms | 80.9% | 97.0% | 99.0% | 0.014 |
| 5 symptoms | 86.3% | 98.0% | 99.3% | 0.012 |
| 1-4 symptoms | 55.7% | 80.2% | 88.2% | 0.017 |
| 1-4 symptoms + maybe 1 unrelated (typical user) | 53.5% | 77.6% | 86.0% | 0.021 |

Top-3 = the right condition is among the first three shown. Calibration error = how far the shown
percentages are from how often they are really right (0 = perfectly honest).

## Confidence levels (chosen on validation, checked on test)
- **High:** top guess ≥ 60%, the level where the top guess is right ≥ 90% of the time.
- **Medium:** between 30% and 60%.
- **Low:** top guess < 30%. Above this line the right answer is in the top 3 ≥ 95%
  of the time; below it, it is not. The app then says it is not confident and suggests a general
  practitioner instead of naming a condition.

| Level (test, typical-user input) | Share of cases | Top-1 | Top-3 |
|---|---|---|---|
| high | 40% | 91% | 97% |
| medium | 26% | 44% | 93% |
| low | 34% | 17% | 43% |

## Textbook cases (33 hand-written, `eval/textbook_cases.json`)
Top-1: **48%**, top-3: **73%**.

| Expected | Symptoms | Model's top guess | Rank of expected | Level |
|---|---|---|---|---|
| urinary tract infection | painful urination, frequent urination, suprapubic pain | urinary tract infection (53%) | 1 | medium |
| strep throat | sore throat, fever, swollen lymph nodes, swollen or red tonsils | mononucleosis (92%) | 9 | high |
| migraine | headache, nausea, spots or clouds in vision | labyrinthitis (52%) | 2 | medium |
| common cold | nasal congestion, sneezing, sore throat, coryza, cough | seasonal allergies (hay fever) (96%) | 7 | high |
| flu | fever, chills, ache all over, cough, fatigue | strep throat (51%) | 2 | medium |
| gastroesophageal reflux disease (gerd) | heartburn, burning chest pain, regurgitation | gallstone (31%) | 11 | medium |
| appendicitis | lower abdominal pain, sharp abdominal pain, nausea, fever | diverticulitis (54%) | 2 | medium |
| kidney stone | side pain, blood in urine, sharp abdominal pain, nausea | pyelonephritis (78%) | 6 | high |
| gastroenteritis | diarrhea, vomiting, nausea, fever | gastroenteritis (33%) | 1 | medium |
| asthma | wheezing, shortness of breath, chest tightness, cough | chronic obstructive pulmonary disease (copd) (50%) | 2 | medium |
| pneumonia | fever, cough, coughing up sputum, shortness of breath, chills | sepsis (24%) | 5 | low |
| heart attack | chest tightness, sharp chest pain, arm pain, sweating, shortness of breath | angina (53%) | 2 | medium |
| stroke | focal weakness, slurring words, difficulty speaking, loss of sensation | transient ischemic attack (65%) | 2 | high |
| conjunctivitis (pink eye) | eye redness, itchiness of eye, white discharge from eye, lacrimation | conjunctivitis (pink eye) (50%) | 1 | medium |
| otitis media (middle ear infection) | ear pain, fever, pulling at ears, diminished hearing | otitis media (middle ear infection) (61%) | 1 | high |
| sinusitis | painful sinuses, sinus congestion, frontal headache, nasal congestion | sinusitis (100%) | 1 | high |
| gout | foot or toe pain, foot or toe swelling, joint swelling | bacterial skin infection (31%) | 2 | medium |
| eczema | itching of skin, skin dryness, peeling, scaliness, or roughness, skin rash | eczema (19%) | 1 | low |
| acne | acne or pimples, skin lesion | scalp ringworm (16%) | 15 | low |
| seasonal allergies (hay fever) | sneezing, nasal congestion, itchiness of eye, lacrimation, coryza | seasonal allergies (hay fever) (99%) | 1 | high |
| vaginal yeast infection | vaginal itching, vaginal discharge, vulvar irritation | vaginal yeast infection (99%) | 1 | high |
| benign prostatic hyperplasia (bph) | frequent urination, excessive urination at night, hesitancy, retention of urine | benign prostatic hyperplasia (bph) (100%) | 1 | high |
| hemorrhoids | rectal bleeding, pain of the anus, itching of the anus, mass or swelling around the anus | hemorrhoids (100%) | 1 | high |
| sciatica | low back pain, leg pain, paresthesia | ankylosing spondylitis (37%) | 6 | medium |
| carpal tunnel syndrome | wrist pain, hand or finger pain, paresthesia, loss of sensation | carpal tunnel syndrome (100%) | 1 | high |
| depression | depression, insomnia, fatigue, decreased appetite | restless leg syndrome (99%) | 4 | high |
| panic disorder | palpitations, anxiety and nervousness, shortness of breath, sweating, dizziness | panic disorder (50%) | 1 | medium |
| tension headache | headache, neck pain, neck stiffness or tightness | tension headache (66%) | 1 | high |
| peptic ulcer | burning abdominal pain, upper abdominal pain, nausea | acute pancreatitis (13%) | 9 | low |
| hypoglycemia | sweating, dizziness, weakness, palpitations | hypoglycemia (54%) | 1 | medium |
| meningitis | headache, fever, neck stiffness or tightness, vomiting | meningitis (97%) | 1 | high |
| pulmonary embolism | shortness of breath, sharp chest pain, hemoptysis, leg swelling | pulmonary embolism (100%) | 1 | high |
| tooth abscess | toothache, jaw swelling, facial pain | dental caries (36%) | 3 | medium |

Misses are mostly close neighbours that symptoms alone cannot separate (stroke vs TIA, heart
attack vs angina, asthma vs COPD). Some come from gaps in the generated dataset: it never lists
sneezing for the common cold or fatigue for depression. Plan: the knowledge layer (Batch B) lists
each condition's real common symptoms, and those will be fed back into training to fill the gaps.

## Limits (shown to users in plain words)
- Generated training data; real-world accuracy is lower than the test numbers above.
- Knows only the listed symptoms and conditions; ignores age, sex, how long, and how severe.
- Emergencies (e.g. heart attack, stroke) must be caught by red-flag rules, not by this model alone.

Chosen by validation log-loss: alpha **0.25** (from [0.05, 0.1, 0.25, 0.5, 1.0]), floor **0.002** (from [0.0, 0.002, 0.005, 0.01, 0.02]).
