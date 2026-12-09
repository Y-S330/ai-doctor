# ML API (FastAPI)

Turns symptoms into possible conditions, with a confidence level, urgency, emergency warnings, the reasons
("why"), precautions and when to see a doctor - in English or Arabic. It never suggests medicine.

## Run
```
cd ml-api
python -m venv venv
venv\Scripts\python -m pip install -r requirements.txt
venv\Scripts\python -m uvicorn main:app --port 8002
```
Interactive docs: http://127.0.0.1:8002/docs. The backend reaches it through `ML_API_URL` (see `backend/.env.example`).
Keep this service private when deployed - only the backend should call it.

## Endpoints
| Endpoint | Input | Answer |
|---|---|---|
| `GET /health` | - | status, model version, number of conditions and symptoms |
| `GET /symptoms` | - | body areas and all symptoms (English, Arabic, other words people use) |
| `POST /match` | `{"text": "headache and fever", "lang": "en"}` | recognised symptoms, for the user to confirm; unknown words |
| `POST /predict` | `{"symptoms": ["headache", "fever"], "lang": "en"}` | top 5 conditions, confidence level (high/medium/low), overall urgency, red flags, disclaimer |
| `POST /next-question` | `{"symptoms": [...], "asked": [...], "lang": "en"}` | the one extra symptom whose answer would make the result clearest |

`symptoms` accepts model names, English or Arabic names, everyday words and small typos (`text_match.py`).

## Files
| File | What it does |
|---|---|
| `main.py` | The endpoints and the answer format. |
| `symptom_model.py` | Loads the model tables from `../ml-model/model` (or `MODEL_DIR`), predicts, explains "why", picks the next question. |
| `text_match.py` | English/Arabic search: names, synonyms, sentences, typos. |
| `knowledge/` | Names, advice, urgency, red flags, fixed messages (see `knowledge/README.md`). |
| `tests/test_api.py` | `venv\Scripts\python -m pytest` |

How the answer is decided:
- **Confidence level** comes from the best guess's chance, with lines chosen on validation data
  (`model_info.json` → `thresholds`). Low → "see a general practitioner" message.
- **Urgency** = the most serious of: red flags, the best guess's urgency, and "see a doctor" when confidence is low.
- **Red flags** are fixed rules (`knowledge/red_flags.json`) and fire whatever the model says.
