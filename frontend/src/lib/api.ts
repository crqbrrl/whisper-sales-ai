const API_BASE = import.meta.env.VITE_API_URL || "";

async function request(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem("token");
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (res.status === 401) {
    localStorage.removeItem("token");
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export const api = {
  signup: (email: string, password: string, name: string) =>
    request("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ email, password, name }),
    }),

  login: (email: string, password: string) =>
    request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  me: () => request("/api/auth/me"),

  createSession: (meetingUrl: string, clientEmail: string, clientName?: string, clientCompany?: string) =>
    request("/api/sessions", {
      method: "POST",
      body: JSON.stringify({ meetingUrl, clientEmail, clientName, clientCompany }),
    }),

  getSessions: () => request("/api/sessions"),

  getSession: (id: string) => request(`/api/sessions/${id}`),

  endSession: (id: string) =>
    request(`/api/sessions/${id}/end`, { method: "POST" }),

  getClientHistory: (email: string) =>
    request(`/api/sessions/client/${encodeURIComponent(email)}`),
};
