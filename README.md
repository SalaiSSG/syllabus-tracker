# Y3 Syllabus Tracker

Welcome to the **Y3 Syllabus Tracker** web application repository. Built using Next.js 16 App Router, TypeScript, Tailwind CSS, shadcn/ui, Prisma ORM with PostgreSQL, Auth.js v5 authentication, and server-side role & assignment-based authorization.

---

## Development Demo Credentials

For local testing and evaluation, the development seed populates four role accounts with hashed passwords:

| Role | Email | Password | Assigned Scope |
|---|---|---|---|
| **Teacher** | `teacher@y3demo.local` | `Password123!` | Grade 12 Physics |
| **Coordinator** | `coordinator@y3demo.local` | `Password123!` | Grade 12 |
| **Principal** | `principal@y3demo.local` | `Password123!` | Executive Oversight |
| **Admin** | `admin@y3demo.local` | `Password123!` | Full System Administration |

> [!WARNING]
> These credentials are strictly for development and testing. Do not use or expose them in production environments.

---

## 1. Project Architecture & Structure

```
c:/Users/USER/Desktop/Y3/Syllabus Tracker V1
├── prisma/
│   ├── migrations/             # PostgreSQL database migration scripts
│   ├── schema.prisma           # Master Y3 database schema & Auth.js models
│   └── seed.ts                 # Seeding script with hashed passwords & domain data
├── src/
    ├── actions/
    │   └── auth-actions.ts     # Credentials sign-in server actions
    ├── app/
    │   ├── admin/dashboard/    # System Admin Console
    │   ├── coordinator/dashboard/ # Coordinator Console
    │   ├── principal/dashboard/# Principal Overview Console
    │   ├── teacher/dashboard/  # Teacher Workspace Console
    │   ├── api/auth/[...nextauth]/route.ts # Auth.js API route handler
    │   ├── login/              # Credentials Login Page
    │   ├── globals.css         # Tailwind CSS & theme tokens
    │   ├── layout.tsx          # Root HTML layout
    │   └── page.tsx            # Authenticated role redirect
    ├── components/
    │   ├── layout/
    │   │   └── AppShell.tsx    # Role-customized application layout & sidebar
    │   └── ui/
    │       └── button.tsx      # shadcn/ui Button component
    ├── lib/
    │   ├── auth-helpers.ts     # Server authorization & assignment checkers
    │   ├── prisma.ts           # Singleton Prisma client instance
    │   └── utils.ts            # Tailwind class merge helper
    ├── types/
    │   ├── index.ts            # Domain TypeScript interfaces
    │   └── next-auth.d.ts      # Auth.js session & JWT type overrides
    ├── auth.ts                 # Auth.js credentials provider configuration
    └── middleware.ts           # Route protection & role redirection edge middleware
```

---

## 2. Server-Side Security & Authorization Architecture

- **Credentials Authentication**: Secure credentials flow powered by Auth.js v5 and `bcryptjs` password hashing.
- **Role-Based Access Control (RBAC)**: Enforced via `src/middleware.ts` and server-side helpers in `src/lib/auth-helpers.ts`:
  - `requireAuth()`
  - `requireRole(["ROLE"])`
  - `requireTeacher()`, `requireCoordinator()`, `requirePrincipal()`, `requireAdmin()`
- **Assignment-Based Authorization**:
  - `requireTeacherAssignment(gradeId, subjectId)`: Queries PostgreSQL `TeacherAssignment` table to verify authorization for specific grade/subject combos.
  - `requireCoordinatorAssignment(gradeId)`: Queries PostgreSQL `CoordinatorAssignment` table to verify authorization for specific grade levels.

---

## 3. Local Setup Guide

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Configure Environment Variables**:
   Ensure `.env` contains your PostgreSQL database URL:
   ```env
   DATABASE_URL="postgresql://user:password@host:5432/dbname?schema=public"
   AUTH_SECRET="your-32-character-auth-secret"
   NEXTAUTH_URL="http://localhost:3000"
   ```

3. **Database Migration & Seed**:
   ```bash
   # Apply database migrations
   npx prisma migrate dev --name init

   # Seed development demo users & academic hierarchy
   npx prisma db seed
   ```

4. **Start Development Server**:
   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000) to access the login page.
