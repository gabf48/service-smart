import { execFileSync } from "node:child_process";
import { cleanupPlaywrightService } from "./utils/testServiceCleanup";
import { cleanupPlaywrightReviews } from "./utils/testReviewCleanup";

/**
 * Runs once after the whole test run (not per worker/file).
 * Per-file beforeAll/afterAll cleanup deleted PW rows belonging to tests
 * still in flight on other workers, causing FK violations and missing data.
 */
export default async function globalTeardown() {
  try {
    await cleanupPlaywrightService("PW");
  } catch (e) {
    console.warn("Global teardown service cleanup failed:", e);
  }
  try {
    await cleanupPlaywrightReviews("PW");
  } catch (e) {
    console.warn("Global teardown reviews cleanup failed:", e);
  }
  // Post-test script: deletes guest-test reviews ("Playwright Guest …" /
  // "Automated guest review …") that the PW-prefix predicates above miss.
  // Also runnable standalone against live: npm run test:e2e:post-cleanup
  try {
    execFileSync(
      process.execPath,
      ["scripts/post-test-cleanup-reviews.mjs"],
      { stdio: "inherit" }
    );
  } catch (e) {
    console.warn("Post-test reviews cleanup script failed:", e);
  }
}
