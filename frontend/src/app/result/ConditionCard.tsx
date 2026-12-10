"use client";

// One possible condition: name, how well the symptoms match, why, and (opened) what to do.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronDown } from "lucide-react";
import type { ConfidenceLevel, Prediction } from "@/lib/types";
import { URGENCY_STYLE } from "./UrgencyBanner";

// Plain words for a confidence level: each card's "level", and the best guess on the history page.
// LINKED: band() in ml-api/symptom_model.py, "level" in describe() in ml-api/main.py
export const MATCH_WORDS: Record<ConfidenceLevel, string> = {
  high: "matchHigh",
  medium: "matchMedium",
  low: "matchLow",
};

export default function ConditionCard({
  prediction,
  rank,
  level,
}: {
  prediction: Prediction;
  rank: number;
  level?: ConfidenceLevel; // only given for the best guess
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(rank === 1);
  const p = prediction;

  return (
    <article className={`break-inside-avoid rounded-2xl border bg-white p-5 shadow-sm ${rank === 1 ? "border-blue-300" : "border-gray-200"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {level && (
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-blue-600">
              {t("bestMatch")}
              {/* checks saved before each card had its own level keep the word here */}
              {!p.level && <> · {t(MATCH_WORDS[level])}</>}
            </p>
          )}
          <h3 className={`font-bold text-gray-900 ${rank === 1 ? "text-xl" : "text-lg"}`}>
            {rank}. {p.disease}
          </h3>
        </div>
        <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${URGENCY_STYLE[p.urgency]}`}>
          {p.severity}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100"
          role="meter"
          aria-valuenow={p.confidence}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t("matchStrength")}
        >
          <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-cyan-400" style={{ width: `${p.confidence}%` }} />
        </div>
        {/* Plain words, not an exact-looking number (the research report, 11 Dec 2026). */}
        <span className="text-end text-sm font-semibold text-gray-700">
          {p.level ? t(MATCH_WORDS[p.level]) : `${p.confidence}%`}
        </span>
      </div>

      {p.why.length > 0 && (
        <p className="mt-3 text-sm text-gray-600">
          <span className="font-semibold text-gray-800">{t("whyLabel")}</span> {p.why.join(" · ")}
        </p>
      )}

      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="mt-3 flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline print:hidden"
      >
        {open ? t("hideDetails") : t("showDetails")}
        <ChevronDown size={16} className={`transition ${open ? "rotate-180" : ""}`} />
      </button>

      {/* Closed details stay in the page but hidden, so the printed summary always includes them. */}
      <div
        className={`mt-3 space-y-4 border-t border-gray-100 pt-4 text-sm leading-7 text-gray-700 ${open ? "" : "hidden print:block"}`}
      >
        {/* What to do now for this condition (moved here from the top of the page). LINKED: urgency_text in ml-api/main.py */}
        <p className={`rounded-xl border px-3 py-2 ${URGENCY_STYLE[p.urgency]}`}>
          <span className="font-semibold">
            {t("whatToDoNow")}: {p.severity}
          </span>
          {p.urgency_text && <> · {p.urgency_text}</>}
        </p>
        <p>{p.description}</p>
        <Section title={t("whatYouCanDo")} items={p.precautions} />
        <Section title={t("seeDoctorIf")} items={p.see_doctor_if} />
        <p>
          <span className="font-semibold text-gray-900">{t("whoToSee")}:</span> {p.doctor}
        </p>
      </div>
    </article>
  );
}

function Section({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h4 className="font-semibold text-gray-900">{title}</h4>
      <ul className="mt-1 list-disc space-y-1 ps-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
