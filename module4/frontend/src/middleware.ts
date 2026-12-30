import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '@/lib/auth/jwt';

const PROTECTED_PREFIXES = [
  '/dashboard', '/profile', '/admin', '/events', '/my-events',
  '/training-points', '/complaints', '/point-weights',
  '/notifications', '/reports', '/backups',
];
const AUTH_ROUTES = ['/login'];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isAuthRoute(pathname: string): boolean {
  return AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
}

function getPublicOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host');
  if (host) {
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const proto =
      forwardedProto ||
      (forwardedHost ? 'https' : request.nextUrl.protocol.replace(':', '') || 'http');
    return `${proto}://${host}`;
  }
  return request.nextUrl.origin;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;
  const payload = token ? await verifyAuthToken(token) : null;
  const origin = getPublicOrigin(request);

  if (isProtectedPath(pathname) && !payload) {
    const loginUrl = new URL('/login', origin);
    const callbackUrl = `${pathname}${search}`;
    if (callbackUrl && callbackUrl !== '/dashboard') {
      loginUrl.searchParams.set('callbackUrl', callbackUrl);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthRoute(pathname) && payload) {
    return NextResponse.redirect(new URL('/dashboard', origin));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
