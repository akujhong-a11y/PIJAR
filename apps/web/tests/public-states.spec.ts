import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const accessibilityTags = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
];

test("public invitation, status and not-found pages reflow and keep recovery actions", async ({
  page,
}) => {
  const routes = [
    {
      path: "/invite",
      title: "Undangan acara",
      action: "Masuk untuk menerima undangan",
    },
    { path: "/status", title: "Status layanan", action: "Periksa ulang" },
    {
      path: "/pijar-contrast-missing",
      title: "Halaman tidak ditemukan",
      action: "Kembali ke beranda",
    },
  ];
  test.setTimeout(120_000);
  for (const { path, title, action } of routes) {
    await page.setViewportSize({ width: 320, height: 900 });
    const response = await page.goto(path);
    expect(response?.status()).toBe(path.includes("missing") ? 404 : 200);
    const main = page.getByRole("main");
    await expect(
      main.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    await expect(main.getByText(action, { exact: true })).toBeVisible();
    for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth), {
          message: `${title} at ${width}px`,
        })
        .toBeLessThanOrEqual(width);
      expect(
        (await new AxeBuilder({ page }).withTags(accessibilityTags).analyze())
          .violations,
        `${title} at ${width}px`,
      ).toEqual([]);
    }
  }
});

test("service status explains an unavailable response and can recover", async ({
  page,
}) => {
  let connected = false;
  await page.route("**/api/status", (route) =>
    route.fulfill({
      status: connected ? 200 : 503,
      json: { status: connected ? "connected" : "unavailable" },
    }),
  );
  await page.goto("/status");
  await expect(page.getByRole("status")).toHaveText("Backend tidak tersedia");
  await expect(page.getByText(/Layanan belum merespons/)).toBeVisible();
  connected = true;
  const retry = page.getByRole("button", { name: "Periksa ulang" });
  await retry.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status")).toHaveText("Backend terhubung");
  await expect(page.getByText(/Layanan belum merespons/)).toHaveCount(0);
});

test("editorial photo reserves its layout while the response is delayed", async ({
  page,
}) => {
  let release = () => {};
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/_next/image?**", async (route) => {
    await delayed;
    await route.continue();
  });
  await page.setViewportSize({ width: 390, height: 850 });
  try {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.evaluate(() => document.fonts.ready);
    const photo = page.getByRole("img", { name: /meja panjang/i });
    const reserved = await photo.boundingBox();
    expect(reserved?.height).toBeGreaterThan(0);
    expect(
      await photo.evaluate((node: HTMLImageElement) => node.naturalWidth),
    ).toBe(0);
    release();
    await expect
      .poll(() => photo.evaluate((node: HTMLImageElement) => node.naturalWidth))
      .toBeGreaterThan(0);
    const candidate = await photo.evaluate(
      (node: HTMLImageElement) => node.currentSrc,
    );
    expect(Number(new URL(candidate).searchParams.get("w"))).toBe(384);
    expect(await photo.boundingBox()).toEqual(reserved);
  } finally {
    release();
  }
});
