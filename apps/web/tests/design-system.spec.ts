import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const preview = process.env.PIJAR_DESIGN_PREVIEW === "1";

test("design tokens meet contrast on the intended surfaces", async ({
  page,
}) => {
  await page.goto("/");
  const ratios = await page.evaluate(() => {
    const theme = getComputedStyle(document.documentElement);
    const luminance = (name: string) => {
      const token = theme.getPropertyValue(`--color-${name}`).trim();
      const hex = /^#[\da-f]{3}$/i.test(token)
        ? token.replace(/([\da-f])/gi, "$1$1")
        : token;
      if (!/^#[\da-f]{6}$/i.test(hex))
        throw new Error(`Invalid color: ${name}`);
      const channels = [1, 3, 5].map((index) => {
        const value = parseInt(hex.slice(index, index + 2), 16) / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const pairs = [
      ["primary", "canvas", 4.5],
      ["support", "paper", 4.5],
      ["muted", "paper", 4.5],
      ["surface", "primary", 4.5],
      ["surface", "support", 4.5],
      ["surface", "accent", 4.5],
      ["accent-ink", "canvas", 4.5],
      ["accent-ink", "paper", 4.5],
      ["success-ink", "success-fill", 4.5],
      ["warning-ink", "warning-fill", 4.5],
      ["danger-ink", "danger-fill", 4.5],
      ["control", "canvas", 3],
      ["control", "surface", 3],
      ["control", "paper", 3],
    ] as const;
    return pairs.map(([ink, background, minimum]) => {
      const first = luminance(ink);
      const second = luminance(background);
      return {
        ink,
        background,
        minimum,
        ratio:
          (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05),
      };
    });
  });
  for (const { ink, background, minimum, ratio } of ratios) {
    expect(ratio, `${ink} on ${background}`).toBeGreaterThanOrEqual(minimum);
  }
});

if (!preview) {
  test("development preview is unavailable from production", async ({
    page,
  }) => {
    const response = await page.goto("/design-system");
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "Sistem desain PIJAR" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Halaman tidak ditemukan" }),
    ).toBeVisible();
  });
} else {
  test("development component preview supports keyboard use and reflow", async ({
    page,
  }, testInfo) => {
    await page.goto("/design-system");
    await expect(
      page.getByRole("heading", { name: "Sistem desain PIJAR" }),
    ).toBeVisible();
    for (const width of [360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
      if (width === 390 || width === 1440) {
        await page.screenshot({
          path: testInfo.outputPath(`design-system-${width}.png`),
          fullPage: true,
        });
      }
    }
    const input = page.getByRole("textbox", { name: "Nama album" });
    await input.focus();
    await expect(input).toHaveCSS("outline-width", "2px");
    await expect(input).toHaveAccessibleDescription(
      "Contoh label dengan keterangan yang terkait.",
    );
    await page.keyboard.type(" Foto");
    await expect(input).toHaveValue(/Foto/);
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("combobox", { name: "Sumber foto" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("textbox", { name: "Catatan" })).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    await expect(page.getByRole("checkbox")).toBeChecked();
    await page.keyboard.press("Tab");
    const open = page.getByRole("button", { name: "Buka dialog contoh" });
    await expect(open).toBeFocused();
    await expect(
      page.getByRole("button", { name: "Belum tersedia" }),
    ).toBeDisabled();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Dialog contoh" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Tutup" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(open).toBeFocused();
  });
}
