import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("an organizer can choose Drive photos and review import progress using a browser fixture", async ({
  browser,
}, testInfo) => {
  test.setTimeout(165_000);
  const baseURL = process.env.PIJAR_AUTH_BROWSER_URL;
  if (!baseURL)
    return test.skip(true, "Requires the isolated auth-browser Docker profile");
  const tokens = Object.fromEntries(
    ["client", "admin", "superadmin"].map((role) => [
      role,
      randomBytes(32).toString("base64url"),
    ]),
  );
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

  const admin = await browser.newContext({ baseURL });
  const client = await browser.newContext({ baseURL });
  try {
    for (const [context, value] of [
      [admin, tokens.admin],
      [client, tokens.client],
    ] as const) {
      await context.addCookies([
        {
          name: "pijar_session",
          value,
          url: baseURL,
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
    }
    const participant = await client.newPage();
    await participant.goto("/admin/import/drive");
    await expect(participant).toHaveURL(/access-denied/);
    const page = await admin.newPage();
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.name));
    await page.goto("/admin");
    const organizationLink = await page
      .locator("a[href^='#organisasi-']")
      .first()
      .getAttribute("href");
    const organizationId = organizationLink?.replace("#organisasi-", "");
    expect(organizationId).toBeTruthy();
    const options = { headers: { Origin: baseURL } };
    const event = await admin.request.post("/api/catalog/events", {
      ...options,
      data: {
        org_id: organizationId,
        title: "Acara fixture Drive",
        slug: `drive-${randomBytes(4).toString("hex")}`,
      },
    });
    expect(event.ok()).toBe(true);
    const eventId = (await event.json()).id;
    const album = await admin.request.post(
      `/api/catalog/events/${eventId}/albums`,
      {
        ...options,
        data: { title: "Album fixture Drive" },
      },
    );
    expect(album.ok()).toBe(true);
    const chosenAlbum = await album.json();
    const albumId = chosenAlbum.id;
    const extraAlbum = {
      ...chosenAlbum,
      id: randomUUID(),
      title: "Album halaman berikutnya",
    };
    const unknownAlbum = randomUUID();
    await page.route(
      `**/api/catalog/events/${eventId}/albums?*`,
      async (route) => {
        const params = new URL(route.request().url()).searchParams;
        if (params.has("album_id")) return route.continue();
        return route.fulfill({
          json: params.has("after")
            ? { items: [extraAlbum], next: null }
            : { items: [chosenAlbum], next: chosenAlbum.id },
        });
      },
    );
    const visibleItems = [
      "sintetis-a.png",
      "sintetis-b.png",
      ...Array.from({ length: 11 }, (_, index) => `sintetis-${index + 3}.png`),
    ].map((name) => ({
      id: randomUUID(),
      name,
      mime: "image/png",
      byte_size: 200,
      status: "preview",
      attempts: 0,
      error_code: null,
      retryable: false,
    }));
    const importId = randomUUID();
    const batch = {
      status: "succeeded",
      total: 1,
      ready: 1,
      duplicates: 0,
      rejected: 0,
      created_at: "2026-12-27T03:00:00Z",
    };
    const job = { id: importId, batch, can_retry: false };
    let queued = false;
    let connected = true;
    let previewCount = 0;
    let pickerCount = 0;
    let finishPickerRequest: () => void = () => {};
    const pickerResponse = new Promise<void>((resolve) => {
      finishPickerRequest = resolve;
    });
    let failedPreview = false;
    let releaseStalledPreview: () => void = () => {};
    const stalledPreview = new Promise<void>((resolve) => {
      releaseStalledPreview = resolve;
    });
    let finishPreview: () => void = () => {};
    const previewResponse = new Promise<void>((resolve) => {
      finishPreview = resolve;
    });
    let finishThumbnail: () => void = () => {};
    const thumbnailResponse = new Promise<void>((resolve) => {
      finishThumbnail = resolve;
    });
    const photo = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAACAAAAAYCAIAAAAUMWhjAAAAJElEQVR4nGNYHKhCU8QwasGoBaMWjFowasGoBaMWjFowNCwAAMX7SC60CEiiAAAAAElFTkSuQmCC",
      "base64",
    );
    await page.route("https://apis.google.com/js/api.js", (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `
        window.gapi = { load: (_name, opts) => opts.callback() };
        class PickerBuilder {
          setAppId() { return this; } setDeveloperKey() { return this; }
          setOAuthToken() { return this; } setOrigin() { return this; }
          setMaxItems(max) { if (max !== 20) throw Error('Incorrect Picker limit'); return this; }
          addView() { return this; } enableFeature() { return this; }
          setCallback(callback) { this.callback = callback; return this; }
          build() {
            const cancel = document.createElement('button');
            cancel.textContent = 'Batalkan di Google (fixture)';
            cancel.onclick = () => { cancel.remove(); this.callback({action: 'cancel'}); };
            return { setVisible: value => value ? document.body.append(cancel) : cancel.remove() };
          }
        }
        window.google = { picker: { PickerBuilder, Feature: {}, DocsView: class {
          setIncludeFolders() { return this; } setSelectFolderEnabled() { return this; }
        } } };
      `,
      }),
    );
    await page.route("**/api/drive/**", async (route) => {
      const { pathname } = new URL(route.request().url());
      if (
        pathname.endsWith("/connection") &&
        route.request().method() === "DELETE"
      ) {
        connected = false;
        return route.fulfill({ json: { provider_revoked: true } });
      }
      if (pathname.endsWith("/connection"))
        return route.fulfill({
          json: {
            oauth_enabled: true,
            public_enabled: true,
            picker_enabled: true,
            connected,
          },
        });
      if (pathname.endsWith("/picker")) {
        if (++pickerCount === 1) await pickerResponse;
        return route
          .fulfill({
            json: {
              access_token: "synthetic-picker",
              expires_in: 60,
              developer_key: "fixture-key",
              app_id: "12345",
            },
          })
          .catch(() => {});
      }
      if (pathname.endsWith("/preview")) {
        previewCount++;
        expect(pathname).toBe(`/api/drive/albums/${albumId}/preview`);
        if (
          route.request().postDataJSON().url ===
          "https://drive.google.com/drive/folders/empty-fixture"
        ) {
          return route.fulfill({
            json: { id: randomUUID(), items: [], skipped: 2, truncated: false },
          });
        }
        expect(route.request().postDataJSON()).toEqual({
          mode: "public",
          url: "https://drive.google.com/drive/folders/fixture",
        });
        if (!failedPreview) {
          failedPreview = true;
          await stalledPreview;
          return route.abort().catch(() => {});
        }
        await previewResponse;
        return route.fulfill({
          json: {
            id: importId,
            items: visibleItems,
            skipped: 1,
            truncated: false,
          },
        });
      }
      if (pathname.endsWith("/imports"))
        return route.fulfill({
          json: { items: queued ? [job] : [], next: null },
        });
      if (pathname.endsWith("/thumbnail")) {
        if (
          pathname ===
          `/api/drive/imports/${importId}/items/${visibleItems[0].id}/thumbnail`
        ) {
          await thumbnailResponse;
          return route.fulfill({ contentType: "image/png", body: photo });
        }
        return route.fulfill({ status: 404 });
      }
      if (pathname.endsWith(importId) && route.request().method() === "POST") {
        expect(route.request().postDataJSON()).toEqual({
          items: [visibleItems[1].id],
          attest: true,
        });
        queued = true;
        return route.fulfill({ status: 202, json: job });
      }
      if (pathname.endsWith(importId))
        return route.fulfill({
          json: {
            ...job,
            items: [{ ...visibleItems[1], status: "ready", attempts: 1 }],
          },
        });
      return route.abort();
    });

    await page.goto(
      `/admin/import/drive?event=${eventId}&album=${unknownAlbum}`,
    );
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Album tujuan tidak tersedia",
    );
    await expect(
      page.getByRole("link", { name: "Kembali ke album tujuan" }),
    ).toHaveCount(0);
    await page.goto(`/admin/import/drive?event=${eventId}&album=${albumId}`);
    await page.getByRole("link", { name: "Kembali ke album tujuan" }).click();
    await expect(page).toHaveURL(`/admin/events/${eventId}#album-${albumId}`);
    await page.goto(`/admin/import/drive?event=${eventId}&album=${albumId}`);
    await expect(
      page.getByRole("button", { name: "Hubungkan ulang" }),
    ).toBeEnabled();
    await page
      .getByLabel("Tautan file atau folder Google Drive")
      .fill("https://drive.google.com/drive/folders/fixture");
    const previewButton = page.getByRole("button", {
      name: "Tinjau daftar foto",
    });
    await previewButton.hover();
    await expect(previewButton).toHaveCSS("cursor", "pointer");
    await expect(previewButton).toHaveAttribute("aria-busy", "false");
    await previewButton.click();
    try {
      await expect(
        page.getByRole("alert").filter({ hasText: "Waktu permintaan habis" }),
      ).toBeVisible({ timeout: 35_000 });
    } finally {
      releaseStalledPreview();
    }
    await expect(previewButton).toBeEnabled();
    await previewButton.click();
    try {
      const pendingPreview = page.getByRole("button", {
        name: "Memeriksa sumber…",
      });
      await expect(pendingPreview).toBeDisabled();
      await expect(pendingPreview).toHaveAttribute("aria-busy", "true");
      await expect(pendingPreview).toHaveCSS("cursor", "progress");
    } finally {
      finishPreview();
    }
    await expect(
      page.getByRole("heading", { name: "Tinjau foto sebelum import" }),
    ).toBeVisible();
    const grid = page.getByRole("list", { name: "Daftar foto Drive" });
    await grid.scrollIntoViewIfNeeded();
    try {
      await expect(
        grid.locator("li").first().locator('[aria-busy="true"]'),
      ).toBeVisible();
      await expect(
        grid.getByText("Pratinjau tidak tersedia").first(),
      ).toBeVisible();
    } finally {
      finishThumbnail();
    }
    const enlarge = grid.getByRole("button", {
      name: "Perbesar sintetis-a.png",
    });
    await enlarge.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "sintetis-a.png" });
    await expect(
      dialog.getByRole("img", { name: "sintetis-a.png" }),
    ).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Tutup" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(enlarge).toBeFocused();
    const consent = page.getByRole("checkbox", { name: /Saya memiliki izin/ });
    const importButton = page.getByRole("button", { name: "Mulai import" });
    const reviewSection = page.getByRole("region", {
      name: "Tinjau foto sebelum import",
    });
    await page.getByRole("button", { name: "Pilih semua foto" }).click();
    await expect(
      page.getByText("13 dari 13 foto dipilih · Total 2,54 KiB"),
    ).toBeVisible();
    await expect(
      grid.getByRole("checkbox", { name: /sintetis-a.png/ }),
    ).toBeChecked();
    await consent.check();
    await expect(importButton).toBeEnabled();
    await reviewSection.getByRole("button", { name: "Berikutnya" }).click();
    await expect(
      grid.getByRole("checkbox", { name: /sintetis-13.png/ }),
    ).toBeChecked();
    await grid.getByRole("checkbox", { name: /sintetis-13.png/ }).uncheck();
    await expect(consent).not.toBeChecked();
    await consent.check();
    await page.getByRole("button", { name: "Batalkan semua" }).click();
    await expect(
      page.getByText("0 dari 13 foto dipilih · Total 0 B"),
    ).toBeVisible();
    await expect(consent).not.toBeChecked();
    await expect(importButton).toBeDisabled();
    await reviewSection.getByRole("button", { name: "Sebelumnya" }).click();
    await expect(
      grid.getByRole("checkbox", { name: /sintetis-a.png/ }),
    ).not.toBeChecked();
    await page.getByRole("button", { name: "Batalkan tinjauan" }).click();
    await expect(reviewSection).toBeHidden();
    await expect(
      page.getByLabel("Tautan file atau folder Google Drive"),
    ).toBeFocused();
    await previewButton.click();
    await page.getByRole("checkbox", { name: /sintetis-b.png/ }).focus();
    await page.keyboard.press("Space");
    await expect(
      page.getByRole("button", { name: "Mulai import" }),
    ).toBeDisabled();
    await consent.check();
    await page
      .getByRole("navigation", { name: "Halaman daftar" })
      .getByRole("button", { name: "Berikutnya" })
      .click();
    await expect(
      page
        .getByRole("combobox", { name: "Album tujuan" })
        .getByRole("option", { name: extraAlbum.title }),
    ).toHaveCount(1);
    await expect(importButton).toBeEnabled();
    const pickerButton = page.getByRole("button", {
      name: "Pilih foto melalui Google Picker",
    });
    await pickerButton.click();
    try {
      await expect(importButton).toBeDisabled();
      await page
        .getByRole("button", { name: "Batalkan pemilihan Picker" })
        .click();
    } finally {
      finishPickerRequest();
    }
    await expect(importButton).toBeEnabled();
    await pickerButton.click();
    await page
      .getByRole("button", { name: "Batalkan di Google (fixture)" })
      .click();
    await expect(importButton).toBeEnabled();
    expect(previewCount).toBe(3);
    expect(queued).toBe(false);
    for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
            .analyze()
        ).violations,
      ).toEqual([]);
      if (width === 390 || width === 1440) {
        await page.screenshot({
          path: testInfo.outputPath(`drive-review-${width}.png`),
          fullPage: true,
        });
      }
    }
    await page.getByRole("button", { name: "Mulai import" }).click();
    await expect(
      page.getByRole("progressbar", { name: "Progres import Drive" }),
    ).toHaveAttribute("value", "1");
    await expect(
      page.getByRole("list", { name: "Status setiap file" }),
    ).toContainText("sintetis-b.png");
    await expect(
      page.getByRole("list", { name: "Status setiap file" }),
    ).not.toContainText("sintetis-a.png");
    await page
      .getByLabel("Tautan file atau folder Google Drive")
      .fill("https://drive.google.com/drive/folders/empty-fixture");
    await previewButton.click();
    await expect(
      reviewSection.getByText(
        "Belum ada foto yang dapat diimpor dari sumber ini.",
      ),
    ).toBeVisible();
    await expect(
      reviewSection.getByRole("button", { name: "Mulai import" }),
    ).toHaveCount(0);
    await reviewSection
      .getByRole("button", { name: "Batalkan tinjauan" })
      .click();
    await expect(
      page.getByRole("progressbar", { name: "Progres import Drive" }),
    ).toHaveAttribute("value", "1");
    await expect(page.getByText("Akses Google Drive aktif.")).toBeVisible();
    await page.getByRole("button", { name: "Putuskan Google Drive" }).click();
    await expect(page.getByText("Akses Google Drive dilepas.")).toBeVisible();
    await expect(page.getByText("Akses Google Drive aktif.")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Hubungkan Google Drive" }),
    ).toBeEnabled();
    expect(pageErrors).toEqual([]);
  } finally {
    await Promise.all([admin.close(), client.close()]);
  }
});
