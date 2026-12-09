import { cleanupPlaywrightService } from "./utils/testServiceCleanup";
import { cleanupPlaywrightReviews } from "./utils/testReviewCleanup";

export default async function globalSetup() {
  // Clean PW service data + reviews once per run (leftovers from interrupted runs).
  // Per-file hooks raced with parallel workers — see global.teardown.ts.
  try {
    await cleanupPlaywrightService("PW");
  } catch (e) {
    console.warn("Global setup service cleanup failed:", e);
  }
  try {
    await cleanupPlaywrightReviews("PW");
  } catch (e) {
    console.warn("Global setup reviews cleanup failed:", e);
  }

  console.log("────────────────────────────");
  console.log("Environment:", process.env.PLAYWRIGHT_BASE_URL);
  console.log("Build:", process.env.NEXT_PUBLIC_APP_VERSION);
  console.log("────────────────────────────");
}