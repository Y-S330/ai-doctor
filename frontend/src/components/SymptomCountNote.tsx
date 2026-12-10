"use client";

// A gentle warning when very few or very many symptoms are chosen (shown on the symptoms page and the result).
// Why these numbers (ml-model/reports, model_info.json "test"): with 1 symptom the right condition is in the
// top 3 only about half the time, with 2 about 8 in 10, with 3 or more over 9 in 10; and in the training data
// one illness has at most 12 symptoms, 99% have 10 or fewer. So: 1-2 = "add more if you can",
// more than 10 = "maybe more than one problem, see a doctor".
// LINKED: used by src/app/symptoms/page.tsx and src/app/result/page.tsx
import { useTranslation } from "react-i18next";
import { Info } from "lucide-react";

export const FEW_SYMPTOMS = 2;
export const MANY_SYMPTOMS = 10;

export default function SymptomCountNote({ count, className = "" }: { count: number; className?: string }) {
  const { t } = useTranslation();
  const kind = count > 0 && count <= FEW_SYMPTOMS ? "few" : count > MANY_SYMPTOMS ? "many" : null;
  if (!kind) return null;

  return (
    <div
      role="note"
      className={`flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 ${className}`}
    >
      <Info size={18} className="mt-0.5 shrink-0" />
      <p>
        <span className="font-bold">{t(kind === "few" ? "fewSymptomsTitle" : "manySymptomsTitle")}</span>{" "}
        {t(kind === "few" ? "fewSymptomsText" : "manySymptomsText", { max: MANY_SYMPTOMS })}
      </p>
    </div>
  );
}
