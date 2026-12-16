"use client";

import { ReactNode } from "react";

export default function EspaceContent({ children }: { children: ReactNode }) {
  return (
    <main id="seller-space-main" className="min-w-0 pb-[5.625rem] pt-[calc(3.5rem+env(safe-area-inset-top))] md:min-h-screen md:pb-12 md:pt-6 md:pl-0 lg:pl-64">
      {children}
    </main>
  );
}
