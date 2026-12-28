/**
 * Super Admin switch for new ATPL package sales.
 * Enrolled students keep their access when sales are closed.
 */

import { ATPL_PACKAGE_SKUS } from "@/constants/atpl-complete-package";
import { getPlatformSettings, updatePlatformSettings } from "@/services/settings/settings-service";

export function isAtplSalesOpen(): boolean {
  return getPlatformSettings().courses?.atplSalesOpen !== false;
}

export function isAtplPackageSku(sku: unknown): boolean {
  return typeof sku === "string" && (ATPL_PACKAGE_SKUS as readonly string[]).includes(sku);
}

export async function setAtplSalesOpen(open: boolean, actorId: string | null): Promise<boolean> {
  await updatePlatformSettings({
    patch: { courses: { atplSalesOpen: open } },
    actorId,
  });
  return isAtplSalesOpen();
}
