import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const accessibilityTags = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
];

for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
  test(`landing layout, components and accessibility at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      /Foto acara,\s*dalam satu tempat\./,
    );
    await expect(
      page
        .getByRole("navigation", { name: "Navigasi utama" })
        .getByRole("link", { name: "Status layanan" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Masuk ke PIJAR" }),
    ).toHaveAttribute("href", "/login");
    await expect(
      page.getByRole("link", { name: "Cara kerja" }),
    ).toHaveAttribute("href", "#cara-kerja");
    await expect(
      page.getByRole("region", { name: "Privasi foto dan akun" }),
    ).toBeVisible();
    const photo = page.getByRole("img", { name: /meja panjang/i });
    await expect(photo).toBeVisible();
    await expect
      .poll(() => photo.evaluate((node: HTMLImageElement) => node.naturalWidth))
      .toBeGreaterThan(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Lompat ke konten" }),
    ).toBeFocused();
    const axe = await new AxeBuilder({ page })
      .withTags(accessibilityTags)
      .analyze();
    expect(axe.violations).toEqual([]);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    await page.getByRole("main").blur();
    await page.screenshot({
      path: testInfo.outputPath("landing.png"),
      fullPage: true,
    });
    if (width === 390) {
      await page.getByRole("link", { name: "Cara kerja" }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/#cara-kerja$/);
      await expect(
        page.getByRole("region", { name: "Dari acara ke album" }),
      ).toBeFocused();
    }
  });
}

test("unknown pages present the empty state", async ({ page }) => {
  await page.goto("/phase-foundation-missing-page");
  await expect(
    page.getByRole("heading", { name: "Halaman tidak ditemukan" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Kembali ke beranda" }),
  ).toBeVisible();
});

test("web reports actual backend readiness and supports refresh", async ({
  page,
  request,
}) => {
  const expected =
    process.env.PIJAR_EXPECT_BACKEND === "unavailable"
      ? "unavailable"
      : "connected";
  const result = await request.get("/api/status");
  expect(result.status()).toBe(expected === "connected" ? 200 : 503);
  expect(await result.json()).toEqual({ status: expected });
  await page.goto("/status");
  const status = page.getByRole("status");
  const message =
    expected === "connected" ? "Backend terhubung" : "Backend tidak tersedia";
  await expect(status).toHaveText(message, { timeout: 12_000 });
  const response = page.waitForResponse((response) =>
    response.url().endsWith("/api/status"),
  );
  await page.getByRole("button", { name: "Periksa ulang" }).click();
  await response;
  await expect(status).toHaveText(message, { timeout: 12_000 });
  const axe = await new AxeBuilder({ page })
    .withTags(accessibilityTags)
    .analyze();
  expect(axe.violations).toEqual([]);
});
