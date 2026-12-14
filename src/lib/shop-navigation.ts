const EXPLORER_RETURN_KEY = "jaayma:explorer-return";
const EXPLORER_RETURN_TTL_MS = 30 * 60 * 1000;

type ExplorerReturnMarker = {
  createdAt: number;
  href: string;
};

export function rememberExplorerReturnPath() {
  if (typeof window === "undefined") return;

  const marker: ExplorerReturnMarker = {
    createdAt: Date.now(),
    href: `${window.location.pathname}${window.location.search}${window.location.hash}`,
  };

  try {
    window.sessionStorage.setItem(EXPLORER_RETURN_KEY, JSON.stringify(marker));
  } catch {
    // Navigation still works when session storage is unavailable.
  }
}

export function clearExplorerReturnPath() {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.removeItem(EXPLORER_RETURN_KEY);
  } catch {
    // Ignore storage restrictions; the marker also expires after 30 minutes.
  }
}

export function consumeExplorerReturnPath(): string | null {
  if (typeof window === "undefined") return null;

  let rawMarker: string | null = null;
  try {
    rawMarker = window.sessionStorage.getItem(EXPLORER_RETURN_KEY);
    window.sessionStorage.removeItem(EXPLORER_RETURN_KEY);
  } catch {
    return null;
  }

  if (!rawMarker) return null;

  let createdAt = 0;
  let href = "/market";

  try {
    const marker: unknown = JSON.parse(rawMarker);
    if (typeof marker === "number") {
      createdAt = marker;
    } else if (typeof marker === "object" && marker !== null) {
      const storedMarker = marker as Partial<ExplorerReturnMarker>;
      if (typeof storedMarker.createdAt === "number") createdAt = storedMarker.createdAt;
      if (typeof storedMarker.href === "string") href = storedMarker.href;
    }
  } catch {
    // Accept the timestamp format used by older versions of the app.
    createdAt = Number(rawMarker);
  }

  const markerAge = Date.now() - createdAt;
  if (!Number.isFinite(createdAt) || createdAt <= 0 || markerAge < 0 || markerAge > EXPLORER_RETURN_TTL_MS) {
    return null;
  }

  // Preserve old Explorer links from open tabs, but always return to Market.
  if (/^\/explorer(?:[/?#]|$)/.test(href)) {
    href = `/market${href.slice("/explorer".length)}`;
  }
  if (!/^\/market(?:[/?#]|$)/.test(href)) return null;

  return href;
}
