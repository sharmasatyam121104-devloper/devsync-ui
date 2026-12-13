import { io } from 'socket.io-client'
import httpRequest from './http'

const socket = io(process.env.NEXT_PUBLIC_SERVER, {
  withCredentials: true,
  auth: (cb) => {
    httpRequest
      .get('/user/socket-token')
      .then(({ data }) => cb({ token: data.token }))
      .catch(() => cb({}))
  },
})

export default socket
