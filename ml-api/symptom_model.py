"""
The trained symptom model: loading it and asking it questions.

The model is Bernoulli Naive Bayes saved as three plain number tables (no pickle, nothing executable):
    log_p_present[c, s] = log chance that a person with condition c has symptom s
    log_p_absent[c, s]  = log chance that they do NOT have it
    log_prior[c]        = log share of condition c
LINKED: written by ml-model/pipeline/train.py (symptom_model.npz + model_info.json).
"""
import json
import os
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
# Where the model files are. Can be changed with the MODEL_DIR setting (e.g. on the server).
MODEL_DIR = Path(os.environ.get("MODEL_DIR", ROOT / "ml-model" / "model"))


def load_model(model_dir=MODEL_DIR):
    tables = np.load(model_dir / "symptom_model.npz")
    info = json.loads((model_dir / "model_info.json").read_text(encoding="utf-8"))
    model = {key: tables[key] for key in ("log_p_present", "log_p_absent", "log_prior")}
    # Sanity check: the tables must fit the names, or every answer would be shifted.
    assert model["log_p_present"].shape == (len(info["classes"]), len(info["symptoms"]))
    return model, info


def predict_proba(model, X):
    """Probability of each condition for each row of X (rows = 0/1 symptom vectors).

    LINKED: identical copy of predict_proba in ml-model/pipeline/train.py - keep both the same.
    tests/test_api.py checks that both give the same textbook-case results.
    """
    # Naive Bayes in log form: for every condition, add up how likely each symptom is to be
    # present (if the user has it) or absent (if not), plus how common the condition is.
    scores = (X @ (model["log_p_present"] - model["log_p_absent"]).T
              + model["log_p_absent"].sum(axis=1)
              + model["log_prior"])
    scores -= scores.max(axis=1, keepdims=True)   # avoids overflow in exp(); doesn't change the result
    p = np.exp(scores)
    return p / p.sum(axis=1, keepdims=True)


def band(top_probability, low, high):
    """Confidence level of a guess (the best one, and each condition's "level" in main.py).
    LINKED: same rule as band() in ml-model/pipeline/train.py.
    LINKED: the website turns the 3 level names into match words (frontend src/app/result/ConditionCard.tsx)."""
    if top_probability >= high:
        return "high"
    if top_probability >= low:
        return "medium"
    return "low"


def supporting_symptoms(model, condition, columns):
    """The user's symptoms (model columns) that point TOWARDS this condition, strongest first.

    A symptom supports a condition when it is more common with this condition than in general
    (likelihood ratio > 1). That is exactly what the model uses, so the "why" is honest.
    """
    p_present = np.exp(model["log_p_present"])
    prior = np.exp(model["log_prior"])
    overall = prior @ p_present                        # chance of each symptom across all people
    ratio = p_present[condition, columns] / overall[columns]
    order = np.argsort(-ratio)
    return [columns[i] for i in order if ratio[i] > 1]


def best_next_question(model, x, skip, min_gain=0.01):
    """The symptom whose answer would make the result clearest, or None if no question helps.

    x = the user's symptoms (0/1 row), skip = symptom indexes already asked or already given.
    Unmentioned symptoms are already treated as "no" by the model, so only a "yes" changes the
    result. For every symptom we compute: chance the answer is yes x how much a yes would reduce the
    uncertainty (entropy) of the result. All symptoms are scored at once with numpy.
    """
    p = predict_proba(model, x[None, :])[0]
    p_present = np.exp(model["log_p_present"])          # (conditions, symptoms)
    p_absent = np.exp(model["log_p_absent"])

    def entropy(q):                                    # q: (conditions, symptoms), columns sum to 1
        return -(q * np.log(np.clip(q, 1e-12, None))).sum(axis=0)

    # A "yes" turns the symptom from counted-absent into present: multiply by p_present / p_absent.
    after_yes = p[:, None] * p_present / p_absent
    chance_yes = (p[:, None] * p_present).sum(axis=0)
    after_yes /= after_yes.sum(axis=0, keepdims=True)
    now = -(p * np.log(np.clip(p, 1e-12, None))).sum()
    gain = chance_yes * (now - entropy(after_yes))
    gain[list(skip)] = -np.inf
    best = int(np.argmax(gain))
    return best if gain[best] >= min_gain else None
