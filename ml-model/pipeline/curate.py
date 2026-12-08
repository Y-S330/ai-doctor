"""
Step A1: curate the 773-disease dataset into a symptom-checker scope.

Source: "Disease and symptoms dataset 2023" (Mendeley, 773 diseases x 377 symptoms, generated from
symptom-severity and disease-occurrence data). File: datasets/Final_Augmented_dataset_Diseases_and_Symptoms.csv

Rules:
- keep common conditions a person could notice from symptoms; keep emergencies so they can be flagged
- leave out injuries/fractures (except sprain), pregnancy/abortion complications, substance abuse,
  lab-only diagnoses, vague labels ("skin disorder") and conditions needing specialist assessment
- merge near-duplicates (MERGE below)
- drop exact duplicate rows BEFORE splitting (no train/test leakage)
- stratified split 70 / 15 / 15 with a fixed seed

Output: ml-model/data/curated.npz (+ labels/symptoms json) and a data card in ml-model/reports/.
"""
import json

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

from common import DATA, REPORTS, ROOT, SEED

SRC = ROOT / "datasets" / "Final_Augmented_dataset_Diseases_and_Symptoms.csv"
# Same symptom under two names in the source -> keep one. ("regurgitation.1" = pandas' name for a repeated column.)
# LINKED: ml-api/knowledge/symptoms.json must use the kept names only.
SAME_SYMPTOM = {"regurgitation.1": "regurgitation", "pain in gums": "gum pain"}
OUT = DATA

# source label -> final label
MERGE = {
    "infectious gastroenteritis": "gastroenteritis",
    "noninfectious gastroenteritis": "gastroenteritis",
    "acute sinusitis": "sinusitis",
    "chronic sinusitis": "sinusitis",
    "otitis media": "otitis media (middle ear infection)",
    "acute otitis media": "otitis media (middle ear infection)",
    "chronic otitis media": "otitis media (middle ear infection)",
    "conjunctivitis": "conjunctivitis (pink eye)",
    "conjunctivitis due to virus": "conjunctivitis (pink eye)",
    "conjunctivitis due to allergy": "allergic conjunctivitis",
    "cystitis": "urinary tract infection",
    "urinary tract infection": "urinary tract infection",
    "glaucoma": "glaucoma",
    "chronic glaucoma": "glaucoma",
    "anemia": "anemia",
    "iron deficiency anemia": "anemia",
    "dementia": "dementia",
    "alzheimer disease": "dementia",
    "skin cancer": "skin cancer",
    "melanoma": "skin cancer",
    "gastroduodenal ulcer": "peptic ulcer",
    "idiopathic painful menstruation": "painful periods",
    "idiopathic irregular menstrual cycle": "irregular periods",
    "idiopathic excessive menstruation": "heavy periods",
    "pyogenic skin infection": "bacterial skin infection",
    "dermatitis due to sun exposure": "sunburn",
    "benign paroxysmal positional vertical (bppv)": "benign positional vertigo (bppv)",
    "peripheral nerve disorder": "peripheral neuropathy",
    "onychomycosis": "nail fungus",
    "fungal infection of the hair": "scalp ringworm",
    "oral thrush (yeast infection)": "oral thrush",
    "vaginal yeast infection": "vaginal yeast infection",
}

KEEP = [
    # respiratory / ear-nose-throat
    "common cold", "flu", "acute bronchitis", "pneumonia", "asthma",
    "chronic obstructive pulmonary disease (copd)", "strep throat", "tonsillitis", "laryngitis",
    "acute sinusitis", "chronic sinusitis", "seasonal allergies (hay fever)", "acute bronchiolitis", "croup",
    "otitis media", "acute otitis media", "chronic otitis media", "otitis externa (swimmer's ear)",
    "ear wax impaction", "eustachian tube dysfunction (ear disorder)", "labyrinthitis",
    "benign paroxysmal positional vertical (bppv)", "meniere disease", "mononucleosis",
    "pulmonary embolism", "obstructive sleep apnea (osa)", "nasal polyp",
    # heart and circulation
    "heart attack", "angina", "heart failure", "stroke", "transient ischemic attack",
    "venous insufficiency", "thrombophlebitis",
    # digestive
    "infectious gastroenteritis", "noninfectious gastroenteritis", "gastritis",
    "gastroesophageal reflux disease (gerd)", "gastroduodenal ulcer", "irritable bowel syndrome",
    "chronic constipation", "hemorrhoids", "appendicitis", "gallstone", "cholecystitis",
    "acute pancreatitis", "diverticulitis", "crohn disease", "ulcerative colitis", "esophagitis",
    "hiatal hernia", "indigestion", "gastrointestinal hemorrhage", "inguinal hernia", "food allergy",
    "intestinal obstruction",
    # kidney and urinary
    "urinary tract infection", "cystitis", "pyelonephritis", "kidney stone",
    "benign prostatic hyperplasia (bph)", "prostatitis", "urethritis",
    # women's health
    "vaginal yeast infection", "vaginitis", "idiopathic painful menstruation",
    "idiopathic irregular menstrual cycle", "idiopathic excessive menstruation",
    "pelvic inflammatory disease", "endometriosis", "ovarian cyst", "uterine fibroids",
    "breast infection (mastitis)",
    # men's health
    "erectile dysfunction", "epididymitis", "balanitis",
    # skin, hair, nails
    "eczema", "psoriasis", "acne", "contact dermatitis", "seborrheic dermatitis",
    "fungal infection of the skin", "athlete's foot", "impetigo", "rosacea", "shingles (herpes zoster)",
    "viral warts", "insect bite", "diaper rash", "skin cancer", "melanoma", "pyogenic skin infection",
    "onychomycosis", "ingrown toe nail", "alopecia", "fungal infection of the hair",
    "dermatitis due to sun exposure", "viral exanthem", "paronychia",
    # bones, joints, muscles
    "osteoarthritis", "rheumatoid arthritis", "gout", "chronic back pain", "sciatica", "herniated disk",
    "carpal tunnel syndrome", "tendinitis", "bursitis", "fibromyalgia", "muscle spasm", "spondylosis",
    "lateral epicondylitis (tennis elbow)", "ankylosing spondylitis", "sprain or strain",
    "temporomandibular joint disorder", "restless leg syndrome",
    # brain and nerves
    "migraine", "tension headache", "concussion", "bell palsy", "multiple sclerosis", "parkinson disease",
    "peripheral nerve disorder", "dementia", "alzheimer disease", "meningitis",
    # eyes
    "conjunctivitis", "conjunctivitis due to virus", "conjunctivitis due to allergy", "stye", "chalazion",
    "blepharitis", "dry eye of unknown cause", "cataract", "glaucoma", "chronic glaucoma",
    "macular degeneration", "cornea infection", "retinal detachment",
    # mental health
    "anxiety", "depression", "panic disorder", "post-traumatic stress disorder (ptsd)",
    # blood, sugar, whole body
    "hypoglycemia", "diabetic ketoacidosis", "anemia", "iron deficiency anemia", "drug reaction", "sepsis",
    # mouth and teeth
    "dental caries", "tooth abscess", "gum disease", "oral thrush (yeast infection)", "teething syndrome",
]


def main():
    df = pd.read_csv(SRC)
    label = df.columns[0]
    n_raw = len(df)
    n_dup_raw = int(df.duplicated().sum())

    missing = sorted(set(KEEP) - set(df[label].unique()))
    if missing:
        raise SystemExit(f"KEEP names not in data: {missing}")

    df = df[df[label].isin(KEEP)].copy()
    df[label] = df[label].map(lambda d: MERGE.get(d, d))
    # Some symptoms appear twice under two names: combine each pair into one column.
    for duplicate, keep in SAME_SYMPTOM.items():
        if duplicate in df.columns:
            df[keep] = df[[keep, duplicate]].max(axis=1)
            df = df.drop(columns=[duplicate])
    df = df.drop_duplicates().reset_index(drop=True)

    X_df = df.drop(columns=[label])
    used = X_df.columns[X_df.sum(axis=0) > 0]           # drop symptoms that never occur in scope
    X = X_df[used].to_numpy(dtype=np.uint8)
    classes = sorted(df[label].unique())
    y = df[label].map({c: i for i, c in enumerate(classes)}).to_numpy()

    # rows with no symptom at all carry no signal
    has_any = X.sum(axis=1) > 0
    X, y = X[has_any], y[has_any]

    X_tr, X_tmp, y_tr, y_tmp = train_test_split(X, y, test_size=0.30, stratify=y, random_state=SEED)
    X_va, X_te, y_va, y_te = train_test_split(X_tmp, y_tmp, test_size=0.50, stratify=y_tmp, random_state=SEED)

    OUT.mkdir(parents=True, exist_ok=True)
    REPORTS.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(OUT / "curated.npz", X_tr=X_tr, y_tr=y_tr, X_va=X_va, y_va=y_va, X_te=X_te, y_te=y_te)
    (OUT / "classes.json").write_text(json.dumps(classes, indent=1))
    (OUT / "symptoms.json").write_text(json.dumps(list(used), indent=1))

    counts = pd.Series(y).map(dict(enumerate(classes))).value_counts()
    card = [
        "# Data card (curated)",
        "",
        f"- Source rows: {n_raw:,} ({n_dup_raw:,} exact duplicates in the source)",
        f"- Conditions kept: {len(KEEP)} source labels -> **{len(classes)} conditions** after merging",
        f"- Unique rows after de-duplication: **{len(y):,}**",
        f"- Symptoms used: **{len(used)}** (of 377)",
        f"- Avg symptoms per row: {X.sum(axis=1).mean():.2f}",
        f"- Rows per condition: min {counts.min()}, median {int(counts.median())}, max {counts.max()}",
        f"- Split (stratified, seed {SEED}): train {len(y_tr):,} / validation {len(y_va):,} / test {len(y_te):,}",
        "",
        "Data is generated (not real patient records), so results describe how well the model learns the",
        "symptom-disease relationships in this dataset, not clinical accuracy.",
        "",
        "## Conditions",
        "",
        "| Condition | Rows |", "|---|---|",
        *[f"| {c} | {n} |" for c, n in counts.sort_index().items()],
    ]
    (REPORTS / "data_card.md").write_text("\n".join(card), encoding="utf-8")
    print("\n".join(card[:10]))


if __name__ == "__main__":
    main()
