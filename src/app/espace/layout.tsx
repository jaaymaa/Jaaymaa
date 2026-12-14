import type { Metadata } from "next";
import { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentSellerContextStrict, getSessionToken } from "@/lib/auth";
import EspaceNav from "./_components/EspaceNav";
import EspaceContent from "./_components/EspaceContent";
import RefreshOnResume from "./_components/RefreshOnResume";

export const metadata: Metadata = {
  manifest: "/espace-manifest.webmanifest",
};

export default async function EspaceLayout({ children }: { children: ReactNode }) {
  const [sellerContext, token] = await Promise.all([
    getCurrentSellerContextStrict(),
    getSessionToken(),
  ]);

  if (!sellerContext) {
    redirect(token ? "/connexion?session=expired" : "/connexion");
  }

  return (
    <div className="min-h-screen w-full bg-[#0F1E3D] text-white md:bg-[#F0EDE8] md:text-[#0F1E3D]">
      <RefreshOnResume />
      <EspaceNav />
      <EspaceContent>
        {children}
      </EspaceContent>
    </div>
  );
}
