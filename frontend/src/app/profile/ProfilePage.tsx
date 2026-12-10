"use client";

// The signed-in user's page: name and email (editable), their checks, sign out, delete account.
// A guest ("Continue as guest") sees a note instead of the email and editing, and ends the session without a password.
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Lock, Mail, User } from "lucide-react";
import AppHeader, { useLang } from "@/components/AppHeader";
import { Field, Notice, commonErrorKey } from "@/components/AuthLayout";
import { api, LoginNeeded } from "@/lib/api";
import { clearAuth } from "@/lib/auth";
import { EMAIL } from "../register/RegisterForm";

// How long a guest session lasts. LINKED: backend AuthController::GUEST_HOURS
const GUEST_HOURS = 24;

// LINKED: backend AuthController@me
interface Me {
  name: string;
  email: string;
  is_guest: boolean;
  created_at: string;
  analysesCompleted: number;
  daysActive: number;
}

export default function ProfilePage() {
  const router = useRouter();
  const { t } = useTranslation();
  const lang = useLang();
  const [me, setMe] = useState<Me | null>(null);
  const [draft, setDraft] = useState({ name: "", email: "", password: "" }); // the edit form
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<{ kind: "error" | "success"; key: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [deleteError, setDeleteError] = useState("");

  // Any request that finds the login gone sends the user to sign in.
  const onError = (err: unknown, otherwise: () => void) =>
    err instanceof LoginNeeded ? router.replace("/login") : otherwise();

  useEffect(() => {
    api<Me>("/api/user")
      .then(setMe)
      .catch((err) => onError(err, () => setMessage({ kind: "error", key: commonErrorKey(err) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startEdit = () => {
    if (!me) return;
    setDraft({ name: me.name, email: me.email, password: "" });
    setMessage(null);
    setEditing(true);
  };

  // A new email needs the current password (LINKED: backend AuthController@updateProfile).
  const emailChanged = me !== null && draft.email.trim().toLowerCase() !== me.email.toLowerCase();

  const save = async () => {
    if (!me) return;
    if (!draft.name.trim()) return setMessage({ kind: "error", key: "nameRequired" });
    if (!EMAIL.test(draft.email.trim())) return setMessage({ kind: "error", key: "emailInvalid" });
    if (emailChanged && !draft.password) return setMessage({ kind: "error", key: "currentPasswordNeeded" });
    try {
      // A new email must also be verified again; the backend sends the link.
      const { user } = await api<{ user: Pick<Me, "name" | "email"> }>("/api/profile", {
        method: "PUT",
        body: {
          name: draft.name.trim(),
          email: draft.email.trim(),
          ...(emailChanged ? { current_password: draft.password } : {}),
        },
      });
      setMe({ ...me, name: user.name, email: user.email }); // as saved (emails are kept in lower case)
      setEditing(false);
      setMessage({ kind: "success", key: emailChanged ? "verifyNewEmail" : "profileSaved" });
    } catch (err) {
      onError(err, () =>
        setMessage({ kind: "error", key: errorKey(err) }),
      );
    }
  };

  const errorKey = (err: unknown) => {
    const status = (err as { status?: number }).status;
    if (status === 403) return "wrongPassword";
    // The address was checked above, so a 422 here means another account already uses it.
    if (status === 422) return emailChanged && !draft.password ? "currentPasswordNeeded" : "emailTaken";
    return commonErrorKey(err);
  };

  const signOut = async () => {
    await api("/api/logout", { method: "POST" }).catch(() => {}); // the token is forgotten here either way
    clearAuth();
    router.replace("/");
  };

  const deleteAccount = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!password && !me?.is_guest) return; // a guest has no password (LINKED: AuthController@deleteAccount)
    try {
      await api("/api/user", { method: "DELETE", body: me?.is_guest ? {} : { password } }); // LINKED: AuthController@deleteAccount
      clearAuth();
      router.replace("/");
    } catch (err) {
      onError(err, () =>
        me?.is_guest
          ? setMessage({ kind: "error", key: commonErrorKey(err) })
          : setDeleteError((err as { status?: number }).status === 403 ? "wrongPassword" : commonErrorKey(err)),
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#f7fbff] pb-16">
      <AppHeader subtitle={t("profile")} />

      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-8">
        {!me && !message && <p className="text-center text-gray-400">{t("loading")}</p>}
        {message && <Notice kind={message.kind}>{t(message.key)}</Notice>}

        {me && (
          <>
            {/* Who, and since when */}
            <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex size-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 text-2xl font-bold text-white">
                {me.is_guest ? <User size={26} /> : me.name.trim().charAt(0).toUpperCase() || "?"}
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-xl font-bold text-gray-900">{me.is_guest ? t("guestName") : me.name}</h1>
                {!me.is_guest && (
                  <p className="truncate text-sm text-gray-500" dir="ltr">
                    {me.email}
                  </p>
                )}
                <p className="mt-1 text-xs text-gray-400">
                  {t("memberSince")}{" "}
                  {new Date(me.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", { dateStyle: "long" })}
                </p>
              </div>
              {!me.is_guest && (
                <button
                  onClick={signOut}
                  className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  {t("signOut")}
                </button>
              )}
            </section>

            {me.is_guest && (
              <Notice kind="success">
                {t("guestProfileNote", { hours: GUEST_HOURS })}{" "}
                <Link href="/register" className="font-semibold underline">
                  {t("signUp")}
                </Link>
              </Notice>
            )}

            {/* Their checks */}
            <section className="grid gap-4 sm:grid-cols-2">
              <Link
                href="/history"
                className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:border-blue-300"
              >
                <p className="text-3xl font-bold text-gray-900">{me.analysesCompleted}</p>
                <p className="text-sm text-gray-500">{t("savedChecks")}</p>
                <p className="mt-2 text-sm font-medium text-blue-600">{t("historyTitle")}</p>
              </Link>
              <Link
                href="/symptoms"
                className="flex flex-col justify-center rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 p-5 text-white shadow-sm hover:opacity-95"
              >
                <p className="text-lg font-bold">{t("startAnalysis")}</p>
                <p className="text-sm text-blue-50">{t("step1Text")}</p>
              </Link>
            </section>

            {/* Personal information (a guest has none to edit) */}
            {!me.is_guest && (
            <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-gray-900">{t("personalInfo")}</h2>
                {!editing && (
                  <button onClick={startEdit} className="text-sm font-medium text-blue-600 hover:underline">
                    {t("edit")}
                  </button>
                )}
              </div>
              {editing ? (
                <>
                  <Field
                    label={t("fullName")}
                    icon={User}
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  />
                  <Field
                    label={t("emailLabel")}
                    icon={Mail}
                    type="email"
                    hint={t("emailChangeHint")}
                    value={draft.email}
                    onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  />
                  {emailChanged && (
                    <Field
                      label={t("currentPassword")}
                      icon={Lock}
                      type="password"
                      autoComplete="current-password"
                      value={draft.password}
                      onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                    />
                  )}
                  <div className="flex gap-3">
                    <button onClick={save} className="rounded-xl bg-blue-600 px-5 py-2 font-medium text-white hover:bg-blue-700">
                      {t("save")}
                    </button>
                    <button
                      onClick={() => setEditing(false)}
                      className="rounded-xl border border-gray-300 px-5 py-2 font-medium text-gray-700 hover:bg-gray-50"
                    >
                      {t("cancel")}
                    </button>
                  </div>
                </>
              ) : (
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-gray-500">{t("fullName")}</dt>
                    <dd className="font-medium text-gray-900">{me.name}</dd>
                  </div>
                  <div>
                    <dt className="text-gray-500">{t("emailLabel")}</dt>
                    <dd className="font-medium text-gray-900" dir="ltr">
                      {me.email}
                    </dd>
                  </div>
                </dl>
              )}
            </section>
            )}

            {/* Delete account: asks for the password in the page, not in a browser pop-up */}
            <section className="space-y-3 rounded-2xl border border-red-200 bg-white p-6">
              <h2 className="text-lg font-bold text-red-700">{t(me.is_guest ? "endGuestSession" : "deleteAccount")}</h2>
              <p className="text-sm text-gray-600">{t(me.is_guest ? "endGuestText" : "deleteAccountText")}</p>
              {me.is_guest ? (
                <button
                  onClick={() => deleteAccount()}
                  className="rounded-xl bg-red-600 px-5 py-2 text-sm font-medium text-white hover:bg-red-700"
                >
                  {t("endGuestSession")}
                </button>
              ) : deleting ? (
                <form onSubmit={deleteAccount} className="space-y-3">
                  <Field
                    label={t("passwordLabel")}
                    icon={Lock}
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    error={deleteError ? t(deleteError) : undefined}
                  />
                  <div className="flex gap-3">
                    <button type="submit" className="rounded-xl bg-red-600 px-5 py-2 font-medium text-white hover:bg-red-700">
                      {t("deleteForever")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(false)}
                      className="rounded-xl border border-gray-300 px-5 py-2 font-medium text-gray-700 hover:bg-gray-50"
                    >
                      {t("cancel")}
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  onClick={() => setDeleting(true)}
                  className="rounded-xl border border-red-300 px-5 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  {t("deleteAccount")}
                </button>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
