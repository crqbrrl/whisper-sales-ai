# Whisper Sales AI

Real-time AI sales assistant that listens to live sales calls and proactively suggests questions, objection handling, and next steps.

## Architecture

- **Frontend**: React + Tailwind CSS (deployed on Vercel)
- **Backend**: Express.js + Prisma + PostgreSQL (deployed on Vercel serverless)
- **Transcription**: Recall.ai (bot joins Zoom/Meet calls)
- **AI Engine**: Claude API (contextual suggestions every 10-15s)
- **CRM**: Attio API (client context, deal stage, company info)

## Setup

### Prerequisites
- Node.js 18+
- PostgreSQL database (e.g., Neon, Supabase, or local)
- API keys for: Recall.ai, Claude (Anthropic), Attio

### Environment Variables

Copy `.env.example` to `.env` in the `backend/` folder and fill in your keys:

```
DATABASE_URL=postgresql://user:pass@host:5432/whisper_sales_ai
ANTHROPIC_API_KEY=sk-ant-...
RECALL_API_KEY=your-recall-api-key
ATTIO_API_KEY=your-attio-api-key
JWT_SECRET=a-random-secret-string
```

### Install & Run

```bash
# Backend
cd backend
npm install
npx prisma migrate dev
npm run dev

# Frontend (separate terminal)
cd frontend
npm install
npm run dev
```

### Deploy to Vercel

```bash
# From project root
vercel --prod
```

## How It Works

1. User enters a meeting URL and client email
2. A Recall.ai bot joins the call and streams the transcript
3. Every 10-15 seconds, Claude analyzes the latest transcript + CRM context
4. AI suggestions appear as a discreet overlay on the user's screen
5. Call history is saved per client for cross-call memory
