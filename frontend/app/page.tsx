"use client";

import { useMemo, useState } from "react";

const workflows = [
  {
    org: "Acme Corp",
    role: "owner",
    quotaUsed: 18,
    quotaLimit: 100,
    name: "AI Lead Triage",
    description: "Lead intake with AI summary, enrichment, conditional routing, and approval.",
    triggers: ["manual", "webhook"],
    steps: [
      { type: "llm_call", name: "Summarize inbound lead", detail: "Stubbed LLM call with retry fallback" },
      { type: "http_request", name: "Fetch enrichment", detail: "GET https://httpbin.org/json" },
      { type: "conditional_branch", name: "Route by sentiment", detail: "positive -> sales-review, else nurture" },
      { type: "approval_gate", name: "Manager approval", detail: "Owner/editor approval required" },
      { type: "notify", name: "Notify sales", detail: "#sales notification after approval" },
    ],
  },
  {
    org: "Globex Corporation",
    role: "viewer",
    quotaUsed: 7,
    quotaLimit: 50,
    name: "Partner Intake",
    description: "Separate tenant data. Viewer can inspect only this organization.",
    triggers: ["manual"],
    steps: [
      { type: "llm_call", name: "Classify partner request", detail: "Read-only for viewer role" },
      { type: "approval_gate", name: "Partner manager review", detail: "Cannot approve as viewer" },
      { type: "notify", name: "Notify partnerships", detail: "Owner-only step type" },
    ],
  },
];

const baseStatuses = ["pending", "pending", "pending", "pending", "pending"];

function statusClass(status: string) {
  if (status === "completed") return "status completed";
  if (status === "running") return "status running";
  if (status === "paused") return "status paused";
  return "status";
}

export default function Home() {
  const [selectedOrg, setSelectedOrg] = useState(0);
  const [statuses, setStatuses] = useState(baseStatuses);
  const [runState, setRunState] = useState<"idle" | "running" | "paused" | "completed">("idle");
  const workflow = workflows[selectedOrg];
  const canRun = workflow.role === "owner" || workflow.role === "editor";
  const canApprove = canRun && runState === "paused";

  const quotaPercent = useMemo(
    () => Math.round((workflow.quotaUsed / workflow.quotaLimit) * 100),
    [workflow.quotaLimit, workflow.quotaUsed],
  );

  function startRun() {
    if (!canRun) return;

    setRunState("running");
    setStatuses(["running", "pending", "pending", "pending", "pending"]);

    const timeline = [
      ["completed", "running", "pending", "pending", "pending"],
      ["completed", "completed", "running", "pending", "pending"],
      ["completed", "completed", "completed", "paused", "pending"],
    ];

    timeline.forEach((next, index) => {
      window.setTimeout(() => {
        setStatuses(next);
        if (index === timeline.length - 1) setRunState("paused");
      }, (index + 1) * 850);
    });
  }

  function approveRun() {
    setRunState("running");
    setStatuses(["completed", "completed", "completed", "completed", "running"]);
    window.setTimeout(() => {
      setStatuses(["completed", "completed", "completed", "completed", "completed"]);
      setRunState("completed");
    }, 900);
  }

  function switchOrg(index: number) {
    setSelectedOrg(index);
    setStatuses(baseStatuses);
    setRunState("idle");
  }

  return (
    <main className="min-h-screen bg-[#f6f7f2] text-[#18201b]">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 py-6 lg:px-8">
        <header className="flex flex-col gap-4 border-b border-[#d8ddd2] pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#5a6b61]">AI Agent Workflow Builder</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-normal text-[#18201b]">Workflow operations</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {workflows.map((item, index) => (
              <button
                key={item.org}
                className={index === selectedOrg ? "tab active" : "tab"}
                onClick={() => switchOrg(index)}
                type="button"
              >
                {item.org}
              </button>
            ))}
          </div>
        </header>

        <section className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="panel">
            <div className="flex flex-col gap-4 border-b border-[#dde3d6] pb-5 md:flex-row md:items-start md:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-2xl font-semibold">{workflow.name}</h2>
                  <span className="pill">{workflow.role}</span>
                </div>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#526058]">{workflow.description}</p>
              </div>
              <button className="primary" disabled={!canRun} onClick={startRun} type="button">
                Run
              </button>
            </div>

            <div className="mt-5 grid gap-3">
              {workflow.steps.map((step, index) => (
                <article className="step" key={step.name}>
                  <div className="stepIndex">{index + 1}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold">{step.name}</h3>
                      <span className="type">{step.type}</span>
                    </div>
                    <p className="mt-1 text-sm text-[#5d6a61]">{step.detail}</p>
                  </div>
                  <span className={statusClass(statuses[index] || "pending")}>{statuses[index] || "pending"}</span>
                </article>
              ))}
            </div>
          </div>

          <aside className="flex flex-col gap-5">
            <div className="panel">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold">Usage</h2>
                <span className="text-sm font-medium text-[#526058]">
                  {workflow.quotaUsed}/{workflow.quotaLimit}
                </span>
              </div>
              <div className="meter mt-4">
                <div style={{ width: `${quotaPercent}%` }} />
              </div>
            </div>

            <div className="panel">
              <h2 className="text-lg font-semibold">Triggers</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {workflow.triggers.map((trigger) => (
                  <span className="trigger" key={trigger}>
                    {trigger}
                  </span>
                ))}
              </div>
            </div>

            <div className="panel">
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-lg font-semibold">Run status</h2>
                <span className={statusClass(runState)}>{runState}</span>
              </div>
              <div className="mt-4 rounded-lg border border-[#dde3d6] bg-[#fbfcf7] p-4">
                <p className="text-sm leading-6 text-[#526058]">
                  {runState === "paused"
                    ? "Paused at approval gate. Owner/editor approval resumes the remaining steps."
                    : selectedOrg === 1
                      ? "Viewer role can read this org but cannot run or approve workflows."
                      : "Start a manual run to watch the step timeline update."}
                </p>
                <button className="secondary mt-4" disabled={!canApprove} onClick={approveRun} type="button">
                  Approve
                </button>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
