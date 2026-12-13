import { NextRequest, NextResponse } from "next/server"

const ACCESS_TOKEN_COOKIE = "accessToken"

type Role = "USER" | "ADMIN"

const decodeRole = (token?: string): Role | null => {
  if (!token) return null

  try {
    const payloadPart = token.split(".")[1]
    if (!payloadPart) return null

    const normalized = payloadPart.replace(/-/g, "+").replace(/_/g, "/")
    const padded = normalized.padEnd(
      normalized.length + ((4 - (normalized.length % 4)) % 4),
      "="
    )
    const payload = JSON.parse(atob(padded))

    if (payload.exp && Date.now() >= payload.exp * 1000) return null

    return payload.role === "ADMIN" ? "ADMIN" : "USER"
  } catch {
    return null
  }
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl
  const token = req.cookies.get(ACCESS_TOKEN_COOKIE)?.value
  const role = decodeRole(token)

  const isAuthPage = pathname === "/login" || pathname === "/signup"
  const isProtected = pathname.startsWith("/user") || pathname.startsWith("/admin")

  if (!role && isProtected) {
    const url = req.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  if (role && isAuthPage) {
    const url = req.nextUrl.clone()
    url.pathname = role === "ADMIN" ? "/admin" : "/user"
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/user/:path*", "/admin/:path*", "/login", "/signup"],
}
