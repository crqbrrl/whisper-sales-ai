import express from "express";
import cors from "cors";
import { WebSocketServer } from "ws";
import http from "http";
import { authRouter } from "./routes/auth";
import { sessionRouter } from "./routes/sessions";
import { webhookRouter } from "./routes/webhooks";
import { setupWebSocket } from "./services/websocket";

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: "/ws" });

app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));
app.use(express.json());

app.use("/api/auth", authRouter);
app.use("/api/sessions", sessionRouter);
app.use("/api/webhooks", webhookRouter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

setupWebSocket(wss);

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
