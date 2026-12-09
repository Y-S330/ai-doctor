"use client";

// "Describe it in your own words": the backend finds the symptoms in the text and the user
// confirms them by tapping. Nothing is added without the user's tap.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Sparkles } from "lucide-react";
import { useLang } from "@/components/AppHeader";
import { api, LoginNeeded } from "@/lib/api";
import { getToken } from "@/lib/auth";
import type { MatchResult } from "@/lib/types";

export default function FreeTextBox({
  selected,
  onAdd,
}: {
  selected: string[];
  onAdd: (id: string) => void;
}) {
  const { t } = useTranslation();
  const lang = useLang();
  const router = useRouter();
  const [text, setText] = useState("");
  const [result, setResult] = useState<MatchResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const find = async () => {
    if (!getToken()) return router.push("/login"); // the search runs on the user's account
    setBusy(true);
    setFailed(false);
    try {
      // LINKED: backend POST /api/symptoms/match -> ml-api /match
      setResult(await api<MatchResult>("/api/symptoms/match", { method: "POST", body: { text, lang } }));
    } catch (error) {
      if (error instanceof LoginNeeded) return router.push("/login");
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-blue-100 bg-white p-4 shadow-sm">
      <label htmlFor="free-text" className="mb-2 block text-sm font-semibold text-gray-800">
        {t("describeOwnWords")}
      </label>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        {/* Two lines tall, so the example sentence fits on a phone. Enter searches; Shift+Enter is a new line.
            maxLength LINKED: backend MatchSymptomsRequest / ml-api TextIn allow 1000 characters. */}
        <textarea
          id="free-text"
          rows={2}
          value={text}
          maxLength={1000}
          enterKeyHint="search"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey) return;
            e.preventDefault();
            if (text.trim() && !busy) find();
          }}
          placeholder={t("describePlaceholder")}
          className="flex-1 resize-none rounded-xl border border-gray-200 px-4 py-2.5 text-sm leading-6 focus:outline-none focus:ring-4 focus:ring-blue-100"
        />
        <button
          onClick={find}
          disabled={!text.trim() || busy}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-500 px-5 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:bg-gray-300"
        >
          <Sparkles size={16} />
          {busy ? t("searching") : t("findSymptoms")}
        </button>
      </div>

      {failed && <p className="mt-3 text-sm text-red-600">{t("somethingWentWrong")}</p>}

      {result && (
        <div className="mt-3 space-y-2 text-sm">
          {result.matched.length > 0 ? (
            <>
              <p className="text-gray-600">{t("weFound")}</p>
              <div className="flex flex-wrap gap-2">
                {result.matched.map((m) => {
                  const added = selected.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      onClick={() => onAdd(m.id)}
                      disabled={added}
                      className={`rounded-full border px-3 py-1.5 font-medium transition ${
                        added
                          ? "border-green-200 bg-green-50 text-green-700"
                          : "border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100"
                      }`}
                    >
                      {added ? `✓ ${m.name}` : `+ ${m.name}`}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="text-gray-600">{result.message}</p>
          )}
          {result.unknown.length > 0 && (
            <p className="text-gray-500">
              {t("notUnderstood")} {result.unknown.join(lang === "ar" ? "، " : ", ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
