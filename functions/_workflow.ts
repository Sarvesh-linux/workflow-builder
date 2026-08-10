declare const process: {
  env: Record<string, string | undefined>;
};

const HASURA_URL =
  process.env.NHOST_GRAPHQL_URL ||
  process.env.HASURA_GRAPHQL_ENDPOINT ||
  "http://localhost:8080/v1/graphql";

const ADMIN_SECRET =
  process.env.NHOST_ADMIN_SECRET ||
  process.env.HASURA_GRAPHQL_ADMIN_SECRET ||
  process.env.HASURA_ADMIN_SECRET;

type GraphQLResponse<T> = {
  data?: T;
  errors?: Array<{ message: string }>;
};

export async function gql<T>(query: string, variables: Record<string, unknown> = {}) {
  const response = await fetch(HASURA_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(ADMIN_SECRET ? { "x-hasura-admin-secret": ADMIN_SECRET } : {}),
    },
    body: JSON.stringify({ query, variables }),
  });

  const payload = (await response.json()) as GraphQLResponse<T>;
  if (!response.ok || payload.errors?.length) {
    throw new Error(payload.errors?.map((error) => error.message).join("; ") || response.statusText);
  }

  return payload.data as T;
}

export function getUserId(req: any) {
  return (
    req.body?.session_variables?.["x-hasura-user-id"] ||
    req.body?.session_variables?.["X-Hasura-User-Id"] ||
    req.headers?.["x-hasura-user-id"]
  );
}

export function requireEditor(role?: string) {
  if (role !== "owner" && role !== "editor") {
    throw new Error("Only an owner or editor in this organization can run or approve this workflow.");
  }
}

export function requireOwner(role: string | undefined, message: string) {
  if (role !== "owner") {
    throw new Error(message);
  }
}

export async function runWithRetry<T>(operation: () => Promise<T>, attempts = 2) {
  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt + 1 < attempts) {
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
    }
  }

  throw lastError;
}

export async function executeStep(type: string, config: Record<string, any>, context: Record<string, any>) {
  if (type === "llm_call") {
    if (!process.env.GROQ_API_KEY && !process.env.OPENROUTER_API_KEY && !process.env.GEMINI_API_KEY) {
      await new Promise((resolve) => setTimeout(resolve, 900));
      return {
        text: `Stubbed LLM response for: ${config.prompt || "workflow input"}`,
        sentiment: "positive",
        provider: "stub",
      };
    }

    return {
      text: "LLM provider key detected. Wire the chosen provider request here.",
      provider: "configured",
    };
  }

  if (type === "http_request") {
    const url = config.url || "https://httpbin.org/json";
    const response = await fetch(url, { method: config.method || "GET" });
    return {
      status: response.status,
      body: await response.text(),
    };
  }

  if (type === "conditional_branch") {
    const lastOutput = JSON.stringify(context.lastOutput || {});
    const matchText = config.contains || "positive";
    return {
      branch: lastOutput.includes(matchText) ? config.if_true || "approved-path" : config.if_false || "fallback-path",
      matched: lastOutput.includes(matchText),
    };
  }

  if (type === "db_write") {
    return { saved: true, table: config.table || "workflow_runs", payload: context.lastOutput || {} };
  }

  if (type === "notify") {
    return { notified: true, channel: config.channel || "demo", message: config.message || "Workflow updated" };
  }

  return { ok: true };
}
