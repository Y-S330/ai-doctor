"""
Checks that the knowledge files are complete and consistent. Run after any edit:

    cd ml-api
    venv\\Scripts\\python knowledge\\check_knowledge.py

It prints every problem it finds and exits with code 1 if there is any, 0 if all is fine.
"""
import json
import re
import sys
from pathlib import Path

from loader import matching_red_flags, normalize

HERE = Path(__file__).resolve().parent
# LINKED: the model's own list of conditions and symptoms, written by ml-model/pipeline/train.py.
# Every key in these knowledge files must match it exactly.
MODEL_INFO = HERE.parents[1] / "ml-model" / "model" / "model_info.json"
# LINKED: hand-written test cases shared with ml-model/pipeline/train.py.
TEXTBOOK_CASES = HERE.parents[1] / "ml-model" / "eval" / "textbook_cases.json"
# Red-flag self-test: these textbook cases MUST raise an emergency alarm.
MUST_ALARM = {"heart attack", "stroke", "meningitis", "pulmonary embolism"}

ARABIC = re.compile(r"[؀-ۿ]")
# Product rule: AI Doctor never suggests medicine - only precautions and when to see a doctor.
# Advice, "see a doctor if" and red-flag texts must not contain any of these words (English or Arabic).
NO_MEDICINE = re.compile(
    r"pharmac|medicine|medication|antibiotic|antifungal|antihistamine|antiviral|antacid|pain ?relief|"
    r"painkiller|ibuprofen|aspirin|paracetamol|tablet|\bpills?\b|\bdoses?\b|inhaler|adrenaline|steroid|"
    r"laxative|ointment|\bcreams?\b|\bdrops\b|spray|supplement|leaflet|vaccin|syrup|lozenge|lotion|inject|"
    r"antiseptic|insulin|epinephrine|epi-?pen|antidepress|sedative|capsule|\bgels?\b|balm|aloe|remed|"
    r"vitamin|herbal|"
    r"صيدل|دواء|أدوية|مسكن|مضاد حيوي|مضادات|كريم|قطرة|قطرات|أقراص|بخاخ|مرهم|جرعة|ملين|مكمل|"
    r"(?<!حبوب ال)لقاح|تطعيم|حقنة|حقن |لوشن|مطهر|أنسولين|مهدئ|كبسول|فيتامين|أعشاب|عشبي|"
    r"حبوب(?! اللقاح| كاملة)",   # "حبوب اللقاح" = pollen, "حبوب كاملة" = whole grains: not medicine
    re.IGNORECASE)
# Names and descriptions may mention a medicine only as the CAUSE of the condition (never as a treatment).
# These are the only conditions where that happens; any other mention is reported.
# (Diabetic ketoacidosis: its description says the body lacks insulin - the cause, not advice.)
MEDICINE_AS_CAUSE = {"drug reaction", "gastritis", "peptic ulcer", "oral thrush", "erectile dysfunction",
                     "diabetic ketoacidosis"}
URGENT_LEVELS = {"emergency", "urgent"}   # levels a red-flag rule may use

problems = []


def problem(text):
    problems.append(text)


def load(name):
    return json.loads((HERE / name).read_text(encoding="utf-8"))


def check_no_medicine(where, pair):
    for lang in ("en", "ar"):
        found = NO_MEDICINE.search(pair.get(lang, ""))
        if found:
            problem(f"{where}: mentions medicine ('{found.group()}') - give a precaution instead")


def check_text(where, pair):
    """pair must be {"en": "...", "ar": "..."}: English without Arabic letters, Arabic with them."""
    if not isinstance(pair, dict) or set(pair) != {"en", "ar"}:
        problem(f"{where}: needs exactly 'en' and 'ar'")
        return
    if not pair["en"].strip() or ARABIC.search(pair["en"]):
        problem(f"{where}: 'en' is empty or contains Arabic")
    if not ARABIC.search(pair["ar"]):
        problem(f"{where}: 'ar' has no Arabic text")


def check_list_pair(where, pair):
    """pair must be {"en": [...], "ar": [...]} with the same number of items (item i = same advice)."""
    if not isinstance(pair, dict) or set(pair) != {"en", "ar"}:
        problem(f"{where}: needs exactly 'en' and 'ar' lists")
        return
    if len(pair["en"]) == 0 or len(pair["en"]) != len(pair["ar"]):
        problem(f"{where}: 'en' and 'ar' must be non-empty lists of the same length")
        return
    for i, (en, ar) in enumerate(zip(pair["en"], pair["ar"])):
        check_text(f"{where}[{i}]", {"en": en, "ar": ar})
        check_no_medicine(f"{where}[{i}]", {"en": en, "ar": ar})


def main():
    info = json.loads(MODEL_INFO.read_text(encoding="utf-8"))
    model_symptoms, model_classes = set(info["symptoms"]), set(info["classes"])
    categories, specialists, urgency = load("categories.json"), load("specialists.json"), load("urgency.json")

    for key, pair in {**categories, **specialists}.items():
        check_text(f"categories/specialists '{key}'", pair)
    for key, level in urgency.items():
        check_text(f"urgency '{key}'", {"en": level["en"], "ar": level["ar"]})
        check_text(f"urgency '{key}' label", level.get("label"))
        check_no_medicine(f"urgency '{key}'", level)

    # Symptoms -----------------------------------------------------------------------------------
    symptoms = {k: v for k, v in load("symptoms.json").items() if not k.startswith("_")}
    for missing in sorted(model_symptoms - set(symptoms)):
        problem(f"symptoms.json: missing symptom '{missing}'")
    for extra in sorted(set(symptoms) - model_symptoms):
        problem(f"symptoms.json: '{extra}' is not a model symptom (spelling?)")
    for key, s in symptoms.items():
        check_text(f"symptom '{key}'", {"en": s.get("en", ""), "ar": s.get("ar", "")})
        if s.get("cat") not in categories:
            problem(f"symptom '{key}': unknown category '{s.get('cat')}'")
        if not isinstance(s.get("also"), list):
            problem(f"symptom '{key}': 'also' must be a list")
        if "|" in key:   # LINKED: the website joins symptom ids with "|" (frontend/src/lib/symptoms.ts idsToParam)
            problem(f"symptom '{key}': an id must not contain '|'")

    # One word must point to one symptom only, or free-text search cannot tell which one is meant.
    owner = {}
    for key, s in symptoms.items():
        for word in map(normalize, [key, s["en"], s["ar"]] + s.get("also", [])):
            if owner.setdefault(word, key) != key:
                problem(f"symptoms.json: '{word}' is used by both '{owner[word]}' and '{key}'")

    # Conditions (one file per body area) -----------------------------------------------------------
    seen, all_conditions = {}, {}
    for path in sorted((HERE / "conditions").glob("*.json")):
        for key, c in json.loads(path.read_text(encoding="utf-8")).items():
            where = f"{path.name} '{key}'"
            if key in seen:
                problem(f"{where}: also defined in {seen[key]}")
            seen[key] = path.name
            all_conditions[key] = c
            if key not in model_classes:
                problem(f"{where}: not a model condition (spelling?)")
            check_text(f"{where} name", c.get("name"))
            check_text(f"{where} about", c.get("about"))
            if key not in MEDICINE_AS_CAUSE:
                check_no_medicine(f"{where} name", c.get("name", {}))
                check_no_medicine(f"{where} about", c.get("about", {}))
            check_list_pair(f"{where} advice", c.get("advice"))
            check_list_pair(f"{where} see_doctor_if", c.get("see_doctor_if"))
            common = c.get("common_symptoms", [])
            if len(common) < 3:   # LINKED: train.py knowledge_rows() picks 2-4 of these per row
                problem(f"{where}: needs at least 3 common_symptoms")
            for s in common:
                if s not in model_symptoms:
                    problem(f"{where}: common symptom '{s}' is not a model symptom")
            if c.get("specialist") not in specialists:
                problem(f"{where}: unknown specialist '{c.get('specialist')}'")
            if c.get("urgency") not in urgency:
                problem(f"{where}: unknown urgency '{c.get('urgency')}'")
    for missing in sorted(model_classes - set(seen)):
        problem(f"conditions: missing condition '{missing}'")

    # Red flags ---------------------------------------------------------------------------------------
    for rule in load("red_flags.json")["rules"]:
        where = f"red flag '{rule.get('id')}'"
        if rule.get("level") not in URGENT_LEVELS:
            problem(f"{where}: level must be one of {sorted(URGENT_LEVELS)}")
        groups = rule.get("when", [])
        if not groups or not all(isinstance(g, list) and g for g in groups):
            problem(f"{where}: 'when' must be a non-empty list of non-empty symptom lists")
        for s in (s for g in groups for s in g):
            if s not in model_symptoms:
                problem(f"{where}: '{s}' is not a model symptom")
        check_text(f"{where} message", rule.get("message"))
        check_no_medicine(f"{where} message", rule.get("message", {}))

    # Red-flag self-test on the textbook cases ------------------------------------------------------
    # Emergencies must raise an alarm; mild (self-care) conditions must not cause a false alarm.
    rules = load("red_flags.json")["rules"]
    for case in json.loads(TEXTBOOK_CASES.read_text(encoding="utf-8"))["cases"]:
        fired = [r["id"] for r in matching_red_flags(case["symptoms"], rules)]
        levels = {r["level"] for r in matching_red_flags(case["symptoms"], rules)}
        if case["expected"] in MUST_ALARM and "emergency" not in levels:
            problem(f"red flags: textbook '{case['expected']}' raised no emergency alarm")
        if all_conditions.get(case["expected"], {}).get("urgency") == "self_care" and fired:
            problem(f"red flags: false alarm {fired} on mild textbook case '{case['expected']}'")

    # Fixed messages (disclaimer etc.) -------------------------------------------------------------------
    for key, pair in load("messages.json").items():
        if not key.startswith("_"):
            check_text(f"messages '{key}'", pair)
            if key != "disclaimer":   # the disclaimer itself states the no-medicine rule
                check_no_medicine(f"messages '{key}'", pair)

    print(f"checked {len(symptoms)} symptoms, {len(seen)} conditions, {len(rules)} red-flag rules")
    for p in problems:
        print("PROBLEM:", p)
    print("ALL OK" if not problems else f"{len(problems)} problem(s)")
    sys.exit(1 if problems else 0)


if __name__ == "__main__":
    main()
