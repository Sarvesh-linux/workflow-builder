-- seed.sql

-- Insert Organizations
INSERT INTO "public"."organizations" (id, name, quota_limit, quota_used) VALUES 
('5f6c8d7e-9a0b-4c2d-8e1f-0a2b3c4d5e6f', 'Acme Corp', 100, 0),
('b1c2d3e4-f5a6-4b7c-8d9e-0f1a2b3c4d5e', 'Globex Corporation', 50, 0);

-- Note: In a real Nhost environment, user_id would link to auth.users.
-- For seeding purposes, we use placeholders that should be replaced with actual user IDs if available.

-- Sample Workflow for Acme Corp.
-- Create users through Nhost Auth first, then insert matching org_members rows
-- with the real auth.users.id values for owner/editor/viewer demos.
INSERT INTO "public"."workflows" (id, org_id, name, description) VALUES
('a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', '5f6c8d7e-9a0b-4c2d-8e1f-0a2b3c4d5e6f', 'AI Lead Triage', 'Summarizes a lead, checks enrichment data, branches on AI sentiment, and pauses for approval.');

-- Steps for AI Lead Triage
INSERT INTO "public"."workflow_steps" (id, workflow_id, type, name, "order", config) VALUES
('d1e2f3a4-b5c6-4d7e-8f9a-0b1c2d3e4f5a', 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', 'llm_call', 'Summarize inbound lead', 0, '{"prompt": "Summarize this lead and classify sentiment: {{lead}}", "model": "stub-or-free-tier"}'),
('e2f3a4b5-c6d7-4e8f-9a0b-1c2d3e4f5a6b', 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', 'http_request', 'Fetch enrichment', 1, '{"url": "https://httpbin.org/json", "method": "GET"}'),
('f3a4b5c6-d7e8-4f9a-0b1c-2d3e4f5a6b7c', 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', 'conditional_branch', 'Route by sentiment', 2, '{"contains": "positive", "if_true": "sales-review", "if_false": "nurture"}'),
('0a1b2c3d-4e5f-4a6b-8c9d-0e1f2a3b4c5d', 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', 'approval_gate', 'Manager approval', 3, '{"message": "Approve the sales handoff?"}'),
('1b2c3d4e-5f6a-4b7c-9d0e-1f2a3b4c5d6e', 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', 'notify', 'Notify sales', 4, '{"channel": "#sales", "message": "Approved lead is ready for outreach."}');

-- Triggers for AI Lead Triage
INSERT INTO "public"."workflow_triggers" (id, workflow_id, type, config) VALUES
('2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f', 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', 'manual', '{}'),
('3d4e5f6a-7b8c-4d9e-8f01-2a3b4c5d6e7f', 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', 'webhook', '{"path": "/triage-lead"}');
