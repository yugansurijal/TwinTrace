import fs from "node:fs";
import { execSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { startServer } from "../../src/app.js";

const ROOT = new URL("../../../", import.meta.url).pathname;
const DIST = `${ROOT}client/dist`;

async function ensureProductionBuild() {
  if (!fs.existsSync(`${DIST}/index.html`)) {
    console.log("[e2e] building the production client first…");
    execSync("npm run build", { cwd: ROOT, stdio: "inherit" });
  }
}

test("frontend end-to-end against the production build", async (t) => {
  await ensureProductionBuild();

  const dir = fs.mkdtempSync("/tmp/twintrace-e2e-");
  const handles = await startServer({
    port: 0,
    dbPath: `${dir}/db.sqlite`,
    clientDistDir: DIST,
    env: "development"
  });
  t.after(async () => {
    await handles.close();
  });

  const base = `http://127.0.0.1:${handles.config.port}`;
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  t.after(async () => {
    await browser.close();
  });

  const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1400, height: 900 } });
  const page = await context.newPage();
  t.after(async () => {
    await context.close();
  });

  const unique = Date.now();
  const email = `e2e${unique}@test.dev`;
  const password = "password123";

  await t.test("landing page renders the product story", async () => {
    await page.goto(base, { waitUntil: "domcontentloaded" });
    assert.match(await page.title(), /TwinTrace/);
    await page.getByText("How differential testing works").waitFor({ timeout: 10000 });
    assert.ok(await page.getByRole("link", { name: "Create an account" }).isVisible());
  });

  await t.test("registration through the UI lands on the dashboard", async () => {
    await page.goto(`${base}/register`, { waitUntil: "domcontentloaded" });
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL(`${base}/app`, { timeout: 10000 });
    await page.getByText("Dashboard", { exact: true }).first().waitFor({ timeout: 10000 });
    // Empty states, not fake numbers.
    await page.getByText("No experiments yet").waitFor({ timeout: 10000 });
  });

  await t.test("project creation through the UI", async () => {
    await page.goto(`${base}/app/projects`, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "Create project" }).click();
    await page.getByLabel("Name", { exact: true }).fill("E2E demo project");
    await page.getByLabel("Description").fill("Created by the end-to-end test");
    await page.getByRole("button", { name: "Create project" }).last().click();
    await page.getByRole("link", { name: "E2E demo project" }).first().waitFor({ timeout: 10000 });
  });

  await t.test("running the leaky signup experiment shows the FAIL verdict with evidence", async () => {
    await page.goto(`${base}/app/projects`, { waitUntil: "domcontentloaded" });
    await page.getByRole("link", { name: "Open", exact: true }).first().click();
    await page.getByRole("link", { name: "New experiment" }).click();
    // Scenario "Email + phone signup" is preselected (first radio card).
    await page.getByRole("button", { name: "Run four-run experiment" }).click();
    await page.waitForURL(/\/app\/experiments\/.+\/running/, { timeout: 10000 });
    await page.waitForURL(/\/app\/experiments\/[^/]+$/, { timeout: 120000 });
    await page.getByText("FAIL", { exact: true }).first().waitFor({ timeout: 15000 });
    // The evidence must name the unapproved destination.
    await page.getByText("analytics.test", { exact: false }).first().waitFor({ timeout: 10000 });
    await page.getByText("Suspected representation match", { exact: false }).first().waitFor({ timeout: 10000 });
  });

  await t.test("Authentication Lab lists scenarios and shows the OAuth flow diagram", async () => {
    await page.goto(`${base}/app/lab`, { waitUntil: "domcontentloaded" });
    await page.getByText("SIMULATED OAUTH PROVIDER").first().waitFor({ timeout: 10000 });
    await page.getByRole("link", { name: "Scenario details" }).first().click();
    await page.getByText("How the flow works").waitFor({ timeout: 10000 });
    const diagram = await page.locator("svg.flow-diagram").count();
    assert.ok(diagram >= 1, "flow diagram rendered");
    await page.getByText("Run plan").waitFor({ timeout: 10000 });
  });

  await t.test("running the OAuth scenario from the Lab produces a PASS (fixed variant)", async () => {
    await page.goto(`${base}/app/lab/oauth`, { waitUntil: "domcontentloaded" });
    await page.getByText("How the flow works").waitFor({ timeout: 10000 });
    await page.getByLabel("Variant").selectOption({ index: 1 }); // fixed
    await page.getByRole("button", { name: "Run experiment" }).click();
    await page.waitForURL(/\/app\/experiments\/.+\/running/, { timeout: 10000 });
    await page.waitForURL(/\/app\/experiments\/[^/]+$/, { timeout: 120000 });
    await page.getByText("PASS", { exact: true }).first().waitFor({ timeout: 15000 });
    await page.getByText("Expected protocol randomness", { exact: false }).first().waitFor({ timeout: 15000 });
  });

  await t.test("history and reports pages list the experiments with downloads", async () => {
    await page.goto(`${base}/app/experiments`, { waitUntil: "domcontentloaded" });
    await page.getByText("Experiment history").first().waitFor({ timeout: 10000 });
    await page.locator("tbody tr").first().waitFor({ timeout: 15000 });
    const rows = await page.locator("tbody tr").count();
    assert.ok(rows >= 2, `both experiments are listed (found ${rows})`);

    await page.goto(`${base}/app/reports`, { waitUntil: "domcontentloaded" });
    await page.getByText("Reports").first().waitFor({ timeout: 10000 });
    const jsonLinks = await page.locator('a:has-text("JSON")').count();
    const pdfLinks = await page.locator('a:has-text("PDF")').count();
    assert.ok(jsonLinks >= 2 && pdfLinks >= 2, "download interfaces are present");
  });

  await t.test("settings page allows a password change", async () => {
    await page.goto(`${base}/app/settings`, { waitUntil: "domcontentloaded" });
    await page.getByLabel("Current password").fill(password);
    await page.getByLabel("New password").fill("newpassword456");
    await page.getByRole("button", { name: "Change password" }).click();
    await page.getByText("Password changed", { exact: false }).waitFor({ timeout: 10000 });
  });

  await t.test("sign out returns to the public site and login works with the new password", async () => {
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.waitForURL(`${base}/login`, { timeout: 10000 });
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password").fill("newpassword456");
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(`${base}/app`, { timeout: 10000 });
    await page.getByText("Recent experiment activity").waitFor({ timeout: 10000 });
    // Real data from the earlier runs is shown, never fake statistics.
    const completed = await page.locator(".stat-card .value").first().textContent();
    assert.equal(completed.trim(), "1", "project count reflects actual data");
  });

  await t.test("protected routes redirect anonymous visitors to login", async () => {
    const anonymous = await browser.newContext({ viewport: { width: 1200, height: 800 } });
    const anonPage = await anonymous.newPage();
    await anonPage.goto(`${base}/app`, { waitUntil: "domcontentloaded" });
    await anonPage.waitForURL(`${base}/login`, { timeout: 10000 });
    await anonymous.close();
  });
});
