"""
Loads the knowledge files and applies the red-flag rules.

LINKED: used by check_knowledge.py (tests), ml-model/pipeline/train.py (common symptoms -> textbook rows)
and ml-api/main.py (Batch C) - one copy of the rule logic.
"""
import json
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
    }


def matching_red_flags(user_symptoms, rules):
    """Rules that fire for these symptoms, emergencies first.

    A rule fires when the user has at least one symptom from EVERY group in its 'when' list.
    """
    have = set(user_symptoms)
    fired = [r for r in rules if all(have & set(group) for group in r["when"])]
    return sorted(fired, key=lambda r: r["level"] != "emergency")   # emergency (False) sorts first
