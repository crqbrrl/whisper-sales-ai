import Anthropic from "@anthropic-ai/sdk";
import { ClientContext } from "./attio";

const anthropic = new Anthropic();

interface TranscriptEntry {
  speaker: string;
  text: string;
}

interface SuggestionResult {
  type: "DISCOVERY_QUESTION" | "OBJECTION_HANDLING" | "NEXT_STEP" | "INSIGHT" | "WARNING";
  content: string;
  context?: string;
}

export async function generateSuggestions(
  transcript: TranscriptEntry[],
  clientContext: ClientContext,
  previousSuggestions: string[],
  callHistory: string[]
): Promise<SuggestionResult[]> {
  const recentTranscript = transcript.slice(-30);

  const contextBlock = [
    clientContext.name && `Client: ${clientContext.name}`,
    clientContext.company && `Company: ${clientContext.company}`,
    clientContext.dealStage && `Deal stage: ${clientContext.dealStage}`,
    clientContext.notes.length > 0 && `CRM notes: ${clientContext.notes.join("; ")}`,
    callHistory.length > 0 && `Previous call summaries:\n${callHistory.join("\n---\n")}`,
  ]
    .filter(Boolean)
    .join("\n");

  const transcriptText = recentTranscript
    .map((t) => `${t.speaker}: ${t.text}`)
    .join("\n");

  const recentSuggestionsText =
    previousSuggestions.length > 0
      ? `\nRecent suggestions already given (do NOT repeat these):\n${previousSuggestions.slice(-5).join("\n")}`
      : "";

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    system: `You are a real-time AI sales coach. You analyze live sales call transcripts and provide actionable suggestions to help the salesperson close the deal.

Your suggestions must be:
- Specific to what was just said in the conversation
- Immediately actionable (the salesperson can use them right now)
- Brief (1-2 sentences each)
- Non-repetitive (never repeat a suggestion already given)

Respond ONLY with valid JSON — an array of objects with "type", "content", and optional "context" fields.
Types: DISCOVERY_QUESTION, OBJECTION_HANDLING, NEXT_STEP, INSIGHT, WARNING
Return 1-3 suggestions. If nothing notable happened, return an empty array [].`,
    messages: [
      {
        role: "user",
        content: `${contextBlock ? `CLIENT CONTEXT:\n${contextBlock}\n\n` : ""}LIVE TRANSCRIPT (most recent):\n${transcriptText}${recentSuggestionsText}\n\nAnalyze the conversation and provide real-time suggestions for the salesperson. Return JSON array only.`,
      },
    ],
  });

  const text = response.content[0].type === "text" ? response.content[0].text : "";

  try {
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return [];
    return JSON.parse(jsonMatch[0]);
  } catch {
    console.error("Failed to parse Claude response:", text);
    return [];
  }
}

export async function generateCallSummary(
  transcript: TranscriptEntry[],
  clientContext: ClientContext
): Promise<string> {
  const transcriptText = transcript.map((t) => `${t.speaker}: ${t.text}`).join("\n");

  const response = await anthropic.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 512,
    messages: [
      {
        role: "user",
        content: `Summarize this sales call in 3-5 bullet points. Focus on: key topics discussed, objections raised, commitments made, and next steps agreed upon.\n\nClient: ${clientContext.name || "Unknown"} (${clientContext.company || "Unknown company"})\n\nTranscript:\n${transcriptText}`,
      },
    ],
  });

  return response.content[0].type === "text" ? response.content[0].text : "";
}
