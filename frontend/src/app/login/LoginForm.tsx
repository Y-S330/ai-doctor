"use client";

// Sign in. Wrong password, unverified email and too many tries each get their own clear message.
// Below the form: "Continue as guest" (no email needed).
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Lock, Mail } from "lucide-react";
import AuthLayout, { Field, Notice, SubmitButton, commonErrorKey } from "@/components/AuthLayout";
import GuestButton from "@/components/GuestButton";
import { api, LoginNeeded } from "@/lib/api";
import { setToken } from "@/lib/auth";

export default function Login() {
  const router = useRouter();
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(""); // a translation key, or "notVerified"

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return setError("fillEmailPassword");
    setBusy(true);
    setError("");
    try {
      // LINKED: backend AuthController@login (answers {token, user}; 401 wrong details, 403 email not verified)
      const { token } = await api<{ token?: string }>("/api/login", { method: "POST", body: { email, password } });
      if (!token) return setError("somethingWentWrong");
      setToken(token);
      router.push("/symptoms");
    } catch (err) {
      // api() reports a 401 as LoginNeeded; here it simply means the email or password is wrong.
      if (err instanceof LoginNeeded) setError("loginWrong");
      else if ((err as { status?: number }).status === 403) setError("notVerified");
      else setError(commonErrorKey(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title={t("welcomeBack")} subtitle={t("signInSubtitle")}>
      <form className="space-y-4" onSubmit={signIn} noValidate>
        <Field
          label={t("emailLabel")}
          icon={Mail}
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          label={t("passwordLabel")}
          icon={Lock}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <div className="text-end">
          <Link href="/forgot-password" className="text-sm font-medium text-blue-600 hover:underline">
            {t("forgotPasswordLink")}
          </Link>
        </div>

        {error === "notVerified" ? (
          <Notice kind="error">
            {t("loginNotVerified")}{" "}
            <Link href={`/verify-email?email=${encodeURIComponent(email)}`} className="font-semibold underline">
              {t("resendEmail")}
            </Link>
          </Notice>
        ) : (
          error && <Notice kind="error">{t(error)}</Notice>
        )}

        <SubmitButton busy={busy}>{busy ? t("pleaseWait") : t("signIn")}</SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-gray-600">
        {t("noAccount")}{" "}
        <Link href="/register" className="font-medium text-blue-600 hover:underline">
          {t("signUp")}
        </Link>
      </p>

      <GuestButton />
    </AuthLayout>
  );
}
