"use client";

// The user's past checks, newest first. Open one to see the full result, or delete one or all.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Trash2 } from "lucide-react";
import AppHeader, { useLang } from "@/components/AppHeader";
import { api, LoginNeeded } from "@/lib/api";
import type { CheckPage, CheckSummary } from "@/lib/types";
import { MATCH_WORDS } from "../result/ConditionCard";
import { URGENCY_STYLE } from "../result/UrgencyBanner";

const PAGE_SIZE = 20; // LINKED: paginate(20) in backend CheckController@index

export default function HistoryPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const lang = useLang();
  const [checks, setChecks] = useState<CheckSummary[] | null>(null); // null = still loading
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState(false);

  // LINKED: backend GET /api/checks?page=N (CheckController@index)
  // The page to ask for comes from how many rows are already shown, and rows already shown are
  // skipped, so deleting a row and then loading more never skips a check.
  const loadMore = () => {
    const loaded = checks ?? [];
    const number = Math.floor(loaded.length / PAGE_SIZE) + 1;
    return api<CheckPage>(`/api/checks?page=${number}`)
      .then(({ data, meta }) => {
        const shown = new Set(loaded.map((c) => c.id));
        setChecks([...loaded, ...data.filter((c) => !shown.has(c.id))]);
        setTotal(meta.total);
      })
      .catch((error) => {
        if (error instanceof LoginNeeded) return router.replace("/login");
        setFailed(true);
      });
  };

  useEffect(() => {
    loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const removeOne = async (id: number) => {
    if (!window.confirm(t("confirmDeleteCheck"))) return;
    try {
      await api(`/api/checks/${id}`, { method: "DELETE" });
      setChecks((old) => (old ?? []).filter((c) => c.id !== id));
      setTotal((n) => n - 1);
    } catch (error) {
      if (error instanceof LoginNeeded) return router.replace("/login");
      setFailed(true);
    }
  };

  const removeAll = async () => {
    if (!window.confirm(t("confirmDeleteAll"))) return;
    try {
      await api("/api/checks", { method: "DELETE" });
      setChecks([]);
      setTotal(0);
    } catch (error) {
      if (error instanceof LoginNeeded) return router.replace("/login");
      setFailed(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7fbff] pb-16">
      <AppHeader subtitle={t("historyTitle")} />

      <main className="mx-auto max-w-3xl space-y-4 px-4 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{t("historyTitle")}</h1>
            <p className="mt-1 text-sm text-gray-500">{t("historyPrivacy")}</p>
          </div>
          {total > 0 && (
            <button
              onClick={removeAll}
              className="rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              {t("deleteAll")}
            </button>
          )}
        </div>

        {failed && (
          <p role="alert" className="text-sm text-red-600">
            {t("somethingWentWrong")}
          </p>
        )}

        {checks === null && !failed && <p className="text-center text-gray-400">{t("loading")}</p>}

        {checks?.length === 0 && (
          <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
            <p className="text-gray-600">{t("noChecksYet")}</p>
            <Link
              href="/symptoms"
              className="mt-4 inline-block rounded-xl bg-blue-500 px-5 py-2.5 font-medium text-white hover:bg-blue-600"
            >
              {t("startAnalysis")}
            </Link>
          </div>
        )}

        <ul className="space-y-3">
          {checks?.map((c) => (
            <li key={c.id} className="flex items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
              <Link href={`/result?id=${c.id}`} className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  <span>
                    {new Date(c.created_at).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                  <span className={`rounded-full border px-2 py-0.5 font-semibold ${URGENCY_STYLE[c.urgency.level]}`}>
                    {c.urgency.label}
                  </span>
                </div>
                <p className="font-semibold text-gray-900">
                  {c.top_condition.name}{" "}
                  <span className="text-sm font-normal text-gray-500">
                    · {t(MATCH_WORDS[c.confidence_level])} ({c.top_condition.confidence}%)
                  </span>
                </p>
                <p className="truncate text-sm text-gray-600">{c.symptoms.join(c.lang === "ar" ? "، " : ", ")}</p>
              </Link>
              <button
                onClick={() => removeOne(c.id)}
                aria-label={t("deleteCheck")}
                title={t("deleteCheck")}
                className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 size={18} />
              </button>
            </li>
          ))}
        </ul>

        {checks && checks.length < total && (
          <button
            onClick={loadMore}
            className="w-full rounded-xl border border-blue-200 bg-white py-2.5 font-medium text-blue-700 hover:bg-blue-50"
          >
            {t("showMore")}
          </button>
        )}
      </main>
    </div>
  );
}
