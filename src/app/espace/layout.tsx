import type { Metadata } from "next";
import { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getCurrentSellerContextStrict, getSessionToken } from "@/lib/auth";
import EspaceNav from "./_components/EspaceNav";
import EspaceContent from "./_components/EspaceContent";
import RefreshOnResume from "./_components/RefreshOnResume";
import ShopModerationNotice from "./_components/ShopModerationNotice";
import { getShopModerationEvents } from "@/services/shop-report.service";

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

  const moderationEvents = sellerContext.shop
    ? await getShopModerationEvents(sellerContext.shop.id, 3)
    : [];

  return (
    <div className="min-h-screen w-full bg-[#0F1E3D] text-white md:bg-[#F0EDE8] md:text-[#0F1E3D]">
      <RefreshOnResume />
      <EspaceNav />
      <EspaceContent>
        {sellerContext.shop && (
          <ShopModerationNotice shopStatus={sellerContext.shop.status} events={moderationEvents} />
        )}
        {children}
      </EspaceContent>
    </div>
  );
}
