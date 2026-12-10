"use client";

// Symptom picker: every symptom the model knows, searchable in English and Arabic (including
// everyday words), filterable by body area, plus "describe it in your own words".
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Search, X } from "lucide-react";
import AppHeader, { useLang } from "@/components/AppHeader";
import { idsFromParam, idsToParam, loadSymptomList, searchSymptoms } from "@/lib/symptoms";
import type { SymptomList } from "@/lib/types";
import CategoryChips from "./CategoryChips";
import FreeTextBox from "./FreeTextBox";
import SymptomCountNote from "@/components/SymptomCountNote";

const MAX_SYMPTOMS = 50; // LINKED: backend StoreCheckRequest / ml-api SymptomsIn allow 50

export default function SymptomsPage() {
  return (
    <Suspense>
      <SymptomPicker />
    </Suspense>
  );
}

function SymptomPicker() {
  const router = useRouter();
  const { t } = useTranslation();
  const lang = useLang();

  // "Edit symptoms" on the result page comes back here with ?symptoms=id1|id2
  const startWith = useSearchParams().get("symptoms");
  const [selected, setSelected] = useState<string[]>(() => idsFromParam(startWith));
  const [list, setList] = useState<SymptomList | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    loadSymptomList()
      .then((data) => {
        setList(data);
        setLoadFailed(false);
      })
      .catch(() => setLoadFailed(true));
  }, [attempt]);

  const nameOf = useMemo(() => {
    const names = new Map(list?.symptoms.map((s) => [s.id, s[lang]]));
    return (id: string) => names.get(id) ?? id;
  }, [list, lang]);

  // A search looks through ALL body areas; otherwise show the chosen area. Sorted by the shown name.
  const shown = useMemo(() => {
    if (!list) return [];
    const pool = query.trim()
      ? searchSymptoms(list.symptoms, query)
      : list.symptoms.filter((s) => category === "all" || s.category === category);
    return [...pool].sort((a, b) => a[lang].localeCompare(b[lang], lang));
  }, [list, query, category, lang]);

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id)
        ? prev.filter((s) => s !== id)
        : prev.length < MAX_SYMPTOMS
          ? [...prev, id]
          : prev,
    );
  const add = (id: string) =>
    setSelected((prev) => (prev.includes(id) || prev.length >= MAX_SYMPTOMS ? prev : [...prev, id]));

  const analyze = () => router.push(`/analyzing?symptoms=${encodeURIComponent(idsToParam(selected))}`);

  return (
    <div className="min-h-screen bg-[#f8fbff] pb-28">
      <AppHeader subtitle={t("symptomChecker")} />

      <main className="mx-auto max-w-4xl px-4 pt-8">
        <h1 className="text-center text-2xl font-bold text-gray-900 md:text-3xl">{t("pickerTitle")}</h1>
        <p className="mt-2 text-center text-sm text-gray-500">{t("pickerSubtitle")}</p>

        <div className="mt-6">
          <FreeTextBox selected={selected} onAdd={add} />
        </div>

        {/* Selected symptoms (tap to remove) */}
        {selected.length > 0 && (
          <section className="mt-6">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-800">
                {t("yourSymptoms")} ({selected.length})
              </h2>
              <button onClick={() => setSelected([])} className="text-xs font-medium text-blue-600 hover:underline">
                {t("clearAll")}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {selected.map((id) => (
                <button
                  key={id}
                  onClick={() => toggle(id)}
                  aria-label={`${t("remove")} ${nameOf(id)}`}
                  className="flex items-center gap-1.5 rounded-full bg-blue-500 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-blue-600"
                >
                  {nameOf(id)}
                  <X size={14} className="opacity-80" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Browse: search + body areas + list */}
        <section className="mt-6">
          <div className="relative mb-3">
            <Search className="absolute start-4 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchSymptoms")}
              aria-label={t("searchSymptoms")}
              className="h-12 w-full rounded-2xl border border-gray-200 bg-white text-sm shadow-sm focus:outline-none focus:ring-4 focus:ring-blue-100 ps-11 pe-4"
            />
          </div>

          {list && !query.trim() && (
            <CategoryChips categories={list.categories} active={category} onChange={setCategory} />
          )}

          {loadFailed && (
            <div className="mt-6 rounded-2xl border border-red-100 bg-red-50 p-4 text-center text-sm text-red-700">
              {t("loadError")}{" "}
              <button onClick={() => setAttempt((n) => n + 1)} className="font-semibold underline">
                {t("retry")}
              </button>
            </div>
          )}
          {!list && !loadFailed && <p className="mt-6 text-center text-sm text-gray-400">{t("loading")}</p>}

          {list && (
            <>
              <p className="mt-4 mb-2 text-xs text-gray-500">
                {t("symptomsCount")} {shown.length}
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
                {shown.map((s) => {
                  const on = selected.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      onClick={() => toggle(s.id)}
                      aria-pressed={on}
                      className={`rounded-xl border px-3.5 py-2.5 text-start text-sm font-medium transition ${
                        on
                          ? "border-blue-500 bg-blue-50 text-blue-700"
                          : "border-gray-200 bg-white text-gray-800 hover:border-blue-300 hover:bg-blue-50"
                      }`}
                    >
                      {on ? "✓ " : ""}
                      {s[lang]}
                    </button>
                  );
                })}
              </div>
              {shown.length === 0 && (
                <p className="mt-6 text-center text-sm text-gray-400">{t("noMatchingSymptoms")}</p>
              )}
            </>
          )}
        </section>

        <p className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-[13px] leading-6 text-slate-700">
          <span className="font-bold text-blue-700">{t("note")}</span> {t("noteText")}
        </p>
        {/* LINKED: components/SymptomCountNote.tsx (why 1-2 and more than 10) */}
        <SymptomCountNote count={selected.length} className="mt-3" />
      </main>

      {/* Analyze button stays visible at the bottom */}
      <div className="fixed inset-x-0 bottom-0 border-t border-gray-100 bg-white/95 px-4 py-3 backdrop-blur">
        <button
          onClick={analyze}
          disabled={selected.length === 0}
          className="mx-auto block h-12 w-full max-w-4xl rounded-2xl bg-gradient-to-r from-blue-500 to-cyan-400 text-base font-semibold text-white transition hover:shadow-lg disabled:cursor-not-allowed disabled:from-gray-300 disabled:to-gray-300"
        >
          {t("analyzeSymptoms")} ({selected.length})
        </button>
      </div>
    </div>
  );
}
