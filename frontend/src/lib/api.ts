const API_URL = import.meta.env.VITE_API_URL ?? "";

type RequestOptions = Omit<RequestInit, "body"> & { body?: unknown };

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        ...(options.body ? { "content-type": "application/json" } : {}),
        ...options.headers,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) {
      try {
        JSON.parse(response.body as unknown as string);
      } catch {
        throw new Error("Request could not be completed");
      }
    }
    if (response.status === 204) return undefined as T;
    return await response.json() as T;
  } catch {
    throw new Error("The portal is temporarily unavailable");
  }
}

export const authApi = {
  signIn(email: string, password: string) {
    return api<{ user: unknown }>("/api/auth/sign-in/email", {
      method: "POST",
      body: { email, password },
    });
  },
  signOut() {
    return api("/api/auth/sign-out", { method: "POST" });
  },
};
