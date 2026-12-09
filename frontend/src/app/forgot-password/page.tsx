"use client";

// Ask for a password reset link. The answer is the same whether or not the email has an account,
// so nobody can use this page to find out who is registered.
import { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Mail } from "lucide-react";
import AuthLayout, { Field, Notice, SubmitButton, commonErrorKey } from "@/components/AuthLayout";
import { api } from "@/lib/api";

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/forgot-password", { method: "POST", body: { email } }); // LINKED: AuthController@forgotPassword
      setSent(true);
    } catch (err) {
      setError((err as { status?: number }).status === 422 ? "emailInvalid" : commonErrorKey(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t("forgotTitle")} subtitle={sent ? undefined : t("forgotSubtitle")}>
      {sent ? (
        <Notice kind="success">{t("resetLinkSent")}</Notice>
      ) : (
        <form className="space-y-4" onSubmit={submit} noValidate>
          <Field
            label={t("emailLabel")}
            icon={Mail}
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {error && <Notice kind="error">{t(error)}</Notice>}
          <SubmitButton busy={busy}>{busy ? t("pleaseWait") : t("sendResetLink")}</SubmitButton>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="font-medium text-blue-600 hover:underline">
          {t("backToSignIn")}
        </Link>
      </p>
    </AuthLayout>
  );
}
