import type { HealthStatus, LoginResponse, UserProfile } from "../types/erp";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000";

const DEFAULT_TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError("Request timed out", 408);
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (Array.isArray(data?.detail)) {
        const messages = data.detail
          .map((item: { msg?: string; loc?: Array<string | number> }) => {
            const field = item.loc?.[item.loc.length - 1];
            return field ? `${String(field)}: ${item.msg ?? "Invalid value"}` : item.msg;
          })
          .filter(Boolean);
        if (messages.length > 0) {
          detail = messages.join(" · ");
        }
      } else if (typeof data?.detail === "string") {
        detail = data.detail;
      } else if (data?.detail) {
        detail = JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-JSON body
    }
    throw new ApiError(detail, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export const apiClient = {
  getHealth(): Promise<HealthStatus> {
    return request<HealthStatus>("/api/v1/health");
  },

  login(username: string, password: string): Promise<LoginResponse> {
    return request<LoginResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },

  register(payload: {
    username: string;
    full_name: string;
    email: string | null;
    password: string;
    preferred_language: "en" | "mr";
  }): Promise<LoginResponse> {
    return request<LoginResponse>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getMe(token: string): Promise<UserProfile> {
    return request<UserProfile>("/api/v1/auth/me", {}, token);
  },

  updateLanguage(token: string, preferred_language: "en" | "mr"): Promise<UserProfile> {
    return request<UserProfile>(
      "/api/v1/auth/me/language",
      {
        method: "PATCH",
        body: JSON.stringify({ preferred_language }),
      },
      token,
    );
  },

  logout(token: string): Promise<void> {
    return request<void>(
      "/api/v1/auth/logout",
      {
        method: "POST",
      },
      token,
    );
  },
};
