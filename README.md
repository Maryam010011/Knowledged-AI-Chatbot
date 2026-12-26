# Cricket Coach AI — Multi-Tenant RAG Knowledge Portal (FSWD)

A full-stack **Cricket Academy Coaching Knowledge Base & RAG Assistant** built with **ReactJS + React Router**, **NestJS**, **TypeORM**, and **Supabase PostgreSQL (`pgvector`)**.

## Technology Stack
- **Frontend (`frontend/`)**: React 19, Vite, React Router v6, Tailwind CSS, Context API (`AuthContext`), Custom Hooks (`useAuth`, `useDebounce`).
- **Backend (`backend/`)**: Node.js, NestJS, TypeORM, JWT (`@nestjs/jwt` + `passport-jwt`), `bcrypt`, `class-validator` + `ValidationPipe`, Multer, `@xenova/transformers` (`all-MiniLM-L6-v2`), `pdf-parse`, Groq LLM API.
- **Database**: Supabase PostgreSQL (`pgvector`) with TypeORM entities & repositories.
- **Testing & CI**: Postman (`postman/CS301L_Collection.json`), Vitest, GitHub Actions (`.github/workflows/ci.yml`).

---

## Setup & Installation

### 1. Database Setup (Existing Supabase PostgreSQL)
1. Open your **Supabase Dashboard → SQL Editor** and run [`backend/src/database/migration-to-typeorm.sql`](backend/src/database/migration-to-typeorm.sql). This adds the `users` and `audit_logs` tables and links foreign keys while preserving your existing `organizations`, `documents`, `document_chunks` (`vector(384)`), and `conversations` tables.
2. Copy your Supabase PostgreSQL connection URI (**Settings → Database → Connection string → URI**) into `backend/.env` (see `.env.example`).

### 2. Backend Setup (`backend/`)
```bash
cd backend
npm install
# Create backend/.env from ../.env.example (set DATABASE_URL, JWT_SECRET, GROQ_API_KEY)
npm run seed          # Seeds demo academy, coach, player, sample doc, and audit log
npm run start:dev     # Starts NestJS API on http://localhost:3001/api
```

### 3. Frontend Setup (`frontend/`)
```bash
cd frontend
npm install
npm run dev           # Starts Vite React app on http://localhost:5173
```

---

## Demo Accounts (Created by `npm run seed`)
| Role | Email | Password | Access |
| :--- | :--- | :--- | :--- |
| **Admin (Coach)** | `coach@academy.com` | `Coach123!` | Coach Dashboard (`/admin`), Document CRUD & PDF Upload, Invite Approvals, Audit Trail, AI Chat |
| **Member (Player)** | `player@academy.com` | `Player123!` | AI Chat (`/chat`), Profile (`/profile`) |

---

## API & Testing
Import `postman/CS301L_Collection.json` into Postman to run all **12 automated test cases** (login, DTO validation `400`, missing token `401`, forbidden role `403`, CRUD, audit log verification, and RAG chat).
