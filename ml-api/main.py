"""
AI Doctor - ML API (FastAPI). Start it with:   venv\\Scripts\\python -m uvicorn main:app --port 8002

  GET  /health          is the service up, and which model version it uses
  GET  /symptoms        every symptom with English/Arabic names, body area and search words
  POST /match           free text (English or Arabic) -> the symptoms we recognised, for the user to confirm
  POST /predict         symptoms -> top 5 possible conditions, confidence level, urgency, red flags, "why"
  POST /next-question   symptoms -> the one extra symptom worth asking about to make the result clearer

Product rule: AI Doctor never suggests medicine - only precautions and when to see a doctor.
LINKED: called only by the backend, backend/app/Services/MlApi.php (address in ML_API_URL).
"""
import sys
from pathlib import Path
from typing import Annotated, Literal

import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

# LINKED: the knowledge files (names, advice, red flags) live in ./knowledge, shared with the checker.
sys.path.insert(0, str(Path(__file__).resolve().parent / "knowledge"))
from loader import load_knowledge, matching_red_flags  # noqa: E402
from symptom_model import band, best_next_question, load_model, predict_proba, supporting_symptoms  # noqa: E402
from text_match import build_index, match_text  # noqa: E402

TOP_N = 5   # how many possible conditions to return

# Everything is loaded once at start-up (under 1 MB, well under a second).
MODEL, INFO = load_model()
KNOW = load_knowledge()
MESSAGES = KNOW["messages"]
CLASSES, SYMPTOMS = INFO["classes"], INFO["symptoms"]
COLUMN = {name: i for i, name in enumerate(SYMPTOMS)}   # symptom name -> column in the model
SEARCH = build_index(KNOW["symptoms"])

app = FastAPI(title="AI Doctor ML API", version=INFO["version"])

# Input limits keep requests small: at most 50 items of up to 100 characters each.
# LINKED: the backend checks the same limits first (backend/app/Http/Requests/*Request.php), and the
# website lets a user pick at most 50 symptoms (MAX_SYMPTOMS in frontend src/app/symptoms/page.tsx).
Item = Annotated[str, Field(max_length=100)]
Lang = Literal["en", "ar"]


class SymptomsIn(BaseModel):
    symptoms: list[Item] = Field(min_length=1, max_length=50)   # model names, display names or free words
    lang: Lang = "en"


class NextQuestionIn(SymptomsIn):
    asked: list[Item] = Field(default=[], max_length=250)   # symptom ids already asked (answered "no" or skipped)


class TextIn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)
    lang: Lang = "en"


# Helpers -----------------------------------------------------------------------------------------------
def symptom_name(symptom_id, lang):
    return KNOW["symptoms"][symptom_id][lang]


def with_names(matched, lang):
    return [{**m, "name": symptom_name(m["id"], lang)} for m in matched]


def recognise(items, lang):
    """Match the user's words to model symptoms. 400 error if none is recognised."""
    matched, unknown = match_text(items, SEARCH)
    if not matched:
        raise HTTPException(400, detail={"message": MESSAGES["no_symptoms"][lang], "invalid_symptoms": unknown})
    return matched, unknown


def as_row(symptom_ids):
    """0/1 row for the model: 1 in the column of every symptom the user has."""
    x = np.zeros((1, len(SYMPTOMS)))
    x[0, [COLUMN[s] for s in symptom_ids]] = 1
    return x


def describe(c, probability, columns, lang):
    """One possible condition, in the user's language.

    LINKED: the website reads these field names (frontend/src/lib/types.ts, Prediction) and the
    backend stores the whole answer with each check - renaming one breaks the result page.
    """
    key = CLASSES[c]
    k = KNOW["conditions"][key]
    urgency = KNOW["urgency"][k["urgency"]]
    return {
        "id": key,
        "disease": k["name"][lang],
        "probability": round(float(probability), 4),
        "confidence": round(float(probability) * 100, 1),   # the same as a percentage
        # Plain words instead of a number on the result card: high / medium / low match.
        # LINKED: MATCH_WORDS in frontend/src/app/result/ConditionCard.tsx
        "level": band(probability, INFO["thresholds"]["low"], INFO["thresholds"]["high"]),
        "description": k["about"][lang],
        "why": [symptom_name(SYMPTOMS[j], lang) for j in supporting_symptoms(MODEL, c, columns)],
        "precautions": k["advice"][lang],
        "see_doctor_if": k["see_doctor_if"][lang],
        "specialist": k["specialist"],
        "doctor": KNOW["specialists"][k["specialist"]][lang],
        "urgency": k["urgency"],
        "severity": urgency["label"][lang],
        # "What to do now" for this condition, shown in its details on the result card.
        # LINKED: ConditionCard.tsx (frontend), urgency texts in knowledge/urgency.json
        "urgency_text": urgency[lang],
    }


# Endpoints ---------------------------------------------------------------------------------------------
@app.get("/")
def home():
    return {"message": "AI Doctor ML API is running", "docs": "/docs"}


@app.get("/health")
def health():
    return {"status": "ok", "model_version": INFO["version"],
            "conditions": len(CLASSES), "symptoms": len(SYMPTOMS)}


@app.get("/symptoms")
def symptoms():
    """For the symptom picker: body areas and every symptom, in both languages."""
    return {
        "categories": [{"id": key, "en": c["en"], "ar": c["ar"]} for key, c in KNOW["categories"].items()],
        "symptoms": [{"id": key, "en": s["en"], "ar": s["ar"], "category": s["cat"], "also": s["also"]}
                     for key, s in sorted(KNOW["symptoms"].items(), key=lambda item: item[1]["en"])],
    }


@app.post("/match")
def match(data: TextIn):
    """Free text -> recognised symptoms. Never an error: the user sees what was (not) understood."""
    matched, unknown = match_text([data.text], SEARCH)
    return {"matched": with_names(matched, data.lang), "unknown": unknown,
            "message": None if matched else MESSAGES["no_symptoms"][data.lang]}


@app.post("/predict")
def predict(data: SymptomsIn):
    lang = data.lang
    matched, unknown = recognise(data.symptoms, lang)
    ids = [m["id"] for m in matched]
    columns = [COLUMN[s] for s in ids]

    p = predict_proba(MODEL, as_row(ids))[0]
    top = np.argsort(-p)[:TOP_N]
    level = band(p[top[0]], INFO["thresholds"]["low"], INFO["thresholds"]["high"])
    flags = matching_red_flags(ids, KNOW["red_flags"])

    # Overall urgency = the most serious of: the red flags, the best guess, and - when we are not
    # confident - "see a doctor", because then we cannot say what it is.
    levels = [r["level"] for r in flags] + [KNOW["conditions"][CLASSES[top[0]]]["urgency"]]
    if level == "low":
        levels.append("see_doctor")
    overall = max(levels, key=lambda name: KNOW["urgency"][name]["order"])

    return {
        "model_version": INFO["version"],
        "lang": lang,
        "matched": with_names(matched, lang),
        "valid_symptoms": [symptom_name(s, lang) for s in ids],
        "invalid_symptoms": unknown,
        "confidence_level": level,
        "low_confidence_message": MESSAGES["low_confidence"][lang] if level == "low" else None,
        "urgency": {"level": overall, "label": KNOW["urgency"][overall]["label"][lang],
                    "text": KNOW["urgency"][overall][lang]},
        "red_flags": [{"id": r["id"], "level": r["level"], "message": r["message"][lang]} for r in flags],
        "emergency_message": MESSAGES["emergency"][lang] if overall == "emergency" else None,
        "predictions": [describe(c, p[c], columns, lang) for c in top],
        "disclaimer": MESSAGES["disclaimer"][lang],
    }


@app.post("/next-question")
def next_question(data: NextQuestionIn):
    matched, _ = recognise(data.symptoms, data.lang)
    ids = [m["id"] for m in matched]
    skip = {COLUMN[s] for s in ids} | {COLUMN[s] for s in data.asked if s in COLUMN}
    best = best_next_question(MODEL, as_row(ids)[0], skip)
    if best is None:
        return {"symptom": None, "question": None}
    name = symptom_name(SYMPTOMS[best], data.lang)
    return {"symptom": {"id": SYMPTOMS[best], "name": name},
            "question": MESSAGES["next_question"][data.lang].format(symptom=name)}
