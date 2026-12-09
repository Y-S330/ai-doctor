"use client";

// Sign up. Checks the form in the browser first (same rules as the backend), then creates the
// account and sends the user to "check your email".
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Lock, Mail, User } from "lucide-react";
import AuthLayout, { Field, Notice, SubmitButton, commonErrorKey } from "@/components/AuthLayout";
import { api } from "@/lib/api";

export const MIN_PASSWORD = 8; // LINKED: 'min:8' password rule in backend AuthController
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // a quick check; the backend checks properly

type Form = { name: string; email: string; password: string; confirm: string; understood: boolean };

/** Translation keys of the problems in the form, by field (empty = all good). */
function problems(f: Form): Partial<Record<keyof Form, string>> {
  const found: Partial<Record<keyof Form, string>> = {};
  if (!f.name.trim()) found.name = "nameRequired"; // any language, so Arabic names work too
  if (!EMAIL.test(f.email)) found.email = "emailInvalid";
  if (f.password.length < MIN_PASSWORD) found.password = "passwordTooShort";
  if (f.confirm !== f.password) found.confirm = "passwordsDontMatch";
  if (!f.understood) found.understood = "pleaseConfirm";
  return found;
}

export default function RegisterForm() {
  const router = useRouter();
  const { t } = useTranslation();
  const [form, setForm] = useState<Form>({ name: "", email: "", password: "", confirm: "", understood: false });
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (field: keyof Form, value: string | boolean) => setForm({ ...form, [field]: value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = problems(form);
    setErrors(found);
    setServerError("");
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      // LINKED: backend AuthController@register
      await api("/api/register", {
        method: "POST",
        body: {
          name: form.name.trim(),
          email: form.email,
          password: form.password,
          password_confirmation: form.confirm,
        },
      });
      // The account must be verified by email before the first sign in.
      router.push(`/verify-email?email=${encodeURIComponent(form.email)}`);
    } catch (err) {
      // 422 here almost always means the email is already registered (the rest is checked above).
      if ((err as { status?: number }).status === 422) setErrors({ email: "emailTaken" });
      else setServerError(commonErrorKey(err));
    } finally {
      setBusy(false);
    }
  };

  const error = (field: keyof Form) => (errors[field] ? t(errors[field], { min: MIN_PASSWORD }) : undefined);

  return (
    <AuthLayout title={t("createAccount")} subtitle={t("createAccountSubtitle")}>
      <form className="space-y-4" onSubmit={submit} noValidate>
        <Field
          label={t("fullName")}
          icon={User}
          autoComplete="name"
          value={form.name}
          onChange={(e) => set("name", e.target.value)}
          error={error("name")}
        />
        <Field
          label={t("emailLabel")}
          icon={Mail}
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={form.email}
          onChange={(e) => set("email", e.target.value)}
          error={error("email")}
        />
        <Field
          label={t("passwordLabel")}
          icon={Lock}
          type="password"
          autoComplete="new-password"
          hint={t("passwordHint", { min: MIN_PASSWORD })}
          value={form.password}
          onChange={(e) => set("password", e.target.value)}
          error={error("password")}
        />
        <Field
          label={t("confirmPassword")}
          icon={Lock}
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={(e) => set("confirm", e.target.value)}
          error={error("confirm")}
        />

        <label className="flex items-start gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={form.understood}
            onChange={(e) => set("understood", e.target.checked)}
            className="mt-1 accent-blue-600"
          />
          <span>{t("understandNotDoctor")}</span>
        </label>
        {errors.understood && <span className="block text-xs text-red-600">{t(errors.understood)}</span>}
        <Link href="/privacy" target="_blank" className="block text-xs text-blue-600 hover:underline">
          {t("readPrivacy")}
        </Link>

        {serverError && <Notice kind="error">{t(serverError)}</Notice>}

        <SubmitButton busy={busy}>{busy ? t("pleaseWait") : t("createAccount")}</SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-gray-600">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-medium text-blue-600 hover:underline">
          {t("signIn")}
        </Link>
      </p>
    </AuthLayout>
  );
}
