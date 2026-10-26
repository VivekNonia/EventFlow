import { API_BASE_URL, ApiError } from "../lib/api-client";

function getUrl(path: string) {
  if (/^https?:\/\//.test(path)) return path;
  return `${API_BASE_URL}/${path.replace(/^\/+/, "")}`;
}

async function errorFromResponse(response: Response) {
  const text = await response.text();
  if (!text) return new ApiError("The CSV export could not be downloaded.", response.status);
  try {
    const body = JSON.parse(text) as { error?: { message?: string; code?: string; details?: unknown } };
    return new ApiError(body.error?.message ?? "The CSV export could not be downloaded.", response.status, body.error?.code, body.error?.details);
  } catch {
    return new ApiError(text, response.status);
  }
}

export type DownloadOutcome = "requested";

/** Validate access, then let the browser stream the response to its download manager. */
export async function downloadCsv(path: string, filename: string): Promise<DownloadOutcome> {
  const response = await fetch(getUrl(path), {
    method: "HEAD",
    credentials: "include",
    headers: { Accept: "text/csv" },
  });
  if (!response.ok) throw await errorFromResponse(response);
  const anchor = document.createElement("a");
  anchor.href = getUrl(path);
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.click();
  return "requested";
}

export function encodeExportQuery(query: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  const search = params.toString();
  return search ? `?${search}` : "";
}
