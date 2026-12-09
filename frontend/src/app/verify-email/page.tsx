"use client";

// Two jobs: "check your email" after sign up (?email=..), and opening the signed link from that
// email (?verify=<backend link>). Also lets the user ask for a new email.
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Mail } from "lucide-react";
import AuthLayout, { Field, Notice, commonErrorKey } from "@/components/AuthLayout";
import { api } from "@/lib/api";

const API = process.env.NEXT_PUBLIC_API_URL as string;

type Status = "waiting" | "verifying" | "success" | "error";

/**
 * Only ever call our own API's verify endpoint, exactly: same server, and the path must be
 * /api/email/verify/<number>/<hash>, so a crafted link (e.g. with "../") cannot point anywhere else.
 * LINKED: the verify route in backend routes/api.php
 */
function isOurVerifyLink(link: string): boolean {
  try {
    const url = new URL(link);
    return url.origin === new URL(API).origin && /^\/api\/email\/verify\/\d+\/[0-9a-f]+$/.test(url.pathname);
  } catch {
    return false; // not a valid address at all
  }
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyEmailContent />
    </Suspense>
  );
}

function VerifyEmailContent() {
  const { t } = useTranslation();
  const params = useSearchParams();
  const email = params.get("email") ?? "";
  // Signed link from the email: <API>/api/email/verify/{id}/{hash}?expires=..&signature=..
  const verifyUrl = params.get("verify");
  const badLink = !!verifyUrl && !isOurVerifyLink(verifyUrl);

  const [status, setStatus] = useState<Status>(badLink ? "error" : verifyUrl ? "verifying" : "waiting");
  const [problem, setProblem] = useState(badLink ? "verifyLinkInvalid" : ""); // translation key
  const [resendTo, setResendTo] = useState(email);
  const [resendNote, setResendNote] = useState("");
  const ran = useRef(false); // the link is used once, even if React runs the effect twice in development

  useEffect(() => {
    if (!verifyUrl || badLink || ran.current) return;
    ran.current = true;
    fetch(verifyUrl, { headers: { Accept: "application/json" } })
      .then((res) => {
        if (res.ok) return setStatus("success");
        setStatus("error");
        setProblem(res.status === 403 ? "verifyLinkExpired" : "verifyLinkInvalid");
      })
      .catch(() => {
        setStatus("error");
        setProblem("networkError");
      });
  }, [verifyUrl, badLink]);

  const resend = async () => {
    if (!resendTo) return;
    setResendNote("pleaseWait");
    try {
      await api("/api/email/resend", { method: "POST", body: { email: resendTo } }); // LINKED: AuthController@resendVerification
      setResendNote("verifyEmailResent");
    } catch (err) {
      setResendNote(commonErrorKey(err));
    }
  };

  if (status === "verifying") return <AuthLayout title={t("verifying")}>{null}</AuthLayout>;

  if (status === "success") {
    return (
      <AuthLayout title={t("emailVerified")}>
        <Notice kind="success">{t("emailVerifiedText")}</Notice>
        <Link
          href="/login"
          className="mt-6 block rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 py-2.5 text-center font-semibold text-white"
        >
          {t("signIn")}
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title={status === "error" ? t("verifyFailed") : t("verifyYourEmail")}>
      <div className="space-y-4">
        {status === "error" ? (
          <Notice kind="error">{t(problem)}</Notice>
        ) : (
          <p className="leading-7 text-gray-600">
            {t("verifySent")}
            {email && <span className="block font-medium text-gray-900" dir="ltr">{email}</span>}
            {t("verifySentAfter")}
          </p>
        )}

        <p className="text-sm text-gray-500">{t("noEmailReceived")}</p>
        {!email && (
          <Field
            label={t("emailLabel")}
            icon={Mail}
            type="email"
            placeholder="you@example.com"
            value={resendTo}
            onChange={(e) => setResendTo(e.target.value)}
          />
        )}
        <button onClick={resend} className="text-sm font-medium text-blue-600 hover:underline">
          {t("resendEmail")}
        </button>
        {resendNote && <p className="text-sm text-gray-500">{t(resendNote)}</p>}

        <Link
          href="/login"
          className="block rounded-xl border border-blue-600 py-2.5 text-center font-medium text-blue-600 hover:bg-blue-50"
        >
          {t("backToSignIn")}
        </Link>
      </div>
    </AuthLayout>
  );
}
