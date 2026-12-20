export const GITHUB_RELEASES_API_URL =
  "https://api.github.com/repos/0ZAWSZE0/calorie-tracker/releases/latest";

export const DEFAULT_RELEASES_PAGE_URL =
  "https://github.com/0ZAWSZE0/calorie-tracker/releases";

export const AUTO_UPDATE_CHECK_COOLDOWN_MS = 6 * 60 * 60 * 1000;

export type UpdateSeverity = "major" | "minor" | "patch" | "none";

export interface RemoteReleaseInfo {
  version: string;
  url: string;
  notes: string;
  publishedAt: string | null;
  source: "github" | "manifest";
}

export type UpdateCheckResult =
  | {
      status: "upToDate";
      source: "ota" | "release";
      currentVersion: string;
      latestVersion?: string;
    }
  | {
      status: "otaAvailable";
      currentVersion: string;
      manifestId?: string;
    }
  | {
      status: "otaReady";
      currentVersion: string;
      manifestId?: string;
    }
  | {
      status: "releaseAvailable";
      severity: UpdateSeverity;
      currentVersion: string;
      latestVersion: string;
      releaseUrl: string;
      notes: string;
      publishedAt: string | null;
    }
  | {
      status: "noRelease";
      currentVersion: string;
      releasesPageUrl: string;
    }
  | {
      status: "error";
      currentVersion: string;
      message: string;
    };

export function parseSemver(raw: string): [number, number, number] | null {
  const cleaned = raw.trim().replace(/^v/i, "").split(/[-+]/)[0];
  const match = /^(\d+)\.(\d+)(?:\.(\d+))?$/.exec(cleaned);
  if (!match) return null;
  const major = Number.parseInt(match[1], 10);
  const minor = Number.parseInt(match[2], 10);
  const patch = match[3] ? Number.parseInt(match[3], 10) : 0;
  if (!Number.isFinite(major) || !Number.isFinite(minor) || !Number.isFinite(patch)) {
    return null;
  }
  return [major, minor, patch];
}

export function compareSemver(a: string, b: string): -1 | 0 | 1 | null {
  const parsedA = parseSemver(a);
  const parsedB = parseSemver(b);
  if (!parsedA || !parsedB) return null;

  for (let i = 0; i < 3; i += 1) {
    if (parsedA[i] < parsedB[i]) return -1;
    if (parsedA[i] > parsedB[i]) return 1;
  }
  return 0;
}

export function isVersionNewer(latest: string, current: string): boolean {
  return compareSemver(latest, current) === 1;
}

export function classifyVersionUpdate(current: string, latest: string): UpdateSeverity {
  const parsedCurrent = parseSemver(current);
  const parsedLatest = parseSemver(latest);
  if (!parsedCurrent || !parsedLatest) return "none";

  if (parsedLatest[0] > parsedCurrent[0]) return "major";
  if (parsedLatest[0] < parsedCurrent[0]) return "none";

  if (parsedLatest[1] > parsedCurrent[1]) return "minor";
  if (parsedLatest[1] < parsedCurrent[1]) return "none";

  if (parsedLatest[2] > parsedCurrent[2]) return "patch";
  return "none";
}

export function shouldPromptForUpdate(result: UpdateCheckResult | null): boolean {
  return result?.status === "releaseAvailable" && result.severity === "major";
}

export function shouldRunAutoCheck(
  lastCheckedAtMs: number | null,
  nowMs: number,
  cooldownMs: number = AUTO_UPDATE_CHECK_COOLDOWN_MS
): boolean {
  if (lastCheckedAtMs === null) return true;
  return nowMs - lastCheckedAtMs >= cooldownMs;
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function normalizeVersionLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "0.0.0";
  return trimmed.replace(/^v/i, "");
}

export function validateRemoteVersionPayload(payload: unknown): RemoteReleaseInfo | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;

  if (typeof record.tag_name === "string" && parseSemver(record.tag_name)) {
    const rawUrl =
      typeof record.html_url === "string" && isSafeHttpUrl(record.html_url)
        ? record.html_url
        : DEFAULT_RELEASES_PAGE_URL;
    return {
      version: normalizeVersionLabel(record.tag_name),
      url: rawUrl,
      notes: typeof record.body === "string" ? record.body.trim().slice(0, 400) : "",
      publishedAt:
        typeof record.published_at === "string" ? record.published_at : null,
      source: "github",
    };
  }

  if (typeof record.version === "string" && parseSemver(record.version)) {
    const rawUrl =
      typeof record.url === "string" && isSafeHttpUrl(record.url)
        ? record.url
        : DEFAULT_RELEASES_PAGE_URL;
    return {
      version: normalizeVersionLabel(record.version),
      url: rawUrl,
      notes: typeof record.notes === "string" ? record.notes.trim().slice(0, 400) : "",
      publishedAt:
        typeof record.publishedAt === "string" ? record.publishedAt : null,
      source: "manifest",
    };
  }

  return null;
}

export interface CheckRemoteVersionOptions {
  currentVersion: string;
  manifestUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export async function checkRemoteVersion({
  currentVersion,
  manifestUrl,
  fetchImpl = fetch,
  timeoutMs = 8000,
}: CheckRemoteVersionOptions): Promise<UpdateCheckResult> {
  const url =
    manifestUrl && isSafeHttpUrl(manifestUrl)
      ? manifestUrl
      : GITHUB_RELEASES_API_URL;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(url, {
      headers: {
        Accept: "application/vnd.github+json, application/json",
      },
      signal: controller.signal,
    });

    if (response.status === 404) {
      return {
        status: "noRelease",
        currentVersion,
        releasesPageUrl: DEFAULT_RELEASES_PAGE_URL,
      };
    }

    if (!response.ok) {
      return {
        status: "error",
        currentVersion,
        message: `HTTP ${response.status}`,
      };
    }

    const json = (await response.json()) as unknown;
    const release = validateRemoteVersionPayload(json);
    if (!release) {
      return {
        status: "error",
        currentVersion,
        message: "Invalid update metadata",
      };
    }

    const severity = classifyVersionUpdate(currentVersion, release.version);
    if (severity !== "none") {
      return {
        status: "releaseAvailable",
        severity,
        currentVersion,
        latestVersion: release.version,
        releaseUrl: release.url,
        notes: release.notes,
        publishedAt: release.publishedAt,
      };
    }

    return {
      status: "upToDate",
      source: "release",
      currentVersion,
      latestVersion: release.version,
    };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Request timed out"
          : err.message
        : String(err);
    return {
      status: "error",
      currentVersion,
      message,
    };
  } finally {
    clearTimeout(timer);
  }
}
