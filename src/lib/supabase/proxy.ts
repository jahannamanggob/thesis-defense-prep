import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const ADMIN_LOGIN = "/admin/login";
const PUBLIC_ROUTES = ["/", "/login", "/signup", "/forgot-password", "/reset-password", "/auth", ADMIN_LOGIN];
const AUTH_ONLY_ROUTES = ["/login", "/signup", "/forgot-password", ADMIN_LOGIN];

function matches(pathname: string, routes: string[]) {
  return routes.some((r) => (r === "/" ? pathname === "/" : pathname === r || pathname.startsWith(r + "/")));
}

/**
 * Refreshes the Supabase session cookie on every request and protects routes:
 *  - signed-out users are sent to /login
 *  - signed-in users are kept out of /login and /signup
 *  - only admins may open /admin/*; signed-out visitors to /admin/* go to the
 *    separate admin portal (/admin/login), never to the student login
 *  - deactivated accounts are signed out
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { pathname } = request.nextUrl;

  const redirect = (path: string, params?: Record<string, string>) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    Object.entries(params ?? {}).forEach(([k, v]) => url.searchParams.set(k, v));
    const res = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if (!user) {
    if (!matches(pathname, PUBLIC_ROUTES) && !pathname.startsWith("/api")) {
      return redirect(pathname.startsWith("/admin") ? ADMIN_LOGIN : "/login", { next: pathname });
    }
    return response;
  }

  const isAdminArea = pathname === "/admin" || (pathname.startsWith("/admin/") && pathname !== ADMIN_LOGIN);

  if (matches(pathname, AUTH_ONLY_ROUTES) || isAdminArea || pathname === "/dashboard" || pathname.startsWith("/api")) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .single();

    const isAdmin = profile?.role === "admin";
    if (profile && !profile.is_active) {
      await supabase.auth.signOut();
      return redirect(isAdmin ? ADMIN_LOGIN : "/login", { error: "deactivated" });
    }
    // Already signed in: keep users out of the login/sign-up pages.
    if (matches(pathname, AUTH_ONLY_ROUTES)) {
      return redirect(isAdmin ? "/admin" : "/dashboard");
    }
    // The admin area is enforced here (pages) and by RLS / is_admin() in the database (data).
    if (isAdminArea && !isAdmin) {
      return redirect("/dashboard");
    }
    if (pathname === "/dashboard" && isAdmin) {
      return redirect("/admin");
    }
  }

  return response;
}
