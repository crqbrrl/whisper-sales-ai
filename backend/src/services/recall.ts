const RECALL_API = "https://us-west-2.recall.ai/api/v1";

function headers() {
  return {
    Authorization: `Token ${process.env.RECALL_API_KEY}`,
    "Content-Type": "application/json",
  };
}

export async function createRecallBot(meetingUrl: string, webhookUrl: string): Promise<string> {
  const res = await fetch(`${RECALL_API}/bot`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      meeting_url: meetingUrl,
      bot_name: "Whisper AI Assistant",
      transcription_options: {
        provider: "default",
      },
      real_time_transcription: {
        destination_url: webhookUrl,
        partial_results: true,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Recall API error ${res.status}: ${body}`);
  }

  const data = await res.json();
  return data.id;
}

export async function getRecallBotStatus(botId: string) {
  const res = await fetch(`${RECALL_API}/bot/${botId}`, {
    headers: headers(),
  });
  return res.json();
}

export async function removeRecallBot(botId: string) {
  await fetch(`${RECALL_API}/bot/${botId}/leave_call`, {
    method: "POST",
    headers: headers(),
  });
}
