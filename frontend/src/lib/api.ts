// Small helper for calling the Laravel backend with the saved login token.
import { authHeaders, clearAuth } from "./auth";

const API = process.env.NEXT_PUBLIC_API_URL;

/** Thrown when the login is missing or expired; pages send the user to /login. */
export class LoginNeeded extends Error {}

export interface ApiError {
  status: number;
  message: string;
  invalid_symptoms?: string[];
}

/**
 * Call the backend and return its JSON. Errors are thrown as ApiError
 * ({status, message}) so pages can show the backend's own message.
 */
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      method: options.method ?? "GET",
      headers: authHeaders(
        options.body ? { "Content-Type": "application/json" } : {},
      ),
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw { status: 0, message: "network" } as ApiError;
  }

  if (response.status === 401) {
    clearAuth();
    throw new LoginNeeded();
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw {
      status: response.status,
      message: data.message ?? "",
      invalid_symptoms: data.invalid_symptoms,
    } as ApiError;
  }
  return data as T;
}
