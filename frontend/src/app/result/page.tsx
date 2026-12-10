"use client";

// Result of one saved check (/result?id=..). Top: only an emergency/urgent box (if any) and the
// few/many-symptoms note; then the follow-up question, the disclaimer in one calm line, and the
// possible conditions (each with its own "what to do now" in its details).
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Printer } from "lucide-react";
import AppHeader, { useLang } from "@/components/AppHeader";
import { api, ApiError, LoginNeeded } from "@/lib/api";
import { idsFromParam, idsToParam } from "@/lib/symptoms";
import type { Check, Lang } from "@/lib/types";
import ConditionCard from "./ConditionCard";
import FollowUp from "./FollowUp";
import UrgencyBanner from "./UrgencyBanner";
import SymptomCountNote from "@/components/SymptomCountNote";
import NotDiagnosisNote from "@/components/NotDiagnosisNote";

export default function ResultPage() {
  return (
    <Suspense>
      <ResultView />
    </Suspense>
  );
}

const resultUrl = (id: number, asked: string[]) =>
  `/result?id=${id}${asked.length ? `&asked=${encodeURIComponent(idsToParam(asked))}` : ""}`;

function ResultView() {
  const router = useRouter();
  const { t } = useTranslation();
  const lang = useLang();
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  // Follow-up symptoms already answered "no" / "not sure" (kept in the address, so a refresh keeps them).
  const askedParam = params.get("asked") ?? "";
  const asked = useMemo(() => idsFromParam(askedParam), [askedParam]);

  // The loaded check is remembered together with its id, so an old result is never shown for a new id.
  const [loaded, setLoaded] = useState<{ id: string; check: Check | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionFailed, setActionFailed] = useState(false);

  useEffect(() => {
    // LINKED: backend GET /api/checks/{id} (CheckController@show, CheckResource)
    api<{ data: Check }>(`/api/checks/${encodeURIComponent(id)}`)
      .then(({ data }) => setLoaded({ id, check: data }))
      .catch((error: ApiError | LoginNeeded) => {
        if (error instanceof LoginNeeded) return router.replace("/login");
        setLoaded({ id, check: null }); // not found, or not this user's
      });
  }, [id, router]);

  const check = loaded?.id === id ? loaded.check : undefined;

  /**
   * Run the check again (with one more symptom, or in the other language). The new check replaces
   * the old one, so the history keeps one entry per check instead of every step.
   */
  const replaceCheck = async (symptoms: string[], newLang: Lang, nextAsked: string[]) => {
    if (!check) return;
    setBusy(true);
    setActionFailed(false);
    try {
      const { data } = await api<{ data: Check }>("/api/checks", {
        method: "POST",
        body: { symptoms, lang: newLang },
      });
      await api(`/api/checks/${check.id}`, { method: "DELETE" }).catch(() => {});
      router.replace(resultUrl(data.id, nextAsked));
    } catch (error) {
      if (error instanceof LoginNeeded) return router.replace("/login");
      setActionFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const onLanguageChange = (next: Lang) => {
    if (check && check.lang !== next) replaceCheck(check.symptoms, next, asked);
  };

  return (
    <div className="min-h-screen bg-[#f7fbff] pb-16">
      <AppHeader subtitle={t("analysisResults")} onLanguageChange={onLanguageChange} />

      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-8">
        {check === undefined && <p className="text-center text-gray-400">{t("loading")}</p>}

        {check === null && (
          <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
            <p className="text-gray-700">{t("checkNotFound")}</p>
            <button
              onClick={() => router.push("/symptoms")}
              className="mt-4 rounded-xl bg-blue-500 px-5 py-2.5 font-medium text-white hover:bg-blue-600"
            >
              {t("startNewAnalysis")}
            </button>
          </div>
        )}

        {check && (
          <>
            {/* Header: when, and which symptoms. When printed, it says what the page is for. */}
            <section>
              <p className="hidden text-sm text-gray-500 print:block">{t("printIntro")}</p>
              <h1 className="text-2xl font-bold text-gray-900">{t("yourResult")}</h1>
              <p className="mt-1 text-sm text-gray-500">
                {new Date(check.created_at).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {check.result.valid_symptoms.map((name) => (
                  <span key={name} className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-700">
                    {name}
                  </span>
                ))}
              </div>
              {check.result.invalid_symptoms.length > 0 && (
                <p className="mt-2 text-sm text-gray-500">
                  {t("notUnderstood")} {check.result.invalid_symptoms.join(lang === "ar" ? "، " : ", ")}
                </p>
              )}
            </section>

            {check.lang !== lang && (
              <div className="flex flex-wrap print:hidden items-center justify-between gap-2 rounded-2xl border border-gray-200 bg-white p-3 text-sm">
                <span className="text-gray-600">{t("resultInOtherLanguage")}</span>
                <button
                  onClick={() => replaceCheck(check.symptoms, lang, asked)}
                  disabled={busy}
                  className="rounded-lg bg-blue-500 px-3 py-1.5 font-medium text-white hover:bg-blue-600 disabled:opacity-50"
                >
                  {t("showInThisLanguage")}
                </button>
              </div>
            )}

            {busy && <p className="text-center text-sm print:hidden text-blue-600">{t("updating")}</p>}
            {actionFailed && (
              <p role="alert" className="text-center text-sm text-red-600">
                {t("somethingWentWrong")}
              </p>
            )}

            {/* Only for an emergency or an urgent result; calm results keep the top clean. */}
            <UrgencyBanner result={check.result} />
            {/* LINKED: components/SymptomCountNote.tsx */}
            <SymptomCountNote count={check.result.valid_symptoms.length} className="print:hidden" />

            {check.result.urgency.level !== "emergency" && (
              // the follow-up question is part of the screen only, not the printed summary
              <FollowUp
                check={check}
                asked={asked}
                busy={busy}
                onYes={(symptomId) => replaceCheck([...check.symptoms, symptomId], check.lang, asked)}
                onNo={(symptomId) => router.replace(resultUrl(check.id, [...asked, symptomId]))}
              />
            )}

            {/* The disclaimer in one calm line, just before the conditions (it used to be at the very end).
                LINKED: components/NotDiagnosisNote.tsx */}
            <NotDiagnosisNote fullText={check.result.disclaimer} />

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-gray-900">{t("possibleConditions")}</h2>
              <p className="text-sm text-gray-500">{t("percentExplained")}</p>
              {check.result.predictions.map((p, i) => (
                <ConditionCard
                  key={p.id}
                  prediction={p}
                  rank={i + 1}
                  level={i === 0 ? check.result.confidence_level : undefined}
                />
              ))}
            </section>

            <div className="flex flex-wrap gap-3 print:hidden">
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-5 py-2.5 font-medium text-gray-700 hover:bg-gray-50"
              >
                <Printer size={18} />
                {t("printSummary")}
              </button>
              <button
                onClick={() => router.push("/symptoms")}
                className="rounded-xl bg-blue-500 px-5 py-2.5 font-medium text-white hover:bg-blue-600"
              >
                {t("startNewAnalysis")}
              </button>
              <button
                onClick={() => router.push(`/symptoms?symptoms=${encodeURIComponent(idsToParam(check.symptoms))}`)}
                className="rounded-xl border border-blue-200 bg-white px-5 py-2.5 font-medium text-blue-700 hover:bg-blue-50"
              >
                {t("editSymptoms")}
              </button>
              <button
                onClick={() => router.push("/history")}
                className="rounded-xl px-5 py-2.5 font-medium text-blue-700 hover:bg-blue-50"
              >
                {t("historyTitle")}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
