import { get, set, del } from "idb-keyval";

const CODE_KEY = "rude-organiser-code";

export async function getStoredOrganiserCode(): Promise<string | null> {
  return (await get<string>(CODE_KEY)) || null;
}

export async function setStoredOrganiserCode(code: string | null): Promise<void> {
  if (!code) await del(CODE_KEY);
  else await set(CODE_KEY, code);
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit & { organiserCode?: string | null }
): Promise<T> {
  const { organiserCode, headers, ...rest } = options || {};
  const finalHeaders: Record<string, string> = {
    ...(headers as Record<string, string>),
  };
  if (rest.body && !finalHeaders["content-type"] && !finalHeaders["Content-Type"]) {
    finalHeaders["content-type"] = "application/json";
  }
  if (organiserCode) {
    finalHeaders["x-organiser-code"] = organiserCode;
  }

  const res = await fetch(path, { ...rest, headers: finalHeaders });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const errMsg: string =
      data && typeof data === "object" && "error" in data
        ? String((data as { error: unknown }).error)
        : `Request failed (${res.status})`;
    const error = new Error(errMsg) as Error & { status?: number };
    error.status = res.status;
    throw error;
  }

  return data as T;
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function initials(name: string): string {
  const parts = (name || "?").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return parts[0].slice(0, 2).toUpperCase();
}
