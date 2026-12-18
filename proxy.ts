import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { getSessionUser } from "@/lib/auth/current-user";

const PUBLIC_ONLY_PATHS = ["/", "/signup"];

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const hasValidSession = Boolean(await getSessionUser(token));
  const { pathname } = request.nextUrl;

  if (token && !hasValidSession) {
    const response = pathname.startsWith("/dashboard")
      ? NextResponse.redirect(new URL("/", request.url))
      : NextResponse.next();
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }

  if (!hasValidSession && pathname.startsWith("/dashboard")) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (hasValidSession && request.method === "GET" && PUBLIC_ONLY_PATHS.includes(pathname)) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/signup", "/dashboard/:path*"],
};
