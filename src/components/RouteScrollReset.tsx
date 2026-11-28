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
