import { executeStep, getUserId, gql, requireEditor, requireOwner, runWithRetry } from "./_workflow";

const WORKFLOW_QUERY = `
  query WorkflowForRun($workflow_id: uuid!, $user_id: uuid!) {
    workflows_by_pk(id: $workflow_id) {
      id
      org_id
      organization {
        quota_limit
        quota_used
        members(where: { user_id: { _eq: $user_id } }, limit: 1) {
          role
        }
      }
      steps(order_by: { order: asc }) {
        id
        type
        name
        config
        order
      }
    }
  }
`;

const INSERT_RUN = `
  mutation InsertRun($workflow_id: uuid!) {
    insert_workflow_runs_one(object: { workflow_id: $workflow_id, status: "running" }) {
      id
    }
  }
`;

const INSERT_STEP_RUN = `
  mutation InsertStepRun($object: step_runs_insert_input!) {
    insert_step_runs_one(object: $object) {
      id
    }
  }
`;

const UPDATE_STEP_RUN = `
  mutation UpdateStepRun($id: uuid!, $changes: step_runs_set_input!) {
    update_step_runs_by_pk(pk_columns: { id: $id }, _set: $changes) {
      id
    }
  }
`;

const UPDATE_RUN = `
  mutation UpdateRun($id: uuid!, $changes: workflow_runs_set_input!) {
    update_workflow_runs_by_pk(pk_columns: { id: $id }, _set: $changes) {
      id
      status
    }
  }
`;

const INCREMENT_QUOTA = `
  mutation IncrementQuota($org_id: uuid!) {
    update_organizations_by_pk(pk_columns: { id: $org_id }, _inc: { quota_used: 1 }) {
      id
    }
  }
`;

export default async function handler(req: any, res: any) {
  try {
    const workflowId = req.body?.input?.workflow_id || req.body?.workflow_id;
    const userId = getUserId(req);

    if (!workflowId || !userId) {
      return res.status(400).json({ message: "workflow_id and authenticated user are required." });
    }

    const data = await gql<any>(WORKFLOW_QUERY, { workflow_id: workflowId, user_id: userId });
    const workflow = data.workflows_by_pk;
    const member = workflow?.organization?.members?.[0];
    requireEditor(member?.role);

    if (workflow.organization.quota_used >= workflow.organization.quota_limit) {
      return res.status(402).json({ message: "Organization quota is exhausted." });
    }

    const runData = await gql<any>(INSERT_RUN, { workflow_id: workflowId });
    const runId = runData.insert_workflow_runs_one.id;
    const context: Record<string, any> = {};

    for (const step of workflow.steps) {
      if (step.type === "db_write" || step.type === "notify") {
        requireOwner(member.role, `Only an owner can execute ${step.type} steps.`);
      }

      const stepRun = await gql<any>(INSERT_STEP_RUN, {
        object: {
          workflow_run_id: runId,
          step_id: step.id,
          status: "running",
          input: context,
          attempt_count: 1,
          started_at: new Date().toISOString(),
        },
      });

      const stepRunId = stepRun.insert_step_runs_one.id;

      if (step.type === "approval_gate") {
        await gql(UPDATE_STEP_RUN, {
          id: stepRunId,
          changes: { status: "paused", output: { awaiting: "owner_or_editor" } },
        });
        await gql(UPDATE_RUN, { id: runId, changes: { status: "paused", context } });
        return res.status(200).json({ run_id: runId, status: "paused" });
      }

      const output = await runWithRetry(() => executeStep(step.type, step.config || {}, context));
      context.lastOutput = output;
      context[step.name] = output;

      await gql(UPDATE_STEP_RUN, {
        id: stepRunId,
        changes: {
          status: "completed",
          output,
          completed_at: new Date().toISOString(),
        },
      });
    }

    await gql(INCREMENT_QUOTA, { org_id: workflow.org_id });
    await gql(UPDATE_RUN, {
      id: runId,
      changes: { status: "completed", context, completed_at: new Date().toISOString() },
    });

    return res.status(200).json({ run_id: runId, status: "completed" });
  } catch (error: any) {
    return res.status(400).json({ message: error.message || "Unable to trigger workflow." });
  }
}
