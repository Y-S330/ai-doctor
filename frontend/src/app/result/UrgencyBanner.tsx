"use client";

// The first thing on the result page: what to do now. Emergencies (red-flag rules) come first,
// then the overall urgency, then the honest "not a confident match" fallback.
import { AlertTriangle, Phone, Stethoscope, HelpCircle } from "lucide-react";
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
  const emergency = result.urgency.level === "emergency";

  return (
    <div className="space-y-3">
      {emergency ? (
        // One clear red box: what was noticed (red-flag messages) and what to do.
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
      ) : (
        <>
          {result.red_flags.map((flag) => (
            <div
              key={flag.id}
              role="alert"
              className={`flex items-start gap-3 rounded-2xl border p-4 ${URGENCY_STYLE[flag.level]}`}
            >
              <AlertTriangle className="mt-0.5 shrink-0" size={20} />
              <p className="leading-7">{flag.message}</p>
            </div>
          ))}
          <div className={`flex items-start gap-3 rounded-2xl border p-4 ${URGENCY_STYLE[result.urgency.level]}`}>
            <Stethoscope className="mt-0.5 shrink-0" size={20} />
            <div>
              <h2 className="font-bold">
                {t("whatToDoNow")}: {result.urgency.label}
              </h2>
              <p className="mt-1 leading-7">{result.urgency.text}</p>
            </div>
          </div>
        </>
      )}

      {result.low_confidence_message && (
        <div className="flex items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-gray-800">
          <HelpCircle className="mt-0.5 shrink-0 text-gray-500" size={20} />
          <div>
            <h2 className="font-bold">{t("lowConfidenceTitle")}</h2>
            <p className="mt-1 leading-7">{result.low_confidence_message}</p>
          </div>
        </div>
      )}
    </div>
  );
}
