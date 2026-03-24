interface Suggestion {
  id: string;
  type: string;
  content: string;
  context?: string;
  createdAt: string;
}

const typeConfig: Record<string, { label: string; color: string; icon: string }> = {
  DISCOVERY_QUESTION: { label: "Ask", color: "bg-blue-500/10 text-blue-400 border-blue-500/20", icon: "?" },
  OBJECTION_HANDLING: { label: "Handle", color: "bg-orange-500/10 text-orange-400 border-orange-500/20", icon: "!" },
  NEXT_STEP: { label: "Next", color: "bg-green-500/10 text-green-400 border-green-500/20", icon: ">" },
  INSIGHT: { label: "Insight", color: "bg-purple-500/10 text-purple-400 border-purple-500/20", icon: "i" },
  WARNING: { label: "Warning", color: "bg-red-500/10 text-red-400 border-red-500/20", icon: "!" },
};

export default function SuggestionCard({ suggestion }: { suggestion: Suggestion }) {
  const config = typeConfig[suggestion.type] || typeConfig.INSIGHT;

  return (
    <div className={`rounded-xl border p-4 animate-slide-up ${config.color}`}>
      <div className="flex items-center gap-2 mb-1.5">
        <span className="w-5 h-5 rounded-full bg-current/10 flex items-center justify-center text-xs font-bold">
          {config.icon}
        </span>
        <span className="text-xs font-medium uppercase tracking-wide">{config.label}</span>
      </div>
      <p className="text-sm leading-relaxed">{suggestion.content}</p>
      {suggestion.context && (
        <p className="text-xs opacity-60 mt-2">{suggestion.context}</p>
      )}
    </div>
  );
}
