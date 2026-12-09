"""
Step A3 + A4: train the final model, in one command.

    cd ml-model
    venv\\Scripts\\python pipeline\\curate.py   (only once: builds data/curated.npz from the raw CSV)
    venv\\Scripts\\python pipeline\\train.py

What it does, in order:
  1. Load the curated data (train / validation / test split made by curate.py).
  2. Add "realistic" rows to the training data: copies of each row that keep only 1-4 symptoms,
     because real users type a few symptoms, not the ~6 a dataset row has.
  3. Tune two settings on the validation split, using input the way users type it
     (1-4 symptoms, and half the time one unrelated symptom too):
       alpha = Naive Bayes smoothing;  floor = smallest chance any symptom has with any condition.
  3b. Add "textbook" rows built from each condition's real common symptoms (ml-api/knowledge), to fill
      gaps in the generated dataset - as many as possible without hurting validation accuracy.
  4. Choose the confidence thresholds (low / medium / high) on the validation split.
  5. Score the final model ONCE on the untouched test split.
  6. Score it on hand-written textbook cases (eval/textbook_cases.json).
  7. Save the model + a model card (reports/model_card.md).

Why Bernoulli Naive Bayes: see reports/benchmark.md and reports/selection.md - it ties for the best
accuracy, gives the most honest confidence numbers, and is tiny (< 1 MB) and instant.
"""
import json
import sys
from datetime import date

import numpy as np
from sklearn.metrics import log_loss
from sklearn.naive_bayes import BernoulliNB

from common import DATA, REPORTS, ROOT, SEED, ece, in_top_k, keep_some_symptoms, top_k

# LINKED: the knowledge layer (ml-api/knowledge) provides each condition's common symptoms for step 3b.
sys.path.insert(0, str(ROOT / "ml-api" / "knowledge"))
from loader import load_knowledge  # noqa: E402  (import after the path is set)

MODEL_DIR = ROOT / "ml-model" / "model"
CASES_FILE = ROOT / "ml-model" / "eval" / "textbook_cases.json"

ALPHAS = [0.05, 0.1, 0.25, 0.5, 1.0]   # candidate smoothing values for step 3
# Why a floor: the dataset gave each disease a fixed symptom list, so a symptom never listed for a
# disease gets a ~0 chance (e.g. its "common cold" never has sneezing). One such symptom then vetoes the
# right answer and another disease gets ~100%. A floor says "any symptom can occasionally happen".
FLOORS = [0.0, 0.002, 0.005, 0.01, 0.02]
EXTRA_SYMPTOM_CHANCE = 0.5   # share of simulated users who also mention one unrelated symptom
# Step 3b: textbook rows per condition to try, and how much validation top-3 we accept to lose for them.
KNOWLEDGE_ROWS = [25, 50, 100, 200]
MAX_TOP3_LOSS = 0.005   # 0.5 percentage points
HIGH_TARGET = 0.90   # "high" line: above it, the top guess is right at least 90% of the time
LOW_TARGET = 0.95    # "low" line: above it, the right answer is in the top 3 at least 95% of the time


# ---------------------------------------------------------------------------------------------
# Prediction without scikit-learn.
# The saved model is just three number tables, and this function turns them into probabilities.
# Why not save the scikit-learn object with joblib/pickle? A pickle only loads with the exact same
# scikit-learn version and can run code when loaded; plain number tables load anywhere, safely,
# and the ML API then needs only numpy. Step 7 checks this gives the same answer as scikit-learn.
# LINKED: ml-api/symptom_model.py has an identical copy of predict_proba - keep both the same.
# ---------------------------------------------------------------------------------------------
def predict_proba(model, X):
    """Probability of each condition for each row of X (rows = 0/1 symptom vectors)."""
    # Naive Bayes in log form: for every condition, add up how likely each symptom is to be
    # present (if the user has it) or absent (if not), plus how common the condition is.
    scores = (X @ (model["log_p_present"] - model["log_p_absent"]).T
              + model["log_p_absent"].sum(axis=1)
              + model["log_prior"])
    scores -= scores.max(axis=1, keepdims=True)   # avoids overflow in exp(); doesn't change the result
    p = np.exp(scores)
    return p / p.sum(axis=1, keepdims=True)


def to_tables(nb, floor):
    """The three number tables that make up the model (see predict_proba)."""
    p_present = np.maximum(np.exp(nb.feature_log_prob_), floor)   # P(symptom present | condition)
    return {
        "log_p_present": np.log(p_present),
        "log_p_absent": np.log1p(-p_present),   # log P(symptom absent | condition)
        "log_prior": nb.class_log_prior_,       # log P(condition)
    }


def add_unrelated_symptom(X_partial, X_full, rng, chance):
    """With the given chance per row, switch on one symptom this row did NOT have (a symptom unrelated to it)."""
    out = X_partial.copy()
    for i in range(len(out)):
        if rng.random() < chance:
            out[i, rng.choice(np.flatnonzero(X_full[i] == 0))] = 1
    return out


def knowledge_rows(conditions, classes, symptoms, per_class, rng):
    """per_class rows for every condition, each with 2-4 of its real common symptoms (from the knowledge layer).
    LINKED: ml-api/knowledge/check_knowledge.py makes sure every condition has at least 3 common symptoms."""
    X = np.zeros((per_class * len(classes), len(symptoms)), dtype=np.uint8)
    y = np.repeat(np.arange(len(classes)), per_class)
    for row, label in enumerate(y):
        common = [symptoms.index(s) for s in conditions[classes[label]]["common_symptoms"]]
        k = int(rng.integers(2, min(4, len(common)) + 1))
        X[row, rng.choice(common, size=k, replace=False)] = 1
    return X, y


def rank_of(p, label):
    """Position of the label in the model's list, best guess = 1."""
    return int((p > p[label]).sum()) + 1


def lowest_threshold(confidence, hit, target):
    """Smallest cut-off t (in 0.05 steps) where rows with confidence >= t are a 'hit' >= target of the time."""
    for t in np.arange(0.05, 1.0, 0.05):
        above = confidence >= t
        if above.any() and hit[above].mean() >= target:
            return round(float(t), 2)
    return 1.0


def band(confidence, low, high):
    # LINKED: same rule as band() in ml-api/symptom_model.py, which shows the level to the user.
    if confidence >= high:
        return "high"
    if confidence >= low:
        return "medium"
    return "low"


def main():
    # 1. Load -----------------------------------------------------------------------------------
    d = np.load(DATA / "curated.npz")
    X_tr, y_tr = d["X_tr"], d["y_tr"]
    X_va, y_va = d["X_va"], d["y_va"]
    X_te, y_te = d["X_te"], d["y_te"]
    # LINKED: classes.json / symptoms.json are written by curate.py; their order = the columns/labels.
    classes = json.loads((DATA / "classes.json").read_text())
    symptoms = json.loads((DATA / "symptoms.json").read_text())
    n_classes = len(classes)

    # Separate random generators per purpose, so changing one step never shifts another's results.
    rng_train, rng_val, rng_test = (np.random.default_rng(SEED + i) for i in range(3))

    # 2. Realistic training rows ------------------------------------------------------------------
    X_fit = np.vstack([X_tr, keep_some_symptoms(X_tr, rng_train, 1, 4)])
    y_fit = np.concatenate([y_tr, y_tr])
    print(f"training rows: {len(y_tr):,} original + {len(y_tr):,} realistic copies")

    # Validation input the way users type it: 1-4 symptoms, sometimes plus one unrelated symptom.
    X_va_real = add_unrelated_symptom(keep_some_symptoms(X_va, rng_val, 1, 4), X_va, rng_val,
                                      EXTRA_SYMPTOM_CHANCE)

    # 3. Tune alpha and floor (lower log-loss = better, more honest probabilities) -----------------
    # The floor is applied to the finished tables, so each alpha is trained only once.
    best = {"loss": np.inf}
    for alpha in ALPHAS:
        nb = BernoulliNB(alpha=alpha).fit(X_fit, y_fit)
        for floor in FLOORS:
            loss = log_loss(y_va, predict_proba(to_tables(nb, floor), X_va_real), labels=range(n_classes))
            print(f"alpha={alpha:<5} floor={floor:<6} validation log-loss={loss:.4f}")
            if loss < best["loss"]:
                best = {"loss": loss, "alpha": alpha, "floor": floor, "nb": nb}
    best_alpha, best_floor, best_loss, nb = best["alpha"], best["floor"], best["loss"], best["nb"]
    print(f"chosen alpha={best_alpha} floor={best_floor}")

    # 3b. Textbook rows from the knowledge layer ------------------------------------------------------
    # The generated dataset misses real links (e.g. its "common cold" never has sneezing). Rows built
    # from each condition's real common symptoms fill those gaps. More rows help real cases but slowly
    # pull the model away from the dataset, so keep the largest amount that costs at most MAX_TOP3_LOSS.
    conditions = load_knowledge()["conditions"]
    nb_without_knowledge = nb
    base_top3 = top_k(predict_proba(to_tables(nb, best_floor), X_va_real), y_va, 3)
    best_rows = 0
    for per_class in KNOWLEDGE_ROWS:
        rng_know = np.random.default_rng(SEED + 3)   # same rows every run
        X_k, y_k = knowledge_rows(conditions, classes, symptoms, per_class, rng_know)
        candidate = BernoulliNB(alpha=best_alpha).fit(np.vstack([X_fit, X_k]), np.concatenate([y_fit, y_k]))
        top3 = top_k(predict_proba(to_tables(candidate, best_floor), X_va_real), y_va, 3)
        print(f"textbook rows per condition={per_class:<4} validation top3={top3:.4f} (without: {base_top3:.4f})")
        if top3 < base_top3 - MAX_TOP3_LOSS:
            break
        best_rows, nb = per_class, candidate
    model = to_tables(nb, best_floor)
    print(f"chosen textbook rows per condition={best_rows}")

    # 4. Confidence thresholds (validation, realistic input) --------------------------------------
    p_va = predict_proba(model, X_va_real)
    conf_va = p_va.max(axis=1)
    hit1_va = in_top_k(p_va, y_va, 1)
    hit3_va = in_top_k(p_va, y_va, 3)
    high = lowest_threshold(conf_va, hit1_va, HIGH_TARGET)
    low = lowest_threshold(conf_va, hit3_va, LOW_TARGET)
    print(f"thresholds: low < {low} <= medium < {high} <= high")

    # 5. Final score on the untouched test split (done once, after every choice above) ----------
    test_inputs = {"all symptoms": X_te}
    for k in [1, 2, 3, 4, 5]:
        test_inputs[f"{k} symptom{'s' if k > 1 else ''}"] = keep_some_symptoms(X_te, rng_test, k, k)
    test_inputs["1-4 symptoms"] = keep_some_symptoms(X_te, rng_test, 1, 4)
    test_inputs["1-4 symptoms + maybe 1 unrelated (typical user)"] = add_unrelated_symptom(
        test_inputs["1-4 symptoms"], X_te, rng_test, EXTRA_SYMPTOM_CHANCE)

    test_rows = []
    for name, X in test_inputs.items():
        p = predict_proba(model, X)
        test_rows.append({"input": name, "top1": top_k(p, y_te, 1), "top3": top_k(p, y_te, 3),
                          "top5": top_k(p, y_te, 5), "ece": ece(p, y_te)})
        print(f"test {name:48s} top1={test_rows[-1]['top1']:.3f} top3={test_rows[-1]['top3']:.3f}")

    # How the bands behave on unseen data (typical-user input).
    p = predict_proba(model, test_inputs["1-4 symptoms + maybe 1 unrelated (typical user)"])
    conf = p.max(axis=1)
    hit1 = in_top_k(p, y_te, 1)
    hit3 = in_top_k(p, y_te, 3)
    bands = np.array([band(c, low, high) for c in conf])
    band_rows = [{"band": b, "share": float((bands == b).mean()),
                  "top1": float(hit1[bands == b].mean()), "top3": float(hit3[bands == b].mean())}
                 for b in ["high", "medium", "low"]]

    # 6. Textbook cases -----------------------------------------------------------------------------
    cases = json.loads(CASES_FILE.read_text(encoding="utf-8"))["cases"]
    case_rows = []
    for case in cases:
        unknown = [s for s in case["symptoms"] if s not in symptoms] + \
                  ([case["expected"]] if case["expected"] not in classes else [])
        if unknown:
            raise ValueError(f"textbook case uses unknown names: {unknown}")
        x = np.zeros((1, len(symptoms)))
        x[0, [symptoms.index(s) for s in case["symptoms"]]] = 1
        expected = classes.index(case["expected"])
        p = predict_proba(model, x)[0]
        p_before = predict_proba(to_tables(nb_without_knowledge, best_floor), x)[0]
        top = int(p.argmax())
        case_rows.append({"expected": case["expected"], "symptoms": case["symptoms"],
                          "top_guess": classes[top], "confidence": float(p[top]),
                          "rank_of_expected": rank_of(p, expected),
                          "rank_without_knowledge": rank_of(p_before, expected),
                          "band": band(p[top], low, high)})
    case_top1 = np.mean([r["rank_of_expected"] == 1 for r in case_rows])
    case_top3 = np.mean([r["rank_of_expected"] <= 3 for r in case_rows])
    before_top1 = np.mean([r["rank_without_knowledge"] == 1 for r in case_rows])
    before_top3 = np.mean([r["rank_without_knowledge"] <= 3 for r in case_rows])
    print(f"textbook cases: top1={case_top1:.2f} top3={case_top3:.2f} "
          f"(without textbook rows: top1={before_top1:.2f} top3={before_top3:.2f}, {len(case_rows)} cases)")

    # 7. Save -----------------------------------------------------------------------------------------
    # Safety check: without the floor, our numpy prediction must equal scikit-learn's exactly.
    assert np.allclose(predict_proba(to_tables(nb, 0.0), X_te[:500]), nb.predict_proba(X_te[:500]), atol=1e-9)
    assert len(classes) == model["log_prior"].shape[0] and len(symptoms) == model["log_p_present"].shape[1]

    version = f"nb-{date.today().isoformat()}"
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    # LINKED: ml-api/symptom_model.py loads these two files. Renaming a key here breaks the API.
    np.savez(MODEL_DIR / "symptom_model.npz", **model)
    info = {
        "version": version,
        "algorithm": f"Bernoulli Naive Bayes (alpha={best_alpha}, floor={best_floor}), trained with realistic "
                     f"1-4 symptom copies and {best_rows} textbook rows per condition",
        "classes": classes,       # row i of each table = classes[i]
        "symptoms": symptoms,     # column j of each table = symptoms[j]
        "thresholds": {"low": low, "high": high},
        "test": test_rows,
        "bands_on_test": band_rows,
        "textbook_cases": {"top1": float(case_top1), "top3": float(case_top3), "count": len(case_rows),
                           "without_textbook_rows": {"top1": float(before_top1), "top3": float(before_top3)}},
    }
    (MODEL_DIR / "model_info.json").write_text(json.dumps(info, indent=1), encoding="utf-8")
    (REPORTS / "textbook_cases.json").write_text(json.dumps(case_rows, indent=1), encoding="utf-8")
    write_model_card(info, best_alpha, best_floor, best_loss, case_rows)
    print(f"saved model {version} to {MODEL_DIR}")


def write_model_card(info, alpha, floor, val_loss, case_rows):
    t = info["thresholds"]
    lines = [
        "# Model card: AI Doctor symptom model",
        "",
        f"- **Version:** `{info['version']}`  ·  made by `ml-model/pipeline/train.py`",
        f"- **Algorithm:** {info['algorithm']}",
        f"- **Covers:** {len(info['classes'])} conditions, {len(info['symptoms'])} symptoms",
        f"- **Validation log-loss (typical-user input):** {val_loss:.3f}",
        f"- **Typical-user input** = 1-4 symptoms, and for {EXTRA_SYMPTOM_CHANCE:.0%} of users one unrelated symptom too.",
        "",
        "## What it is for",
        "Given the symptoms a person has, list the conditions that most often match, with a confidence",
        "level, to help them decide whether to see a doctor. **It is not a diagnosis** and can be wrong.",
        "",
        "## Data",
        "Mendeley *Disease and Symptoms dataset (2023)*, curated to common conditions (see `data_card.md`).",
        "The rows are **generated from disease-symptom statistics, not real patient records**. That is why",
        "the model is also tested on hand-written textbook cases below.",
        "",
        "## Results on the untouched test split (scored once)",
        "| Input | Top-1 | Top-3 | Top-5 | Calibration error |",
        "|---|---|---|---|---|",
    ]
    lines += [f"| {r['input']} | {r['top1']:.1%} | {r['top3']:.1%} | {r['top5']:.1%} | {r['ece']:.3f} |"
              for r in info["test"]]
    lines += [
        "",
        "Top-3 = the right condition is among the first three shown. Calibration error = how far the shown",
        "percentages are from how often they are really right (0 = perfectly honest).",
        "",
        "## Confidence levels (chosen on validation, checked on test)",
        f"- **High:** top guess ≥ {t['high']:.0%}, the level where the top guess is right ≥ {HIGH_TARGET:.0%} of the time.",
        f"- **Medium:** between {t['low']:.0%} and {t['high']:.0%}.",
        f"- **Low:** top guess < {t['low']:.0%}. Above this line the right answer is in the top 3 ≥ {LOW_TARGET:.0%}",
        "  of the time; below it, it is not. The app then says it is not confident and suggests a general",
        "  practitioner instead of naming a condition.",
        "",
        "| Level (test, typical-user input) | Share of cases | Top-1 | Top-3 |",
        "|---|---|---|---|",
    ]
    lines += [f"| {r['band']} | {r['share']:.0%} | {r['top1']:.0%} | {r['top3']:.0%} |" for r in info["bands_on_test"]]
    c = info["textbook_cases"]
    lines += [
        "",
        f"## Textbook cases ({c['count']} hand-written, `eval/textbook_cases.json`)",
        f"Top-1: **{c['top1']:.0%}**, top-3: **{c['top3']:.0%}** "
        f"(without the textbook rows: top-1 {c['without_textbook_rows']['top1']:.0%}, "
        f"top-3 {c['without_textbook_rows']['top3']:.0%}).",
        "",
        "**Honest caveat:** the textbook cases and the knowledge layer's common-symptom lists were written by the",
        "same author, so part of this gain measures agreement with the knowledge layer, not independent accuracy.",
        "",
        "| Expected | Symptoms | Model's top guess | Rank of expected (before) | Level |",
        "|---|---|---|---|---|",
    ]
    lines += [f"| {r['expected']} | {', '.join(r['symptoms'])} | {r['top_guess']} ({r['confidence']:.0%}) "
              f"| {r['rank_of_expected']} ({r['rank_without_knowledge']}) | {r['band']} |" for r in case_rows]
    lines += [
        "",
        "Misses are mostly close neighbours that symptoms alone cannot separate (stroke vs TIA, heart",
        "attack vs angina, GERD vs hiatal hernia, appendicitis vs diverticulitis). Some come from gaps in the generated dataset: it never lists",
        "sneezing for the common cold or fatigue for depression. Step 3b fills these gaps with textbook rows",
        "built from each condition's real common symptoms (`ml-api/knowledge`).",
        "",
        "## Limits (shown to users in plain words)",
        "- Generated training data; real-world accuracy is lower than the test numbers above.",
        "- Knows only the listed symptoms and conditions; ignores age, sex, how long, and how severe.",
        "- Emergencies (e.g. heart attack, stroke) must be caught by red-flag rules, not by this model alone.",
        "",
        f"Chosen by validation log-loss: alpha **{alpha}** (from {ALPHAS}), floor **{floor}** (from {FLOORS}).",
    ]
    (REPORTS / "model_card.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
