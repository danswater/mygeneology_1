import { type NextRequest, NextResponse } from 'next/server';
import { refreshSession } from '@/lib/supabase/proxy';

// Pages anyone may open. Everything else needs a signed-in visitor (INV-2).
const PUBLIC_PATHS = ['/sign-in', '/auth/confirm', '/offline'];

export async function proxy(request: NextRequest) {
  const { response, signedIn, outage } = await refreshSession(request);
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
  if (!signedIn && !isPublic) {
    // A session that could not be checked because Supabase is down is not a
    // signed-out visitor: show the Offline page, not Sign in (E01-REQ-32).
    return redirectTo(request, outage ? '/offline' : '/sign-in');
  }
  return response;
}

function redirectTo(request: NextRequest, pathname: string): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg).*)'],
};
