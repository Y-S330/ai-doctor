from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from disease_info import DISEASE_INFO
from disease_info_ar import DISEASE_INFO_AR, DISEASE_NAMES_AR, SEVERITY_AR, SYMPTOMS_AR
from typing import Annotated, Literal
import joblib
import numpy as np

# Create app
app = FastAPI()

# Load model files
model = joblib.load("rf_model.pkl")
symptom_index = joblib.load("symptom_index.pkl")
label_encoder = joblib.load("label_encoder.pkl")

# Input format
class SymptomsInput(BaseModel):
    # Bounded input: at most 50 symptoms of up to 100 characters each
    symptoms: list[Annotated[str, Field(max_length=100)]] = Field(max_length=50)
    lang: Literal["en", "ar"] = "en"

# Home route
@app.get("/")
def home():
    return {
        "message": "Medical AI API is running"
    }
@app.get("/symptoms")
def get_symptoms():
    return sorted(list(symptom_index.keys()))

@app.get("/diseases")
def get_diseases():
    return list(label_encoder.classes_)

# Prediction route
@app.post("/predict")
def predict(data: SymptomsInput):

    # Check if list is empty
    if not data.symptoms:
        raise HTTPException(
            status_code=400,
            detail="Please provide at least one symptom."
        )

    input_vector = np.zeros(len(symptom_index))

    valid_symptoms = []
    invalid_symptoms = []

    for symptom in data.symptoms:

        # Accept "Skin Rash" as well as "skin_rash"
        symptom = "_".join(symptom.lower().split())

        if symptom in symptom_index:
           input_vector[symptom_index[symptom]] = 1
           valid_symptoms.append(symptom)
        else:
         invalid_symptoms.append(symptom)

    # Check if no valid symptoms were found

    if len(valid_symptoms) == 0:
        raise HTTPException(
           status_code=400,
           detail={
              "message": "No valid symptoms were provided.",
              "invalid_symptoms": invalid_symptoms
            }
        )

    probabilities = model.predict_proba([input_vector])[0]

    top_indices = np.argsort(probabilities)[-3:][::-1]

    predictions = []

    for idx in top_indices:

        disease = label_encoder.inverse_transform([idx])[0]

        confidence = round(float(probabilities[idx]) * 100, 2)

        info = DISEASE_INFO.get(
            disease.lower(),
            {
                "description": "Information not available.",
                "causes": [],
                "precautions": ["Consult a healthcare professional."],
                "doctor": "General Physician",
                "severity": "Unknown"
            }
        )

        item = {
            "disease_key": disease,
            "disease": disease,
            "confidence": confidence,
            "description": info["description"],
            "causes": info["causes"],
            "precautions": info["precautions"],
            "doctor": info["doctor"],
            "severity": info["severity"]
        }

        if data.lang == "ar":
            ar = DISEASE_INFO_AR.get(disease.lower(), {})
            item.update(ar)
            item["disease"] = DISEASE_NAMES_AR.get(disease.lower(), disease)
            item["severity"] = SEVERITY_AR.get(info["severity"], info["severity"])

        predictions.append(item)

    # Readable names for display ("skin_rash" -> "skin rash" / "طفح جلدي")
    if data.lang == "ar":
        valid_symptoms = [SYMPTOMS_AR.get(s, s) for s in valid_symptoms]
    else:
        valid_symptoms = [" ".join(p for p in s.split("_") if p) for s in valid_symptoms]

    return {
        "valid_symptoms": valid_symptoms,
        "invalid_symptoms": invalid_symptoms,
        "predictions": predictions
    }
    