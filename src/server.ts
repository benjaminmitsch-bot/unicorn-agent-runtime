/**
 * HTTP server for the agent runtime. Single endpoint: POST /conversation
 * All Nova entry points (Edge Functions) call this. No direct LLM calls outside runtime.
 */

import { createServer } from "http";
import { createClient } from "@supabase/supabase-js";
import { createConversationTurn } from "./conversation.js";

const PORT = Number(process.env.PORT) || 3001;

// Fallbacks (wie bei Supabase Edge Functions): Railway kann SUPABASE_* blockieren oder nicht übergeben
function getSupabaseUrl(): string {
  return process.env.SUPABASE_URL?.trim() || process.env.URL_SUPERBASE?.trim() || "";
}
function getSupabaseServiceRoleKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || process.env.SERVICE_SUPERBSE_ROLE_KEY?.trim() || "";
}

const supabaseUrl = getSupabaseUrl();
const supabaseKey = getSupabaseServiceRoleKey();
console.log("Agent Runtime ENV: url=" + (!!supabaseUrl) + " key=" + (!!supabaseKey) + " openai=" + (!!process.env.OPENAI_API_KEY?.trim()));

if (!supabaseUrl || !supabaseKey) {
  console.error("Agent Runtime: Supabase URL and service role key required (SUPABASE_URL/URL_SUPERBASE, SUPABASE_SERVICE_ROLE_KEY/SERVICE_SUPERBSE_ROLE_KEY). Exiting.");
  process.exit(1);
}
if (!process.env.OPENAI_API_KEY?.trim()) {
  console.error("Agent Runtime: OPENAI_API_KEY is required. Exiting.");
  process.exit(1);
}

async function handlePostConversation(body: string): Promise<{ status: number; json: object }> {
  let params: {
    tenant_id?: string;
    message?: string;
    case_id?: string | null;
    contact_id?: string | null;
    agent_id?: string | null;
    niche_slug?: string | null;
    channel?: string;
    is_demo?: boolean;
    crm_user_jwt?: string | null;
    training?: boolean;
    training_memory?: Array<{ role: "user" | "assistant"; content: string }>;
  };
  try {
    params = JSON.parse(body);
  } catch {
    return { status: 400, json: { ok: false, error: "Invalid JSON", code: "invalid_body" } };
  }

  const tenant_id = params.tenant_id;
  const message = params.message;
  if (!tenant_id || typeof message !== "string") {
    return { status: 400, json: { ok: false, error: "tenant_id and message required", code: "missing_params" } };
  }
  if (params.training === true && !Array.isArray(params.training_memory)) {
    return { status: 400, json: { ok: false, error: "training_memory required when training=true", code: "missing_params" } };
  }

  const url = getSupabaseUrl();
  const key = getSupabaseServiceRoleKey();
  const openaiKey = process.env.OPENAI_API_KEY;

  if (!url || !key) {
    return { status: 503, json: { ok: false, error: "Runtime: Supabase URL and service role key required", code: "config" } };
  }
  if (!openaiKey) {
    return { status: 503, json: { ok: false, error: "Runtime: OPENAI_API_KEY required", code: "config" } };
  }

  const supabase = createClient(url, key);
  const result = await createConversationTurn(
    supabase,
    {
      tenant_id,
      message,
      case_id: params.case_id ?? null,
      contact_id: params.contact_id ?? null,
      agent_id: params.agent_id ?? null,
      niche_slug: params.niche_slug ?? null,
      channel: params.channel ?? "web",
      is_demo: params.is_demo ?? false,
      training: params.training ?? false,
      training_memory: params.training_memory ?? undefined,
    },
    { openaiApiKey: openaiKey, crmUserJwt: params.crm_user_jwt ?? null }
  );

  if (!result.ok) {
    const code = result.code ?? "error";
    const status = code === "tenant_isolation_violation" ? 403 : code === "no_agent" ? 404 : code === "llm_error" ? 502 : 500;
    return { status, json: { ok: false, error: result.error, code } };
  }

  return {
    status: 200,
    json: {
      ok: true,
      reply: result.reply,
      interaction_id: result.interaction_id,
      case_id: result.case_id ?? undefined,
      contact_id: result.contact_id ?? undefined,
      meta: result.meta,
    },
  };
}

const server = createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.url === "/health" && req.method === "GET") {
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true, service: "agent-runtime" }));
    return;
  }

  if (req.method !== "POST" || req.url !== "/conversation") {
    res.writeHead(404);
    res.end(JSON.stringify({ ok: false, error: "Not found. Use POST /conversation or GET /health" }));
    return;
  }

  let body = "";
  for await (const chunk of req) {
    body += chunk;
  }

  try {
    const { status, json } = await handlePostConversation(body);
    res.writeHead(status);
    res.end(JSON.stringify(json));
  } catch (e) {
    res.writeHead(500);
    res.end(JSON.stringify({ ok: false, error: e instanceof Error ? e.message : String(e), code: "internal" }));
  }
});

server.listen(PORT, () => {
  console.log(`Agent runtime listening on http://127.0.0.1:${PORT} (POST /conversation)`);
});
