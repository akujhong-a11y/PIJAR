import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

const accessibilityTags = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
];
const viewportWidths = [320, 360, 390, 768, 1024, 1440, 1920];

async function checkLayout(page: Page, testInfo: TestInfo, screen: string) {
  for (const width of viewportWidths) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      `${screen} overflow at ${width}px`,
    ).toBeLessThanOrEqual(width);
    expect(
      (await new AxeBuilder({ page }).withTags(accessibilityTags).analyze())
        .violations,
      `${screen} accessibility at ${width}px`,
    ).toEqual([]);
    if (width === 390 || width === 1440) {
      await page.screenshot({
        path: testInfo.outputPath(`${screen}-${width}.png`),
        fullPage: true,
      });
    }
  }
}

test("guest access redirects to the login page with an internal return path", async ({
  page,
}) => {
  await page.goto("/");
  const guestLogo = page.getByRole("link", { name: "PIJAR, beranda" });
  const signIn = page
    .getByRole("navigation", { name: "Navigasi utama" })
    .getByRole("link", { name: "Masuk", exact: true });
  await expect(guestLogo).toHaveAttribute("href", "/");
  await expect(signIn).toBeVisible();
  await page.context().addCookies([
    {
      url: new URL(page.url()).origin,
      name: "pijar_session",
      value: randomBytes(32).toString("base64url"),
      httpOnly: true,
    },
  ]);
  await page.reload();
  await expect(guestLogo).toHaveAttribute("href", "/");
  await expect(signIn).toBeVisible();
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
    await expect(page.locator('input[name="next"]')).toHaveValue(`/${portal}`);
  }
});

test("login and access denied are responsive and keyboard accessible", async ({
  page,
  request,
}, testInfo) => {
  await page.setViewportSize({ width: 320, height: 850 });
  await page.goto("/login");
  await expect(
    page.getByRole("heading", { name: "Masuk ke PIJAR" }),
  ).toBeVisible();
  const button = page.getByRole("button", { name: "Lanjutkan dengan Google" });
  await expect(button).toBeVisible();
  await button.hover({ force: true });
  await expect(button).toHaveAttribute("aria-busy", "false");
  await expect(button).not.toHaveCSS("cursor", "progress");
  await expect(page.locator('input[name="next"]')).toHaveCount(0);
  await page.goto("/login?next=https://example.test");
  await expect(page.locator('input[name="next"]')).toHaveCount(0);
  await page.goto("/login");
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
    // Exercise the pending UI without submitting to the external provider.
    await page.locator("main form").evaluate((form) => {
      form.addEventListener("submit", (event) => event.preventDefault(), {
        once: true,
      });
    });
    await button.click();
    const pending = page.getByRole("button", {
      name: "Menghubungkan ke Google…",
    });
    await expect(pending).toBeDisabled();
    await expect(pending).toHaveAttribute("aria-busy", "true");
    await expect(pending).toHaveCSS("cursor", "progress");
    await page.goto("/login");
  }
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Lompat ke konten" });
  await expect(skip).toBeFocused();
  expect(
    await skip.evaluate((node) => node.getBoundingClientRect().bottom),
  ).toBeLessThanOrEqual(
    await page
      .getByRole("banner")
      .evaluate((node) => node.getBoundingClientRect().top),
  );
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  await page.getByRole("main").blur();
  await checkLayout(page, testInfo, "login");
  await page.goto("/access-denied");
  await expect(
    page.getByRole("heading", { name: "Akses ditolak" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Kembali ke beranda" }),
  ).toBeVisible();
  await checkLayout(page, testInfo, "access-denied");
});

test("isolated cookie sessions enforce portal roles and logout in the browser", async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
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
    ["superadmin", "/superadmin", "/admin", "Ringkasan platform"],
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
      const mainNav = page.getByRole("navigation", { name: "Navigasi utama" });
      const signIn = mainNav.getByRole("link", { name: "Masuk", exact: true });
      const logo = page.getByRole("link", { name: "PIJAR, portal akun" });
      await expect(logo).toHaveAttribute("href", allowed);
      await expect(signIn).toHaveCount(0);
      await mainNav.getByRole("link", { name: "Status layanan" }).click();
      await expect(page).toHaveURL(/\/status$/);
      await expect(signIn).toHaveCount(0);
      await logo.click();
      await expect(page).toHaveURL(new URL(allowed, fixtureUrl).href);
      await page.reload();
      await expect(logo).toHaveAttribute("href", allowed);
      await expect(signIn).toHaveCount(0);
      await page.goto("/");
      await expect(logo).toHaveAttribute("href", allowed);
      await expect(signIn).toHaveCount(0);
      await expect(
        page.getByRole("link", { name: "Buka portal akun" }),
      ).toHaveAttribute("href", allowed);
      await expect(
        page.getByRole("link", { name: "Masuk ke PIJAR" }),
      ).toHaveCount(0);
      await logo.click();
      await expect(page).toHaveURL(new URL(allowed, fixtureUrl).href);
      expect(
        (await context.cookies(fixtureUrl)).some(
          ({ name, value }) =>
            name === "pijar_session" && value === fixture[role],
        ),
      ).toBe(true);
      await expect(page.getByRole("heading", { name: title })).toBeVisible();
      await checkLayout(page, testInfo, role);
      const workspace = page.getByRole("main");
      const sidebar = workspace.getByRole("complementary");
      const titleHeading = workspace.getByRole("heading", { name: title });
      if (role !== "client") {
        const desktopSidebar = await sidebar.boundingBox();
        const desktopHeading = await titleHeading.boundingBox();
        expect(desktopSidebar!.x + desktopSidebar!.width).toBeLessThan(
          desktopHeading!.x,
        );
        await page.setViewportSize({ width: 320, height: 850 });
        const mobileSidebar = await sidebar.boundingBox();
        const mobileHeading = await titleHeading.boundingBox();
        expect(mobileSidebar!.y + mobileSidebar!.height).toBeLessThan(
          mobileHeading!.y,
        );
      }
      await expect(
        workspace.getByText("Role global", { exact: true }),
      ).toHaveCount(0);
      if (role === "superadmin") {
        const status = workspace.getByRole("region", { name: "Status sistem" });
        await expect(
          status.getByText("API terhubung", { exact: true }),
        ).toBeVisible();
        await expect(
          status.getByRole("link", { name: "Buka status layanan" }),
        ).toHaveAttribute("href", "/status");
        const grants = workspace.getByRole("region", {
          name: "Hak akses platform",
        });
        await expect(grants).toContainText("Mengelola status akun");
        await expect(
          grants.getByText("platform:accounts:manage", { exact: true }),
        ).toHaveCount(0);
        const permissionsLink = sidebar
          .getByRole("navigation", { name: "Navigasi superadmin" })
          .getByRole("link", { name: "Hak akses" });
        await permissionsLink.focus();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/superadmin#izin-sistem$/);
        await expect(permissionsLink).toHaveAttribute(
          "aria-current",
          "location",
        );
        await expect(grants).toBeFocused();
      } else if (role === "admin") {
        const organizations = workspace.getByRole("region", {
          name: "Organisasi yang Anda kelola",
        });
        await expect(organizations).toContainText(
          "Fixture Browser Organization",
        );
        await expect(organizations).toContainText("ADMIN aktif");
        await expect(
          workspace.getByText("Fixture Disabled Membership"),
        ).toHaveCount(0);
        const organizationLink = sidebar
          .getByRole("navigation", { name: "Navigasi penyelenggara" })
          .getByRole("link", {
            name: "Fixture Browser Organization",
            exact: true,
          });
        await organizationLink.focus();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/admin#organisasi-[\da-f-]+$/);
        await expect(organizations.getByRole("listitem").first()).toBeFocused();
        await page.goto("/client");
        await expect(workspace.getByRole("complementary")).toHaveCount(0);
        await expect(
          workspace.getByText("Fixture Browser Organization"),
        ).toHaveCount(0);
        await expect(
          workspace.getByRole("link", { name: /ADMIN/ }),
        ).toHaveCount(0);
      } else {
        await expect(sidebar).toHaveCount(0);
        await expect(
          workspace.getByRole("img", { name: /kursi rotan/ }),
        ).toBeVisible();
        const clientNav = workspace.getByRole("navigation", {
          name: "Navigasi peserta",
        });
        const homeLink = clientNav.getByRole("link", { name: "Beranda" });
        const accessLink = clientNav.getByRole("link", { name: "Akses saya" });
        await page.setViewportSize({ width: 320, height: 850 });
        expect((await homeLink.boundingBox())?.y).toBe(
          (await accessLink.boundingBox())?.y,
        );
        await accessLink.focus();
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/client#akses-saya$/);
        await expect(
          workspace.getByRole("region", { name: "Akses saya" }),
        ).toBeFocused();
        await expect(
          workspace.getByRole("heading", {
            name: "Dokumentasi acara belum tersedia",
          }),
        ).toBeVisible();
        await page.goto("/superadmin");
        await expect(page).toHaveURL(/\/access-denied$/);
      }
      await page.goto(denied);
      await expect(page).toHaveURL(/\/access-denied$/);
      await expect(logo).toHaveAttribute("href", allowed);
      await expect(signIn).toHaveCount(0);
      await logo.click();
      const workspaceMenu = workspace.getByText("Menu akun", { exact: true });
      await workspaceMenu.focus();
      await page.keyboard.press("Enter");
      await expect(
        workspace.getByRole("button", { name: "Keluar" }),
      ).toBeVisible();
      await workspace
        .getByRole("link", { name: "Profil saya", exact: true })
        .click();
      await expect(page).toHaveURL(/\/profile$/);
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
      await checkLayout(page, testInfo, `profile-${role}`);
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
      } else {
        await expect(adminLink).toHaveCount(0);
      }
      const menu = page.getByText("Menu akun", { exact: true });
      await menu.focus();
      await page.keyboard.press("Enter");
      await page.getByRole("button", { name: "Keluar" }).click();
      await expect(page).toHaveURL(/\/login\?notice=logout$/);
      await expect(
        page.getByRole("link", { name: "PIJAR, beranda" }),
      ).toHaveAttribute("href", "/");
      await expect(signIn).toBeVisible();
      expect(
        (await context.cookies(fixtureUrl)).some(
          ({ name }) => name === "pijar_session",
        ),
      ).toBe(false);
      await page.goto(allowed);
      await expect(page).toHaveURL(/\/login\?notice=session/);
    } finally {
      await context.close();
    }
  }
});
