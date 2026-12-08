"use client";

import axios from "axios";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { symptomsAR } from "../translations";
import { authHeaders, clearAuth, getToken } from "@/lib/auth";
export const symptomMap: Record<string, string> = {
  Headache: "headache",
  Migraine: "headache",
  Dizziness: "dizziness",
  "Blurred Vision": "blurred_and_distorted_vision",
  "Memory Problems": "lack_of_concentration",
  Numbness: "slurred_speech",
  "Stiff Neck": "stiff_neck",
  Irritability: "irritability",
  Anxiety: "anxiety",
  Depression: "depression",
  "Loss of Balance": "loss_of_balance",
  "Visual Disturbances": "visual_disturbances",
  Cough: "cough",
  "Shortness of Breath": "breathlessness",
  "Chest Pain": "chest_pain",
  Wheezing: "breathlessness",
  Sneezing: "continuous_sneezing",
  "Runny Nose": "watering_from_eyes",
  Palpitations: "palpitations",
  "Mucoid Sputum": "mucoid_sputum",
  "Nasal Congestion": "continuous_sneezing",
  "Itchy Eyes": "watering_from_eyes",
  "Abdominal Pain": "acidity",
  Nausea: "nausea",
  Vomiting: "vomiting",
  Diarrhea: "diarrhoea",
  Bloating: "indigestion",
  "Painful Urination": "burning_micturition",
  "Frequent Urination": "continuous_feel_of_urine",
  "Blood in Urine": "foul_smell_of_urine",
  "Urinary Urgency": "continuous_feel_of_urine",
  "Difficulty Urinating": "bladder_discomfort",
  Rash: "skin_rash",
  Itching: "itching",
  "Dry Skin": "itching",
  Redness: "skin_rash",
  Acne: "blackheads",
  "Nodal Skin Eruptions": "nodal_skin_eruptions",
  Scurring: "scurring",
  "Discolored Skin Patches": "dischromic__patches",
  "Pus-Filled Pimples": "pus_filled_pimples",
  Fatigue: "fatigue",
  Fever: "high_fever",
  Weakness: "fatigue",
  "Night Sweats": "sweating",
  Shivering: "shivering",
  Chills: "chills",
  "Sunken Eyes": "sunken_eyes",
  "Drying & Tingling Lips": "drying_and_tingling_lips",
  Dehydration: "dehydration",
  "Excessive Hunger": "excessive_hunger",
  "Family History": "family_history",
};

// Module-level so it survives React's dev-mode double mounting:
// one click on "Analyze" = one saved analysis.
let activeRun: string | null = null;

export default function AnalyzingPage() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const isAR = i18n.language.toLowerCase() === "ar";

  const searchParams = useSearchParams();

  const symptomsParam = searchParams.get("symptoms") || "[]";
  const symptoms: string[] = useMemo(() => {
    try {
      const parsed = JSON.parse(decodeURIComponent(symptomsParam));
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }, [symptomsParam]);

  const [step, setStep] = useState(0);

  const [progress, setProgress] = useState(0);
  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;
    const runKey = `${searchParams.toString()}|${i18n.language}`;
    if (activeRun === runKey) return;
    activeRun = runKey;
    const analyze = async () => {
      // Chats are saved to the logged-in user's account, so a login is required.
      if (!getToken()) {
        router.replace("/login");
        return;
      }
      const API = process.env.NEXT_PUBLIC_API_URL;
      const config = { headers: authHeaders() };

      try {
        const createChat = await axios.post(`${API}/api/chat/create`, {}, config);

        const chatId = createChat.data.chat.id;
        localStorage.setItem("chatId", chatId.toString());

        const sendMessage = await axios.post(
          `${API}/api/chat/send`,
          {
            chat_id: chatId,
            message: symptoms
              .map(
                (symptom: string) =>
                  symptomMap[symptom] ?? symptom.toLowerCase(),
              )
              .join(", "),
            lang: i18n.language.toLowerCase().slice(0, 2),
          },
          config,
        );

        localStorage.setItem(
          "analysisResult",
          JSON.stringify(sendMessage.data),
        );
        localStorage.setItem("analysisSymptoms", JSON.stringify(symptoms));

        // finish the loading bar smoothly before navigating
        setStep(3);
        setProgress(100);
        await new Promise((r) => setTimeout(r, 900));

        router.push("/result");
      } catch (error) {
        console.error("Analysis Error:", error);

        // Expired or invalid login: sign in again
        if (axios.isAxiosError(error) && error.response?.status === 401) {
          clearAuth();
          router.replace("/login");
          return;
        }

        alert(
          isAR
            ? "فشل تحليل الأعراض، حاول مرة أخرى."
            : "Failed to analyze symptoms.",
        );
      }
    };

    const stepsTimer = setInterval(() => {
      setStep((prev) => (prev < 3 ? prev + 1 : prev));
    }, 1000);

    const progressTimer = setInterval(() => {
      setProgress((prev) => (prev < 95 ? prev + 1 : prev));
    }, 40);

    analyze().finally(() => {
      activeRun = null;
    });

    return () => {
      clearInterval(stepsTimer);
      clearInterval(progressTimer);
    };
    // Runs once per visit on purpose; the activeRun guard handles dev double-mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      dir={isAR ? "rtl" : "ltr"}
      className="min-h-screen bg-[#f7fbff] flex flex-col items-center justify-center px-4"
    >
      {/* AI ICON */}
      <div className="w-40 h-40 rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center shadow-2xl animate-pulse">
        <div className="text-white text-6xl">🧠</div>
      </div>

      {/* TITLE */}
      <h1 className="mt-10 text-5xl font-bold text-[#0f172a] text-center">
        {t("analyzingTitle")}
      </h1>

      {/* SUBTITLE */}
      <p className="mt-4 text-2xl text-slate-500 text-center">
        {t("analyzingSubtitle")}
      </p>

      {/* STEPS */}
      <div className="mt-10 space-y-4 text-lg text-slate-600">
        {step >= 1 && <div>• {t("processingSymptoms")}</div>}

        {step >= 2 && <div>• {t("analyzingPatterns")}</div>}

        {step >= 3 && <div>• {t("generatingInsights")}</div>}
      </div>

      {/* SYMPTOMS CARD */}
      <div className="mt-12 w-full max-w-2xl rounded-3xl bg-white p-8 shadow-xl border border-blue-100">
        <h2 className="text-center text-blue-700 font-bold text-xl mb-6">
          {t("analyzingCard")}
        </h2>

        <div className="flex flex-wrap justify-center gap-3">
          {symptoms.map((symptom: string, index: number) => (
            <div
              key={index}
              className="rounded-full bg-blue-100 px-5 py-2 text-blue-700 font-medium"
            >
              {isAR ? (symptomsAR[symptom] ?? symptom) : symptom}
            </div>
          ))}
        </div>
      </div>

      {/* PROGRESS BAR */}
      <div className="mt-10 h-3 w-full max-w-2xl overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all duration-100"
          style={{
            width: `${progress}%`,
          }}
        />
      </div>
    </div>
  );
}
