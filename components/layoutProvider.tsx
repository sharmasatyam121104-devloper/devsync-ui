'use client'
import { FC, ReactNode, useCallback, useEffect, useRef, useState } from "react"
import { useRouter, usePathname } from "next/navigation"
import { getSession } from "@/lib/getSession"
import ServerLoading, { type ServerLoadingStatus } from "@/components/ServerLoading"

interface Props {
  children: ReactNode
  role?: "USER" | "ADMIN" // optional role restriction
}

export interface Session {
  id: string
  email: string
  fullname: string
  role: "USER" | "ADMIN"
  iat: number
  exp: number
}

const SESSION_TIMEOUT_MS = 15000

const LayoutProvider: FC<Props> = ({ children }) => {
  const [session, setSession] = useState<Session | null | undefined>(undefined) // undefined while loading
  const [status, setStatus] = useState<ServerLoadingStatus>("loading")
  const router = useRouter()
  const pathname = usePathname()

  const attemptRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const runCheck = useCallback(async () => {
    const attempt = ++attemptRef.current

    if (timerRef.current) clearTimeout(timerRef.current)

    // This timer only drives the UI. The request below is intentionally left running.
    timerRef.current = setTimeout(() => {
      if (attempt === attemptRef.current) {
        setStatus("timeout")
      }
    }, SESSION_TIMEOUT_MS)

    try {
      const data = await getSession({ throwOnTransportError: true })
      if (attempt !== attemptRef.current) return

      if (timerRef.current) clearTimeout(timerRef.current)
      setSession((data as Session) || null)
    } catch {
      if (attempt !== attemptRef.current) return

      if (timerRef.current) clearTimeout(timerRef.current)
      setStatus("timeout")
    }
  }, [])

  const handleRetry = useCallback(() => {
    setStatus("loading")
    runCheck()
  }, [runCheck])

  useEffect(() => {
    const kickoff = setTimeout(runCheck, 0)
    return () => {
      clearTimeout(kickoff)
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [runCheck])

  useEffect(() => {
    if (session && (pathname === "/login" || pathname === "/signup")) {
      router.replace(session.role === "ADMIN" ? "/admin" : "/user")
      return
    }
  }, [session, pathname, router])

  if (session === undefined) {
    return <ServerLoading status={status} onRetry={handleRetry} />
  }

  return <>{children}</>
}

export default LayoutProvider
