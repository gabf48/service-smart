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
}
