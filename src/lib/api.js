import { get, set, del } from "idb-keyval";
const CODE_KEY = "rude-organiser-code";
async function getStoredOrganiserCode() {
  return await get(CODE_KEY) || null;
}
async function setStoredOrganiserCode(code) {
  if (!code) await del(CODE_KEY);
  else await set(CODE_KEY, code);
}
async function apiFetch(path, options) {
  const { organiserCode, headers, ...rest } = options || {};
  const finalHeaders = {
    ...headers
  };
  if (rest.body && !finalHeaders["content-type"] && !finalHeaders["Content-Type"]) {
    finalHeaders["content-type"] = "application/json";
  }
  if (organiserCode) {
    finalHeaders["x-organiser-code"] = organiserCode;
  }
  const res = await fetch(path, { ...rest, headers: finalHeaders });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errMsg = data && typeof data === "object" && "error" in data ? String(data.error) : `Request failed (${res.status})`;
    const error = new Error(errMsg);
    error.status = res.status;
    throw error;
  }
  return data;
}
function formatShortDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
function initials(name) {
  const parts = (name || "?").trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return parts[0].slice(0, 2).toUpperCase();
}
export {
  apiFetch,
  formatShortDate,
  getStoredOrganiserCode,
  initials,
  setStoredOrganiserCode
};
