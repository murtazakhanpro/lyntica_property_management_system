# Lyntica BI — Property Management Demo

A Pakistan-focused property portfolio dashboard and monthly billing API. The application includes a fictional demo portfolio for Karachi, Lahore and Islamabad, rent and utility analytics, an editable demo ledger, reminder generation and downloadable challan PDFs.

> **Demo limitations:** portfolio data and ledger edits are in-memory/demo-only; changes reset on refresh. This repository does not yet include durable storage, user authentication, agency-level authorization, or real payment/WhatsApp integrations. Do not enter real tenant information or use the demo challans as proof of payment.

## Architecture

```mermaid
flowchart LR
  Browser["React + TypeScript + Tailwind + Recharts"] -->|"/api/*"| FastAPI["FastAPI (backend/main.py)"]
  FastAPI --> Billing["Billing rules (backend/billing.py)"]
  FastAPI --> Demo["Demo portfolio + analytics (backend/demo.py)"]
  FastAPI --> Copilot["Optional OpenAI/Groq API (backend/ai.py)"]
  Vercel["Vercel"] --> Static["Vite build (dist/)"]
  Vercel --> API["Python function (api/index.py)"]
  Static --> Browser
  API --> FastAPI
```

The existing floor-rent amounts and billing arithmetic are preserved: ground/first/second floor rents are PKR 13,500/14,000/15,000; an ungenerated utility bill contributes zero; previous balance and security deposit are included in the total; and overpayment remains a negative next-month balance labelled as an advance. Water is included as an optional utility in the new API. The previous hard-coded demo login was removed rather than carried into the web application.

## Local setup

Requirements: Python 3.12+ and Node.js 20+.

```bash
# Terminal 1: API
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn backend.main:app --reload

# Terminal 2: frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally http://localhost:5173). The Vite development server proxies `/api` requests to FastAPI on port 8000. API docs are available at http://localhost:8000/docs.

Run the billing regression tests with:

```bash
python -m unittest discover -s tests
```

## Environment variables

The demo works without AI credentials using deterministic local responses. To enable LLM-generated insights and reminders, configure one provider on the API:

| Variable | Purpose |
| --- | --- |
| `GROQ_API_KEY` | Optional Groq API key; preferred when both provider keys are set |
| `GROQ_MODEL` | Optional Groq model override (default `llama-3.3-70b-versatile`) |
| `OPENAI_API_KEY` | Optional OpenAI API key |
| `OPENAI_MODEL` | Optional OpenAI model override (default `gpt-4o-mini`) |

Never commit API keys. Add them as environment variables in the Vercel project settings. Aggregate BI context is sent to the configured LLM provider for open-ended questions; reminder-generation requests include the supplied tenant name, billing month, amount and itemized charges. Avoid using real tenant data until a privacy and data-processing review is complete.

## Vercel deployment

1. Import this repository into Vercel.
2. Keep the detected Vite build command (`npm run build`) and output directory (`dist`); `vercel.json` also declares the API and SPA rewrites.
3. Add any LLM keys under **Project Settings → Environment Variables**. They are optional.
4. Deploy. Verify `/api/health` returns `{"status":"ok"}` and open the deployed dashboard.

[Import this repository into Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fmurtazakhanpro%2Flyntica_property_management_system)

Vercel functions are stateless, so demo edits are not persisted. A production rollout needs a database, authentication and tenant isolation, durable audit logs, provider quotas and operational monitoring before handling real portfolios.
