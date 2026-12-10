"use client";

// Landing page: what AI Doctor does, how it works, and what it is not. Every claim here is
// something the app really does (no accuracy or speed numbers it cannot back up).
import Link from "next/link";
import Image from "next/image";
import { useTranslation } from "react-i18next";
import { BellRing, Languages, ListChecks, MessageSquareText, ShieldCheck, Sparkles } from "lucide-react";
import { LanguageSwitch } from "@/components/AppHeader";
import { getToken } from "@/lib/auth";
import NotDiagnosisNote from "@/components/NotDiagnosisNote";

export default function LandingPage() {
  const { t } = useTranslation();
  const loggedIn = Boolean(getToken()); // the page renders in the browser only (see providers.tsx)

  const steps = [
    { icon: MessageSquareText, title: "step1Title", text: "step1Text" },
    { icon: Sparkles, title: "step2Title", text: "step2Text" },
    { icon: ListChecks, title: "step3Title", text: "step3Text" },
  ];
  const features = [
    { icon: BellRing, title: "featureNextStepTitle", text: "featureNextStepText", color: "from-red-500 to-orange-400" },
    { icon: ListChecks, title: "featureWhyTitle", text: "featureWhyText", color: "from-blue-500 to-cyan-500" },
    { icon: ShieldCheck, title: "featurePrivateTitle", text: "featurePrivateText", color: "from-green-500 to-emerald-500" },
  ];

  return (
    <div className="bg-gray-50">
      {/* NAVBAR */}
      <nav className="sticky top-0 z-50 border-b border-gray-100 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <Image src="/images/logo.jpeg" alt="" width={40} height={40} className="rounded-xl object-cover" />
            <div className="leading-tight">
              <p className="text-lg font-bold text-slate-900">{t("appName")}</p>
              <p className="text-xs text-slate-400">{t("tagline")}</p>
            </div>
          </Link>

          <div className="flex flex-wrap items-center gap-3 sm:gap-6">
            <a href="#how-it-works" className="hidden text-sm font-medium text-slate-700 hover:text-blue-600 md:inline">
              {t("howItWorks")}
            </a>
            <a href="#safety" className="hidden text-sm font-medium text-slate-700 hover:text-blue-600 md:inline">
              {t("safetyTitle")}
            </a>
            {loggedIn ? (
              <>
                <Link href="/history" className="text-sm font-medium text-slate-700 hover:text-blue-600">
                  {t("historyTitle")}
                </Link>
                <Link href="/profile" className="text-sm font-medium text-slate-700 hover:text-blue-600">
                  {t("profile")}
                </Link>
              </>
            ) : (
              <>
                <Link href="/login" className="text-sm font-medium text-slate-700 hover:text-blue-600">
                  {t("signIn")}
                </Link>
                <Link
                  href="/register"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-md hover:bg-blue-700"
                >
                  {t("signUp")}
                </Link>
              </>
            )}
            <LanguageSwitch />
          </div>
        </div>
      </nav>

      {/* HERO */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 md:py-20">
        <div>
          <h1 className="text-4xl font-bold leading-tight text-slate-900 sm:text-5xl lg:text-6xl">
            {t("heroTitle")} <span className="text-blue-600">{t("heroTitleHighlight")}</span>
          </h1>
          <p className="mt-5 max-w-xl text-base text-gray-600 md:text-lg">{t("heroDescription")}</p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/symptoms"
              className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-6 py-3 font-semibold text-white shadow-lg transition hover:shadow-blue-300"
            >
              {t("startAnalysis")}
            </Link>
            <a
              href="#how-it-works"
              className="rounded-xl border border-gray-300 bg-white px-6 py-3 font-semibold text-gray-700 hover:bg-gray-100"
            >
              {t("howItWorks")}
            </a>
          </div>

          {/* The disclaimer in one calm line, where people look; the full text stays in #safety below.
              LINKED: components/NotDiagnosisNote.tsx */}
          <NotDiagnosisNote className="mt-6 max-w-xl" />

          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-gray-500">
            <span className="flex items-center gap-1.5">
              <Languages size={16} /> {t("badgeLanguages")}
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={16} /> {t("badgeNoMedicine")}
            </span>
          </div>
        </div>

        <div className="relative h-72 overflow-hidden rounded-3xl shadow-lg sm:h-96 md:h-[520px]">
          <Image src="/images/hero.jpg" alt="" fill className="object-cover" priority />
          <div className="absolute start-4 top-4 rounded-xl bg-white/95 px-4 py-2 shadow">
            <p className="text-xs text-gray-500">{t("heroCard1Label")}</p>
            <p className="text-sm font-bold text-gray-800">{t("heroCard1Value")}</p>
          </div>
          <div className="absolute bottom-4 end-4 rounded-xl bg-white/95 px-4 py-2 shadow">
            <p className="text-xs text-gray-500">{t("heroCard2Label")}</p>
            <p className="text-sm font-bold text-gray-800">{t("heroCard2Value")}</p>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="scroll-mt-20 bg-white py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <h2 className="text-center text-3xl font-bold text-slate-900">{t("howItWorks")}</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="rounded-2xl border border-blue-100 bg-blue-50/40 p-6">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-full bg-blue-600 font-bold text-white">
                    {i + 1}
                  </span>
                  <Icon className="text-blue-600" size={22} />
                </div>
                <h3 className="mt-4 text-lg font-bold">{t(title)}</h3>
                <p className="mt-1 text-sm text-gray-600">{t(text)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FEATURES */}
      <section className="bg-gradient-to-b from-gray-50 to-blue-50 py-14">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 md:grid-cols-3">
          {features.map(({ icon: Icon, title, text, color }) => (
            <div key={title} className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm">
              <div className={`mb-4 flex size-10 items-center justify-center rounded-xl bg-gradient-to-br ${color}`}>
                <Icon color="white" size={20} />
              </div>
              <h3 className="mb-1 text-lg font-bold">{t(title)}</h3>
              <p className="text-sm text-gray-600">{t(text)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SAFETY / MEDICAL DISCLAIMER */}
      <section id="safety" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-amber-400 bg-amber-100 px-6 py-5 text-amber-900 shadow-md">
          <h2 className="text-lg font-bold">{t("medicalDisclaimer")}</h2>
          <p className="mt-1 leading-7">{t("disclaimerText")}</p>
          <p className="mt-2 font-semibold leading-7">{t("emergencyNote")}</p>
        </div>
      </section>

      <footer className="border-t border-gray-200 py-6 text-center text-sm text-gray-500">
        <Link href="/privacy" className="hover:text-blue-600 hover:underline">
          {t("privacyPolicy")}
        </Link>
      </footer>
    </div>
  );
}
