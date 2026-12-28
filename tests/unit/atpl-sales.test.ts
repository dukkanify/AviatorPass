import { afterEach, beforeAll, describe, expect, it } from "vitest";

import { ensureDemoUsersSeeded } from "@/services/auth/demo-users";
import { findUserByEmail, toUserProfile } from "@/services/auth/store";
import { isAtplSalesOpen, setAtplSalesOpen } from "@/services/courses/atpl-sales";
import {
  ATPL_SALES_CLOSED_BODY,
  ATPL_SALES_CLOSED_SOON,
  ATPL_SALES_CLOSED_TITLE,
} from "@/lib/marketing/atpl-sales-closed-copy";
import { platformGuide } from "@/services/ai/platform-guide";
import {
  getAtplPackageTierMarketing,
  getAtplProgramMarketing,
} from "@/lib/marketing/atpl-program-marketing";
import { listProducts } from "@/services/payments/catalog-service";
import { ensureCustomerJourneyProducts } from "@/services/journeys/customer-journey-catalog";
import { ensurePaymentsSeeded } from "@/services/payments/seed";
import { quoteGuestCheckout } from "@/services/payments/purchase-first-service";
import { createCheckoutOrder } from "@/services/payments/checkout-service";
import { PERMISSIONS } from "@/constants/permissions";
import { ROLES, roleHasPermission } from "@/constants/roles";

function superAdmin() {
  const user = findUserByEmail("superadmin@aviatorpass.com");
  if (!user) throw new Error("super admin demo user missing");
  return toUserProfile(user);
}

function admin() {
  const user = findUserByEmail("admin@aviatorpass.com");
  if (!user) throw new Error("admin demo user missing");
  return toUserProfile(user);
}

describe("ATPL sales switch", () => {
  beforeAll(() => {
    ensureDemoUsersSeeded();
    ensurePaymentsSeeded();
    ensureCustomerJourneyProducts();
  });

  afterEach(async () => {
    await setAtplSalesOpen(true, null);
  });

  it("keeps ATPL sales open by default and Super Admin only", () => {
    expect(isAtplSalesOpen()).toBe(true);
    expect(roleHasPermission(ROLES.SUPER_ADMIN, PERMISSIONS.SYSTEM_SETTINGS)).toBe(true);
    expect(roleHasPermission(ROLES.ADMIN, PERMISSIONS.SYSTEM_SETTINGS)).toBe(false);
    expect(roleHasPermission(ROLES.ADMIN, PERMISSIONS.SYSTEM_PAYMENTS)).toBe(true);
  });

  it("closes public ATPL checkout and leaves other programmes on sale", async () => {
    await setAtplSalesOpen(false, superAdmin().id);
    expect(isAtplSalesOpen()).toBe(false);

    const marketing = getAtplProgramMarketing();
    expect(marketing.enrollHref).toBe("/atpl");
    expect(marketing.enrollHref).not.toContain("/checkout");
    expect(marketing.priceLabel).toBeTruthy();
    expect(getAtplPackageTierMarketing().every((pkg) => pkg.enrollHref === "/atpl")).toBe(true);
    expect(getAtplPackageTierMarketing().every((pkg) => Boolean(pkg.priceLabel))).toBe(true);

    expect(() => quoteGuestCheckout(undefined, "KW")).toThrow(
      /not available for purchase right now/,
    );

    const basics = listProducts({ activeOnly: true }).find(
      (product) => product.metadata?.sku === "BASICS-LIVE",
    );
    expect(basics).toBeTruthy();
    expect(quoteGuestCheckout(basics!.id, "KW").product.id).toBe(basics!.id);
  });

  it("refuses a signed-in ATPL checkout while sales are closed", async () => {
    await setAtplSalesOpen(false, superAdmin().id);
    const atpl = listProducts({ activeOnly: true }).find(
      (product) => product.metadata?.sku === "ATPL-PACKAGE",
    );
    const studentUser = findUserByEmail("student@aviatorpass.com");
    if (!atpl || !studentUser) throw new Error("ATPL product or student missing");
    await expect(
      createCheckoutOrder({
        user: toUserProfile(studentUser),
        productId: atpl.id,
        billingName: "Demo Student",
        billingEmail: "student@aviatorpass.com",
      }),
    ).rejects.toThrow(/not available for purchase right now/);
  });

  it("uses a clear closed and coming soon notice", () => {
    expect(ATPL_SALES_CLOSED_TITLE).toBe("ATPL Course is closed");
    expect(ATPL_SALES_CLOSED_SOON).toBe("Coming soon");
    expect(ATPL_SALES_CLOSED_BODY).toMatch(/already enrolled keep their access/);
  });

  it("tells a Super Admin how to stop ATPL sales", () => {
    const guide = platformGuide(superAdmin(), "how do I stop ATPL?");
    expect(guide?.answer).toMatch(/Open Courses/);
    expect(guide?.answer).toMatch(/Save ATPL sales/);
    expect(guide?.answer).toMatch(/closed and coming soon/);
    expect(guide?.answer).toMatch(/keep their access/);
    expect(guide?.results[0]?.href).toBe("/super-admin/courses");

    const adminGuide = platformGuide(admin(), "where can I stop the ATPL programme?");
    expect(adminGuide?.answer).toMatch(/Only a Super Admin/);
  });
});
