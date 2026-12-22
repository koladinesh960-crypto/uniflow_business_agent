# UniFlow architecture

The [Next.js frontend](frontend/app) calls an [Express API](backend/app.js). Prisma provides database access. One process serves the interface on port 3000 and a second process handles requests on port 4000.

## What happens when someone asks for high-scoring leads?

```mermaid
flowchart TD
  A["Command bar"] --> B["Express authentication"]
  B -->|Signed in| C["Classify command"]
  B -->|Missing token| D["Request sign-in"]
  C -->|List leads| E["Filter and sort existing scores"]
  C -->|Recalculate| F["Evaluate scoring rules"]
  F --> G["Save updated scores"]
  E --> H["Record command in audit log"]
  G --> H
  H --> I["Return results to the dashboard"]
```

1. [ChatInterface](frontend/components/ChatInterface.jsx) submits text to `POST /api/agent/command` using the [API client](frontend/lib/api.js).
2. The [authentication middleware](backend/middleware/auth.js) verifies the session token. The [classifier](backend/services/aiService.js) recognises keywords and extracts filters.
3. “Show me high-scoring leads” maps to `LIST_LEADS` with a minimum score of 80. The [command route](backend/routes/agent.js) sorts stored scores in descending order. Searching leaves lead records unchanged.
4. A separate scoring action runs [leadScorer.js](backend/services/leadScorer.js). Each result includes a numeric total, four contributions and a plain-language recommendation. A score of 80 starts the hot category, 60 starts warm and 40 starts moderate.
5. The server records the command and returns JSON. Logs can contain command text, so use sample inputs.

## Service boundaries

| Component | Responsibility |
| --- | --- |
| [Sales](backend/routes/leads.js) | Store leads, recalculate scores and prepare follow-up drafts |
| [Recruitment](backend/routes/resumes.js) | Parse uploaded CVs and compare skills with role requirements |
| [Projects](backend/services/projectAnalyzer.js) | Check tasks, dates and spending for signs of delay |
| [Finance](backend/routes/invoices.js) | Track invoices and prepare reminder drafts |
| [Analytics](backend/routes/analytics.js) | Calculate dashboard summaries and chart series. Payments are grouped by invoice due month, excluding drafts. |
| [Email](backend/services/emailService.js) | Use a configured SMTP account or an Ethereal test account when a send is requested |

The current command engine is rule-based. [The workflow configuration](anti-gravity.config.json) describes a proposed integration. The server does not invoke a live language model. The static portfolio demo runs only the scoring function.

## Configuration and storage

[Setup](backend/prisma/setup.js) loads the root environment file. A SQLite file URL selects the checked-in [schema](backend/prisma/schema.prisma). A PostgreSQL URL generates a second local schema with the same models. Setup runs Prisma schema sync and client generation before [seeding](backend/prisma/seed.js). Run setup again whenever the provider changes.

The demo seed runs in a transaction on an empty database. It creates users, leads, candidates, projects, tasks, invoices and an initial audit history. Existing records cause the seed to skip the entire import.

## Local verification

Use [the setup guide](README.md#quick-start) to start from an empty test database. The [API checks](backend/test/api.test.cjs) listen on a temporary local port and close the server and Prisma client afterwards. Signing in and submitting a command create normal audit entries. Tests do not send email.
