import { io } from 'socket.io-client'
// Live connection to the server. Components never touch the socket directly: events are passed on through `bus`,
// so a page can subscribe at any time, even before the connection exists.
const API = import.meta.env.VITE_API_URL || '/api'
const SOCKET_URL = API.startsWith('http') ? new URL(API).origin : undefined // undefined = same address as the site (dev proxy)
const bus = new EventTarget()
const EVENTS = ['chat:message', 'chat:read']
let sock
export const connectSocket = (token) => {
  disconnectSocket()
  sock = io(SOCKET_URL, { auth: { token } })
  EVENTS.forEach((e) => sock.on(e, (d) => bus.dispatchEvent(new CustomEvent(e, { detail: d }))))
  sock.on('connect', () => bus.dispatchEvent(new CustomEvent('connect'))) // also fires after a reconnect
}
export const disconnectSocket = () => { sock?.disconnect(); sock = null }
// subscribe; returns the function that unsubscribes
export const onSocket = (name, fn) => { const h = (e) => fn(e.detail); bus.addEventListener(name, h); return () => bus.removeEventListener(name, h) }
