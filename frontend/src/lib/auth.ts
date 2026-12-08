// Central auth helper (Sanctum API-token model).
// Single source of truth so token logic isn't copy-pasted across files.

const TOKEN_KEY = "token";

/** Read the saved bearer token (null on server or when logged out). */
export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

/** Save the token after a successful login/register. */
export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
}

/** Remove the token (logout / delete account). */
export function clearAuth(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
}

/**
 * Pull the token out of a login/register JSON response regardless of the
 * exact key the Laravel controller uses.
 */
export function extractToken(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const candidates = [
    d.token,
    d.access_token,
    (d.data as Record<string, unknown> | undefined)?.token,
    (d.data as Record<string, unknown> | undefined)?.access_token,
  ];
  const found = candidates.find((c) => typeof c === "string" && c.length > 0);
  return (found as string) ?? null;
}

/** Authorization header for authenticated requests. */
export function authHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  const token = getToken();
  return {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}
