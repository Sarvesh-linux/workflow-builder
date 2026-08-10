-- down.sql

DROP VIEW IF EXISTS "public"."org_monthly_usage";

DROP TRIGGER IF EXISTS "set_public_step_runs_updated_at" ON "public"."step_runs";
DROP TRIGGER IF EXISTS "set_public_workflow_runs_updated_at" ON "public"."workflow_runs";
DROP TRIGGER IF EXISTS "set_public_workflow_triggers_updated_at" ON "public"."workflow_triggers";
DROP TRIGGER IF EXISTS "set_public_workflow_steps_updated_at" ON "public"."workflow_steps";
DROP TRIGGER IF EXISTS "set_public_workflows_updated_at" ON "public"."workflows";
DROP TRIGGER IF EXISTS "set_public_org_members_updated_at" ON "public"."org_members";
DROP TRIGGER IF EXISTS "set_public_organizations_updated_at" ON "public"."organizations";

DROP FUNCTION IF EXISTS "public"."set_current_timestamp_updated_at"();

DROP TABLE IF EXISTS "public"."step_runs";
DROP TABLE IF EXISTS "public"."workflow_runs";
DROP TABLE IF EXISTS "public"."workflow_triggers";
DROP TABLE IF EXISTS "public"."workflow_steps";
DROP TABLE IF EXISTS "public"."workflows";
DROP TABLE IF EXISTS "public"."org_members";
DROP TABLE IF EXISTS "public"."organizations";
