"use client";

// "Continue as guest": try the site with no email or password (for a quick look or a demo).
// Like sign-up, the user first confirms that AI Doctor is not a doctor.
// LINKED: backend AuthController@guest (POST /api/guest answers {token, user}; 24 hours, then removed).
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { UserRound } from "lucide-react";
import { Notice, commonErrorKey } from "@/components/AuthLayout";
import { api } from "@/lib/api";
import { setToken } from "@/lib/auth";

export default function GuestButton() {
  const router = useRouter();
  const { t } = useTranslation();
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const start = async () => {
    if (!understood) return setError("pleaseConfirm");
    setBusy(true);
    setError("");
    try {
      const { token } = await api<{ token?: string }>("/api/guest", { method: "POST" });
      if (!token) return setError("somethingWentWrong");
      setToken(token);
      router.push("/symptoms");
    } catch (err) {
      setError(commonErrorKey(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 space-y-3">
      <div className="flex items-center gap-3 text-xs text-gray-400">
        <span className="h-px flex-1 bg-gray-200" />
        {t("orDivider")}
        <span className="h-px flex-1 bg-gray-200" />
      </div>

      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={understood}
          onChange={(e) => {
            setUnderstood(e.target.checked);
            setError("");
          }}
          className="mt-1 accent-blue-600"
        />
        <span>{t("understandNotDoctor")}</span>
      </label>
      {error && <Notice kind="error">{t(error)}</Notice>}

      <button
        type="button"
        onClick={start}
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white py-3 font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
      >
        <UserRound size={18} />
        {busy ? t("pleaseWait") : t("continueAsGuest")}
      </button>
      <p className="text-center text-xs text-gray-500">{t("guestNote")}</p>
    </div>
  );
}
