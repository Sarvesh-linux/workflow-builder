export default async function handler(_req: any, res: any) {
  return res.status(200).json({
    ok: true,
    message: "Scheduled trigger placeholder. Query active scheduled workflow_triggers and call triggerWorkflowRun for each due workflow.",
  });
}
