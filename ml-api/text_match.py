"""
Turns what the user typed (English or Arabic) into the model's symptom names.

Every symptom can be found by its model name, its English and Arabic display names and the other
words people use for it ("also" in knowledge/symptoms.json). Small typos are forgiven.
"""
import difflib
import re

from loader import normalize   # LINKED: check_knowledge.py uses the same normalize() for unique words

# Pieces of a sentence: split at commas (English or Arabic), semicolons, new lines, "and", "with",
# "plus", "but" (any capitals), a lone "و" and "لكن" (but).
SPLIT = re.compile(r"[,،;\n]+|\b(?:and|with|plus|but|و?لكن)\b|\sو\s", re.IGNORECASE)
FOUND = "\u2063"   # an invisible character that marks where a name was taken out of the text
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


def find_joined_names(text, index):
    """Names that contain a splitting word or comma ("pins and needles", "black, tar like stool").

    SPLIT would cut them in two, so they are looked for in the whole (normalized) text first.
    Returns (ids found, the text with those names replaced by a comma). A name right after
    "no"/"without" in the same part of the sentence is denied: removed, but not reported.
    """
    found = []
    padded = f" {_spaced(text)} "
    for word in sorted((w for w in index if SPLIT.search(w)), key=len, reverse=True):
        hit = f" {_spaced(word)} "
        if hit not in padded:
            continue
        same_part = SPLIT.split(padded[:padded.index(hit)])[-1]   # only words since the last comma / "and"
        if not NEGATIONS & set(same_part.split()[-3:]) and index[word] not in found:
            found.append(index[word])
        padded = padded.replace(hit, f" {FOUND} ")   # marks "something was found in this part"
    return found, padded.strip()


def _spaced(text):
    """Commas and semicolons as separate words, so "needles," still matches "needles"."""
    return " ".join(re.sub(r"([,،;])", r" \1 ", text).split())


def match_text(items, index):
    """Match a list of user inputs (each may be one symptom or a whole sentence).

    Returns (matched, unknown): matched = [{"input": ..., "id": ...}] without repeats,
    unknown = the pieces nothing was found for. Denied pieces ("no fever") are in neither.
    """
    matched, unknown, seen = [], [], set()

    def add(text, symptom_id):
        if symptom_id not in seen:
            seen.add(symptom_id)
            matched.append({"input": text, "id": symptom_id})

    for item in items:
        text = normalize(item)
        # 1. The whole input is one known name, e.g. a symptom picked from the list
        #    (LINKED: the picker sends symptom ids, frontend src/app/symptoms/page.tsx and analyzing/page.tsx). Never split it.
        if text in index:
            add(item.strip(), index[text])
            continue
        # 2. Names containing "and" / "with" / a comma, before splitting can cut them.
        joined, rest = find_joined_names(text, index)
        for symptom_id in joined:
            add(item.strip(), symptom_id)
        # 3. The rest, piece by piece. (The original text is kept when nothing was taken out of it,
        #    so the "unknown" pieces shown to the user look as they typed them.)
        for piece in SPLIT.split(rest if FOUND in rest else item):
            had_name = FOUND in piece   # this part already gave a name in step 2: its other words are filler
            piece = piece.replace(FOUND, " ")
            if not piece.strip():
                continue
            ids = match_one(piece, index)
            if not ids and not had_name and not NEGATIONS & set(normalize(piece).split()):
                unknown.append(piece.strip())
            for symptom_id in ids:
                add(piece.strip(), symptom_id)
    return matched, unknown
