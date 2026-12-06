import fs from "fs";
import path from "path";
import type { Page } from "@playwright/test";
import { expectLoginFormReady, expectLoginSucceeded } from "./authAssertions";

const CONSENT_KEY = "cookie-consent";
const CONSENT_VERSION = "1.0";

function getFullConsent() {
  return {
    necessary: true,
    preferences: true,
    analytics: true,
    marketing: true,
    timestamp: Date.now(),
    version: CONSENT_VERSION,
  };
}

export async function loginAndStoreState({
  page,
  email,
  password,
  authFile,
  successUrl,
  label,
}: {
  page: Page;
  email: string;
  password: string;
  authFile: string;
  successUrl: RegExp;
  label: string;
}) {
  fs.mkdirSync(path.dirname(authFile), { recursive: true });

  // Set cookie consent in localStorage to avoid banner intercepting clicks
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate((consent) => {
    localStorage.setItem("cookie-consent", JSON.stringify(consent));
  }, getFullConsent());

  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await expectLoginFormReady(page);

  await page.getByTestId("login-input-email").fill(email);
  await page.getByTestId("login-input-password").fill(password);
  await page.getByTestId("login-submit").click();

  await expectLoginSucceeded(page, successUrl, label);

  await page.context().storageState({ path: authFile });
}