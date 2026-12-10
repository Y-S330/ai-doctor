"use client";

// Runs the symptom check (saved to the user's history) and then opens its result.
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useLang } from "@/components/AppHeader";
import { api, ApiError, LoginNeeded } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { idsFromParam, loadSymptomList } from "@/lib/symptoms";
import type { Check } from "@/lib/types";

// Guard so the same check is never saved twice: React's development double-mount, and the development
// server loading this page anew the first time, both run the effect again. Kept in sessionStorage (not a
// variable), so it survives the page being loaded again; a guard older than 30 seconds is ignored.
const RUN_GUARD = "analyzingRun";
function alreadyRunning(runKey: string): boolean {
  try {
    const run = JSON.parse(sessionStorage.getItem(RUN_GUARD) ?? "null") as { key: string; at: number } | null;
    return run !== null && run.key === runKey && Date.now() - run.at < 30_000;
  } catch {
    return false;
  }
}

export default function AnalyzingPage() {
  return (
    <Suspense>
      <Analyzing />
    </Suspense>
  );
}

function Analyzing() {
  const router = useRouter();
  const { t } = useTranslation();
  const lang = useLang();
  const param = useSearchParams().get("symptoms") ?? "";
  const symptoms = useMemo(() => idsFromParam(param), [param]);

  const [names, setNames] = useState<Record<string, string>>({});
  const [progress, setProgress] = useState(5);
  const [error, setError] = useState<string | null>(null);

  // Show the symptom names (the list is usually already loaded by the picker).
  useEffect(() => {
    loadSymptomList()
      .then((list) => setNames(Object.fromEntries(list.symptoms.map((s) => [s.id, s[lang]]))))
      .catch(() => {}); // names are only decoration here; ids are shown instead
  }, [lang]);

  useEffect(() => {
    if (symptoms.length === 0) {
      router.replace("/symptoms");
      return;
    }
    if (!getToken()) {
      router.replace("/login"); // checks are saved to the user's account
      return;
    }
    const timer = setInterval(() => setProgress((p) => (p < 90 ? p + 2 : p)), 60);
    const runKey = `${param}|${lang}`;
    if (alreadyRunning(runKey)) return () => clearInterval(timer); // already running (see RUN_GUARD)
    sessionStorage.setItem(RUN_GUARD, JSON.stringify({ key: runKey, at: Date.now() }));

    // LINKED: backend POST /api/checks (CheckController@store) -> ml-api /predict.
    // Symptom ids are sent whole; ml-api text_match.py never splits a known id (some contain commas).
    api<{ data: Check }>("/api/checks", { method: "POST", body: { symptoms, lang } })
      .then(({ data }) => {
        setProgress(100);
        router.replace(`/result?id=${data.id}`);
      })
      .catch((err: ApiError | LoginNeeded) => {
        if (err instanceof LoginNeeded) return router.replace("/login");
        // 422 = no symptom recognised: the backend's own message. Anything else: a general one.
        setError(err.status === 422 && err.message ? err.message : t("analysisFailed"));
      })
      .finally(() => {
        clearInterval(timer);
        sessionStorage.removeItem(RUN_GUARD);
      });
    return () => clearInterval(timer);
    // Runs once per symptom list and language on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [param, lang]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f7fbff] px-4 py-10"
    >
      <div
        className={`flex size-32 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-cyan-500 shadow-2xl ${
          error ? "" : "animate-pulse"
        }`}
      >
        <span className="text-5xl text-white" aria-hidden>
          🩺
        </span>
      </div>

      <h1 className="mt-8 text-center text-3xl font-bold text-slate-900 md:text-4xl">
        {error ? t("analysisFailedTitle") : t("analyzingTitle")}
      </h1>
      <p className="mt-3 text-center text-lg text-slate-500" role={error ? "alert" : undefined}>
        {error ?? t("analyzingSubtitle")}
      </p>

      <div className="mt-8 w-full max-w-2xl rounded-3xl border border-blue-100 bg-white p-6 shadow-xl">
        <div className="flex flex-wrap justify-center gap-2">
          {symptoms.map((id) => (
            <span key={id} className="rounded-full bg-blue-100 px-4 py-1.5 font-medium text-blue-700">
              {names[id] ?? id}
            </span>
          ))}
        </div>
      </div>

      {error ? (
        <div className="mt-8 flex gap-3">
          <button
            onClick={() => router.push(`/symptoms?symptoms=${encodeURIComponent(param)}`)}
            className="rounded-xl border border-blue-200 px-5 py-2.5 font-medium text-blue-700 hover:bg-blue-50"
          >
            {t("editSymptoms")}
          </button>
          <button
            onClick={() => window.location.reload()}
            className="rounded-xl bg-blue-500 px-5 py-2.5 font-medium text-white hover:bg-blue-600"
          >
            {t("retry")}
          </button>
        </div>
      ) : (
        <div
          className="mt-8 h-3 w-full max-w-2xl overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
