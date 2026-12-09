"use client";

// Shared top bar for the app pages: back button, logo, page name and EN/AR switch.
import { ArrowLeft, ArrowRight, Stethoscope } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import type { Lang } from "@/lib/types";

export function useLang(): Lang {
  const { i18n } = useTranslation();
  return i18n.language?.toLowerCase().startsWith("ar") ? "ar" : "en";
}

export default function AppHeader({
  subtitle,
  backTo = "/",
  onLanguageChange,
}: {
  subtitle: string;
  backTo?: string;
  /** Called after the language changed (e.g. the result page re-runs the check in it). */
  onLanguageChange?: (lang: Lang) => void;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  const lang = useLang();
  const Back = lang === "ar" ? ArrowRight : ArrowLeft; // points "back" in both reading directions

  return (
    <header className="w-full border-b border-gray-100 bg-white shadow-sm print:hidden">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            onClick={() => router.push(backTo)}
            className="flex items-center gap-1.5 text-sm font-medium text-gray-500 transition hover:text-gray-800"
          >
            <Back size={16} />
            <span>{t("back")}</span>
          </button>
          <div className="h-6 w-px bg-gray-200" />
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-blue-500 shadow-md shadow-blue-100">
              <Stethoscope size={20} className="text-white" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-[15px] font-semibold text-gray-900">
                {t("appName")}
              </span>
              <span className="text-xs text-gray-400">{subtitle}</span>
            </div>
          </div>
        </div>

        <LanguageSwitch onChange={onLanguageChange} />
      </div>
    </header>
  );
}

/** EN / ع buttons. Used by every page header (the landing page and account pages too). */
export function LanguageSwitch({ onChange }: { onChange?: (lang: Lang) => void }) {
  const { i18n } = useTranslation();
  const lang = useLang();

  const switchTo = async (next: Lang) => {
    if (next === lang) return;
    await i18n.changeLanguage(next); // also saved in localStorage by the language detector
    onChange?.(next);
  };

  return (
    <div className="flex items-center gap-1 rounded-xl bg-gray-50 p-1">
      {(["en", "ar"] as const).map((code) => (
        <button
          key={code}
          onClick={() => switchTo(code)}
          aria-pressed={lang === code}
          aria-label={code === "en" ? "English" : "العربية"}
          className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition-all ${
            lang === code ? "bg-blue-500 text-white shadow-sm" : "text-gray-400 hover:text-gray-600"
          }`}
        >
          {code === "en" ? "EN" : "ع"}
        </button>
      ))}
    </div>
  );
}
