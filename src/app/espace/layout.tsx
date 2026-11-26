import { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentSellerContextStrict, getSessionToken } from "@/lib/auth";
import EspaceNav from "./_components/EspaceNav";
import RefreshOnResume from "./_components/RefreshOnResume";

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
      <main className="min-w-0 pb-32 pt-2 md:min-h-screen md:pb-12 md:pt-6 md:pl-0 lg:pl-64">
        {children}
      </main>
    </div>
  );
}
