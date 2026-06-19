const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

type Role = "admin" | "owner";

/** Determines the role based on the current panel (URL) — admin and owner have separate sessions. */
function roleFromPath(): Role | null {
  if (typeof window === "undefined") return null;
  const p = window.location.pathname;
  if (p.startsWith("/admin")) return "admin";
  if (p.startsWith("/app")) return "owner";
  return null;
}

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  const role = roleFromPath();
  if (!role) return null;
  return localStorage.getItem(`cf_token_${role}`);
}

export function setAuth(token: string, role: Role, businessId: number | null) {
  localStorage.setItem(`cf_token_${role}`, token);
  if (businessId != null) localStorage.setItem(`cf_business_${role}`, String(businessId));
}

export function logout() {
  const role = roleFromPath();
  if (role) {
    localStorage.removeItem(`cf_token_${role}`);
    localStorage.removeItem(`cf_business_${role}`);
  }
}

type Opts = { method?: string; body?: any; auth?: boolean; isForm?: boolean };

export async function api<T = any>(path: string, opts: Opts = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (!opts.isForm) headers["Content-Type"] = "application/json";
  if (opts.auth !== false) {
    const t = getToken();
    if (t) headers["Authorization"] = `Bearer ${t}`;
  }
  const res = await fetch(`${API_URL}${path}`, {
    method: opts.method || "GET",
    headers,
    body: opts.isForm ? opts.body : opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    let detail = `Xatolik (${res.status})`;
    try {
      const j = await res.json();
      detail = j.detail || detail;
    } catch {}
    const err = new Error(detail) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  const ct = res.headers.get("content-type") || "";
  return (ct.includes("application/json") ? res.json() : (res as any)) as T;
}

export { API_URL };
