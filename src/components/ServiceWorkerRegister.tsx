"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ServiceWorkerRegister() {
  const router = useRouter();

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js")
        .catch((err) => console.error("SW registration failed:", err));
    }

    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === "JAAYMA_NAVIGATE" && event.data.url) {
        try {
          const target = new URL(event.data.url, window.location.origin);
          if (target.origin === window.location.origin) {
            router.push(target.pathname + target.search + target.hash);
          }
        } catch {
          window.location.href = event.data.url;
        }
      }
    };

    navigator.serviceWorker.addEventListener("message", handleMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleMessage);
    };
  }, [router]);

  return null;
}
