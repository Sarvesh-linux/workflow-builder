
# AI Agent Workflow Builder — Project Context

## What this is
A mini n8n-style tool for chaining AI agent steps into workflows, built for a take-home assignment. Multi-tenant (multiple organizations), role-based, with two independent permission layers, live execution status via GraphQL subscriptions, and a pause/resume approval mechanism.

Grading is holistic, not checklist-based: one live end-to-end scenario must work (see "Final Scenario" below). If any one piece is wrong, the scenario visibly breaks.

## Tech stack
- **nhost** — Postgres + Hasura + Auth + Storage + Serverless Functions, all-in-one
- **Hasura GraphQL Engine** — schema, relationships, permissions (Layer 1), Actions, Event Triggers
- **PostgreSQL** — underlying database
- **GraphQL** — queries, mutations, subscriptions
- **LLM API** — Groq / OpenRouter / Gemini free tier for `llm_call` steps (stub with disclosed artificial delay if unavailable)
- **Next.js (App Router) + React** — frontend, via `@nhost/nextjs` + `@nhost/react` + `urql` (GraphQL client)

## Data model
- `organizations` — id, name, quota_limit, quota_used
- `org_members` — user_id, org_id, role (`owner` | `editor` | `viewer`)
- `workflows` — id, org_id, name
- `workflow_steps` — id, workflow_id, order, type, config (JSONB)
- `workflow_triggers` — id, workflow_id, type, config
- `workflow_runs` — id, workflow_id, status (`running` | `paused` | `completed` | `failed`)
- `step_runs` — id, workflow_run_id, step_id, status, input, output, error, attempt_count, approved_by, approved_at

Relationships must hold: org → members → workflows → steps/triggers, workflow → runs → step_runs.

One aggregation required: org-level usage this month or average run duration, as a computed field or Postgres view.

## Step types (nodes)
- `llm_call` — real LLM API call
- `http_request` — generic external API call
- `db_write` — saves a result into project tables
- `notify` — Slack/email alert, implemented as an Event Trigger
- `conditional_branch` — if/else based on previous step's output
- `approval_gate` — pauses the run until an owner/editor approves

## Trigger types
- Manual — user clicks Run
- Webhook — Hasura Action acting as an inbound endpoint for external systems
- Scheduled — cron via a scheduled function
- Database event — row change in a watched table auto-starts a run, via a Hasura Event Trigger

Minimum: manual + one other (webhook is the cheapest to implement, reuses the trigger Action logic).

## Permissions — two independent layers
**Layer 1 — org + role scoping (Hasura permissions):**
- Every permission on every table scoped to `org_members` matching the caller's `user_id` AND the row's `org_id` — role alone is never sufficient.
- `owner` — full control (workflows, steps, triggers, org membership)
- `editor` — create/edit workflows and steps, trigger runs — cannot manage members
- `viewer` — read-only, cannot trigger a run

**Layer 2 — step-level gating (enforced in Action handler code, not Hasura permissions):**
- Only an `owner` can add a `db_write`, a webhook trigger, or a `notify` step
- Clearing an `approval_gate` requires the `approveStep` Action handler to check the approver's role before resuming — this is a mid-execution decision, not a row-level read/write, so it can't be a Hasura permission.

Cross-org isolation must be airtight, including against direct ID guessing — this is one of the most heavily weighted grading criteria.

## Core integration — Hasura Actions
**`triggerWorkflowRun(workflow_id)`**
1. Verify caller is owner/editor in the workflow's org
2. Check org quota isn't exhausted
3. Create `workflow_run`, execute steps in order
4. `llm_call` / `http_request` steps make real external calls, with at least one retry on failure
5. On hitting `approval_gate`, set run to `paused` and stop
6. Update `step_runs` / `workflow_run` status throughout so the subscription reflects it live
7. Increment org quota usage on completion

**`approveStep`**
- Checks approver's role/org before resuming the paused run

## GraphQL operations required
- Query: org's workflows with steps, triggers, most recent run status
- Mutation: create/edit a workflow, its steps, its triggers
- Mutation: approve a paused `approval_gate` step
- Subscription: `step_runs` filtered by `workflow_run_id`, live step-by-step progress including "paused, awaiting approval"

## Frontend requirements
- Auth via nhost, org context
- Workflow builder screen — add/reorder steps, attach a trigger
- Run button (hidden for viewers), live per-step status via subscription, pause/approve UI for `approval_gate`
- Usage/quota indicator

## Final scenario (what "done" means)
1. Two separate orgs exist, each with their own users/roles
2. In Org A, an owner builds a workflow with ≥3 step types including `llm_call`, `http_request`, and a `conditional_branch` that changes behavior based on the LLM's output
3. Workflow starts two ways — manually and via webhook/event trigger
4. One step is `approval_gate` — run pauses, only owner/editor in that org can approve
5. Live status streams step-by-step with no refresh, including paused state
6. Logged in as an Org B user, prove they cannot see, trigger, or approve anything belonging to Org A — not even by guessing an ID directly

## Project folder structure
```
workflow-builder/                  ← repo root
├── .nhost/                        ← nhost local runtime data (gitignored)
├── nhost/                         ← nhost project config (from `nhost init`)
│   ├── nhost.toml
│   ├── seeds/                     ← seed SQL for demo data (2 orgs, users, roles)
│   └── emails/
│
├── hasura/                        ← Hasura metadata + migrations
│   ├── metadata/                  ← tables, relationships, permissions (Layer 1)
│   ├── migrations/
│   └── actions.graphql            ← triggerWorkflowRun, approveStep definitions
│
├── functions/                     ← nhost Serverless Functions — Action handlers
│   ├── triggerWorkflowRun.ts
│   ├── approveStep.ts
│   └── scheduled/
│       └── runScheduledWorkflows.ts
│
├── frontend/                      ← Next.js app
│   ├── app/
│   │   ├── workflows/             ← workflow builder screen
│   │   ├── runs/[id]/             ← live run view with subscription
│   │   └── layout.tsx
│   ├── components/
│   ├── lib/
│   │   ├── nhost.ts                ← nhost client init
│   │   └── graphql/                ← queries, mutations, subscriptions
│   └── package.json
│
├── docs/
│   └── writeup.md                 ← ~1 page schema/permissions/approval-gate write-up
│
├── .gitignore
└── README.md                      ← setup + run instructions
```

## Running locally
```bash
# Terminal 1 — backend stack (Postgres, Hasura, Auth, Storage)
cd workflow-builder
nhost up            # or `nhost dev` depending on CLI version

# Terminal 2 — frontend
cd workflow-builder/frontend
npm run dev
```
Always start `nhost up` first and wait for it to finish booting before starting the frontend.

## Status so far
- nhost CLI and Next.js scaffold installed and running locally
- Backend and frontend confirmed to start independently
- Schema, Hasura permissions, Action handlers, and frontend screens not yet built

## Deliverables checklist
- [ ] GitHub repo with README (setup + run instructions, API key notes or stub disclosure)
- [ ] Hosted Next.js app URL (Vercel or similar)
- [ ] Hasura metadata/migrations showing schema, relationships, both permission layers
- [ ] ~1 page write-up (schema reasoning, how both permission layers are enforced, approval-gate pause/resume implementation)
- [ ] Short recording of the Final Scenario actually happening