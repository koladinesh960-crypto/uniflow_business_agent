# UniFlow Business Agent

UniFlow is a student project for managing sales leads, candidates, project tasks and invoices. It combines a Next.js dashboard with an Express API and a Prisma database. The command bar uses keyword matching, scoring rules and email templates. No model key is required.

**[Try the lead scoring demo](https://koladinesh960-crypto.github.io/dinesh_portfilo/uniflow.html)** · [Architecture](ARCHITECTURE.md) · [Automated checks](.github/workflows/ci.yml) · [Demo walkthrough](video-script.md)

## Why did this lead score 82?

A team needs to decide which customer to call first. UniFlow assigns up to 25 points to each factor, then returns a breakdown with the total.

| Factor | Sample input | Points |
| --- | --- | ---: |
| Source | LinkedIn | 20 |
| Engagement | 8 out of 10 | 20 |
| Budget | ₹5,00,000 | 20 |
| Timeline | 1 month | 22 |
| **Total** | **Hot lead** | **82 / 100** |

Changing only the source to a cold call drops the score to 72. The recommendation changes from immediate follow-up to a call within 48 hours. Try this in the browser demo or run the [sample](demo/example.js) locally.

## Quick start

Use Git and Node.js 24 with npm. Run these commands from a terminal.

```bash
git clone https://github.com/koladinesh960-crypto/uniflow_business_agent.git
cd uniflow_business_agent
npm run demo
npm test
```

The example and eight unit tests use Node.js alone. To run the full application, continue in the same directory.

```bash
npm run install:all
npm run setup
npm run test:api
npm run dev
```

1. Open [localhost:3000](http://localhost:3000) and sign in with the prefilled local demo account.
2. Open the command bar and type **Show me high-scoring leads**. This lists leads scoring at least 80 in descending order.
3. Open **CRM / Sales** to inspect leads. Use the score action to recalculate an individual lead.
4. Visit the dashboard to see lead stages, active candidates and invoice totals by due month.

The [health endpoint](http://localhost:4000/api/health) returns `status: ok` when the Express server is running. The API tests also check sign-in, dashboard access and the command flow.

### Local data and configuration

- Setup creates a root `.env` from [.env.example](.env.example) with random local keys if the file is missing. It preserves existing configuration.
- SQLite is the default. The database lives at `backend/prisma/dev.db`. Use a disposable demo database. Setup applies the schema and seeds only an empty database. Rerunning it skips existing records.
- For PostgreSQL, start the optional database with `docker compose up -d postgres`. Wait for it to be ready. Replace the SQLite URL in the root `.env` with the commented PostgreSQL example and run `npm run setup` again. Restart the app after switching. Each database keeps its own data.
- The app uses demonstration accounts and sample records. Keep it local and use fictional inputs. Leave email sending disabled during demos. The public browser example runs separately without the API, login or database.

## Checks and contributions

| Command | What it checks |
| --- | --- |
| `npm test` | Scoring thresholds, input defaults, time ranges and the worked example |
| `npm run test:api` | Three checks against a seeded demo database, including an authenticated dashboard and command request |
| `npm run build` | Builds the Next.js frontend |

The [GitHub Actions workflow](.github/workflows/ci.yml) runs these checks on pull requests to `main` and pushes to `main`. To contribute, create a branch, describe the change in a pull request and include the test results. The workflow does not deploy a public backend.

## Where to look in the code

| Area | Entry points |
| --- | --- |
| Commands | [Intent matching](backend/services/aiService.js) · [Command routes](backend/routes/agent.js) |
| Sales | [Scoring rules](backend/services/leadScorer.js) · [Lead API](backend/routes/leads.js) |
| Reports | [Dashboard API](backend/routes/analytics.js) · [Dashboard page](frontend/app/dashboard/page.js) |
| Database | [Model definitions](backend/prisma/schema.prisma) · [Setup](backend/prisma/setup.js) |
| Tests | [Scoring](backend/test/leadScorer.test.cjs) · [API](backend/test/api.test.cjs) |

Built for the Indian Servers AI Model Development Contest 2026.
