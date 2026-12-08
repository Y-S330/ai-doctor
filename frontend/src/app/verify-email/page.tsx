"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { FaEnvelope } from "react-icons/fa";

const API = process.env.NEXT_PUBLIC_API_URL as string;

type Status = "waiting" | "verifying" | "success" | "error";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const email = searchParams.get("email");
  // Signed link from the email: <API>/api/email/verify/{id}/{hash}?expires=..&signature=..
  const verifyUrl = searchParams.get("verify");

  // Only ever call our own API's verify endpoint
  const badLink = !!verifyUrl && !verifyUrl.startsWith(`${API}/api/email/verify/`);

  const [status, setStatus] = useState<Status>(
    badLink ? "error" : verifyUrl ? "verifying" : "waiting",
  );
  const [message, setMessage] = useState(badLink ? "This verification link is not valid." : "");
  const [resendEmail, setResendEmail] = useState(email || "");
  const [resendNote, setResendNote] = useState("");
  const ran = useRef(false);

  useEffect(() => {
    if (!verifyUrl || badLink || ran.current) return;
    ran.current = true;

    fetch(verifyUrl, { headers: { Accept: "application/json" } })
      .then(async (res) => {
        if (res.ok) {
          setStatus("success");
        } else {
          setStatus("error");
          setMessage(
            res.status === 403
              ? "This link has expired or was changed. Request a new one below."
              : "This verification link is not valid.",
          );
        }
      })
      .catch(() => {
        setStatus("error");
        setMessage("Could not reach the server. Please try again.");
      });
  }, [verifyUrl, badLink]);

  const resend = async () => {
    if (!resendEmail) return;
    setResendNote("Sending...");
    try {
      const res = await fetch(`${API}/api/email/resend`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ email: resendEmail }),
      });
      setResendNote(
        res.status === 429
          ? "Too many requests. Please wait a minute."
          : "If that account still needs verification, a new email is on its way.",
      );
    } catch {
      setResendNote("Network error. Please try again.");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-white">
      <div className="bg-white shadow-lg rounded-2xl p-8 w-full max-w-md text-center">
        <div className="w-16 h-16 mx-auto mb-4 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 text-xl">
          <FaEnvelope />
        </div>

        {status === "verifying" && (
          <h2 className="text-2xl font-bold mb-2">Verifying your email...</h2>
        )}

        {status === "success" && (
          <>
            <h2 className="text-2xl font-bold text-green-600 mb-2">Email Verified ✅</h2>
            <p className="text-gray-500 mb-6">
              Your account has been successfully verified. You can sign in now.
            </p>
            <button
              onClick={() => router.push("/login")}
              className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white py-2 rounded-lg"
            >
              Sign In
            </button>
          </>
        )}

        {(status === "waiting" || status === "error") && (
          <>
            {status === "error" ? (
              <>
                <h2 className="text-2xl font-bold text-red-600 mb-2">Verification failed</h2>
                <p className="text-gray-500 mb-6">{message}</p>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-bold mb-2">Verify Your Email</h2>
                <p className="text-gray-500 mb-6">
                  We&apos;ve sent a confirmation email
                  {email && (
                    <>
                      {" "}to <br />
                      <span className="font-medium text-black">{email}</span>
                    </>
                  )}
                  . Click the link in it to activate your account. The link expires in 60 minutes.
                </p>
              </>
            )}

            <p className="text-sm text-gray-500 mb-2">Didn&apos;t receive the email?</p>

            {!email && (
              <input
                type="email"
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border rounded-lg px-3 py-2 mb-2 text-sm"
              />
            )}

            <button onClick={resend} className="text-blue-600 text-sm mb-2 hover:underline">
              Resend Email
            </button>

            {resendNote && <p className="text-sm text-gray-500 mb-4">{resendNote}</p>}

            <button
              onClick={() => router.push("/login")}
              className="w-full mt-4 border border-blue-600 text-blue-600 py-2 rounded-lg"
            >
              Back to Sign In
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailContent />
    </Suspense>
  );
}
