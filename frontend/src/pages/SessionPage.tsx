import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useWebSocket } from "../hooks/useWebSocket";
import SuggestionCard from "../components/SuggestionCard";

interface TranscriptLine {
  id: string;
  speaker: string;
  text: string;
  timestamp: string;
}

interface Suggestion {
  id: string;
  type: string;
  content: string;
  context?: string;
  createdAt: string;
}

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [status, setStatus] = useState("PENDING");
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [clientName, setClientName] = useState("");
  const [clientCompany, setClientCompany] = useState("");
  const [ending, setEnding] = useState(false);
  const [callSummary, setCallSummary] = useState<string | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const { connected, on } = useWebSocket(id || null);

  // Load initial data
  useEffect(() => {
    if (!id) return;
    api.getSession(id).then((data) => {
      const s = data.session;
      setStatus(s.status);
      setTranscript(s.transcriptLines || []);
      setSuggestions(s.suggestions || []);
      setClientName(s.clientName || s.clientEmail);
      setClientCompany(s.clientCompany || "");
      setCallSummary(s.callSummary);
    }).catch(() => navigate("/"));
  }, [id, navigate]);

  // Listen for real-time updates
  const handleTranscript = useCallback((data: Record<string, unknown>) => {
    const line = data.line as TranscriptLine;
    setTranscript((prev) => [...prev, line]);
  }, []);

  const handleSuggestions = useCallback((data: Record<string, unknown>) => {
    const newSugs = data.suggestions as Suggestion[];
    setSuggestions((prev) => [...newSugs, ...prev]);
  }, []);

  const handleStatus = useCallback((data: Record<string, unknown>) => {
    setStatus(data.status as string);
  }, []);

  useEffect(() => {
    const unsubs = [
      on("transcript", handleTranscript),
      on("suggestions", handleSuggestions),
      on("status", handleStatus),
    ];
    return () => unsubs.forEach((u) => u());
  }, [on, handleTranscript, handleSuggestions, handleStatus]);

  // Auto-scroll transcript
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript]);

  const handleEnd = async () => {
    if (!id) return;
    setEnding(true);
    try {
      const data = await api.endSession(id);
      setStatus("ENDED");
      setCallSummary(data.session.callSummary);
    } catch (err) {
      console.error(err);
    } finally {
      setEnding(false);
    }
  };

  const isActive = status === "ACTIVE" || status === "JOINING";

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-800 px-6 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate("/")} className="text-gray-500 hover:text-gray-300 text-sm">
            &larr; Back
          </button>
          <div>
            <span className="text-white font-medium">{clientName}</span>
            {clientCompany && <span className="text-gray-500 ml-2 text-sm">{clientCompany}</span>}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isActive ? "bg-green-500 animate-pulse" : "bg-gray-600"}`} />
            <span className="text-gray-400 text-xs">{status}</span>
            {connected && <span className="text-green-600 text-xs">(live)</span>}
          </div>
          {isActive && (
            <button
              onClick={handleEnd}
              disabled={ending}
              className="bg-red-600 hover:bg-red-700 text-white text-sm px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
            >
              {ending ? "Ending..." : "End Call"}
            </button>
          )}
        </div>
      </header>

      {/* Main content: 2-panel layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left: Transcript */}
        <div className="w-1/2 border-r border-gray-800 flex flex-col">
          <div className="px-4 py-3 border-b border-gray-800">
            <h3 className="text-sm font-medium text-gray-400">Live Transcript</h3>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 custom-scrollbar">
            {transcript.length === 0 && (
              <p className="text-gray-600 text-sm text-center mt-12">
                {isActive ? "Waiting for conversation..." : "No transcript yet."}
              </p>
            )}
            {transcript.map((line) => (
              <div key={line.id} className="animate-fade-in">
                <span className="text-brand-500 text-xs font-medium">{line.speaker}</span>
                <p className="text-gray-300 text-sm mt-0.5">{line.text}</p>
              </div>
            ))}
            <div ref={transcriptEndRef} />
          </div>
        </div>

        {/* Right: Suggestions */}
        <div className="w-1/2 flex flex-col">
          <div className="px-4 py-3 border-b border-gray-800">
            <h3 className="text-sm font-medium text-gray-400">AI Suggestions</h3>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 custom-scrollbar">
            {suggestions.length === 0 && (
              <p className="text-gray-600 text-sm text-center mt-12">
                {isActive ? "Analyzing conversation..." : "No suggestions yet."}
              </p>
            )}
            {suggestions.map((s) => (
              <SuggestionCard key={s.id} suggestion={s} />
            ))}
          </div>
        </div>
      </div>

      {/* Call Summary (when ended) */}
      {callSummary && status === "ENDED" && (
        <div className="border-t border-gray-800 px-6 py-4 bg-gray-900/50">
          <h3 className="text-sm font-medium text-gray-400 mb-2">Call Summary</h3>
          <p className="text-gray-300 text-sm whitespace-pre-wrap">{callSummary}</p>
        </div>
      )}
    </div>
  );
}
