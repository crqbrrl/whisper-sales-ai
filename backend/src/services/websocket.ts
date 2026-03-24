import { WebSocketServer, WebSocket } from "ws";
import jwt from "jsonwebtoken";

// Map sessionId -> Set of connected WebSocket clients
const sessionClients = new Map<string, Set<WebSocket>>();

export function setupWebSocket(wss: WebSocketServer) {
  wss.on("connection", (ws, req) => {
    const url = new URL(req.url || "", `http://${req.headers.host}`);
    const token = url.searchParams.get("token");
    const sessionId = url.searchParams.get("sessionId");

    if (!token || !sessionId) {
      ws.close(4001, "Missing token or sessionId");
      return;
    }

    try {
      jwt.verify(token, process.env.JWT_SECRET!);
    } catch {
      ws.close(4003, "Invalid token");
      return;
    }

    if (!sessionClients.has(sessionId)) {
      sessionClients.set(sessionId, new Set());
    }
    sessionClients.get(sessionId)!.add(ws);

    ws.on("close", () => {
      sessionClients.get(sessionId)?.delete(ws);
      if (sessionClients.get(sessionId)?.size === 0) {
        sessionClients.delete(sessionId);
      }
    });

    ws.send(JSON.stringify({ type: "connected", sessionId }));
  });
}

export function broadcastToSession(sessionId: string, data: unknown) {
  const clients = sessionClients.get(sessionId);
  if (!clients) return;

  const message = JSON.stringify(data);
  for (const ws of clients) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }
}
