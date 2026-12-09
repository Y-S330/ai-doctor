"use client";

// Choose a new password from the link in the reset email (?token=..&email=..).
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Lock } from "lucide-react";
import AuthLayout, { Field, Notice, SubmitButton, commonErrorKey } from "@/components/AuthLayout";
import { MIN_PASSWORD } from "../../../components/forms/RegisterForm";
import { api } from "@/lib/api";

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  );
}

function ResetPasswordForm() {
  const router = useRouter();
  const { t } = useTranslation();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const email = params.get("email") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  // After a successful reset, go to sign in after a short moment.
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => router.push("/login"), 2500);
    return () => clearTimeout(timer);
  }, [done, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) return setError("passwordTooShort");
    if (password !== confirm) return setError("passwordsDontMatch");
    setBusy(true);
    setError("");
    try {
      // LINKED: backend AuthController@resetPassword (422 = link wrong or expired)
      await api("/api/reset-password", {
        method: "POST",
        body: { token, email, password, password_confirmation: confirm },
      });
      setDone(true);
    } catch (err) {
      setError((err as { status?: number }).status === 422 ? "resetLinkInvalid" : commonErrorKey(err));
    } finally {
      setBusy(false);
    }
  };

  if (!token || !email) {
    return (
      <AuthLayout title={t("newPasswordTitle")}>
        <Notice kind="error">{t("resetLinkInvalid")}</Notice>
        <p className="mt-6 text-center text-sm">
          <Link href="/forgot-password" className="font-medium text-blue-600 hover:underline">
            {t("sendResetLink")}
          </Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={t("newPasswordTitle")} subtitle={email}>
      {done ? (
        <Notice kind="success">{t("passwordChanged")}</Notice>
      ) : (
        <form className="space-y-4" onSubmit={submit} noValidate>
          <Field
            label={t("newPassword")}
            icon={Lock}
            type="password"
            autoComplete="new-password"
            hint={t("passwordHint", { min: MIN_PASSWORD })}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Field
            label={t("confirmPassword")}
            icon={Lock}
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          {error && (
            <Notice kind="error">
              {t(error, { min: MIN_PASSWORD })}
              {error === "resetLinkInvalid" && (
                <>
                  {" "}
                  <Link href="/forgot-password" className="font-semibold underline">
                    {t("sendResetLink")}
                  </Link>
                </>
              )}
            </Notice>
          )}
          <SubmitButton busy={busy}>{busy ? t("pleaseWait") : t("savePassword")}</SubmitButton>
        </form>
      )}
    </AuthLayout>
  );
}
