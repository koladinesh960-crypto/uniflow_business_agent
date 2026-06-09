# 🚀 UniFlow Business Automation Agent

> **One agent for Sales, HR & Projects – CRM+HRMS+PMS**

[![Contest](https://img.shields.io/badge/Contest-Indian_Servers_2026-blue)](https://indianservers.com)
[![Stack](https://img.shields.io/badge/Stack-Next.js_+_Express_+_PostgreSQL-green)](.)
[![AI](https://img.shields.io/badge/AI-Claude_Opus_via_Anti--Gravity-purple)](.)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

---

## 📋 Overview

UniFlow is a **production-ready AI business automation agent** that unifies CRM (Sales Copilot), HRMS (Recruitment Assistant), PMS (Project Risk Agent), and Finance (Invoice Follow-up) into a single intelligent platform. Users interact with natural language commands to automate multi-step business workflows.

Built for the **AI Model Development Contest 2026 – Indian Servers Pvt. Ltd.**

---

## ✨ Key Features

| Module | Capabilities |
|--------|-------------|
| 🤖 **AI Agent** | Natural language command interface, intent classification, cross-module workflows |
| 📊 **CRM** | Lead scoring (multi-parameter), follow-up email drafting, sales pipeline visualization |
| 👥 **HRMS** | Resume parsing (PDF/DOCX), AI candidate ranking, interview email automation |
| 📋 **PMS** | Project health analysis, risk detection, burndown charts, report generation |
| 💰 **Finance** | Overdue invoice detection, payment follow-up emails, reminder scheduling |
| 📈 **Analytics** | 4 interactive charts: Lead funnel, Hiring pipeline, Project burndown, Revenue |
| 🔒 **Security** | JWT auth, RBAC (Admin/Manager/Employee), field encryption, full audit logging |
| 🎨 **UI** | Dark/light mode, glassmorphism, micro-animations, responsive design |

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 14 (App Router), Tailwind CSS v3, Recharts |
| Backend | Node.js, Express.js |
| Database | PostgreSQL + Prisma ORM |
| Auth | JWT (jsonwebtoken + bcryptjs) |
| AI/LLM | Claude Opus via Anti-Gravity (mock mode for demo) |
| File Parsing | pdf-parse, mammoth |
| Email | Nodemailer (Ethereal test SMTP) |
| Logging | Winston + Database audit logs |
| Encryption | crypto-js (AES-256) |

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+
- **PostgreSQL** 15+ (or Docker)

### Step 1: Clone & Configure
```bash
git clone <repository-url>
cd uniflow-agent
cp .env.example .env
```

### Step 2: Start PostgreSQL
```bash
# Using Docker (recommended):
docker-compose up -d

# Or use your existing PostgreSQL and update DATABASE_URL in .env
```

### Step 3: Install Dependencies
```bash
npm run install:all
```

### Step 4: Setup Database
```bash
npm run setup
```

### Step 5: Run
```bash
npm run dev
```

- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:4000
- **API Health**: http://localhost:4000/api/health

### Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@uniflow.com | admin123 |
| Manager | manager1@uniflow.com | manager123 |
| Employee | emp1@uniflow.com | employee123 |

---

## 📁 Project Structure

```
uniflow-agent/
├── anti-gravity.config.json    # Anti-Gravity agent workflows
├── .env.example                # Environment variables template
├── docker-compose.yml          # PostgreSQL container
├── package.json                # Root monorepo config
│
├── backend/
│   ├── app.js                  # Express server entry point
│   ├── middleware/
│   │   ├── auth.js             # JWT authentication
│   │   ├── rbac.js             # Role-based access control
│   │   ├── auditLogger.js      # Audit trail logging
│   │   └── encryption.js       # Field-level encryption
│   ├── routes/
│   │   ├── auth.js             # Login, register, profile
│   │   ├── leads.js            # CRM lead management
│   │   ├── resumes.js          # Resume upload & screening
│   │   ├── projects.js         # Project & task management
│   │   ├── invoices.js         # Invoice management
│   │   ├── agent.js            # ← Core NLP command router
│   │   ├── audit.js            # Audit log viewer
│   │   ├── analytics.js        # Dashboard analytics
│   │   └── email.js            # Email draft management
│   ├── services/
│   │   ├── aiService.js        # NLP intent classification & email drafting
│   │   ├── leadScorer.js       # Multi-parameter lead scoring
│   │   ├── resumeParser.js     # PDF/DOCX resume parsing
│   │   ├── emailService.js     # Nodemailer integration
│   │   └── projectAnalyzer.js  # Project health analysis
│   └── prisma/
│       ├── schema.prisma       # Database schema (8 models)
│       └── seed.js             # Demo data seeder
│
├── frontend/
│   ├── app/
│   │   ├── layout.js           # Root layout with theme
│   │   ├── login/page.js       # Login page
│   │   ├── dashboard/page.js   # Main dashboard
│   │   ├── crm/page.js         # CRM module
│   │   ├── hr/page.js          # HR module
│   │   ├── pms/page.js         # PMS module
│   │   ├── finance/page.js     # Finance module
│   │   └── admin/page.js       # Admin panel
│   ├── components/
│   │   ├── ChatInterface.jsx   # AI command chat widget
│   │   ├── Sidebar.jsx         # Navigation sidebar
│   │   ├── Charts/             # 4 Recharts visualizations
│   │   └── Dashboard/          # Summary cards & AI insights
│   ├── hooks/
│   │   ├── useAuth.js          # Authentication hook
│   │   └── useAgentCommand.js  # AI command hook
│   └── lib/api.js              # Axios API client
│
├── sample-data/
│   └── resumes/                # Sample resume files
│
├── ARCHITECTURE.md             # Technical architecture document
├── video-script.md             # LinkedIn demo video script
└── README.md                   # This file
```

---

## 🔑 API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/login` | ❌ | User login |
| POST | `/api/auth/register` | Admin | Create user |
| GET | `/api/auth/me` | ✅ | Current user |
| GET | `/api/leads` | ✅ | List leads |
| POST | `/api/leads/:id/score` | ✅ | AI score lead |
| POST | `/api/leads/:id/followup` | ✅ | Draft follow-up |
| POST | `/api/resumes/upload` | Manager+ | Upload resume |
| POST | `/api/resumes/screen` | Manager+ | AI screen candidates |
| GET | `/api/projects` | ✅ | List projects |
| GET | `/api/projects/:id/health` | ✅ | AI health analysis |
| GET | `/api/invoices/overdue` | ✅ | Overdue invoices |
| **POST** | **`/api/agent/command`** | **✅** | **🤖 NLP command** |
| GET | `/api/analytics/dashboard` | ✅ | Dashboard stats |
| GET | `/api/audit/logs` | Admin | Audit trail |

---

## 🏆 Indian Servers Contest Compliance

- ✅ Natural language command interface
- ✅ Multi-module integration (CRM + HRMS + PMS + Finance)
- ✅ Cross-module workflow (Lead → Project → Hire)
- ✅ RBAC with 3 roles (Admin, Manager, Employee)
- ✅ Data encryption & audit logging
- ✅ AI explainability for all decisions
- ✅ 4 interactive analytics charts
- ✅ Email drafting with edit-before-send
- ✅ Mock mode (no API keys needed for demo)
- ✅ Anti-Gravity integration config

---

## 📄 License

MIT License – Built for the AI Model Development Contest 2026 by Indian Servers Pvt. Ltd.
