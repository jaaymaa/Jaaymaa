"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { recoverBodyScrollLock } from "@/lib/body-scroll-lock";

export default function RouteScrollReset() {
  const pathname = usePathname();
  const previousPathname = useRef(pathname);

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    recoverBodyScrollLock();

    if (!window.location.hash) {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    }
  }, [pathname]);

  useEffect(() => {
    const recoverOnPageShow = () => recoverBodyScrollLock();
    const recoverWhenVisible = () => {
      if (document.visibilityState === "visible") recoverBodyScrollLock();
    };

    recoverBodyScrollLock();
    window.addEventListener("pageshow", recoverOnPageShow);
    window.addEventListener("popstate", recoverOnPageShow);
    document.addEventListener("visibilitychange", recoverWhenVisible);

    return () => {
      window.removeEventListener("pageshow", recoverOnPageShow);
      window.removeEventListener("popstate", recoverOnPageShow);
      document.removeEventListener("visibilitychange", recoverWhenVisible);
    };
  }, []);

  return null;
}
