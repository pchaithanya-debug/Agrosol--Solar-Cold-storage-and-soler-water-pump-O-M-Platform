import { io, type Socket } from "socket.io-client";

let socket: Socket | null = null;

function resolveUrl(): string {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) return process.env.NEXT_PUBLIC_SOCKET_URL;
  // Same-origin by default. In dev Next.js rewrites /api and /socket.io to the backend;
  // in production behind a reverse proxy this also keeps cookies same-site.
  if (typeof window === "undefined") return process.env.AGROSOL_SOCKET_ORIGIN ?? "http://127.0.0.1:4000";
  return window.location.origin;
}

export function getSocket(): Socket {
  if (!socket) {
    socket = io(resolveUrl(), {
      autoConnect: false,
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1500,
      transports: ["polling", "websocket"],
    });
  }
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
}
