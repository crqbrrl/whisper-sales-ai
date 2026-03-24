import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { broadcastToSession } from "../services/websocket";
import { startSuggestionLoop } from "../services/suggestion-engine";

export const webhookRouter = Router();

// Recall.ai real-time transcript webhook
webhookRouter.post("/recall/transcript/:sessionId", async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const { data } = req.body;

    const session = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    // Activate session if first transcript
    if (session.status === "JOINING" || session.status === "PENDING") {
      await prisma.session.update({
        where: { id: sessionId },
        data: { status: "ACTIVE", startedAt: new Date() },
      });

      // Start the AI suggestion loop
      startSuggestionLoop(sessionId);

      broadcastToSession(sessionId, { type: "status", status: "ACTIVE" });
    }

    // Recall sends transcript data in various formats
    const words = data?.transcript?.words || data?.words || [];
    const speaker = data?.transcript?.speaker || data?.speaker || "Unknown";

    if (words.length > 0) {
      const text = words.map((w: { text: string }) => w.text).join(" ");

      const line = await prisma.transcriptLine.create({
        data: {
          sessionId,
          speaker: String(speaker),
          text,
        },
      });

      // Broadcast transcript line to frontend
      broadcastToSession(sessionId, {
        type: "transcript",
        line: { id: line.id, speaker: line.speaker, text: line.text, timestamp: line.timestamp },
      });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error("Transcript webhook error:", err);
    res.status(500).json({ error: "Internal error" });
  }
});

// Recall.ai bot status webhook
webhookRouter.post("/recall/status/:sessionId", async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const { event } = req.body;

    if (event === "bot.leave" || event === "call.ended") {
      await prisma.session.update({
        where: { id: sessionId },
        data: { status: "ENDED", endedAt: new Date() },
      });
      broadcastToSession(sessionId, { type: "status", status: "ENDED" });
    }

    res.json({ ok: true });
  } catch (err) {
    console.error("Status webhook error:", err);
    res.status(500).json({ error: "Internal error" });
  }
});
