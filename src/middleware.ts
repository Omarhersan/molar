import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ROUTE_PERMISSIONS, API_ROUTE_PERMISSIONS, DEFAULT_REDIRECT, type Role } from "@/config/permissions";
import { rateLimit } from "@/lib/rate-limit";

const PUBLIC_ROUTES = [
  "/login",
  "/signup",
  "/auth/callback",
  "/registro-paciente",
  "/api/auth/login",
  "/api/auth/signup",
  "/api/public/",
];

const RATE_LIMITS: Record<string, { max: number; windowMs: number }> = {
  '/api/auth/login': { max: 5, windowMs: 60_000 },
  '/api/auth/signup': { max: 3, windowMs: 60_000 },
  '/api/public/pacientes': { max: 30, windowMs: 60_000 },
  '/api/public/antecedentes': { max: 20, windowMs: 60_000 },
};

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const pathname = request.nextUrl.pathname;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Rate limiting
  const rateLimitConfig = Object.entries(RATE_LIMITS).find(([route]) => pathname.startsWith(route));
  if (rateLimitConfig) {
    const [route, config] = rateLimitConfig;
    const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || request.headers.get('x-real-ip') || 'unknown';
    const result = rateLimit(`${route}:${clientIp}`, config.max, config.windowMs);
    if (!result.allowed) {
      return new Response(JSON.stringify({ error: 'Too many requests' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', 'Retry-After': '60' },
      });
    }
  }

  // Public routes
  const isPublic = PUBLIC_ROUTES.some(route => pathname.startsWith(route))
    || pathname === "/";
  if (isPublic) return supabaseResponse;

  // Auth check
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    if (pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'No autenticado' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('expired', 'true');
    return NextResponse.redirect(url);
  }

  // Get user role + org
  const { data: userData } = await supabase
    .from('usuarios')
    .select('rol, organization_id')
    .eq('id', user.id)
    .single();

  if (!userData?.rol) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  const role = userData.rol as Role;

  // API route permission check
  if (pathname.startsWith('/api/')) {
    const isAuthApi = pathname.startsWith('/api/auth/');
    if (!isAuthApi) {
      let allowedRoles: Role[] | undefined;
      let longestMatch = 0;
      for (const [route, roles] of Object.entries(API_ROUTE_PERMISSIONS)) {
        if (pathname.startsWith(route) && route.length > longestMatch) {
          longestMatch = route.length;
          allowedRoles = roles;
        }
      }
      if (!allowedRoles || !allowedRoles.includes(role)) {
        return new Response(JSON.stringify({ error: 'Forbidden' }), {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }
  } else {
    // Page route permission check
    let allowedRoles: Role[] | undefined;
    let longestMatch = 0;
    for (const [route, roles] of Object.entries(ROUTE_PERMISSIONS)) {
      if (pathname.startsWith(route) && route.length > longestMatch) {
        longestMatch = route.length;
        allowedRoles = roles;
      }
    }
    if (allowedRoles && !allowedRoles.includes(role)) {
      const url = request.nextUrl.clone();
      url.pathname = DEFAULT_REDIRECT[role] || '/';
      return NextResponse.redirect(url);
    }
  }

  // Set org header for downstream use
  supabaseResponse.headers.set('x-organization-id', userData.organization_id);

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
