# AI Agent Workflow Builder

A mini n8n-style workflow builder for chaining AI agent steps. It uses Nhost for Postgres, Hasura, Auth, and serverless functions, plus a Next.js frontend demo.

## What is included

- Multi-tenant schema for organizations, members, workflows, triggers, runs, and step runs
- Hasura metadata with organization/role-scoped permissions
- Hasura Actions for `triggerWorkflowRun` and `approveStep`
- Nhost serverless handlers for run execution and approval-gate resume
- Stubbed LLM behavior when no free-tier API key is configured
- Interactive Next.js screen showing workflow steps, trigger types, quota, live-style status updates, and approval flow

## Requirements

- Node.js 22 or newer
- npm
- Docker Desktop
- Nhost CLI

Install the Nhost CLI if needed:

```bash
npm install -g nhost
```

## Run locally

From the project root:

```bash
cd workflow-builder
cd frontend
npm install
cd ../functions
npm install
```

Start the backend first:

```bash
cd workflow-builder
npm run backend:up
```

In a second terminal, start the frontend:

```bash
cd workflow-builder/frontend
npm run dev
```

Open:

```text
http://localhost:3000
```

## Postgres port

This project starts local Nhost Postgres on host port `5433` to avoid conflicts with a Postgres server already running on the default `5432`.

Use this connection string from your laptop:

```text
postgres://postgres:postgres@localhost:5433/local
```

Inside the Nhost Docker network, services still connect to Postgres on `postgres:5432`; only the host/laptop port changes.

If you do not want to use the npm script, run the same command directly:

```bash
NHOST_POSTGRES_PORT=5433 nhost up
```

To apply seeds while starting:

```bash
npm run backend:up:seed
```

If Nhost was already generated once with port `5432`, Docker may keep using the old generated `.nhost/docker-compose.yaml`. Stop the failed prompt with `y`, then run:

```bash
cd workflow-builder
npm run backend:reset-port
```

That stops local Nhost, removes only the generated compose file, and recreates it with host Postgres port `5433`.

## Backend notes

The local Nhost stack applies the SQL migration in:

```text
nhost/migrations/default/1723300000000_init
```

Seed data is in:

```text
nhost/seeds/default/seed.sql
```

Create demo users through Nhost Auth, then insert matching rows into `org_members` with the real `auth.users.id` values:

```sql
insert into public.org_members (user_id, org_id, role)
values ('REAL_USER_ID', '5f6c8d7e-9a0b-4c2d-8e1f-0a2b3c4d5e6f', 'owner');
```

## LLM configuration

The workflow executor uses a disclosed stub with a short artificial delay unless one of these environment variables is set:

```text
GROQ_API_KEY
OPENROUTER_API_KEY
GEMINI_API_KEY
```

The provider-specific API request is intentionally isolated in `functions/_workflow.ts` so it can be replaced with the chosen free-tier provider call.

## Useful commands

Frontend:

```bash
cd workflow-builder/frontend
npm run dev
npm run lint
npm run build
```

Backend:

```bash
cd workflow-builder
npm run backend:up
npm run backend:down
```

Functions TypeScript check:

```bash
cd workflow-builder/functions
npx tsc --noEmit
```

## Current completion status

This project is now locally runnable and structurally complete for the assignment demo. The remaining production polish is connecting the frontend to live Nhost Auth/GraphQL clients and deploying the Next.js app for the hosted URL deliverable.
