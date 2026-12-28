import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { AdBannerSlot } from "@/features/marketing/components/ad-banner-slot";
import { isAtplSalesOpen } from "@/services/courses/atpl-sales";

import "@/styles/landing.css";
import "@/styles/atpl-pass-home.css";

/**
 * Marketing segment layout — imports client Header/Footer directly.
 * Avoids a shared MarketingShell module that Client Components also pulled in
 * (illegal Server→Client reverse import → webpack reading 'call').
 */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="platform-surface flex min-h-dvh flex-col">
      <AdBannerSlot placement="header" />
      <Header atplSalesOpen={isAtplSalesOpen()} />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
