import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

async function checkCatalogLayout(
  page: Page,
  name: string,
  testInfo: TestInfo,
) {
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `${name} overflow at ${width}px`,
    ).toBeLessThanOrEqual(width);
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(result.violations, `${name} accessibility at ${width}px`).toEqual(
      [],
    );
    if (width !== 768)
      await page.screenshot({
        path: testInfo.outputPath(`${name}-${width}.png`),
        fullPage: true,
      });
  }
}

test("organizer processes private photos and participant access follows explicit sharing and the invitation", async ({
  browser,
}, testInfo) => {
  test.setTimeout(165_000);
  const baseURL = process.env.PIJAR_AUTH_BROWSER_URL;
  if (!baseURL)
    return test.skip(true, "Requires the isolated auth-browser Docker profile");
  const tokens = {
    client: randomBytes(32).toString("base64url"),
    admin: randomBytes(32).toString("base64url"),
    superadmin: randomBytes(32).toString("base64url"),
  };
  execFileSync(
    "docker",
    [
      "compose",
      "--profile",
      "test",
      "run",
      "--rm",
      "--no-deps",
      "-T",
      "phase02-tests",
      "python",
      "-m",
      "integration.phase02_browser_fixture",
    ],
    {
      cwd: resolve(process.cwd(), "../.."),
      input: JSON.stringify(tokens),
      encoding: "utf8",
    },
  );

  const adminContext = await browser.newContext({ baseURL });
  const clientContext = await browser.newContext({ baseURL });
  try {
    await adminContext.addCookies([
      {
        name: "pijar_session",
        value: tokens.admin,
        url: baseURL,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    const admin = await adminContext.newPage();
    await admin.goto("/admin");
    await admin.getByRole("link", { name: "Kelola acara" }).click();
    await expect(
      admin.getByRole("heading", { name: "Kelola acara" }),
    ).toBeVisible();
    await expect(
      admin.getByText("Belum ada acara.", { exact: false }),
    ).toBeVisible();
    await checkCatalogLayout(admin, "admin-events", testInfo);
    await admin.getByLabel("Judul acara").fill("Pameran Fotografi Uji");
    await admin
      .getByLabel("Slug acara")
      .fill(`fixture-${randomBytes(5).toString("hex")}`);
    await admin
      .getByLabel("Deskripsi")
      .fill("Acara sintetis untuk pengujian Phase 03.");
    await admin.getByRole("button", { name: "Buat draf acara" }).click();
    await expect(
      admin.getByRole("heading", { name: "Pameran Fotografi Uji" }),
    ).toBeVisible();
    await admin.getByLabel("Status acara").selectOption("published");
    await admin.getByRole("button", { name: "Simpan acara" }).click();
    await expect(
      admin.getByRole("status").filter({ hasText: "Acara diperbarui" }),
    ).toBeVisible();
    await admin.getByLabel("Judul album", { exact: true }).fill("Pembukaan");
    await admin.getByRole("button", { name: "Tambah album" }).click();
    await expect(
      admin.getByRole("heading", { name: "Pembukaan" }),
    ).toBeVisible();
    await admin.getByText("Edit album", { exact: true }).click();
    await admin.getByLabel("Judul album baru").fill("Pembukaan resmi");
    await admin.getByRole("button", { name: "Simpan album" }).click();
    await expect(
      admin.getByRole("heading", { name: "Pembukaan resmi" }),
    ).toBeVisible();

    await admin.getByText("Unggah dan kelola foto", { exact: true }).click();
    const input = admin.getByLabel("File foto", { exact: true });
    await input.setInputFiles({
      name: "synthetic.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAACAAAAAYCAIAAAAUMWhjAAAAJElEQVR4nGNYHKhCU8QwasGoBaMWjFowasGoBaMWjFowNCwAAMX7SC60CEiiAAAAAElFTkSuQmCC",
        "base64",
      ),
    });
    await admin
      .getByLabel("Saya memiliki izin untuk mengunggah dan memproses foto ini.")
      .check();
    const response = admin.waitForResponse(
      (reply) =>
        reply.url().endsWith("/uploads/images") &&
        reply.request().method() === "POST",
    );
    await admin
      .getByRole("button", { name: "Unggah foto", exact: true })
      .click();
    expect((await response).status()).toBe(202);
    await expect(
      admin.getByText("Foto · Selesai", { exact: true }),
    ).toBeVisible({ timeout: 35_000 });
    const managedThumbnail = admin.getByRole("img", { name: "Foto acara" });
    await expect
      .poll(() =>
        managedThumbnail.evaluate(
          (image: HTMLImageElement) => image.naturalWidth,
        ),
      )
      .toBe(32);
    await expect(admin.getByText("Khusus pengelola")).toBeVisible();
    await checkCatalogLayout(admin, "admin-photo-upload", testInfo);

    await admin.getByRole("button", { name: "Buat undangan" }).click();
    const source = admin.getByLabel("Tautan undangan baru");
    await expect(source).toBeVisible();
    const qr = admin.getByRole("img", { name: "QR undangan acara" });
    await expect(qr).toBeVisible();
    await expect
      .poll(() =>
        qr.evaluate((element: HTMLCanvasElement) => {
          const pixels = element
            .getContext("2d")
            ?.getImageData(0, 0, element.width, element.height).data;
          return Boolean(
            pixels?.some((value, index) => index % 4 === 0 && value < 32) &&
            pixels?.some((value, index) => index % 4 === 0 && value > 223),
          );
        }),
      )
      .toBe(true);
    const invite = await source.inputValue();
    const client = await clientContext.newPage();
    await client.goto(invite);
    await client
      .getByRole("link", { name: "Masuk untuk menerima undangan" })
      .click();
    await expect(
      client.getByRole("heading", { name: "Masuk ke PIJAR" }),
    ).toBeVisible();
    await expect(client.locator('input[name="next"]')).toHaveValue("/invite");
    await clientContext.addCookies([
      {
        name: "pijar_session",
        value: tokens.client,
        url: baseURL,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    await client.goto("/invite");
    await client.getByRole("button", { name: "Terima undangan" }).click();
    await client.getByRole("link", { name: "Buka acara" }).click();
    await expect(
      client.getByRole("heading", { name: "Pameran Fotografi Uji" }),
    ).toBeVisible();
    await expect(
      client.getByRole("heading", { name: "Pembukaan resmi" }),
    ).toBeVisible();
    await expect(
      client.getByRole("button", { name: "Tambah album" }),
    ).toHaveCount(0);
    await checkCatalogLayout(client, "client-event", testInfo);
    await client.getByText("Lihat foto album", { exact: true }).click();
    await expect(
      client.getByText("Belum ada foto yang dapat dilihat."),
    ).toBeVisible();
    await admin
      .getByRole("button", { name: "Bagikan ke peserta", exact: true })
      .click();
    await expect(admin.getByText("Dibagikan ke peserta")).toBeVisible();
    await client.reload();
    await client.getByText("Lihat foto album", { exact: true }).click();
    const participantThumbnail = client.getByRole("img", {
      name: "Foto acara",
    });
    await expect
      .poll(() =>
        participantThumbnail.evaluate(
          (image: HTMLImageElement) => image.naturalWidth,
        ),
      )
      .toBe(32);
    const previewUrl = await participantThumbnail.getAttribute("src");
    expect(previewUrl).toBeTruthy();
    if (!previewUrl) throw new Error("Expected participant thumbnail URL");
    await checkCatalogLayout(client, "client-photo-preview", testInfo);
    await admin
      .getByRole("button", { name: "Sembunyikan", exact: true })
      .click();
    await expect(admin.getByText("Khusus pengelola")).toBeVisible();
    expect((await clientContext.request.get(previewUrl)).status()).toBe(404);

    await client.getByRole("link", { name: "Kembali ke daftar acara" }).click();
    await client.getByRole("link", { name: "Pameran Fotografi Uji" }).click();
    await expect(
      client.getByRole("heading", { name: "Pembukaan resmi" }),
    ).toBeVisible();

    await admin.getByText("Cabut undangan", { exact: true }).click();
    await admin.getByRole("button", { name: "Cabut undangan ini" }).click();
    await expect(admin.getByText("Dicabut", { exact: true })).toBeVisible();
    await client.reload();
    await expect(client.getByRole("main").getByRole("alert")).toHaveText(
      "Data tidak tersedia untuk akun ini.",
    );
    await admin.getByText("Hapus album", { exact: true }).click();
    await admin.getByRole("button", { name: "Hapus album ini" }).click();
    await expect(
      admin.getByRole("heading", { name: "Pembukaan resmi" }),
    ).toHaveCount(0);
    await admin.getByText("Hapus acara", { exact: true }).click();
    await admin.getByRole("button", { name: "Hapus acara ini" }).click();
    await expect(
      admin.getByRole("heading", { name: "Kelola acara" }),
    ).toBeVisible();
    await expect(
      admin.getByRole("link", { name: "Pameran Fotografi Uji" }),
    ).toHaveCount(0);
  } finally {
    await adminContext.close();
    await clientContext.close();
  }
});
