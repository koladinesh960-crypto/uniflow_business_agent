# 🏗 UniFlow Architecture Document

## System Overview

UniFlow is a **monorepo full-stack AI agent** that unifies CRM, HRMS, PMS, and Finance operations under a single natural language interface. The architecture follows a clean separation between the frontend (Next.js), backend API (Express), and AI service layer.

```
┌─────────────────────────────────────────────────────┐
│                  User (Browser)                      │
│              http://localhost:3000                    │
└──────────────────┬──────────────────────────────────┘
                   │
┌──────────────────▼──────────────────────────────────┐
│           Next.js 14 Frontend                        │
│  ┌──────────┐ ┌──────────┐ ┌────────┐ ┌──────────┐ │
│  │Dashboard │ │ CRM Page │ │HR Page │ │PMS Page  │ │
│  └──────────┘ └──────────┘ └────────┘ └──────────┘ │
│  ┌──────────────────────────────────────────────┐   │
│  │       ChatInterface (AI Command Bar)          │   │
│  └──────────────────────────────────────────────┘   │
└──────────────────┬──────────────────────────────────┘
                   │ HTTP (Axios + JWT)
┌──────────────────▼──────────────────────────────────┐
│            Express Backend :4000                     │
│  ┌──────────────────────────────────────────────┐   │
│  │              Middleware Layer                  │   │
│  │  [CORS] → [Helmet] → [Auth] → [RBAC] → [Audit]│  │
│  └──────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────┐   │
│  │           /api/agent/command                   │   │
│  │  Intent Classifier → Module Router → Execute  │   │
│  └──────────────────────────────────────────────┘   │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────────┐   │
│  │CRM API │ │HRMS API│ │PMS API │ │Finance API │   │
│  └────┬───┘ └────┬───┘ └────┬───┘ └─────┬──────┘   │
│       │          │          │            │           │
│  ┌────▼──────────▼──────────▼────────────▼──────┐   │
│  │            Service Layer                      │   │
│  │  [AI Service] [Lead Scorer] [Resume Parser]  │   │
│  │  [Email Service] [Project Analyzer]          │   │
│  └──────────────────┬───────────────────────────┘   │
└─────────────────────┼───────────────────────────────┘
                      │ Prisma ORM
┌─────────────────────▼───────────────────────────────┐
│              PostgreSQL Database                     │
│  Users | Leads | Candidates | Projects | Tasks      │
│  Invoices | AuditLogs | EmailDrafts                 │
└─────────────────────────────────────────────────────┘
```

---

## Agent Logic: How NLP Commands Work

### 1. Intent Classification

When a user types a command in the ChatInterface, the flow is:

```
User: "Show me high-scoring leads from the last 7 days"
         │
         ▼
    POST /api/agent/command { message: "..." }
         │
         ▼
    aiService.classifyIntent(message)
         │
    Returns: {
      module: "CRM",
      action: "LIST_LEADS",
      entities: { minScore: 70, dateRange: "7_DAYS" },
      confidence: 0.9
    }
         │
         ▼
    Route to handleCRM() → Execute Prisma query
         │
         ▼
    Return structured result + audit log
```

### 2. Keyword + Pattern Matching

The intent classifier uses a multi-layer approach:
1. **Module Detection**: Scans for module keywords (lead/sales → CRM, resume/hire → HRMS, etc.)
2. **Action Detection**: Within each module, identifies the specific action
3. **Entity Extraction**: Extracts dates, scores, names, roles using regex patterns
4. **Confidence Scoring**: Higher confidence for more specific matches

### 3. Cross-Module Workflows

The `CROSS_MODULE` / `FULL_ONBOARDING` intent triggers a sequential workflow:

```
Step 1 [CRM]     → Find top qualified lead
Step 2 [CRM]     → Convert lead to WON
Step 3 [PMS]     → Create project for client
Step 4 [HRMS]    → Identify available candidates
Step 5 [PMS]     → Create initial tasks
```

---

## Security Design

### JWT Authentication Flow
```
Login Request → Validate credentials → Generate JWT (24h expiry) → Return token
↓
Subsequent Requests → Extract Bearer token → Verify with JWT_SECRET → Attach user to req
```

### RBAC Matrix

| Action | Admin | Manager | Employee |
|--------|:-----:|:-------:|:--------:|
| View dashboard | ✅ | ✅ | ✅ |
| View leads/projects | ✅ | ✅ | ✅ |
| Create/edit leads | ✅ | ✅ | ❌ |
| Delete leads | ✅ | ❌ | ❌ |
| Upload resumes | ✅ | ✅ | ❌ |
| Screen candidates | ✅ | ✅ | ❌ |
| Create projects | ✅ | ✅ | ❌ |
| View audit logs | ✅ | ❌ | ❌ |
| Manage users | ✅ | ❌ | ❌ |
| Use AI agent | ✅ | ✅ | ✅ |

### Field Encryption

Sensitive fields are encrypted at the application layer using AES-256 (crypto-js):
- **Lead phone numbers** – encrypted before storage, decrypted on read
- **Encryption key** stored in `ENCRYPTION_KEY` environment variable

### Audit Logging

Every significant action is logged to the `AuditLog` table:
- **Who**: userId, userRole
- **What**: action name, module
- **When**: timestamp
- **Where**: IP address
- **Why**: AI explainability text (for AI-generated actions)
- **Details**: JSON-stringified context (with sensitive fields redacted)

---

## Data Model (ER Diagram)

```
┌──────────┐     ┌──────────┐     ┌───────────┐
│   User   │────<│   Lead   │     │ Candidate │
│          │     │          │     │           │
│ id       │     │ id       │     │ id        │
│ email    │     │ name     │     │ name      │
│ password │     │ company  │     │ skills[]  │
│ name     │     │ score    │     │ score     │
│ role     │     │ status   │     │ status    │
│ dept     │     │ budget   │     │ jobRole   │
└──────┬───┘     └──────────┘     └───────────┘
       │
       ├────────<┌──────────┐     ┌───────────┐
       │         │ Project  │────<│   Task    │
       │         │          │     │           │
       │         │ name     │     │ title     │
       │         │ budget   │     │ status    │
       │         │ health   │     │ priority  │
       │         │ status   │     │ dueDate   │
       │         └──────────┘     └───────────┘
       │
       ├────────<┌──────────┐     ┌───────────┐
       │         │ AuditLog │     │  Invoice  │
       │         │          │     │           │
       │         │ action   │     │ number    │
       │         │ module   │     │ amount    │
       │         │ aiGen    │     │ status    │
       │         └──────────┘     │ dueDate   │
       │                          └───────────┘
       └────────<┌────────────┐
                 │ EmailDraft │
                 │            │
                 │ to, subject│
                 │ body       │
                 │ status     │
                 └────────────┘
```

---

## AI/LLM Integration

### Mock Mode (Default)

When `OPUS_API_KEY` is empty, the system uses intelligent mock responses:
- **Intent Classification**: Keyword matching + regex patterns
- **Lead Scoring**: Deterministic multi-parameter algorithm
- **Resume Screening**: Skill matching + experience weighting
- **Email Drafting**: Pre-built professional templates
- **Project Analysis**: Mathematical metrics calculation

### Live Mode (with API Key)

When `OPUS_API_KEY` is set, the system calls Claude Opus for:
- Enhanced intent classification with context understanding
- More nuanced resume scoring and candidate ranking
- Personalized email content generation
- Detailed project risk analysis with recommendations

### Anti-Gravity Integration

The `anti-gravity.config.json` defines:
- **5 Agent Nodes**: IntentClassifier, CRMAgent, HRMSAgent, PMSAgent, FinanceAgent
- **5 Workflows**: LeadToProject, ResumeScreening, ProjectHealth, InvoiceFollowup, FullOnboarding
- **Real-time Channels**: Server-sent events for streaming AI responses

---

## Compliance & Explainability

Every AI decision includes an `explainability` field in the audit log explaining:
- **Why a lead scored high**: "Source: REFERRAL (25/25), Engagement: 9/10 (23/25)..."
- **Why a candidate ranked first**: "Skills: 6/7 matched (43/50), Experience: 5 years (30/30)..."
- **Why a project is flagged RED**: "Budget overrun: ₹21L spent of ₹18L budget (117%)"

This ensures full audit compliance and transparency in AI decisions.

---

## Tools & Dependencies

| Package | Purpose |
|---------|---------|
| express | HTTP server framework |
| @prisma/client | Database ORM |
| jsonwebtoken | JWT authentication |
| bcryptjs | Password hashing |
| crypto-js | Field encryption |
| winston | Structured logging |
| nodemailer | Email sending (Ethereal for demo) |
| pdf-parse | PDF resume parsing |
| mammoth | DOCX resume parsing |
| multer | File upload handling |
| helmet | HTTP security headers |
| next | React framework (SSR) |
| recharts | Interactive charts |
| tailwindcss | Utility-first CSS |
| lucide-react | Icon library |
| axios | HTTP client |
