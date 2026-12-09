"use client";

// Privacy policy, in plain words (EN/AR). Open to everyone, no sign-in needed.
// LINKED: every sentence must stay true to the backend: what is stored (User, Check), account
// deletion (AuthController@deleteAccount) and browser storage (src/lib/auth.ts, i18n language).
// If one of those changes, update the texts privacy1..8 in i18n/en.json and ar.json and the date.
import { useTranslation } from "react-i18next";
import AppHeader from "@/components/AppHeader";

const SECTIONS = [1, 2, 3, 4, 5, 6, 7, 8];

export default function PrivacyPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-[#f7fbff] pb-16">
      <AppHeader subtitle={t("privacyPolicy")} />

      <main className="mx-auto max-w-3xl px-4 pt-8">
        <h1 className="text-2xl font-bold text-gray-900">{t("privacyPolicy")}</h1>
        <p className="mt-1 text-xs text-gray-500">{t("privacyUpdated")}</p>
        <p className="mt-4 leading-7 text-gray-700">{t("privacyIntro")}</p>

        <div className="mt-6 space-y-4">
          {SECTIONS.map((n) => (
            <section key={n} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-gray-900">{t(`privacy${n}Title`)}</h2>
              <p className="mt-1 text-sm leading-7 text-gray-700">{t(`privacy${n}Text`)}</p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
