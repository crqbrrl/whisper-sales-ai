import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { api } from "../lib/api";

interface Session {
  id: string;
  clientEmail: string;
  clientName: string | null;
  clientCompany: string | null;
  status: string;
  createdAt: string;
}

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [meetingUrl, setMeetingUrl] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientCompany, setClientCompany] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getSessions().then((d) => setSessions(d.sessions)).catch(console.error);
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCreating(true);
    try {
      const data = await api.createSession(meetingUrl, clientEmail, clientName || undefined, clientCompany || undefined);
      navigate(`/session/${data.session.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start session");
      setCreating(false);
    }
  };

  const statusColor: Record<string, string> = {
    ACTIVE: "bg-green-500",
    JOINING: "bg-yellow-500",
    PENDING: "bg-gray-500",
    ENDED: "bg-gray-600",
    ERROR: "bg-red-500",
  };

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Header */}
      <header className="border-b border-gray-800 px-6 py-3 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-white">Whisper Sales AI</h1>
        <div className="flex items-center gap-4">
          <span className="text-gray-400 text-sm">{user?.email}</span>
          <button onClick={logout} className="text-gray-500 hover:text-gray-300 text-sm">
            Sign out
          </button>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-8">
        {/* New Session */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-white">Call Sessions</h2>
          <button
            onClick={() => setShowNew(!showNew)}
            className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors"
          >
            {showNew ? "Cancel" : "+ New Call"}
          </button>
        </div>

        {showNew && (
          <form onSubmit={handleCreate} className="bg-gray-900 border border-gray-800 rounded-xl p-5 mb-6 animate-fade-in">
            {error && (
              <div className="bg-red-900/30 border border-red-800 text-red-300 px-3 py-2 rounded-lg text-sm mb-4">
                {error}
              </div>
            )}
            <div className="grid grid-cols-2 gap-4 mb-4">
              <label className="block col-span-2">
                <span className="text-gray-400 text-sm">Meeting URL *</span>
                <input
                  type="url"
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  required
                  placeholder="https://zoom.us/j/... or https://meet.google.com/..."
                  className="mt-1 block w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-brand-500"
                />
              </label>
              <label className="block">
                <span className="text-gray-400 text-sm">Client Email *</span>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  required
                  placeholder="client@company.com"
                  className="mt-1 block w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-brand-500"
                />
              </label>
              <label className="block">
                <span className="text-gray-400 text-sm">Client Name</span>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="John Doe"
                  className="mt-1 block w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-brand-500"
                />
              </label>
              <label className="block col-span-2">
                <span className="text-gray-400 text-sm">Company</span>
                <input
                  type="text"
                  value={clientCompany}
                  onChange={(e) => setClientCompany(e.target.value)}
                  placeholder="Acme Inc."
                  className="mt-1 block w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-brand-500"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="bg-brand-600 hover:bg-brand-700 text-white font-medium px-5 py-2 rounded-lg transition-colors disabled:opacity-50"
            >
              {creating ? "Starting..." : "Start Call Session"}
            </button>
          </form>
        )}

        {/* Session List */}
        <div className="space-y-2">
          {sessions.length === 0 && (
            <p className="text-gray-500 text-center py-12">No sessions yet. Start a new call above.</p>
          )}
          {sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => navigate(`/session/${s.id}`)}
              className="w-full text-left bg-gray-900 border border-gray-800 rounded-xl px-5 py-4 hover:border-gray-700 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-white font-medium">
                    {s.clientName || s.clientEmail}
                  </span>
                  {s.clientCompany && (
                    <span className="text-gray-500 ml-2 text-sm">{s.clientCompany}</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full ${statusColor[s.status] || "bg-gray-500"}`} />
                  <span className="text-gray-500 text-xs">{s.status}</span>
                </div>
              </div>
              <p className="text-gray-500 text-xs mt-1">
                {new Date(s.createdAt).toLocaleString()}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
