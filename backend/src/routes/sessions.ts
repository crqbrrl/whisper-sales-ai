import { Router, Response } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { createRecallBot, removeRecallBot } from "../services/recall";
import { startSuggestionLoop, stopSuggestionLoop } from "../services/suggestion-engine";
import { generateCallSummary } from "../services/claude";
import { getClientContext } from "../services/attio";

export const sessionRouter = Router();

sessionRouter.use(requireAuth);

// Create a new call session
sessionRouter.post("/", async (req: AuthRequest, res: Response) => {
  try {
    const { meetingUrl, clientEmail, clientName, clientCompany } = req.body;
    if (!meetingUrl || !clientEmail) {
      res.status(400).json({ error: "meetingUrl and clientEmail are required" });
      return;
    }

    const session = await prisma.session.create({
      data: {
        userId: req.userId!,
        meetingUrl,
        clientEmail,
        clientName,
        clientCompany,
        status: "PENDING",
      },
    });

    // Determine webhook URL for Recall.ai
    const baseUrl = process.env.FRONTEND_URL?.replace("localhost:5173", "localhost:3001") || `http://localhost:${process.env.PORT || 3001}`;
    const webhookUrl = `${baseUrl}/api/webhooks/recall/transcript/${session.id}`;

    // Create Recall bot
    const botId = await createRecallBot(meetingUrl, webhookUrl);

    await prisma.session.update({
      where: { id: session.id },
      data: { recallBotId: botId, status: "JOINING" },
    });

    res.json({ session: { ...session, recallBotId: botId, status: "JOINING" } });
  } catch (err) {
    console.error("Create session error:", err);
    res.status(500).json({ error: "Failed to create session" });
  }
});

// List sessions for current user
sessionRouter.get("/", async (req: AuthRequest, res: Response) => {
  const sessions = await prisma.session.findMany({
    where: { userId: req.userId! },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  res.json({ sessions });
});

// Get session details with transcript and suggestions
sessionRouter.get("/:id", async (req: AuthRequest, res: Response) => {
  const session = await prisma.session.findFirst({
    where: { id: req.params.id, userId: req.userId! },
    include: {
      transcriptLines: { orderBy: { timestamp: "asc" } },
      suggestions: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json({ session });
});

// End a call session
sessionRouter.post("/:id/end", async (req: AuthRequest, res: Response) => {
  try {
    const session = await prisma.session.findFirst({
      where: { id: req.params.id, userId: req.userId! },
    });

    if (!session) {
      res.status(404).json({ error: "Session not found" });
      return;
    }

    // Stop suggestion loop
    stopSuggestionLoop(session.id);

    // Remove Recall bot
    if (session.recallBotId) {
      await removeRecallBot(session.recallBotId).catch(console.error);
    }

    // Generate call summary
    const transcript = await prisma.transcriptLine.findMany({
      where: { sessionId: session.id },
      orderBy: { timestamp: "asc" },
    });

    let callSummary: string | null = null;
    if (transcript.length > 0) {
      const context = await getClientContext(session.clientEmail);
      callSummary = await generateCallSummary(
        transcript.map((t) => ({ speaker: t.speaker, text: t.text })),
        context
      );
    }

    const updated = await prisma.session.update({
      where: { id: session.id },
      data: { status: "ENDED", endedAt: new Date(), callSummary },
    });

    res.json({ session: updated });
  } catch (err) {
    console.error("End session error:", err);
    res.status(500).json({ error: "Failed to end session" });
  }
});

// Get client history
sessionRouter.get("/client/:email", async (req: AuthRequest, res: Response) => {
  const sessions = await prisma.session.findMany({
    where: { clientEmail: req.params.email, userId: req.userId! },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      clientName: true,
      clientCompany: true,
      status: true,
      startedAt: true,
      endedAt: true,
      callSummary: true,
      createdAt: true,
    },
  });
  res.json({ sessions });
});
