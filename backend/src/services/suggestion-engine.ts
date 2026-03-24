import { prisma } from "../lib/prisma";
import { generateSuggestions } from "./claude";
import { getClientContext, ClientContext } from "./attio";
import { broadcastToSession } from "./websocket";

// Track active analysis loops per session
const activeLoops = new Map<string, NodeJS.Timeout>();
const clientContextCache = new Map<string, ClientContext>();

export async function startSuggestionLoop(sessionId: string) {
  // Stop existing loop if any
  stopSuggestionLoop(sessionId);

  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session) return;

  // Pre-fetch client context from Attio
  let context = clientContextCache.get(sessionId);
  if (!context) {
    context = await getClientContext(session.clientEmail);
    clientContextCache.set(sessionId, context);
  }

  // Get previous call summaries for this client
  const previousCalls = await prisma.session.findMany({
    where: {
      clientEmail: session.clientEmail,
      id: { not: sessionId },
      callSummary: { not: null },
    },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { callSummary: true },
  });
  const callHistory = previousCalls
    .map((c) => c.callSummary)
    .filter((s): s is string => s !== null);

  // Run analysis every 12 seconds
  const interval = setInterval(async () => {
    try {
      const transcript = await prisma.transcriptLine.findMany({
        where: { sessionId },
        orderBy: { timestamp: "asc" },
      });

      if (transcript.length === 0) return;

      // Get recent suggestions to avoid repeats
      const recentSuggestions = await prisma.suggestion.findMany({
        where: { sessionId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { content: true },
      });

      const suggestions = await generateSuggestions(
        transcript.map((t) => ({ speaker: t.speaker, text: t.text })),
        context!,
        recentSuggestions.map((s) => s.content),
        callHistory
      );

      if (suggestions.length === 0) return;

      // Save suggestions to DB
      const saved = await Promise.all(
        suggestions.map((s) =>
          prisma.suggestion.create({
            data: {
              sessionId,
              type: s.type,
              content: s.content,
              context: s.context,
            },
          })
        )
      );

      // Broadcast to connected clients via WebSocket
      broadcastToSession(sessionId, {
        type: "suggestions",
        suggestions: saved,
      });
    } catch (err) {
      console.error(`Suggestion loop error for session ${sessionId}:`, err);
    }
  }, 12_000);

  activeLoops.set(sessionId, interval);
}

export function stopSuggestionLoop(sessionId: string) {
  const interval = activeLoops.get(sessionId);
  if (interval) {
    clearInterval(interval);
    activeLoops.delete(sessionId);
  }
  clientContextCache.delete(sessionId);
}
