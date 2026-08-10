import { executeStep, getUserId, gql, requireEditor, runWithRetry } from "./_workflow";

const STEP_RUN_QUERY = `
  query StepRunForApproval($step_run_id: uuid!, $user_id: uuid!) {
    step_runs_by_pk(id: $step_run_id) {
      id
      workflow_run_id
      step_id
      status
      run {
        id
        context
        workflow {
          id
          organization {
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

export default async function handler(req: any, res: any) {
  try {
    const stepRunId = req.body?.input?.step_run_id || req.body?.step_run_id;
    const userId = getUserId(req);

    if (!stepRunId || !userId) {
      return res.status(400).json({ message: "step_run_id and authenticated user are required." });
    }

    const data = await gql<any>(STEP_RUN_QUERY, { step_run_id: stepRunId, user_id: userId });
    const pausedStep = data.step_runs_by_pk;
    const member = pausedStep?.run?.workflow?.organization?.members?.[0];
    requireEditor(member?.role);

    if (pausedStep.status !== "paused") {
      return res.status(409).json({ message: "This step is not awaiting approval." });
    }

    await gql(UPDATE_STEP_RUN, {
      id: stepRunId,
      changes: {
        status: "completed",
        approved_by: userId,
        approved_at: new Date().toISOString(),
        output: { approved: true },
        completed_at: new Date().toISOString(),
      },
    });

    const steps = pausedStep.run.workflow.steps;
    const approvedIndex = steps.findIndex((step: any) => step.id === pausedStep.step_id);
    const context: Record<string, any> = pausedStep.run.context || {};

    for (const step of steps.slice(approvedIndex + 1)) {
      const stepRun = await gql<any>(INSERT_STEP_RUN, {
        object: {
          workflow_run_id: pausedStep.workflow_run_id,
          step_id: step.id,
          status: "running",
          input: context,
          attempt_count: 1,
          started_at: new Date().toISOString(),
        },
      });

      const output = await runWithRetry(() => executeStep(step.type, step.config || {}, context));
      context.lastOutput = output;
      context[step.name] = output;

      await gql(UPDATE_STEP_RUN, {
        id: stepRun.insert_step_runs_one.id,
        changes: {
          status: "completed",
          output,
          completed_at: new Date().toISOString(),
        },
      });
    }

    await gql(UPDATE_RUN, {
      id: pausedStep.workflow_run_id,
      changes: { status: "completed", context, completed_at: new Date().toISOString() },
    });

    return res.status(200).json({ run_id: pausedStep.workflow_run_id, status: "completed" });
  } catch (error: any) {
    return res.status(400).json({ message: error.message || "Unable to approve step." });
  }
}
