import { expect, test, type Page } from "@playwright/test";

async function signInSuperAdmin(page: Page) {
  await page.goto("/login");
  await page.locator("#email").fill("superadmin@aviatorpass.com");
  await page.locator("#password").fill("DemoPass123!");
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL(/\/super-admin/, { timeout: 20_000 });
}

test.describe("Site Copy bullet editor", () => {
  test("Add point creates a new empty bullet that can be saved", async ({ page }) => {
    const marker = `Added from Site Copy ${Date.now()}`;
    await signInSuperAdmin(page);
    await page.goto("/super-admin/site-copy");
    await expect(page.getByRole("heading", { name: "Site copy" })).toBeVisible({ timeout: 20_000 });
    await page.getByRole("button", { name: /^ATPL Course/ }).click();
    await expect(page.getByText("Who should take this course?")).toBeVisible();

    const whoFor = page.locator("div.space-y-2").filter({
      has: page.locator('label[for="site-copy-whoFor"]'),
    });
    await whoFor.getByRole("button", { name: "Bullet list" }).click();

    const bulletsBefore = whoFor.getByRole("textbox", { name: /^Bullet / });
    const countBefore = await bulletsBefore.count();
    expect(countBefore).toBeGreaterThan(0);

    await whoFor.getByRole("button", { name: "Add point" }).click();
    await expect(whoFor.getByRole("textbox", { name: /^Bullet / })).toHaveCount(countBefore + 1);

    await whoFor.getByRole("textbox", { name: `Bullet ${countBefore + 1}` }).fill(marker);
    await page.getByRole("button", { name: /^Save$/ }).click();
    await expect(page.getByText("Site copy saved, live on the website")).toBeVisible({
      timeout: 15_000,
    });

    await page.goto("/atpl");
    await expect(page.getByText(marker, { exact: true })).toBeVisible({ timeout: 20_000 });

    await page.goto("/super-admin/site-copy");
    await page.getByRole("button", { name: /^ATPL Course/ }).click();
    const whoForAfter = page.locator("div.space-y-2").filter({
      has: page.locator('label[for="site-copy-whoFor"]'),
    });
    await whoForAfter.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText("Field reset to default")).toBeVisible({ timeout: 15_000 });
  });
});
