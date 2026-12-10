"""
Tests for the ML API. Run from the ml-api folder:   venv\\Scripts\\python -m pytest

They call the endpoints in-process (no server needed) and check the answers are complete,
safe (no medicine, emergencies flagged, honest fallback) and in the right language.
"""
import json
import re

import numpy as np
import pytest
from fastapi.testclient import TestClient

import main
# LINKED: the same forbidden-word list (and allowed causes) the knowledge checker uses
from check_knowledge import MEDICINE_AS_CAUSE, NO_MEDICINE
from main import app
from symptom_model import ROOT, predict_proba

client = TestClient(app)
ARABIC = re.compile(r"[؀-ۿ]")
# LINKED: written by ml-model/pipeline/train.py with ITS copy of predict_proba.
TEXTBOOK_REPORT = ROOT / "ml-model" / "reports" / "textbook_cases.json"


def predict(symptoms, lang="en"):
    response = client.post("/predict", json={"symptoms": symptoms, "lang": lang})
    assert response.status_code == 200, response.text
    return response.json()


def all_text(value):
    """Every string inside a JSON answer, joined - for language and no-medicine checks."""
    if isinstance(value, str):
        return value
    if isinstance(value, dict):
        return " ".join(all_text(v) for v in value.values())
    if isinstance(value, list):
        return " ".join(all_text(v) for v in value)
    return ""


# Service ---------------------------------------------------------------------------------------------
def test_health():
    body = client.get("/health").json()
    assert body["status"] == "ok"
    assert body["model_version"] == main.INFO["version"]
    assert body["conditions"] == 144 and body["symptoms"] == 244


def test_symptom_list_has_both_languages():
    body = client.get("/symptoms").json()
    assert len(body["symptoms"]) == 244 and len(body["categories"]) == 14
    categories = {c["id"] for c in body["categories"]}
    for s in body["symptoms"]:
        assert s["en"] and ARABIC.search(s["ar"]) and s["category"] in categories


# Prediction --------------------------------------------------------------------------------------------
def test_predict_answer_is_complete():
    body = predict(["painful urination", "frequent urination", "suprapubic pain"])
    assert body["model_version"] == main.INFO["version"]
    assert body["predictions"][0]["id"] == "urinary tract infection"
    assert len(body["predictions"]) == 5
    chances = [p["probability"] for p in body["predictions"]]
    assert chances == sorted(chances, reverse=True) and sum(chances) <= 1.0001
    for p in body["predictions"]:
        assert p["confidence"] == round(p["probability"] * 100, 1)
        assert p["precautions"] and p["see_doctor_if"] and p["doctor"] and p["severity"] and p["description"]
    assert body["confidence_level"] in {"high", "medium", "low"}
    # Each condition's plain-word level; the best guess's level is the overall confidence level.
    assert all(p["level"] in {"high", "medium", "low"} for p in body["predictions"])
    assert body["predictions"][0]["level"] == body["confidence_level"]
    # Each condition's own "what to do now", in the answer's language.
    for p in body["predictions"]:
        assert p["urgency_text"] == main.KNOW["urgency"][p["urgency"]]["en"]
    assert body["urgency"]["level"] in main.KNOW["urgency"]
    assert body["disclaimer"]


def test_why_lists_only_the_users_symptoms():
    body = predict(["sore throat", "fever", "cough"])
    given = set(body["valid_symptoms"])
    for p in body["predictions"]:
        assert set(p["why"]) <= given
    assert body["predictions"][0]["why"], "the best guess should have at least one supporting symptom"


def test_arabic_answer_is_arabic():
    body = predict(["sore throat", "fever"], lang="ar")
    top = body["predictions"][0]
    for text in [top["disease"], top["doctor"], top["severity"], top["description"], body["disclaimer"],
                 *top["precautions"], *body["valid_symptoms"]]:
        assert ARABIC.search(text), text


def test_emergency_is_flagged():
    body = predict(["sharp chest pain", "shortness of breath", "sweating"])
    assert body["urgency"]["level"] == "emergency"
    assert any(r["level"] == "emergency" for r in body["red_flags"])
    assert body["emergency_message"]


def test_low_confidence_falls_back_to_a_doctor():
    body = predict(["cough"])   # one vague symptom: many conditions fit
    assert body["confidence_level"] == "low"
    assert body["low_confidence_message"]
    assert main.KNOW["urgency"][body["urgency"]["level"]]["order"] >= main.KNOW["urgency"]["see_doctor"]["order"]


def test_no_answer_ever_mentions_medicine():
    # Every condition, both languages, through the same function the endpoint uses.
    for lang in ("en", "ar"):
        for c in range(len(main.CLASSES)):
            described = main.describe(c, 0.5, [], lang)
            fields = ["precautions", "see_doctor_if", "severity"]
            if main.CLASSES[c] not in MEDICINE_AS_CAUSE:
                fields += ["disease", "description"]
            text = all_text({k: described[k] for k in fields})
            assert not NO_MEDICINE.search(text), (main.CLASSES[c], lang, NO_MEDICINE.search(text).group())


@pytest.mark.parametrize("text, is_medicine", [
    ("use aloe vera", True),
    ("take your insulin", True),
    ("vitamin tablets", True),
    ("خذ حبوب البرد", True),             # "cold pills"
    ("ابتعد عن حبوب اللقاح", False),     # pollen
    ("تناول حبوب كاملة", False),         # whole grains
    ("use a cool compress", False),
])
def test_no_medicine_word_list(text, is_medicine):
    assert bool(NO_MEDICINE.search(text)) == is_medicine


def test_api_gives_the_same_ranks_as_training():
    """LINKED check: ml-api's predict_proba must equal the copy in ml-model/pipeline/train.py.
    train.py saved each textbook case's rank in reports/textbook_cases.json."""
    report = json.loads(TEXTBOOK_REPORT.read_text(encoding="utf-8"))
    for case in report:
        p = predict_proba(main.MODEL, main.as_row(case["symptoms"]))[0]
        expected = main.CLASSES.index(case["expected"])
        assert int((p > p[expected]).sum()) + 1 == case["rank_of_expected"], case["expected"]
        assert p.max() == pytest.approx(case["confidence"], abs=1e-9)


# Free text ---------------------------------------------------------------------------------------------
@pytest.mark.parametrize("typed, expected", [
    ("skin_rash", ["skin rash"]),                        # old app format
    ("Headche", ["headache"]),                           # typo
    ("I have a bad headache and fever", ["headache", "fever"]),
    ("Headache AND fevr", ["headache", "fever"]),        # capital "AND" still splits, so the typo is found
    ("صداع وحمى", ["headache", "fever"]),                 # Arabic "and" joined to the word
    ("وجع في الصدر", ["sharp chest pain"]),              # Arabic word that starts with و
    ("أَرَق", ["insomnia"]),                               # Arabic with vowel marks
    ("stomach ache", ["sharp abdominal pain"]),         # everyday words
])
def test_match_understands_free_text(typed, expected):
    body = client.post("/match", json={"text": typed}).json()
    assert [m["id"] for m in body["matched"]] == expected


@pytest.mark.parametrize("typed, expected", [
    ("headache but no fever", ["headache"]),
    ("I don't have a cough, just a headache", ["headache"]),
    ("no headache", []),                                 # denied, and not reported as unknown
    ("صداع بدون حمى", ["headache"]),
    ("صداع ولا يوجد حمى", ["headache"]),
])
def test_match_ignores_denied_symptoms(typed, expected):
    body = client.post("/match", json={"text": typed}).json()
    assert [m["id"] for m in body["matched"]] == expected and body["unknown"] == []


@pytest.mark.parametrize("typed, expected", [
    ("I have pins and needles in my hand", ["paresthesia"]),      # a name that contains "and"
    ("no fever, pins and needles", ["paresthesia"]),
    ("no pins and needles, but a headache", ["headache"]),       # denied name with "and" in it
    ("Black, tar-like stool and dizziness", ["melena", "dizziness"]),   # a name that contains a comma
])
def test_match_keeps_names_that_contain_and_or_a_comma(typed, expected):
    body = client.post("/match", json={"text": typed}).json()
    assert [m["id"] for m in body["matched"]] == expected and body["unknown"] == []


def test_every_symptom_name_finds_itself():
    """Every id, English and Arabic name and synonym must find exactly its own symptom.
    The picker sends ids (e.g. "symptoms of the scrotum and testes"), so none may be split apart.
    LINKED: text_match.match_text steps 1-2."""
    wrong = []
    for key, s in main.KNOW["symptoms"].items():
        for word in [key, s["en"], s["ar"]] + s["also"]:
            matched, unknown = main.match_text([word], main.SEARCH)
            if [m["id"] for m in matched] != [key] or unknown:
                wrong.append((key, word))
    assert wrong == []


def test_predict_accepts_picked_ids_with_and_or_commas():
    ids = ["symptoms of the scrotum and testes", "muscle cramps, contractures, or spasms", "problems with movement"]
    body = predict(ids)
    assert [m["id"] for m in body["matched"]] == ids and body["invalid_symptoms"] == []


def test_match_reports_unknown_words():
    body = client.post("/match", json={"text": "fever, blorp", "lang": "ar"}).json()
    assert [m["id"] for m in body["matched"]] == ["fever"] and body["unknown"] == ["blorp"]
    assert ARABIC.search(body["matched"][0]["name"])


# Next question -----------------------------------------------------------------------------------------
def test_next_question_asks_something_new():
    body = client.post("/next-question", json={"symptoms": ["cough", "fever"]}).json()
    first = body["symptom"]["id"]
    assert first not in {"cough", "fever"} and body["symptom"]["name"] in body["question"]
    # After the user answers "no", it must ask about something else.
    again = client.post("/next-question", json={"symptoms": ["cough", "fever"], "asked": [first]}).json()
    assert again["symptom"]["id"] != first


def test_next_question_in_arabic():
    body = client.post("/next-question", json={"symptoms": ["fever"], "lang": "ar"}).json()
    assert ARABIC.search(body["question"])


# Bad input ---------------------------------------------------------------------------------------------
def test_unrecognised_symptoms_give_a_clear_400():
    response = client.post("/predict", json={"symptoms": ["blorp"]})
    assert response.status_code == 400
    assert response.json()["detail"]["invalid_symptoms"] == ["blorp"]
    assert response.json()["detail"]["message"]


@pytest.mark.parametrize("body", [
    {"symptoms": []},                                  # nothing
    {"symptoms": ["fever"] * 51},                      # too many
    {"symptoms": ["x" * 101]},                         # too long
    {"symptoms": ["fever"], "lang": "fr"},             # unknown language
    {"symptoms": "fever"},                             # not a list
])
def test_invalid_requests_are_rejected(body):
    assert client.post("/predict", json=body).status_code == 422


def test_model_tables_fit_the_names():
    assert main.MODEL["log_p_present"].shape == (len(main.CLASSES), len(main.SYMPTOMS))
    assert np.isfinite(main.MODEL["log_p_present"]).all()
