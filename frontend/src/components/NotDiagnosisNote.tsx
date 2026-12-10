"use client";

// One calm line near the top: "this is not a diagnosis", with "Read more".
// Why here and not only at the bottom: people skip text at the end of a page (research report,
// reports/Symptom checker competitor features.md). Grey, not red or yellow: colour is kept for real urgency.
// LINKED: used on the result page (fullText = the check's own disclaimer) and the home page (link to #safety).
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Info } from "lucide-react";

export default function NotDiagnosisNote({ fullText, className = "" }: { fullText?: string; className?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <div className={`flex items-start gap-2 rounded-xl bg-slate-100 px-4 py-3 text-sm leading-6 text-slate-700 ${className}`}>
      <Info size={18} className="mt-0.5 shrink-0 text-slate-500" aria-hidden />
      <div>
        <p>
          {t("notDiagnosisLine")}{" "}
          {fullText ? (
            <button
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              className="font-medium text-blue-700 hover:underline print:hidden"
            >
              {open ? t("readLess") : t("readMore")}
            </button>
          ) : (
            <a href="#safety" className="font-medium text-blue-700 hover:underline">
              {t("readMore")}
            </a>
          )}
        </p>
        {/* The full text is always in the printed summary. */}
        {fullText && <p className={`mt-2 ${open ? "" : "hidden print:block"}`}>{fullText}</p>}
      </div>
    </div>
  );
}
