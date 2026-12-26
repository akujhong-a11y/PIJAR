import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const accessibilityTags = ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"];

test("guest access redirects to the login page with an internal return path", async ({
  page,
}) => {
  for (const portal of ["profile", "client", "admin", "superadmin"]) {
    await page.goto(`/${portal}`);
    await expect(page).toHaveURL(
      new RegExp(`/login\\?notice=session&next=/${portal}$`),
    );
    await expect(
      page.getByRole("heading", { name: "Masuk ke PIJAR" }),
    ).toBeVisible();
    await expect(
      page.getByText(/Sesi Anda mungkin telah berakhir/),
    ).toBeVisible();
  }
});

test("login and access denied are responsive and keyboard accessible", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Masuk ke PIJAR" }),
  ).toBeVisible();
  const button = page.getByRole("button", { name: "Lanjutkan dengan Google" });
  await expect(button).toBeVisible();
  if (process.env.PIJAR_TEST_GOOGLE_UNCONFIGURED === "1") {
    await expect(button).toBeDisabled();
    await expect(page.getByText(/belum dikonfigurasi/)).toBeVisible();
    const start = await request.get(
      "/api/auth/google?next=https://example.test",
      { maxRedirects: 0 },
    );
    expect(start.headers().location).toBe("/login?error=unavailable");
  } else if (await button.isEnabled()) {
    const action = await page.locator("form").getAttribute("action");
    const endpoint = new URL(action ?? "");
    expect(endpoint.pathname).toBe("/api/auth/google");
    const alias = new URL(endpoint);
    if (alias.hostname === "localhost") {
      alias.hostname = "127.0.0.1";
      alias.searchParams.set("next", "/admin");
      const start = await request.get(alias.href, { maxRedirects: 0 });
      expect(start.status()).toBe(303);
      expect(start.headers().location).toBe(
        new URL("/login?next=%2Fadmin", endpoint).href,
      );
      expect(start.headers()["set-cookie"]).toBeUndefined();
    }
    await page.goto("/api/auth/google/callback");
    await expect(page).toHaveURL(/\/login\?error=restart$/);
    await expect(
      page.getByRole("region", { name: "Masuk ke PIJAR" }).getByRole("alert"),
    ).toContainText("Mulai lagi di tab ini");
    await page.goto("/login");
  }
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Lompat ke konten" }),
  ).toBeFocused();
  expect(
    (await new AxeBuilder({ page }).withTags(accessibilityTags).analyze())
      .violations,
  ).toEqual([]);
  await page.goto("/access-denied");
  await expect(
    page.getByRole("heading", { name: "Akses ditolak" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Kembali ke beranda" }),
  ).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).withTags(accessibilityTags).analyze())
      .violations,
  ).toEqual([]);
});

test("isolated cookie sessions enforce portal roles and logout in the browser", async ({
  browser,
}) => {
  const fixtureUrl = process.env.PIJAR_AUTH_BROWSER_URL;
  if (!fixtureUrl)
    return test.skip(true, "Requires the isolated auth-browser Docker profile");
  const fixture = Object.fromEntries(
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
      input: JSON.stringify(fixture),
      encoding: "utf8",
    },
  );

  for (const [role, allowed, denied, title] of [
    ["client", "/client", "/admin", "Area peserta"],
    ["admin", "/admin", "/superadmin", "Area penyelenggara"],
    ["superadmin", "/superadmin", "/admin", "Area superadmin"],
  ]) {
    const context = await browser.newContext({ baseURL: fixtureUrl });
    try {
      await context.addCookies([
        {
          url: fixtureUrl,
          name: "pijar_session",
          value: fixture[role],
          httpOnly: true,
          sameSite: "Lax",
        },
      ]);
      const page = await context.newPage();
      await page.setViewportSize({ width: 320, height: 850 });
      await page.goto(allowed);
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(320);
      expect(
        (await new AxeBuilder({ page }).withTags(accessibilityTags).analyze())
          .violations,
      ).toEqual([]);
      if (role === "superadmin") {
        await expect(
          page.getByRole("region", { name: "Izin sistem" }),
        ).toContainText("platform:accounts:manage");
      } else if (role === "admin") {
        await expect(
          page.getByRole("region", { name: "Organisasi yang Anda kelola" }),
        ).toContainText("Fixture Browser Organization");
      } else {
        await expect(
          page.getByRole("region", { name: "Akses saya" }),
        ).toBeVisible();
        await page.goto("/superadmin");
        await expect(page).toHaveURL(/\/access-denied$/);
      }
      await page.goto(denied);
      await expect(page).toHaveURL(/\/access-denied$/);
      await page.goto("/profile");
      await expect(
        page.getByRole("heading", { name: "Profil saya" }),
      ).toBeVisible();
      const account = page.getByRole("region", { name: "Akun" });
      await expect(
        account.getByText("Role global", { exact: true }),
      ).toBeVisible();
      await expect(
        account.getByText(role === "superadmin" ? "SUPERADMIN" : "CLIENT", {
          exact: true,
        }),
      ).toBeVisible();
      await expect(account.getByText("Hak akses aktif")).toBeVisible();
      const adminLink = account.getByRole("link", {
        name: "ADMIN · Area penyelenggara organisasi",
      });
      if (role === "admin") {
        await expect(adminLink).toHaveAttribute("href", "/admin");
        const membership = page.getByRole("region", {
          name: "Keanggotaan organisasi",
        });
        await expect(
          membership.getByRole("heading", {
            name: "Fixture Browser Organization",
          }),
        ).toBeVisible();
        await expect(membership.getByText("Role organisasi")).toBeVisible();
        await expect(
          membership.getByText("ADMIN", { exact: true }),
        ).toBeVisible();
        await expect(membership.getByText("Status keanggotaan")).toBeVisible();
        await expect(
          membership.getByText("Aktif", { exact: true }),
        ).toBeVisible();
        await expect(
          membership.getByText("Fixture Disabled Membership"),
        ).toHaveCount(0);
        await expect(
          account.getByRole("link", { name: /^SUPERADMIN/ }),
        ).toHaveCount(0);
        await expect(
          page.evaluate(() => document.documentElement.scrollWidth),
        ).resolves.toBeLessThanOrEqual(320);
        expect(
          (await new AxeBuilder({ page }).withTags(accessibilityTags).analyze())
            .violations,
        ).toEqual([]);
      } else {
        await expect(adminLink).toHaveCount(0);
      }
      const menu = page.getByText("Menu akun", { exact: true });
      await menu.focus();
      await page.keyboard.press("Enter");
      await page.getByRole("button", { name: "Keluar" }).click();
      await expect(page).toHaveURL(/\/login\?notice=logout$/);
      await page.goto(allowed);
      await expect(page).toHaveURL(/\/login\?notice=session/);
    } finally {
      await context.close();
    }
  }
});
