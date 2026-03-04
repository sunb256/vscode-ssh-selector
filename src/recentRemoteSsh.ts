export type SortOrder = "recent" | "alphabetical";

export interface HistoryEntryShape {
  folderUri?: unknown;
  remoteAuthority?: unknown;
  label?: unknown;
}

export interface RecentlyOpenedPathsListShape {
  entries?: unknown;
}

export interface RecentRemoteEntry {
  uri: string;
  host: string;
  pathLabel: string;
}

const REMOTE_URI_PATTERN = /^vscode-remote:\/\/ssh-remote(?:\+|%2B).+/;
const HOST_FROM_URI_PATTERN = /^vscode-remote:\/\/ssh-remote(?:\+|%2B)([^/]+)\//;

export function parseJsonMaybeTwice(raw: string | null | undefined): unknown {
  if (!raw || raw.trim().length === 0) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof parsed === "string") {
    try {
      return JSON.parse(parsed);
    } catch {
      return parsed;
    }
  }

  return parsed;
}

function normalizeHost(host: string): string {
  return host.replace(/^ssh-remote\+/, "").replace(/^ssh-remote%2B/, "");
}

function stripSshSuffix(label: string): string {
  return label.replace(/\s*\[SSH:\s*[^\]]+\]\s*$/, "");
}

function safeDecodeUri(uri: string): string {
  try {
    return decodeURIComponent(uri);
  } catch {
    return uri;
  }
}

export function getRecentRemoteSshEntries(
  rawHistoryValue: string | null | undefined,
  sortOrder: SortOrder,
): RecentRemoteEntry[] {
  const parsed = parseJsonMaybeTwice(rawHistoryValue);
  if (!parsed || typeof parsed !== "object") {
    return [];
  }

  const data = parsed as RecentlyOpenedPathsListShape;
  if (!Array.isArray(data.entries)) {
    return [];
  }

  const results: RecentRemoteEntry[] = [];
  const seen = new Set<string>();

  for (const unknownEntry of data.entries) {
    if (!unknownEntry || typeof unknownEntry !== "object") {
      continue;
    }

    const entry = unknownEntry as HistoryEntryShape;
    if (typeof entry.folderUri !== "string") {
      continue;
    }

    if (!REMOTE_URI_PATTERN.test(entry.folderUri)) {
      continue;
    }

    const decodedUri = safeDecodeUri(entry.folderUri);
    if (seen.has(decodedUri)) {
      continue;
    }

    const remoteAuthority =
      typeof entry.remoteAuthority === "string" ? entry.remoteAuthority : "";

    let host = normalizeHost(remoteAuthority);

    if (!host) {
      const match = HOST_FROM_URI_PATTERN.exec(decodedUri);
      host = match?.[1] ?? "";
    }

    const rawLabel = typeof entry.label === "string" ? entry.label : decodedUri;
    const pathLabel = stripSshSuffix(rawLabel);

    results.push({
      uri: decodedUri,
      host,
      pathLabel,
    });

    seen.add(decodedUri);
  }

  if (sortOrder === "alphabetical") {
    return results.sort((a, b) => {
      const hostCompare = a.host.localeCompare(b.host);
      if (hostCompare !== 0) {
        return hostCompare;
      }
      return a.pathLabel.localeCompare(b.pathLabel);
    });
  }

  return results;
}
