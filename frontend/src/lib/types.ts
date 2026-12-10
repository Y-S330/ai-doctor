// Shapes of the backend's answers.
// LINKED: ml-api/main.py (/predict, /symptoms, /match, /next-question) and
// backend/app/Http/Resources/CheckResource.php - keep the field names the same.

export type Lang = "en" | "ar";
export type ConfidenceLevel = "high" | "medium" | "low";
export type UrgencyLevel = "self_care" | "see_doctor" | "urgent" | "emergency";

export interface SymptomInfo {
  id: string;
  en: string;
  ar: string;
  category: string;
  also: string[];
}

export interface SymptomList {
  categories: { id: string; en: string; ar: string }[];
  symptoms: SymptomInfo[];
}

export interface Prediction {
  id: string;
  disease: string; // condition name in the check's language
  probability: number; // 0-1
  confidence: number; // the same, as a percentage
  description: string;
  why: string[]; // the user's symptoms that point to this condition
  precautions: string[]; // what you can do (never medicine)
  see_doctor_if: string[];
  doctor: string; // specialist name
  urgency: UrgencyLevel;
  severity: string; // short urgency label
  level?: ConfidenceLevel; // plain-word match level; missing in checks saved before 11 Dec 2026
  urgency_text?: string; // "what to do now" for this condition; missing in checks saved before 11 Dec 2026
}

export interface PredictResult {
  model_version: string;
  lang: Lang;
  matched: { input: string; id: string; name: string }[];
  valid_symptoms: string[];
  invalid_symptoms: string[];
  confidence_level: ConfidenceLevel;
  low_confidence_message: string | null;
  urgency: { level: UrgencyLevel; label: string; text: string };
  red_flags: { id: string; level: "urgent" | "emergency"; message: string }[];
  emergency_message: string | null;
  predictions: Prediction[];
  disclaimer: string;
}

export interface Check {
  id: number;
  created_at: string;
  lang: Lang;
  model_version: string;
  symptoms: string[]; // symptom ids
  result: PredictResult;
}

export interface MatchResult {
  matched: { input: string; id: string; name: string }[];
  unknown: string[];
  message: string | null;
}

export interface NextQuestion {
  symptom: { id: string; name: string } | null;
  question: string | null;
}

/** One row of the history list. LINKED: backend CheckSummaryResource */
export interface CheckSummary {
  id: number;
  created_at: string;
  lang: Lang;
  symptoms: string[]; // symptom names in the check's language
  top_condition: { id: string; name: string; confidence: number };
  confidence_level: ConfidenceLevel;
  urgency: { level: UrgencyLevel; label: string; text: string };
}

/** A page of the history list (Laravel paginator). LINKED: CheckController@index */
export interface CheckPage {
  data: CheckSummary[];
  meta: { current_page: number; last_page: number; total: number };
}
