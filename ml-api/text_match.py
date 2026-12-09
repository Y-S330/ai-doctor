"""
Turns what the user typed (English or Arabic) into the model's symptom names.

Every symptom can be found by its model name, its English and Arabic display names and the other
words people use for it ("also" in knowledge/symptoms.json). Small typos are forgiven.
"""
import difflib
import re

from loader import normalize   # LINKED: check_knowledge.py uses the same normalize() for unique words

# Pieces of a sentence: split at commas (English or Arabic), semicolons, new lines, "and", "but",
# a lone "و" and "لكن" (but).
SPLIT = re.compile(r"[,،;\n]+|\b(?:and|with|plus|but|و?لكن)\b|\sو\s")
FUZZY_CUTOFF = 0.85   # how similar a typo must be (0-1). Lower = more forgiving, but more wrong matches.
# A symptom right after one of these words is denied, not reported: "no fever", "بدون حمى".
NEGATIONS = {"no", "not", "without", "never", "don't", "dont", "doesn't", "didn't", "haven't", "none",
             "لا", "ولا", "بدون", "وبدون", "ليس", "ليست", "مافي", "بلا", "ما"}


def build_index(symptoms):
    """{normalized word: symptom id} for every name and synonym. The checker makes sure words are unique."""
    index = {}
    for key, s in symptoms.items():
        for word in [key, s["en"], s["ar"]] + s["also"]:
            index[normalize(word)] = key
    return index


def match_one(piece, index):
    """Symptom ids for one piece of text: an exact name, else names inside it, else a close typo."""
    text = normalize(piece)
    if not text:
        return []
    if text in index:
        return [index[text]]
    # Names written inside a longer phrase ("i have a bad headache"). Longest names first, so
    # "sharp chest pain" wins over "chest pain"; each found name is blanked out of the text.
    # Arabic writes "and" (و) joined to the next word: "صداع وحمى". Also search a copy without it,
    # but keep the original too, because some words really start with و ("وجع" = pain).
    without_waw = " ".join(w[1:] if w.startswith("و") and len(w) > 2 else w for w in text.split())
    found = []
    padded = f" {text} | {without_waw} "
    for word in sorted(index, key=len, reverse=True):
        hit = f" {word} "
        if len(word) > 2 and hit in padded:
            words_before = padded[:padded.index(hit)].split()[-3:]   # "no fever", "don't have a fever"
            denied = any(w in NEGATIONS for w in words_before)
            if not denied and index[word] not in found:
                found.append(index[word])
            padded = padded.replace(hit, "  ")
    if found or NEGATIONS & set(text.split()):   # never guess a typo inside a denial ("no headache")
        return found
    close = difflib.get_close_matches(text, index.keys(), n=1, cutoff=FUZZY_CUTOFF)
    return [index[close[0]]] if close else []


def match_text(items, index):
    """Match a list of user inputs (each may be one symptom or a whole sentence).

    Returns (matched, unknown): matched = [{"input": ..., "id": ...}] without repeats,
    unknown = the pieces nothing was found for. Denied pieces ("no fever") are in neither.
    """
    matched, unknown, seen = [], [], set()
    for item in items:
        for piece in SPLIT.split(item):
            if not piece.strip():
                continue
            ids = match_one(piece, index)
            if not ids and not NEGATIONS & set(normalize(piece).split()):
                unknown.append(piece.strip())
            for symptom_id in ids:
                if symptom_id not in seen:
                    seen.add(symptom_id)
                    matched.append({"input": piece.strip(), "id": symptom_id})
    return matched, unknown
