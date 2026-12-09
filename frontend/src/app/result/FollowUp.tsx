"use client";

// "Do you also have ...?" - one question at a time, chosen by the model to make the result clearer.
// Yes -> the check is run again with that symptom. No / Not sure -> the next question.
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { MessageCircleQuestion } from "lucide-react";
import { api } from "@/lib/api";
import { idsToParam } from "@/lib/symptoms";
import type { Check, NextQuestion } from "@/lib/types";

export default function FollowUp({
  check,
  asked,
  busy,
  onYes,
  onNo,
}: {
  check: Check;
  asked: string[];
  busy: boolean;
  onYes: (symptomId: string) => void;
  onNo: (symptomId: string) => void;
}) {
  const { t } = useTranslation();
  // The answer is remembered together with the question it belongs to, so a stale answer is never shown.
  const [answer, setAnswer] = useState<{ key: string; next: NextQuestion | null } | null>(null);
  const key = `${check.id}:${idsToParam(asked)}`;

  useEffect(() => {
    // LINKED: backend POST /api/checks/next-question -> ml-api /next-question
    api<NextQuestion>("/api/checks/next-question", {
      method: "POST",
      body: { symptoms: check.symptoms, asked, lang: check.lang },
    })
      .then((next) => setAnswer({ key, next }))
      .catch(() => setAnswer({ key, next: null })); // optional feature: just hide it on errors
    // key covers check.id and asked
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const current = answer?.key === key ? answer.next : undefined;
  if (current === undefined) return null; // still loading
  const symptom = current?.symptom;

  return (
    <section className="rounded-2xl border border-cyan-200 bg-cyan-50 p-5 print:hidden">
      <div className="flex items-start gap-3">
        <MessageCircleQuestion className="mt-0.5 shrink-0 text-cyan-700" />
        <div className="flex-1">
          <h2 className="font-bold text-cyan-900">{t("followUpTitle")}</h2>
          {symptom ? (
            <>
              <p className="mt-1 text-sm text-cyan-800">{t("followUpHint")}</p>
              <p className="mt-3 text-lg font-semibold text-gray-900">{current.question}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <AnswerButton onClick={() => onYes(symptom.id)} disabled={busy} primary>
                  {t("yes")}
                </AnswerButton>
                <AnswerButton onClick={() => onNo(symptom.id)} disabled={busy}>
                  {t("no")}
                </AnswerButton>
                <AnswerButton onClick={() => onNo(symptom.id)} disabled={busy}>
                  {t("notSure")}
                </AnswerButton>
              </div>
            </>
          ) : (
            <p className="mt-1 text-sm text-cyan-800">{t("noMoreQuestions")}</p>
          )}
        </div>
      </div>
    </section>
  );
}

function AnswerButton({
  children,
  onClick,
  disabled,
  primary = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled: boolean;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`min-w-20 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:opacity-50 ${
        primary ? "bg-cyan-600 text-white hover:bg-cyan-700" : "border border-cyan-300 bg-white text-cyan-800 hover:bg-cyan-100"
      }`}
    >
      {children}
    </button>
  );
}
