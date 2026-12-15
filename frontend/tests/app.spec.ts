import { expect, test } from "@playwright/test";

test.describe("QT ERP Sprint 1 Shell", () => {
  test("renders login screen and switches between English and Marathi", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: "Sign in to QT ERP" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    await page.getByTestId("login-lang-mr").click();
    await expect(
      page.getByRole("heading", { name: "QT ERP मध्ये लॉगिन करा" }),
    ).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "mr");

    await page.getByTestId("login-lang-en").click();
    await expect(page.getByRole("heading", { name: "Sign in to QT ERP" })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
  });

  test("authenticates via FastAPI contract, renders dashboard, sidebar, and switches language", async ({
    page,
  }) => {
    await page.route("**/api/v1/auth/login", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: "test-jwt-token",
          token_type: "bearer",
          user: {
            id: 1,
            username: "admin",
            full_name: "System Administrator",
            email: "admin@qualitytraders.local",
            is_active: true,
            preferred_language: "en",
            role: "admin",
            permissions: ["dashboard:read", "users:read", "users:write"],
          },
        }),
      });
    });

    await page.route("**/api/v1/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: 1,
          username: "admin",
          full_name: "System Administrator",
          email: "admin@qualitytraders.local",
          is_active: true,
          preferred_language: "en",
          role: "admin",
          permissions: ["dashboard:read", "users:read", "users:write"],
        }),
      });
    });

    await page.route("**/api/v1/health", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          app_name: "QT ERP",
          version: "0.1.0",
          environment: "development",
          database: "connected",
          database_detail: "connected",
          timestamp: "2026-12-14T00:00:00Z",
        }),
      });
    });

    await page.route("**/api/v1/auth/me/language", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: 1,
          username: "admin",
          full_name: "System Administrator",
          email: "admin@qualitytraders.local",
          is_active: true,
          preferred_language: "mr",
          role: "admin",
          permissions: ["dashboard:read", "users:read", "users:write"],
        }),
      });
    });

    await page.goto("/");

    await page.getByLabel("Username").fill("admin");
    await page.getByLabel("Password").fill("TestPass123!");
    await page.getByTestId("login-submit").click();

    await expect(page.getByTestId("current-username")).toHaveText("admin");
    await expect(page.getByTestId("backend-status-badge")).toHaveText("Online");
    await expect(page.getByTestId("database-status-badge")).toHaveText("Connected");
    await expect(page.getByTestId("nav-dashboard")).toHaveAttribute("aria-current", "page");

    const navItems = [
      "dashboard",
      "billing",
      "inventory",
      "purchases",
      "customers",
      "suppliers",
      "reports",
      "settings",
    ];
    for (const item of navItems) {
      await expect(page.getByTestId(`nav-${item}`)).toBeVisible();
    }

    await page.getByTestId("nav-billing").click();
    await expect(page.getByTestId("nav-billing")).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("heading", { name: "Module Scheduled for Upcoming Sprint" }),
    ).toBeVisible();

    await page.getByTestId("nav-dashboard").click();
    await page.getByTestId("lang-mr").click();
    await expect(page.getByTestId("database-status-badge")).toHaveText("जोडलेले");
    await expect(page.locator("html")).toHaveAttribute("lang", "mr");
  });

  test("shows loading state and preserves token on temporary backend outage during hydration", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.sessionStorage.setItem("qt_erp_access_token", "persisted-token");
    });

    let meCalls = 0;
    await page.route("**/api/v1/auth/me", async (route) => {
      meCalls += 1;
      if (meCalls === 1) {
        await new Promise((r) => setTimeout(r, 200));
        await route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ detail: "Service temporarily unavailable" }),
        });
      } else {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: 1,
            username: "admin",
            full_name: "System Administrator",
            email: "admin@qualitytraders.local",
            is_active: true,
            preferred_language: "en",
            role: "admin",
            permissions: ["dashboard:read"],
          }),
        });
      }
    });

    await page.route("**/api/v1/health", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          app_name: "QT ERP",
          version: "0.1.0",
          environment: "development",
          database: "connected",
          database_detail: "connected",
          timestamp: "2026-12-14T00:00:00Z",
        }),
      });
    });

    await page.goto("/");

    // Loading state renders instead of flashing LoginPage
    await expect(page.getByTestId("auth-loading")).toBeVisible();

    // Temporary 503 shows retry screen instead of clearing credentials
    await expect(page.getByTestId("auth-hydration-error")).toBeVisible();
    await page.getByTestId("retry-hydration-button").click();

    // Recovery loads dashboard
    await expect(page.getByTestId("current-username")).toHaveText("admin");
  });

  test("switches to Sign Up tab, validates mismatch, and registers new viewer account", async ({
    page,
  }) => {
    await page.route("**/api/v1/health", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          status: "ok",
          app_name: "QT ERP",
          version: "0.1.0",
          environment: "development",
          database: "connected",
          database_detail: "connected",
          timestamp: "2026-12-15T00:00:00Z",
        }),
      });
    });

    await page.route("**/api/v1/auth/register", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: "new-user-jwt",
          token_type: "bearer",
          user: {
            id: 2,
            username: "rajesh_qt",
            full_name: "Rajesh Patil",
            email: "rajesh@qualitytraders.in",
            is_active: true,
            preferred_language: "en",
            role: "viewer",
            permissions: ["dashboard:read"],
          },
        }),
      });
    });

    await page.route("**/api/v1/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: 2,
          username: "rajesh_qt",
          full_name: "Rajesh Patil",
          email: "rajesh@qualitytraders.in",
          is_active: true,
          preferred_language: "en",
          role: "viewer",
          permissions: ["dashboard:read"],
        }),
      });
    });

    await page.goto("/");
    await expect(page.getByTestId("auth-api-status")).toHaveText("Online");
    await expect(page.getByTestId("auth-db-status")).toHaveText("Connected");

    await page.getByTestId("tab-signup").click();
    await expect(
      page.getByRole("heading", { name: "Create Operator Account" }),
    ).toBeVisible();

    await page.getByLabel("Full Name").fill("Rajesh Patil");
    await page.getByLabel("Username").fill("rajesh_qt");
    await page.getByLabel("Email (Optional)").fill("rajesh@qualitytraders.in");
    await page.locator("#signup-password").fill("Password123!");
    await page.locator("#signup-confirm").fill("Mismatch123!");
    await page.getByTestId("signup-submit").click();
    await expect(page.getByTestId("signup-error")).toHaveText("Passwords do not match.");

    await page.locator("#signup-confirm").fill("Password123!");
    await page.getByTestId("signup-submit").click();

    await expect(page.getByTestId("current-username")).toHaveText("rajesh_qt");
  });
});
