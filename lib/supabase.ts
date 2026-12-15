import { createBrowserClient } from "@supabase/ssr";


const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Use default cookie handler from @supabase/ssr which correctly handles
// HttpOnly + non-HttpOnly cookie splitting for session persistence.
// Cookies are set on the current domain (app domain) automatically.
export const supabase = createBrowserClient(supabaseUrl, supabaseKey);

// Expose supabase client on window for E2E test session capture
// Always expose in browser (not just test mode) so Playwright can poll session on production
if (typeof window !== "undefined") {
  (window as any).__supabase = supabase;
  // Debug: log when supabase client is created
  console.log("[Supabase Client] Initialized on window");
}
