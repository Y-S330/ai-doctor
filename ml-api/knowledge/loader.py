"""
Loads the knowledge files and applies the red-flag rules.

LINKED: used by check_knowledge.py (tests), ml-model/pipeline/train.py (common symptoms -> textbook rows)
and ml-api/main.py (Batch C) - one copy of the rule logic.
"""
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent


def _read(name):
    return json.loads((HERE / name).read_text(encoding="utf-8"))


def load_knowledge():
    """Everything in this folder as one dictionary. Keys starting with '_' are notes, not data."""
    conditions = {}
    for path in sorted((HERE / "conditions").glob("*.json")):
        conditions.update(_read(f"conditions/{path.name}"))
    return {
        "categories": _read("categories.json"),
        "specialists": _read("specialists.json"),
        "urgency": _read("urgency.json"),
        "symptoms": {k: v for k, v in _read("symptoms.json").items() if not k.startswith("_")},
        "conditions": conditions,
        "red_flags": _read("red_flags.json")["rules"],
        "messages": {k: v for k, v in _read("messages.json").items() if not k.startswith("_")},
    }


# Arabic letters that are often typed in different ways: unify them so "أرق" and "ارق" match.
_ARABIC_SAME = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ى": "ي", "ة": "ه", "ـ": None})
_ARABIC_MARKS = re.compile("[\u064B-\u0652]")   # short-vowel marks (tashkeel)


def normalize(text):
    """Lower-case, '_' and '-' become spaces, Arabic spelling variants unified, spaces collapsed.

    LINKED: the ml-api symptom search and check_knowledge.py (unique search words) both use this,
    so a word the checker accepts as unique is also unique for the search. The symptom picker has a
    JavaScript copy with the same rules: frontend/src/lib/symptoms.ts normalize().
    """
    text = _ARABIC_MARKS.sub("", text.lower().translate(_ARABIC_SAME))
    return " ".join(text.replace("_", " ").replace("-", " ").split())


def matching_red_flags(user_symptoms, rules):
    """Rules that fire for these symptoms, emergencies first.

    A rule fires when the user has at least one symptom from EVERY group in its 'when' list.
    """
    have = set(user_symptoms)
    fired = [r for r in rules if all(have & set(group) for group in r["when"])]
    return sorted(fired, key=lambda r: r["level"] != "emergency")   # emergency (False) sorts first
