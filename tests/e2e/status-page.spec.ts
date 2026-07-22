import { test, expect } from "@playwright/test";

test("HealthChron startet und zeigt Server-/Datenbankstatus", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("HealthChron");
  await expect(page.getByRole("heading", { name: "HealthChron" })).toBeVisible();

  await expect(page.getByTestId("server-status")).toHaveText("ok");
  await expect(page.getByTestId("database-status")).toHaveText("ok");
  await expect(page.getByTestId("version")).toHaveText("0.1.0");
});
