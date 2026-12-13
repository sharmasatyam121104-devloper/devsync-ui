import axios from "axios"
import httpRequest from "./http"

interface GetSessionOptions {
  throwOnTransportError?: boolean
}

const isUnauthorized = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 401

// Only a missing response (network/timeout/CORS) or a 5xx means the server is
// unreachable/erroring. Any 4xx means the server answered and the visitor is
// simply not authenticated.
const isServerUnreachable = (error: unknown) => {
  if (!axios.isAxiosError(error)) return false
  if (!error.response) return true
  return error.response.status >= 500
}

export const getSession = async (options: GetSessionOptions = {}) => {
  const { throwOnTransportError = false } = options

  const handleError = (error: unknown) => {
    if (throwOnTransportError && isServerUnreachable(error)) {
      throw error
    }
    return null
  }

  try {
    const { data } = await httpRequest.get("/user/session")
    return data.session
  } catch (error: unknown) {
    if (isUnauthorized(error)) {
      try {
        await httpRequest.get("/user/refresh-token")
        const { data } = await httpRequest.get("/user/session")
        return data.session
      } catch (refreshError: unknown) {
        return handleError(refreshError)
      }
    }
    return handleError(error)
  }
}
