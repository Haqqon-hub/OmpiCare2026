import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Peran } from "@/lib/supabase/types";

const PROTECTED_PREFIXES: Array<{ prefix: string; allowed: Peran[] }> = [
  { prefix: "/admin", allowed: ["admin", "puskesmas"] },
  { prefix: "/sppg", allowed: ["sppg", "admin"] },
  { prefix: "/sekolah", allowed: ["sekolah", "guru", "puskesmas", "admin"] },
];

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options: CookieOptions;
        }>
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  // Note: /sppg/[id] adalah halaman profil publik SPPG, sedangkan /sppg (exact) atau /sppg/dashboard adalah dashboard SPPG.
  const isPublicSppgProfile =
    pathname.startsWith("/sppg/") &&
    !pathname.startsWith("/sppg/dashboard") &&
    !pathname.startsWith("/sppg/kasus");

  if (!isPublicSppgProfile) {
    const matchedRule = PROTECTED_PREFIXES.find(
      (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
    );

    if (matchedRule) {
      if (!user) {
        const loginUrl = request.nextUrl.clone();
        loginUrl.pathname = "/masuk";
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("peran")
        .eq("id", user.id)
        .maybeSingle();

      const userRole = (profile?.peran as Peran | undefined) ?? "publik";
      if (!matchedRule.allowed.includes(userRole)) {
        const forbiddenUrl = request.nextUrl.clone();
        forbiddenUrl.pathname = "/";
        forbiddenUrl.searchParams.set("error", "akses_ditolak");
        return NextResponse.redirect(forbiddenUrl);
      }
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
