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
  const widths = [320, 360, 390, 768, 1024, 1440, 1920];
  for (const width of widths) {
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
    if ([390, 1440].includes(width))
      await page.screenshot({
        path: testInfo.outputPath(`${name}-${width}.png`),
        fullPage: true,
      });
  }
}

test("organizer processes private photos and participant access follows explicit sharing and the invitation", async ({
  browser,
}, testInfo) => {
  test.setTimeout(235_000);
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
    await expect(
      admin.getByRole("link", { name: "Buat acara", exact: true }),
    ).toHaveAttribute("href", "/admin/events#buat-acara");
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
    const uploadSource = admin.getByRole("combobox", {
      name: "Jenis unggahan",
    });
    await expect(uploadSource.locator("option")).toHaveText([
      "Foto JPEG atau PNG",
      "Arsip ZIP",
      "Import melalui link Google Drive",
    ]);
    await uploadSource.selectOption("zip");
    await expect(admin.getByLabel("File ZIP", { exact: true })).toHaveAttribute(
      "accept",
      ".zip,application/zip",
    );
    await uploadSource.selectOption("drive");
    await expect(
      admin.getByText("Konfigurasi Google Drive", { exact: true }),
    ).toBeVisible();
    await expect(
      admin.getByText("Pratinjau dari tautan publik belum tersedia.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(admin.getByText("GOOGLE_DRIVE_API_KEY")).toHaveCount(0);
    const driveLink = admin.getByLabel("Tautan file atau folder Google Drive");
    await expect(driveLink).toBeEditable();
    await driveLink.pressSequentially("https://drive.google.com/");
    await admin
      .context()
      .grantPermissions(["clipboard-read", "clipboard-write"]);
    await admin.evaluate(() =>
      navigator.clipboard.writeText("drive/folders/fixture"),
    );
    await driveLink.press("ControlOrMeta+v");
    await expect(driveLink).toHaveValue(
      "https://drive.google.com/drive/folders/fixture",
    );
    const previewButton = admin.getByRole("button", {
      name: "Tinjau daftar foto",
    });
    await expect(previewButton).toBeDisabled();
    await previewButton.hover();
    await expect(previewButton).toHaveAttribute("aria-busy", "false");
    await expect(previewButton).toHaveCSS("cursor", "not-allowed");
    await admin
      .locator("li[id^='album-']")
      .filter({ has: admin.getByRole("heading", { name: "Pembukaan resmi" }) })
      .screenshot({
        path: testInfo.outputPath("admin-album-google-drive.png"),
      });
    await uploadSource.selectOption("images");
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
    const preview = admin.getByRole("button", {
      name: "Perbesar Foto album 1",
    });
    await admin.getByText("Status indexing", { exact: true }).focus();
    await admin.keyboard.press("Enter");
    await expect(
      admin.getByRole("status").filter({ hasText: "Indexing belum aktif" }),
    ).toBeVisible();
    await expect(
      admin.getByRole("button", { name: "Antrekan indexing" }),
    ).toHaveCount(0);
    await preview.focus();
    await admin.keyboard.press("Enter");
    const photoDialog = admin.getByRole("dialog", { name: "Foto album 1" });
    await expect(photoDialog).toBeVisible();
    await expect
      .poll(() =>
        photoDialog
          .getByRole("img", { name: "Foto album 1" })
          .evaluate((image: HTMLImageElement) => image.naturalWidth),
      )
      .toBe(32);
    await admin.keyboard.press("Escape");
    await expect(photoDialog).toBeHidden();
    await expect(preview).toBeFocused();
    await expect(admin.getByText("Khusus pengelola")).toBeVisible();
    await checkCatalogLayout(admin, "admin-photo-upload", testInfo);

    const overview = await adminContext.newPage();
    try {
      await overview.goto("/admin");
      await overview
        .getByLabel("Acara di ringkasan")
        .selectOption({ label: "Pameran Fotografi Uji" });
      await overview
        .getByLabel("Album pada acara terpilih")
        .selectOption({ label: "Pembukaan resmi" });
      await expect(overview.getByText("1 foto", { exact: true })).toBeVisible();
      await expect(
        overview.getByText("Selesai", { exact: true }),
      ).toBeVisible();
      for (const width of [390, 1440]) {
        await overview.setViewportSize({ width, height: 900 });
        await overview.screenshot({
          path: testInfo.outputPath(`admin-overview-data-${width}.png`),
          fullPage: true,
        });
      }
      await overview
        .getByRole("link", { name: "Kelola acara", exact: true })
        .click();
      const search = overview.getByRole("searchbox", {
        name: "Cari judul di halaman ini",
      });
      await search.fill("judul yang tidak ada");
      await expect(
        overview.getByText("Tidak ada acara yang cocok di halaman ini."),
      ).toBeVisible();
      await search.fill("Pameran Fotografi");
      const status = overview.getByRole("combobox", {
        name: "Filter status di halaman ini",
      });
      await status.selectOption("draft");
      await expect(
        overview.getByRole("link", { name: "Pameran Fotografi Uji" }),
      ).toHaveCount(0);
      await status.selectOption("published");
      await expect(
        overview.getByRole("link", { name: "Pameran Fotografi Uji" }),
      ).toBeVisible();
    } finally {
      await overview.close();
    }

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
    await admin.getByRole("button", { name: "Salin tautan" }).click();
    await expect(admin.getByText("Tautan disalin.")).toBeVisible();
    await expect
      .poll(() =>
        admin.evaluate(
          async (expected) =>
            (await navigator.clipboard.readText()) === expected,
          invite,
        ),
      )
      .toBe(true);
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
    await checkCatalogLayout(client, "client-invitation", testInfo);
    await client.evaluate(() => {
      window.location.hash = "undangan-tidak-valid";
    });
    await expect(client).toHaveURL("/invite");
    await client.getByRole("button", { name: "Terima undangan" }).click();
    await expect(client.getByRole("main").getByRole("alert")).toHaveText(
      "Tautan undangan tidak ditemukan atau tidak valid. Buka kembali tautan undangan asli di tab ini.",
    );
    await client.evaluate((fragment) => {
      window.location.hash = fragment;
    }, new URL(invite).hash);
    await expect(client.getByRole("main").getByRole("alert")).toHaveCount(0);
    await client.getByRole("button", { name: "Terima undangan" }).click();
    await expect(client).toHaveURL(/\/client\/events\/[a-f0-9-]+$/);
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
    await expect(
      client.getByText("Belum ada foto yang dapat dilihat."),
    ).toBeVisible();
    let releasePhotoRefresh: () => void = () => {};
    let photoRefreshRequested = false;
    const photoRefresh = new Promise<void>((resolve) => {
      releasePhotoRefresh = resolve;
    });
    const holdPhotoList = async (route: import("@playwright/test").Route) => {
      photoRefreshRequested = true;
      await photoRefresh;
      await route.continue().catch(() => {});
    };
    const photoListPath = "**/api/photos/albums/*/photos?**";
    await admin.route(photoListPath, holdPhotoList);
    try {
      await admin
        .getByRole("button", { name: "Bagikan ke peserta", exact: true })
        .click();
      await expect.poll(() => photoRefreshRequested).toBe(true);
      await expect(
        admin.getByRole("button", { name: "Sembunyikan", exact: true }),
      ).toBeEnabled();
      await expect(admin.getByText("Dibagikan ke peserta")).toBeVisible();
    } finally {
      releasePhotoRefresh();
    }
    await client.reload();
    const firstPhoto = client.getByRole("button", { name: "Perbesar foto 1" });
    const participantThumbnail = firstPhoto.locator("img");
    await expect(
      client.getByText("Status indexing", { exact: true }),
    ).toHaveCount(0);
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
    await expect(
      client.getByRole("button", { name: /Unduh foto asli/ }),
    ).toHaveCount(0);
    await admin
      .getByRole("button", { name: "Izinkan unduh foto asli", exact: true })
      .click();
    const grantDialog = admin.getByRole("dialog", {
      name: "Izinkan unduh foto asli?",
    });
    await expect(grantDialog).toContainText("EXIF");
    await expect(grantDialog).toContainText("GPS");
    await grantDialog
      .getByRole("button", { name: "Konfirmasi izin unduh" })
      .click();
    await expect(
      admin.getByText("Unduhan asli diizinkan", { exact: true }),
    ).toBeVisible();

    const extraFile = await admin.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 36;
      canvas.height = 26;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#754c29";
      context.fillRect(0, 0, 36, 26);
      context.fillStyle = "#f0ede6";
      context.fillRect(4, 8, 18, 12);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await input.setInputFiles({
      name: "fixture-second.png",
      mimeType: "image/png",
      buffer: Buffer.from(extraFile, "base64"),
    });
    await admin
      .getByLabel("Saya memiliki izin untuk mengunggah dan memproses foto ini.")
      .check();
    await admin
      .getByRole("button", { name: "Unggah foto", exact: true })
      .click();
    const shareSecond = admin.getByRole("button", {
      name: "Bagikan ke peserta",
      exact: true,
    });
    await expect(shareSecond).toBeVisible({ timeout: 35_000 });
    await shareSecond.click();
    await expect(
      admin.getByText("Dibagikan ke peserta", { exact: true }),
    ).toHaveCount(2);
    await admin
      .getByRole("button", { name: "Pilih foto dibagikan di halaman ini" })
      .click();
    await admin
      .getByRole("button", { name: "Izinkan unduhan pilihan" })
      .click();
    await grantDialog
      .getByRole("button", { name: "Konfirmasi izin unduh" })
      .click();
    await expect(
      admin
        .getByRole("status")
        .filter({ hasText: "Izin unduh diperbarui untuk 2 foto." }),
    ).toBeVisible();
    await client.reload();
    await expect(
      client.getByRole("button", { name: "Perbesar foto 2" }),
    ).toBeVisible();
    await firstPhoto.focus();
    await client.keyboard.press("Enter");
    const viewer = client.getByRole("dialog");
    await expect(viewer).toBeVisible();
    await expect(
      viewer.getByRole("button", { name: "Tutup pratinjau" }),
    ).toBeFocused();
    await client.keyboard.press("ArrowRight");
    await expect(
      viewer.getByRole("heading", { name: "Foto 2 dari 2" }),
    ).toBeVisible();
    await expect(
      viewer.getByRole("img", { name: "Pratinjau foto 2" }),
    ).toBeVisible();
    await checkCatalogLayout(client, "client-photo-viewer", testInfo);
    await client.setViewportSize({ width: 390, height: 844 });
    const slide = viewer.getByRole("img", { name: "Pratinjau foto 2" });
    await slide.dispatchEvent("pointerdown", {
      pointerType: "touch",
      clientX: 40,
      clientY: 200,
      bubbles: true,
    });
    await slide.dispatchEvent("pointerup", {
      pointerType: "touch",
      clientX: 160,
      clientY: 207,
      bubbles: true,
    });
    await expect(
      viewer.getByRole("heading", { name: "Foto 1 dari 2" }),
    ).toBeVisible();
    await client.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
    await expect(firstPhoto).toBeFocused();
    await client.setViewportSize({ width: 390, height: 844 });
    await firstPhoto.click();
    await viewer.getByRole("button", { name: "Unduh foto asli" }).click();
    await expect(viewer).toBeHidden();

    const firstTransfer = client.waitForEvent("download");
    const downloads = client.getByRole("region", {
      name: "Unduhan yang disiapkan",
    });
    await downloads.getByRole("link", { name: "Simpan file" }).click();
    const original = await firstTransfer;
    expect(original.suggestedFilename()).toMatch(/^foto-[a-f0-9-]+\.png$/);
    expect(await original.failure()).toBeNull();
    await client.getByRole("button", { name: "Unduh foto asli 2" }).click();
    await expect(
      downloads.getByRole("link", { name: "Simpan file" }),
    ).toHaveCount(2);
    const secondTransfer = client.waitForEvent("download");
    await downloads.getByRole("link", { name: "Simpan file" }).first().click();
    const secondOriginal = await secondTransfer;
    expect(secondOriginal.suggestedFilename()).not.toBe(
      original.suggestedFilename(),
    );
    expect(await secondOriginal.failure()).toBeNull();
    await client.getByRole("checkbox", { name: "Pilih foto 1" }).check();
    await client.getByRole("checkbox", { name: "Pilih foto 2" }).check();
    await expect(
      client.getByRole("status").filter({ hasText: "2 foto dipilih" }),
    ).toBeVisible();
    const zipPrepareButton = client.getByRole("button", {
      name: "Siapkan ZIP",
    });
    const archivePattern = "**/api/photos/albums/*/downloads";
    let lostZipId: string | undefined;
    const loseCreateResponse = async (
      route: import("@playwright/test").Route,
    ) => {
      if (route.request().method() !== "POST") return route.fallback();
      const response = await route.fetch();
      expect(response.status()).toBe(202);
      const [job] = await response.json();
      lostZipId = job.id;
      await route.abort("failed");
    };
    await client.route(archivePattern, loseCreateResponse);
    await zipPrepareButton.click();
    await expect(
      client
        .getByRole("alert")
        .filter({ hasText: "Layanan foto tidak tersedia" }),
    ).toBeVisible();
    await client.unroute(archivePattern, loseCreateResponse);
    await expect(
      client.getByRole("checkbox", { name: "Pilih foto 1" }),
    ).toBeChecked();
    await expect(
      client.getByRole("checkbox", { name: "Pilih foto 2" }),
    ).toBeChecked();
    let preparationRequests = 0;
    const trackPreparation = (request: import("@playwright/test").Request) => {
      if (
        new URL(request.url()).pathname.endsWith("/downloads") &&
        request.method() === "POST"
      )
        preparationRequests++;
    };
    client.on("request", trackPreparation);
    const preparation = client.waitForResponse(
      (reply) =>
        new URL(reply.url()).pathname.endsWith("/downloads") &&
        reply.request().method() === "POST",
    );
    await zipPrepareButton.evaluate((button) => {
      if (!(button instanceof HTMLButtonElement))
        throw new Error("Expected ZIP preparation button");
      button.click();
      button.click();
    });
    const accepted = await preparation;
    const [replayed] = await accepted.json();
    expect(lostZipId).toBeTruthy();
    expect(replayed.id).toBe(lostZipId);
    const requestPath = new URL(accepted.url()).pathname;
    const cancelPath = `${requestPath}/cancel`;
    const archiveGroups = downloads.locator(":scope > div").filter({
      has: client.getByRole("heading", { name: "Arsip ZIP", exact: true }),
    });
    await expect(archiveGroups).toHaveCount(1);
    client.off("request", trackPreparation);
    expect(preparationRequests).toBe(1);
    await expect(
      client.getByRole("status").filter({ hasText: "0 foto dipilih" }),
    ).toBeVisible();
    await expect(
      client.getByRole("checkbox", { name: "Pilih foto 1" }),
    ).not.toBeChecked();
    await expect(
      client.getByRole("checkbox", { name: "Pilih foto 2" }),
    ).toBeEnabled();
    const selection = archiveGroups.first();
    await expect(
      selection.getByRole("link", { name: "Simpan file" }),
    ).toBeVisible({ timeout: 35_000 });
    const zipTransfer = client.waitForEvent("download");
    await selection.getByRole("link", { name: "Simpan file" }).click();
    expect((await zipTransfer).suggestedFilename()).toMatch(
      /^album-[a-f0-9-]+\.zip$/,
    );
    expect(await (await zipTransfer).failure()).toBeNull();
    const zipUrl = await selection
      .getByRole("link", { name: "Simpan file" })
      .getAttribute("href");
    expect(zipUrl).toBeTruthy();
    if (!zipUrl) throw new Error("Expected archive attachment URL");
    execFileSync(
      "docker",
      [
        "compose",
        "-f",
        "compose.yaml",
        "-f",
        "compose.auth-test.yaml",
        "--profile",
        "auth-browser",
        "restart",
        "auth-browser-api",
        "auth-browser-worker",
      ],
      { cwd: resolve(process.cwd(), "../.."), timeout: 45_000 },
    );
    await expect
      .poll(
        async () => {
          try {
            return (await clientContext.request.get(zipUrl)).status();
          } catch {
            return 0;
          }
        },
        { timeout: 20_000 },
      )
      .toBe(200);
    const older = await clientContext.request.post(requestPath, {
      headers: { Origin: baseURL },
      data: { mode: "album" },
    });
    expect(older.status()).toBe(202);
    const [olderJob] = await older.json();

    await client
      .getByRole("button", { name: "Pilih semua", exact: true })
      .click();
    await expect(
      client.getByRole("status").filter({ hasText: "2 foto dipilih" }),
    ).toBeVisible();
    await client.getByRole("button", { name: "Kosongkan pilihan" }).click();
    await expect(
      selection.getByRole("link", { name: "Simpan file" }),
    ).toBeVisible();
    expect((await clientContext.request.get(zipUrl)).status()).toBe(200);
    const cancelAll = client.getByRole("button", {
      name: "Batalkan semua ZIP",
      exact: true,
    });
    const confirmCancel = async () => {
      await cancelAll.click();
      await client
        .getByRole("dialog", { name: "Batalkan semua ZIP?" })
        .getByRole("button", { name: "Konfirmasi pembatalan" })
        .click();
    };
    await cancelAll.click();
    await client
      .getByRole("dialog", { name: "Batalkan semua ZIP?" })
      .getByRole("button", { name: "Kembali" })
      .click();
    await expect(selection).toBeVisible();
    const prepareArchive = client.getByRole("button", { name: "Siapkan ZIP" });
    const cancellation = client
      .getByRole("status")
      .filter({ hasText: "ZIP aktif pada album ini sudah dibatalkan." });
    await client.route(cancelPath, (route) => route.abort("failed"), {
      times: 1,
    });
    await confirmCancel();
    await expect(
      client
        .getByRole("alert")
        .filter({ hasText: "Pembatalan ZIP belum terkonfirmasi" }),
    ).toBeVisible();
    await expect(cancellation).toHaveCount(0);
    await expect(selection).toBeVisible();
    await expect(
      selection.getByRole("link", { name: "Simpan file" }),
    ).toBeVisible();
    await expect(
      client.getByRole("checkbox", { name: "Pilih foto 1" }),
    ).not.toBeChecked();
    await expect(
      client.getByRole("checkbox", { name: "Pilih foto 2" }),
    ).not.toBeChecked();
    await expect(
      client.getByRole("status").filter({ hasText: "0 foto dipilih" }),
    ).toBeVisible();
    await expect(prepareArchive).toBeDisabled();
    await expect(cancelAll).toBeEnabled();

    let releaseCancellation = () => {};
    const waitForCancellation = new Promise<void>((resolve) => {
      releaseCancellation = resolve;
    });
    const holdCancellation = async (
      route: import("@playwright/test").Route,
    ) => {
      await waitForCancellation;
      await route.continue();
    };
    await client.route(cancelPath, holdCancellation);
    try {
      await confirmCancel();
      await expect(
        client.getByRole("status").filter({ hasText: "Membatalkan ZIP…" }),
      ).toBeVisible();
      await expect(cancellation).toHaveCount(0);
      await expect(
        selection.getByRole("link", { name: "Simpan file" }),
      ).toHaveCount(0);
    } finally {
      releaseCancellation();
    }
    await expect(cancellation).toBeVisible();
    await client.unroute(cancelPath, holdCancellation);
    await expect(archiveGroups).toHaveCount(0);
    await expect(
      downloads.getByRole("link", { name: "Simpan file" }),
    ).toHaveCount(2);
    for (const oldPath of [
      zipUrl,
      `/api/photos/downloads/${olderJob.id}/file`,
    ]) {
      expect([404, 410]).toContain(
        (await clientContext.request.get(oldPath)).status(),
      );
    }
    expect(await (await zipTransfer).failure()).toBeNull();
    const existingOriginal = await downloads
      .getByRole("link", { name: "Simpan file" })
      .first()
      .getAttribute("href");
    if (!existingOriginal)
      throw new Error("Expected existing original attachment URL");
    expect((await clientContext.request.get(existingOriginal)).status()).toBe(
      200,
    );

    let releasePreparation = () => {};
    let markPreparationRequested = () => {};
    const waitForPreparation = new Promise<void>((resolve) => {
      releasePreparation = resolve;
    });
    const preparationRequested = new Promise<void>((resolve) => {
      markPreparationRequested = resolve;
    });
    await client.route(
      requestPath,
      async (route) => {
        markPreparationRequested();
        await waitForPreparation;
        await route.continue();
      },
      { times: 1 },
    );
    await client.getByRole("checkbox", { name: "Pilih foto 1" }).check();
    await prepareArchive.click();
    try {
      await preparationRequested;
      await confirmCancel();
      await expect(
        client.getByRole("status").filter({ hasText: "Membatalkan ZIP…" }),
      ).toBeVisible();
      await expect(cancellation).toHaveCount(0);
    } finally {
      releasePreparation();
    }
    await expect(cancellation).toBeVisible();
    await expect(archiveGroups).toHaveCount(0);
    await expect(prepareArchive).toBeDisabled();

    await client
      .getByRole("button", { name: "Pilih semua", exact: true })
      .click();
    await prepareArchive.click();
    await expect(archiveGroups).toHaveCount(1);
    await expect(
      downloads.getByRole("link", { name: "Simpan file" }),
    ).toHaveCount(3, { timeout: 35_000 });
    await checkCatalogLayout(client, "client-downloads", testInfo);
    await client.setViewportSize({ width: 1440, height: 900 });
    const fullAlbumTransfer = client.waitForEvent("download");
    await archiveGroups
      .first()
      .getByRole("link", { name: "Simpan file" })
      .click();
    expect(await (await fullAlbumTransfer).failure()).toBeNull();
    const newZipUrl = await archiveGroups
      .getByRole("link", { name: "Simpan file" })
      .getAttribute("href");
    if (!newZipUrl) throw new Error("Expected new archive attachment URL");
    await client.reload();
    const restoredArchive = archiveGroups.filter({
      has: client.locator(`a[href="${newZipUrl}"]`),
    });
    await expect(restoredArchive).toBeVisible();
    await client.getByRole("checkbox", { name: "Pilih foto 1" }).check();
    const secondReady = client.waitForResponse(
      (reply) =>
        new URL(reply.url()).pathname === requestPath &&
        reply.request().method() === "POST",
    );
    await prepareArchive.click();
    const [individual] = await (await secondReady).json();
    const individualPath = `/api/photos/downloads/${individual.id}/file`;
    const individualArchive = archiveGroups.filter({
      has: client.locator(`a[href="${individualPath}"]`),
    });
    await expect(individualArchive).toBeVisible({ timeout: 35_000 });
    await checkCatalogLayout(client, "client-zip-lifecycle", testInfo);
    await individualArchive
      .getByRole("button", { name: "Batalkan", exact: true })
      .click();
    await expect(
      client.getByRole("status").filter({ hasText: "Arsip ZIP dibatalkan." }),
    ).toBeVisible();
    await expect(individualArchive).toHaveCount(0);
    await expect(restoredArchive).toBeVisible();
    expect([404, 410]).toContain(
      (await clientContext.request.get(individualPath)).status(),
    );

    await admin
      .getByRole("button", { name: "Pilih foto dibagikan di halaman ini" })
      .click();
    await admin.getByRole("button", { name: "Cabut izin pilihan" }).click();
    await admin
      .getByRole("dialog", { name: "Cabut izin unduh?" })
      .getByRole("button", { name: "Konfirmasi cabut izin" })
      .click();
    await expect(
      admin
        .getByRole("status")
        .filter({ hasText: "Izin unduh diperbarui untuk 2 foto." }),
    ).toBeVisible();
    expect((await clientContext.request.get(newZipUrl)).status()).toBe(404);
    const hide = admin.getByRole("button", {
      name: "Sembunyikan",
      exact: true,
    });
    await hide.first().click();
    await expect(hide).toHaveCount(1);
    await hide.click();
    await expect(admin.getByText("Khusus pengelola")).toHaveCount(2);
    expect((await clientContext.request.get(previewUrl)).status()).toBe(404);

    await client.getByRole("link", { name: "Semua acara" }).click();
    await checkCatalogLayout(client, "client-events-with-access", testInfo);
    await client.getByRole("link", { name: "Pameran Fotografi Uji" }).click();
    await expect(
      client.getByRole("heading", { name: "Pembukaan resmi" }),
    ).toBeVisible();

    const revoke = admin.getByRole("button", {
      name: "Cabut undangan",
      exact: true,
    });
    await revoke.focus();
    await admin.keyboard.press("Enter");
    const revokeDialog = admin.getByRole("dialog", { name: "Cabut undangan?" });
    await expect(
      revokeDialog.getByRole("button", { name: "Batal" }),
    ).toBeFocused();
    await admin.keyboard.press("Escape");
    await expect(revokeDialog).toBeHidden();
    await expect(revoke).toBeFocused();
    await revoke.click();
    await revokeDialog
      .getByRole("button", { name: "Cabut undangan ini" })
      .click();
    await expect(admin.getByText("Dicabut", { exact: true })).toBeVisible();
    await client.reload();
    await expect(client.getByRole("main").getByRole("alert")).toHaveText(
      "Data tidak tersedia untuk akun ini.",
    );
    await client.goto(invite);
    await client.getByRole("button", { name: "Terima undangan" }).click();
    await expect(client.getByRole("main").getByRole("alert")).toContainText(
      "Minta tautan baru kepada penyelenggara.",
    );
    await expect(client.getByRole("link", { name: "Buka acara" })).toHaveCount(
      0,
    );
    await admin
      .getByRole("button", { name: "Hapus album", exact: true })
      .click();
    await admin
      .getByRole("dialog", { name: "Hapus album?" })
      .getByRole("button", { name: "Hapus album ini" })
      .click();
    await expect(
      admin.getByRole("heading", { name: "Pembukaan resmi" }),
    ).toHaveCount(0);
    await admin
      .getByRole("button", { name: "Hapus acara", exact: true })
      .click();
    await admin
      .getByRole("dialog", { name: "Hapus acara?" })
      .getByRole("button", { name: "Hapus acara ini" })
      .click();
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
