"use client";

// Shared pieces of the account pages (sign in, sign up, verify email, forgot/reset password):
// the page frame with logo and EN/AR switch, a labelled input with an icon, and the submit button.
import { InputHTMLAttributes, ReactNode, useId, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, type LucideIcon } from "lucide-react";
import { LanguageSwitch } from "./AppHeader";

export default function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-blue-50 to-white">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <Image src="/images/logo.jpeg" alt="" width={44} height={44} className="rounded-xl object-cover" />
          <div className="leading-tight">
            <p className="text-lg font-bold text-slate-900">{t("appName")}</p>
            <p className="text-xs text-slate-400">{t("tagline")}</p>
          </div>
        </Link>
        <LanguageSwitch />
      </div>

      <main className="flex flex-1 items-start justify-center px-4 pb-12 pt-4 sm:items-center">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lg sm:p-8">
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          {subtitle && <div className="mt-1 text-sm text-gray-500">{subtitle}</div>}
          <div className="mt-6">{children}</div>
        </div>
      </main>
    </div>
  );
}

/** Label + input with an icon in front. Password inputs get a show/hide button. */
export function Field({
  label,
  icon: Icon,
  error,
  hint,
  type = "text",
  ...input
}: {
  label: string;
  icon: LucideIcon;
  error?: string;
  hint?: string;
} & InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  const id = useId(); // ties the label to the input, so screen readers read the label

  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">
        {label}
      </label>
      <span className="relative block">
        <Icon size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          {...input}
          id={id}
          type={isPassword && show ? "text" : type}
          aria-invalid={Boolean(error)}
          className={`w-full rounded-lg border bg-gray-50 py-2.5 ps-10 ${isPassword ? "pe-10" : "pe-3"} focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-200 ${
            error ? "border-red-400" : "border-gray-200"
          }`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-label={show ? t("hidePassword") : t("showPassword")}
            className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-blue-600"
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </span>
      {hint && !error && <span className="mt-1 block text-xs text-gray-400">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-red-600">{error}</span>}
    </div>
  );
}

export function SubmitButton({ busy, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 py-2.5 font-semibold text-white shadow transition hover:opacity-90 disabled:opacity-60"
    >
      {children}
    </button>
  );
}

/** A coloured message box under a form: red for errors, green for success. */
export function Notice({ kind, children }: { kind: "error" | "success"; children: ReactNode }) {
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={`rounded-lg px-3 py-2 text-sm ${kind === "error" ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}
    >
      {children}
    </p>
  );
}

/** Translation key for errors every account form shares (no connection, too many tries, other). */
export function commonErrorKey(error: unknown): string {
  const status = (error as { status?: number })?.status;
  if (status === 0) return "networkError";
  if (status === 429) return "tooManyTries"; // LINKED: throttle:auth in backend routes/api.php
  return "somethingWentWrong";
}
