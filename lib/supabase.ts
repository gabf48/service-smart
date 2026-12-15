import { createBrowserClient } from "@supabase/ssr";


const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createBrowserClient(supabaseUrl, supabaseKey);

// Expose supabase client on window for E2E test session capture
if (typeof window !== "undefined" && process.env.NODE_ENV === "test") {
  (window as any).__supabase = supabase;
}
