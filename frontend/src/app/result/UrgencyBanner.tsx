"use client";

// The top of the result page, kept for what must not be missed: an emergency (one red box), or an
// urgent warning sign / urgent result (amber). Calm results (self-care, see a doctor) show nothing
// here: their "what to do now" sits in each condition's details (ConditionCard), so the top stays clean.
// The old "not a confident match" box is gone: the "weak match" words on each card and the
// few-symptoms note (SymptomCountNote) already say it (owner's choice, 11 Dec 2026).
import { AlertTriangle, Phone, Stethoscope } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PredictResult, UrgencyLevel } from "@/lib/types";

// LINKED: urgency levels of ml-api/knowledge/urgency.json
export const URGENCY_STYLE: Record<UrgencyLevel, string> = {
  self_care: "border-green-200 bg-green-50 text-green-800",
  see_doctor: "border-blue-200 bg-blue-50 text-blue-800",
  urgent: "border-amber-300 bg-amber-50 text-amber-900",
  emergency: "border-red-300 bg-red-50 text-red-800",
};

export default function UrgencyBanner({ result }: { result: PredictResult }) {
  const { t } = useTranslation();
  const level = result.urgency.level;

  if (level === "emergency") {
    // One clear red box: what was noticed (red-flag messages) and what to do.
    return (
      <div role="alert" className="rounded-2xl border-2 border-red-400 bg-red-600 p-5 text-white shadow-lg">
        <div className="flex items-start gap-3">
          <Phone className="mt-0.5 shrink-0" />
          <div className="space-y-2 leading-7">
            <h2 className="text-lg font-bold">{t("emergencyTitle")}</h2>
            {result.red_flags.map((flag) => (
              <p key={flag.id}>{flag.message}</p>
            ))}
            <p className="font-semibold">{result.urgency.text}</p>
          </div>
        </div>
      </div>
    );
  }

  if (level !== "urgent") return null;

  return (
    <div role="alert" className={`flex items-start gap-3 rounded-2xl border p-4 ${URGENCY_STYLE.urgent}`}>
      {result.red_flags.length > 0 ? (
        <AlertTriangle className="mt-0.5 shrink-0" size={20} />
      ) : (
        <Stethoscope className="mt-0.5 shrink-0" size={20} />
      )}
      <div className="space-y-1 leading-7">
        <h2 className="font-bold">
          {t("whatToDoNow")}: {result.urgency.label}
        </h2>
        {result.red_flags.map((flag) => (
          <p key={flag.id}>{flag.message}</p>
        ))}
        <p>{result.urgency.text}</p>
      </div>
    </div>
  );
}
