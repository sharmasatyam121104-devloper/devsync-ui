"use client"

import { useEffect } from "react"
import httpRequest from "@/lib/http"
import clientCatchError from "@/lib/clientCatchError"

const RefreshToken = () => {

  useEffect(() => {

    const interval = setInterval(async () => {
      try {
        await httpRequest.get("/user/refresh-token")
        console.log("Token refreshed")
      } 
      catch (error) {
        return clientCatchError(error)
      }
    }, 6 * 60 * 1000) // refresh the access token every 6 minutes

    return () => clearInterval(interval)

  }, [])

  return null
}

export default RefreshToken