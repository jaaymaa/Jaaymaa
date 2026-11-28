type InlineStyleSnapshot = Record<string, { value: string; priority: string }>;

const BODY_SCROLL_PROPERTIES = [
  "position",
  "top",
  "left",
  "right",
  "width",
  "padding-right",
  "overflow",
  "overscroll-behavior",
];
const ROOT_SCROLL_PROPERTIES = ["overflow", "overscroll-behavior"];

let activeLockCount = 0;
let lockSession = 0;
let bodySnapshot: InlineStyleSnapshot | null = null;
let rootSnapshot: InlineStyleSnapshot | null = null;
let savedScrollY = 0;
let savedHref = "";

function captureStyles(element: HTMLElement, properties: string[]): InlineStyleSnapshot {
  return Object.fromEntries(
    properties.map((property) => [property, {
      value: element.style.getPropertyValue(property),
      priority: element.style.getPropertyPriority(property),
    }]),
  );
}

function restoreStyles(element: HTMLElement, snapshot: InlineStyleSnapshot) {
  for (const [property, { value, priority }] of Object.entries(snapshot)) {
    if (value) element.style.setProperty(property, value, priority);
    else element.style.removeProperty(property);
  }
}

function clearScrollStyles() {
  if (typeof document === "undefined") return;
  for (const property of BODY_SCROLL_PROPERTIES) document.body.style.removeProperty(property);
  for (const property of ROOT_SCROLL_PROPERTIES) document.documentElement.style.removeProperty(property);
}

/** Lock page scrolling until every open modal or sheet releases its lock. */
export function acquireBodyScrollLock(): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};

  if (activeLockCount === 0) {
    recoverBodyScrollLock();

    const body = document.body;
    const root = document.documentElement;
    savedScrollY = window.scrollY;
    savedHref = window.location.href;
    bodySnapshot = captureStyles(body, BODY_SCROLL_PROPERTIES);
    rootSnapshot = captureStyles(root, ROOT_SCROLL_PROPERTIES);

    const scrollbarWidth = Math.max(0, window.innerWidth - root.clientWidth);
    body.style.setProperty("position", "fixed");
    body.style.setProperty("top", `-${savedScrollY}px`);
    body.style.setProperty("left", "0");
    body.style.setProperty("right", "0");
    body.style.setProperty("width", "100%");
    if (scrollbarWidth > 0) body.style.setProperty("padding-right", `${scrollbarWidth}px`);
    body.style.setProperty("overflow", "hidden");
    body.style.setProperty("overscroll-behavior", "none");
    root.style.setProperty("overflow", "hidden");
    root.style.setProperty("overscroll-behavior", "none");
    lockSession += 1;
  }

  activeLockCount += 1;
  const session = lockSession;
  let released = false;

  return () => {
    if (released) return;
    released = true;
    if (session !== lockSession) return;

    activeLockCount = Math.max(0, activeLockCount - 1);
    if (activeLockCount > 0) return;

    if (bodySnapshot) restoreStyles(document.body, bodySnapshot);
    if (rootSnapshot) restoreStyles(document.documentElement, rootSnapshot);
    bodySnapshot = null;
    rootSnapshot = null;

    if (window.location.href === savedHref) window.scrollTo(0, savedScrollY);
  };
}

/** Clear stale locks left behind after navigation or returning to the PWA. */
export function recoverBodyScrollLock() {
  if (typeof document === "undefined" || activeLockCount > 0) return;

  activeLockCount = 0;
  lockSession += 1;
  bodySnapshot = null;
  rootSnapshot = null;
  clearScrollStyles();
}
