import { createBrowserClient } from "@supabase/ssr";


const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Custom cookie handler with debugging for E2E tests
// Ensures cookies are set on the correct domain and logs operations
const cookieHandler = {
  getAll() {
    if (typeof document === "undefined") return [];
    const cookies = document.cookie.split("; ").map((c) => {
      const [name, ...rest] = c.split("=");
      return { name: name.trim(), value: rest.join("=") };
    });
    // Debug: log cookies being read
    if (process.env.NODE_ENV !== "production") {
      console.log("[Supabase Client] getAll cookies:", cookies.map(c => c.name));
    }
    return cookies;
  },
  setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
    if (typeof document === "undefined") return;
    cookiesToSet.forEach(({ name, value, options }) => {
      const cookieOptions: Record<string, any> = {
        path: "/",
        sameSite: "lax",
        secure: window.location.protocol === "https:",
        ...options,
      };
      // Convert maxAge to expires
      if (cookieOptions.maxAge) {
        const date = new Date();
        date.setTime(date.getTime() + cookieOptions.maxAge * 1000);
        cookieOptions.expires = date.toUTCString();
        delete cookieOptions.maxAge;
      }
      let cookieString = `${name}=${value}`;
      Object.entries(cookieOptions).forEach(([key, val]) => {
        if (val === true) cookieString += `; ${key}`;
        else if (val !== false && val !== undefined) cookieString += `; ${key}=${val}`;
      });
      document.cookie = cookieString;
      // Debug: log cookies being set
      if (process.env.NODE_ENV !== "production") {
        console.log("[Supabase Client] setAll cookie:", name, cookieString);
      }
    });
  },
};

export const supabase = createBrowserClient(supabaseUrl, supabaseKey, {
  cookies: cookieHandler,
});

// Expose supabase client on window for E2E test session capture
// Always expose in browser (not just test mode) so Playwright can poll session on production
if (typeof window !== "undefined") {
  (window as any).__supabase = supabase;
}
