import { io } from "socket.io-client";

// Connects to the same origin in dev (proxied via Vite to Express :5000)
// and sends the HTTP-only auth cookie automatically.
export function createSocket() {
  return io({
    withCredentials: true,
    autoConnect: true,
  });
}
