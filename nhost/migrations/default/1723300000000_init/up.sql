-- up.sql

-- Enable uuid-ossp extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Organizations table
CREATE TABLE "public"."organizations" (
    "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
    "name" text NOT NULL,
    "quota_limit" integer DEFAULT 100 NOT NULL,
    "quota_used" integer DEFAULT 0 NOT NULL,
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL,
    PRIMARY KEY ("id")
);

-- Org Members table (links auth.users to organizations)
CREATE TABLE "public"."org_members" (
    "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
    "user_id" uuid NOT NULL,
    "org_id" uuid NOT NULL,
    "role" text NOT NULL CHECK ("role" IN ('owner', 'editor', 'viewer')),
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL,
    PRIMARY KEY ("id"),
    FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON UPDATE CASCADE ON DELETE CASCADE,
    UNIQUE ("user_id", "org_id")
);

-- Workflows table
CREATE TABLE "public"."workflows" (
    "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
    "org_id" uuid NOT NULL,
    "name" text NOT NULL,
    "description" text,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL,
    PRIMARY KEY ("id"),
    FOREIGN KEY ("org_id") REFERENCES "public"."organizations"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

-- Workflow Steps table
CREATE TABLE "public"."workflow_steps" (
    "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
    "workflow_id" uuid NOT NULL,
    "type" text NOT NULL CHECK ("type" IN ('llm_call', 'http_request', 'db_write', 'notify', 'conditional_branch', 'approval_gate')),
    "name" text NOT NULL,
    "config" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "order" integer NOT NULL,
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL,
    PRIMARY KEY ("id"),
    FOREIGN KEY ("workflow_id") REFERENCES "public"."workflows"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

-- Workflow Triggers table
CREATE TABLE "public"."workflow_triggers" (
    "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
    "workflow_id" uuid NOT NULL,
    "type" text NOT NULL CHECK ("type" IN ('manual', 'webhook', 'scheduled', 'database_event')),
    "config" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL,
    PRIMARY KEY ("id"),
    FOREIGN KEY ("workflow_id") REFERENCES "public"."workflows"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

-- Workflow Runs table
CREATE TABLE "public"."workflow_runs" (
    "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
    "workflow_id" uuid NOT NULL,
    "status" text DEFAULT 'running' NOT NULL CHECK ("status" IN ('running', 'paused', 'completed', 'failed')),
    "context" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "started_at" timestamptz DEFAULT now(),
    "completed_at" timestamptz,
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL,
    PRIMARY KEY ("id"),
    FOREIGN KEY ("workflow_id") REFERENCES "public"."workflows"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

-- Step Runs table
CREATE TABLE "public"."step_runs" (
    "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
    "workflow_run_id" uuid NOT NULL,
    "step_id" uuid NOT NULL,
    "status" text DEFAULT 'pending' NOT NULL CHECK ("status" IN ('pending', 'running', 'completed', 'failed', 'paused', 'skipped')),
    "input" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "output" jsonb DEFAULT '{}'::jsonb NOT NULL,
    "error" text,
    "attempt_count" integer DEFAULT 0 NOT NULL,
    "approved_by" uuid, -- user_id of the approver
    "approved_at" timestamptz,
    "started_at" timestamptz,
    "completed_at" timestamptz,
    "created_at" timestamptz DEFAULT now() NOT NULL,
    "updated_at" timestamptz DEFAULT now() NOT NULL,
    PRIMARY KEY ("id"),
    FOREIGN KEY ("workflow_run_id") REFERENCES "public"."workflow_runs"("id") ON UPDATE CASCADE ON DELETE CASCADE,
    FOREIGN KEY ("step_id") REFERENCES "public"."workflow_steps"("id") ON UPDATE CASCADE ON DELETE CASCADE
);

-- Triggers for updated_at
CREATE OR REPLACE FUNCTION "public"."set_current_timestamp_updated_at"()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "set_public_organizations_updated_at"
BEFORE UPDATE ON "public"."organizations"
FOR EACH ROW
EXECUTE PROCEDURE "public"."set_current_timestamp_updated_at"();

CREATE TRIGGER "set_public_org_members_updated_at"
BEFORE UPDATE ON "public"."org_members"
FOR EACH ROW
EXECUTE PROCEDURE "public"."set_current_timestamp_updated_at"();

CREATE TRIGGER "set_public_workflows_updated_at"
BEFORE UPDATE ON "public"."workflows"
FOR EACH ROW
EXECUTE PROCEDURE "public"."set_current_timestamp_updated_at"();

CREATE TRIGGER "set_public_workflow_steps_updated_at"
BEFORE UPDATE ON "public"."workflow_steps"
FOR EACH ROW
EXECUTE PROCEDURE "public"."set_current_timestamp_updated_at"();

CREATE TRIGGER "set_public_workflow_triggers_updated_at"
BEFORE UPDATE ON "public"."workflow_triggers"
FOR EACH ROW
EXECUTE PROCEDURE "public"."set_current_timestamp_updated_at"();

CREATE TRIGGER "set_public_workflow_runs_updated_at"
BEFORE UPDATE ON "public"."workflow_runs"
FOR EACH ROW
EXECUTE PROCEDURE "public"."set_current_timestamp_updated_at"();

CREATE TRIGGER "set_public_step_runs_updated_at"
BEFORE UPDATE ON "public"."step_runs"
FOR EACH ROW
EXECUTE PROCEDURE "public"."set_current_timestamp_updated_at"();

CREATE VIEW "public"."org_monthly_usage" AS
SELECT
    o.id AS org_id,
    date_trunc('month', wr.created_at) AS month,
    count(wr.id)::integer AS run_count,
    avg(EXTRACT(EPOCH FROM (wr.completed_at - wr.started_at)))::numeric AS avg_run_duration_seconds
FROM "public"."organizations" o
LEFT JOIN "public"."workflows" w ON w.org_id = o.id
LEFT JOIN "public"."workflow_runs" wr ON wr.workflow_id = w.id
GROUP BY o.id, date_trunc('month', wr.created_at);
