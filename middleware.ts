import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  // 1) Canonical domain: force non-www + HTTPS (301 redirect)
  const host = request.headers.get("host") || "";
  const proto = request.headers.get("x-forwarded-proto") || "https";
  const url = request.nextUrl.clone();

  if (host.startsWith("www.")) {
    // Build the target explicitly: assigning `url.host` keeps the port that
    // Next inferred from the (possibly ported) Host header, which behind the
    // nginx proxy on :3000 produced redirects to "service-smart.ro:3000" —
    // a dead port. hostname + explicit strip drops it.
    const hostname = host.replace(/^www\./, "").replace(/:\d+$/, "");
    const target = new URL(
      request.nextUrl.pathname + request.nextUrl.search,
      `https://${hostname}`
    );
    return NextResponse.redirect(target, 301);
  }
  // Local development / Playwright run over plain http://localhost:3000 —
  // there is no TLS server there, so forcing https: would break the request.
  const isLocalHost = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host);
  if (proto === "http" && !isLocalHost) {
    url.protocol = "https:";
    return NextResponse.redirect(url, 301);
  }

  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            // Debug: log cookies being set by middleware
            console.log("[Middleware] Setting cookie:", name, options);
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // Refresh session if expired - required for Server Components
  const { data: { user }, error } = await supabase.auth.getUser();

  // Debug: log cookies and user
  const requestCookieNames = request.cookies.getAll().map(c => c.name);
  const responseCookieNames = response.cookies.getAll().map(c => c.name);
  console.log("MIDDLEWARE:", {
    path: request.nextUrl.pathname,
    host,
    user: user?.id?.slice(0, 8),
    userEmail: user?.email,
    error: error?.message,
    requestCookies: requestCookieNames,
    responseCookies: responseCookieNames
  });

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};