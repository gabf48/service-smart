import { createBrowserClient } from "@supabase/ssr";


const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Create browser client with cookie handler for app domain cookie sync
// This ensures cookies are set on the app domain (service-smart.ro) so middleware can read them
export const supabase = createBrowserClient(supabaseUrl, supabaseKey, {
  cookies: {
    getAll() {
      if (typeof document === "undefined") return [];
      return document.cookie.split("; ").map(cookie => {
        const [name, ...valueParts] = cookie.split("=");
        return { name: name.trim(), value: valueParts.join("=") };
      });
    },
    setAll(cookiesToSet) {
      if (typeof document === "undefined") return;
      cookiesToSet.forEach(({ name, value, options }) => {
        let cookieString = `${name}=${value}`;
        if (options?.maxAge) cookieString += `; Max-Age=${options.maxAge}`;
        if (options?.domain) cookieString += `; Domain=${options.domain}`;
        if (options?.path) cookieString += `; Path=${options.path}`;
        else cookieString += `; Path=/`;
        if (options?.secure) cookieString += `; Secure`;
        if (options?.sameSite) cookieString += `; SameSite=${options.sameSite}`;
        document.cookie = cookieString;
      });
    },
  },
});

// Expose supabase client on window for E2E test session capture
// Always expose in browser (not just test mode) so Playwright can poll session on production
if (typeof window !== "undefined") {
  (window as any).__supabase = supabase;
}
