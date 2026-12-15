import { expect, test } from "@playwright/test";

test.describe("authentication shell", () => {
  test("redirects unauthenticated visitors to the login page", async ({ page }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("renders the login form and landing-page link", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Email address")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Landing page/i })).toHaveAttribute("href", "/");
  });

  test("renders the registration form and landing-page link", async ({ page }) => {
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Landing page/i })).toHaveAttribute("href", "/");
  });

  test("shows the public landing page with sign-in and onboarding actions", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Empowering Agriculture with Intelligent Solar Infrastructure/i })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign In" }).first()).toHaveAttribute("href", "/login");
    await expect(page.getByRole("link", { name: "Get Started" }).first()).toHaveAttribute("href", "/register");
    await expect(page.getByRole("link", { name: "Create Your Account" })).toHaveAttribute("href", "/register");
  });
});
