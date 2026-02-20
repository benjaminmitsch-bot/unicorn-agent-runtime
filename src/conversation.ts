/**
 * Single canonical pipeline: createConversationTurn().
 * Used by ALL entry points (nova-chat, inbound-call, etc.) via runtime HTTP or direct call.
 * ENTRY → session → runtime → prompt → LLM → memory → persist → response
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveTenantToAgent, resolveArchetypeForNiche, loadArchetypeVoice } from "./resolve.js";
import { loadConversationMemory, TenantIsolationViolation } from "./conversation-memory.js";
import { buildSystemPrompt, type PromptRuntimeContext } from "./prompt.js";
import { recordInteraction } from "./persist.js";
import { getAgentLearning, addAgentLearning } from "./agent-learning.js";
import { getAgentContactStorage } from "./agent-storage.js";
import {
  getAgentChannelConfigFromLovable,
  getLovableCrmConfig,
  type LovableCrmConfig,
} from "./lovable-crm.js";
import { getAgentToolDefinitions, executeAgentTool, type AgentToolContext } from "./tools.js";
import { getActivePlaybook } from "./playbook.js";
import type { Interaction } from "./types.js";

const LLM_TIMEOUT_MS = 25_000;
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const MAX_TOKENS = 512;

export interface CreateConversationTurnParams {
  tenant_id: string;
  message: string;
  case_id?: string | null;
  contact_id?: string | null;
  agent_id?: string | null;
  niche_slug?: string | null;
  channel?: string;
  is_demo?: boolean;
  /** Training Studio: use training_memory instead of interactions; do not persist. */
  training?: boolean;
  /** Training Studio: previous turns for context (user/assistant). */
  training_memory?: Array<{ role: "user" | "assistant"; content: string }>;
}

export interface ConversationTurnDebug {
  pipeline_step_times: Record<string, number>;
  prompt_tokens: number;
  memory_items_loaded: number;
  agent_id: string;
  tenant_id: string;
}

export interface CreateConversationTurnResult {
  ok: true;
  reply: string;
  interaction_id: string;
  case_id: string | null;
  contact_id: string | null;
  meta: {
    tenant_id: string;
    agent_id: string;
    archetype: string;
    niche?: string | null;
    prompt_version: string;
    voice: { provider: string; voice_id: string | null };
    debug: ConversationTurnDebug;
    /** Training Studio: optional from LLM/heuristic. */
    intent_tag?: string;
    suggested_rule?: string;
    suggested_example?: string;
  };
}

export interface CreateConversationTurnError {
  ok: false;
  error: string;
  code?: string;
}

function now(): number {
  return Date.now();
}

type ChatMessage =
  | { role: "user" | "system"; content: string }
  | { role: "assistant"; content: string; tool_calls?: Array<{ id: string; type: "function"; function: { name: string; arguments: string } }> }
  | { role: "tool"; tool_call_id: string; content: string };

const MAX_TOOL_ROUNDS = 3;

async function callLLM(
  systemPrompt: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>,
  apiKey: string,
  toolContext?: AgentToolContext | null
): Promise<{ reply: string; prompt_tokens?: number; error?: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);
  const tools = toolContext ? getAgentToolDefinitions() : undefined;

  let currentMessages: ChatMessage[] = messages.map((m) => ({ ...m, role: m.role, content: m.content }));
  let totalPromptTokens = 0;
  let lastContent = "";

  const doRequest = async (msgList: ChatMessage[]) => {
    const body: Record<string, unknown> = {
      model: DEFAULT_OPENAI_MODEL,
      messages: [{ role: "system" as const, content: systemPrompt }, ...msgList],
      max_tokens: MAX_TOKENS,
      temperature: 0.7,
    };
    if (tools && tools.length > 0) body.tools = tools;
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenAI ${res.status}: ${errText.slice(0, 200)}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{ id: string; type: "function"; function: { name: string; arguments: string } }>;
        };
      }>;
      usage?: { prompt_tokens?: number };
    };
    const usage = data.usage;
    if (usage?.prompt_tokens) totalPromptTokens += usage.prompt_tokens;
    return data.choices?.[0]?.message;
  };

  try {
    for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
      const message = await doRequest(currentMessages);
      if (!message) {
        return { reply: lastContent || "(Keine Antwort.)", prompt_tokens: totalPromptTokens };
      }
      const content = message.content?.trim() ?? "";
      const toolCalls = message.tool_calls ?? [];

      if (toolCalls.length > 0 && toolContext) {
        const assistantMsg: ChatMessage = {
          role: "assistant",
          content: content || "(Tool-Aufruf)",
          tool_calls: toolCalls,
        };
        currentMessages = [...currentMessages, assistantMsg];
        for (const tc of toolCalls) {
          let args: Record<string, unknown> = {};
          try {
            args = JSON.parse(tc.function.arguments || "{}");
          } catch {
            //
          }
          const result = await executeAgentTool(tc.function.name, args, toolContext);
          currentMessages = [...currentMessages, { role: "tool", tool_call_id: tc.id, content: result }];
        }
        lastContent = content;
        continue;
      }

      clearTimeout(timeout);
      return {
        reply: content || lastContent || "(Keine Antwort.)",
        prompt_tokens: totalPromptTokens,
      };
    }
    clearTimeout(timeout);
    return {
      reply: lastContent || "(Keine Antwort.)",
      prompt_tokens: totalPromptTokens,
    };
  } catch (e) {
    clearTimeout(timeout);
    return {
      reply: "",
      error: e instanceof Error ? e.message : String(e),
    };
  }
}

/**
 * Single canonical pipeline. All entry points must use this.
 */
export interface CreateConversationTurnOptions {
  openaiApiKey: string;
  /** JWT des eingeloggten Users (Lovable RLS). Wenn nicht gesetzt, wird LOVABLE_CRM_ANON_KEY als Bearer genutzt. */
  crmUserJwt?: string | null;
}

export async function createConversationTurn(
  supabase: SupabaseClient,
  params: CreateConversationTurnParams,
  options: CreateConversationTurnOptions
): Promise<CreateConversationTurnResult | CreateConversationTurnError> {
  const steps: Record<string, number> = {};
  let stepStart = now();

  const { tenant_id, message, case_id: paramCaseId, contact_id, niche_slug, channel = "web", is_demo } = params;
  const trimmedMessage = message.trim();
  if (!trimmedMessage) {
    return { ok: false, error: "message required", code: "missing_message" };
  }

  let case_id = paramCaseId ?? null;
  let contact_id_resolved = contact_id ?? null;
  if (!contact_id_resolved && case_id) {
    const { data: caseRow } = await supabase
      .from("cases")
      .select("contact_id")
      .eq("id", case_id)
      .eq("tenant_id", tenant_id)
      .maybeSingle();
    contact_id_resolved = (caseRow as { contact_id?: string } | null)?.contact_id ?? null;
  }

  if (is_demo && !case_id) {
    const { data: existingCase } = await supabase
      .from("cases")
      .select("id")
      .eq("tenant_id", tenant_id)
      .eq("status", "open")
      .limit(1)
      .maybeSingle();
    if (existingCase) {
      case_id = existingCase.id;
    } else {
      const created = await supabase
        .from("cases")
        .insert({ tenant_id, status: "open", summary: "Website Demo" })
        .select("id")
        .single();
      if (created.data?.id) case_id = created.data.id;
    }
  }

  steps.resolve_tenant = now() - stepStart;
  stepStart = now();

  let agent_id = params.agent_id ?? null;
  if (!agent_id) {
    const { data: agent } = await supabase
      .from("agents")
      .select("id, tenant_id, archetype")
      .eq("tenant_id", tenant_id)
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!agent) return { ok: false, error: "No active agent for tenant", code: "no_agent" };
    agent_id = agent.id;
  }

  const { data: agentRow } = await supabase
    .from("agents")
    .select("id, tenant_id, archetype, prompt_version")
    .eq("id", agent_id)
    .single();
  if (!agentRow || agentRow.tenant_id !== tenant_id) {
    return { ok: false, error: "Agent not found or tenant mismatch", code: "tenant_isolation_violation" };
  }
  const archetypeSlug = agentRow.archetype;
  const prompt_version = (agentRow as { prompt_version?: string }).prompt_version ?? "v2";

  steps.resolve_agent = now() - stepStart;
  stepStart = now();

  const { data: archetypeRow } = await supabase
    .from("archetypes")
    .select("base_prompt, voice_provider, voice_id, voice_settings")
    .eq("id", archetypeSlug)
    .maybeSingle();
  const base_prompt = archetypeRow?.base_prompt ?? "You are a helpful assistant. Be concise.";
  const voice = archetypeRow
    ? {
        provider: archetypeRow.voice_provider ?? "elevenlabs",
        voice_id: archetypeRow.voice_id ?? null,
      }
    : { provider: "elevenlabs" as const, voice_id: null as string | null };

  let nicheTemplate: string | null = null;
  if (niche_slug) {
    const resolvedArchetype = await resolveArchetypeForNiche(supabase, niche_slug);
    const { data: nicheRow } = await supabase
      .from("niches")
      .select("system_prompt_template")
      .eq("slug", niche_slug)
      .maybeSingle();
    if (nicheRow?.system_prompt_template) nicheTemplate = nicheRow.system_prompt_template;
  }

  const { data: tenantRow } = await supabase.from("tenants").select("name").eq("id", tenant_id).single();
  const tenantContext = tenantRow ? { name: tenantRow.name ?? null, hours: null, speech_style: null } : null;

  let tenantChannel: PromptRuntimeContext["tenantChannel"] = null;
  let lovableCrm: { config: LovableCrmConfig; accountId: string } | null = null;

  const lovableConfig = getLovableCrmConfig(options.crmUserJwt ?? null);
  if (lovableConfig && agent_id) {
    try {
      const lovableResult = await getAgentChannelConfigFromLovable(agent_id, lovableConfig);
      if (lovableResult?.channel) {
        tenantChannel = lovableResult.channel as PromptRuntimeContext["tenantChannel"];
        lovableCrm = {
          config: lovableConfig,
          accountId: lovableResult.account_id ?? tenant_id,
        };
      }
    } catch {
      // Lovable nicht erreichbar oder kein Eintrag
    }
  }
  if (!tenantChannel) {
    try {
      const { data: chRow } = await supabase
        .from("tenant_channel_config")
        .select("email_for_sending, phone_for_calls, calendar_url, from_name")
        .eq("tenant_id", tenant_id)
        .maybeSingle();
      if (chRow) tenantChannel = chRow as PromptRuntimeContext["tenantChannel"];
    } catch {
      // tenant_channel_config may not exist
    }
  }

  let storedData: Record<string, string> = {};
  if (contact_id_resolved && agent_id) {
    try {
      storedData = await getAgentContactStorage(supabase, tenant_id, agent_id, contact_id_resolved);
    } catch {
      // agent_contact_storage may not exist
    }
  }

  steps.resolve_archetype_niche = now() - stepStart;
  stepStart = now();

  const isTraining = Boolean(params.training && Array.isArray(params.training_memory));

  let conversationMemory: Array<{ role: "user" | "assistant"; content: string }>;
  let interactions: Interaction[] = [];

  if (isTraining) {
    conversationMemory = [...params.training_memory!, { role: "user" as const, content: trimmedMessage }];
  } else {
    try {
      interactions = await loadConversationMemory(supabase, tenant_id, case_id, 25);
    } catch (e) {
      if (e instanceof TenantIsolationViolation) {
        return { ok: false, error: "tenant_isolation_violation", code: "tenant_isolation_violation" };
      }
      throw e;
    }
    conversationMemory = interactions
      .filter((i) => i.content)
      .map((i) => ({
        role: i.direction === "inbound" ? ("user" as const) : ("assistant" as const),
        content: i.content!,
      }));
    conversationMemory.push({ role: "user", content: trimmedMessage });
  }

  steps.load_memory = now() - stepStart;
  stepStart = now();

  let learningContext: string[] = [];
  try {
    learningContext = await getAgentLearning(supabase, tenant_id, agent_id, 15, contact_id_resolved, true);
  } catch {
    // agent_learning table may not exist
  }

  let playbookRules: string[] = [];
  let playbookExamples: PromptRuntimeContext["playbookExamples"] = [];
  try {
    const playbook = await getActivePlaybook(supabase, tenant_id, agent_id!);
    playbookRules = playbook.rules;
    playbookExamples = playbook.examples;
  } catch {
    // playbook tables may not exist
  }

  const systemPrompt = buildSystemPrompt({
    archetype: { base_prompt },
    archetypeSlug: archetypeSlug ?? null,
    niche: nicheTemplate ? { system_prompt_template: nicheTemplate } : null,
    tenantContext,
    learningContext: learningContext.length > 0 ? learningContext : undefined,
    storedData: Object.keys(storedData).length > 0 ? storedData : undefined,
    tenantChannel: tenantChannel ?? undefined,
    playbookRules: playbookRules.length > 0 ? playbookRules : undefined,
    playbookExamples: playbookExamples.length > 0 ? playbookExamples : undefined,
    trainingMode: isTraining,
  });
  const messagesForLlm = conversationMemory;

  const toolContext: AgentToolContext = {
    supabase,
    tenant_id,
    agent_id: agent_id!,
    contact_id: contact_id_resolved,
    lovableCrm: lovableCrm
      ? { config: lovableCrm.config, accountId: lovableCrm.accountId }
      : undefined,
  };

  steps.build_prompt = now() - stepStart;
  stepStart = now();

  const llmResult = await callLLM(systemPrompt, messagesForLlm, options.openaiApiKey, toolContext);

  steps.llm_call = now() - stepStart;
  stepStart = now();

  if (llmResult.error) {
    return { ok: false, error: llmResult.error, code: "llm_error" };
  }
  const reply = llmResult.reply;

  if (isTraining) {
    return {
      ok: true,
      reply,
      interaction_id: "",
      case_id: null,
      contact_id: null,
      meta: {
        tenant_id,
        agent_id: agent_id!,
        archetype: archetypeSlug,
        niche: niche_slug ?? null,
        prompt_version: prompt_version,
        voice: { provider: voice.provider, voice_id: voice.voice_id },
        debug: {
          pipeline_step_times: steps,
          prompt_tokens: llmResult.prompt_tokens ?? 0,
          memory_items_loaded: conversationMemory.length,
          agent_id: agent_id!,
          tenant_id,
        },
      },
    };
  }

  const userInsert = await recordInteraction(supabase, {
    tenant_id,
    case_id,
    direction: "inbound",
    channel,
    content: trimmedMessage,
  });
  if ("error" in userInsert) {
    return { ok: false, error: userInsert.error, code: "insert_failed" };
  }
  const interaction_id = userInsert.id;

  const assistantInsert = await recordInteraction(supabase, {
    tenant_id,
    case_id,
    direction: "outbound",
    channel,
    content: reply,
  });
  if ("error" in assistantInsert) {
    steps.persist = now() - stepStart;
    return {
      ok: true,
      reply,
      interaction_id,
      case_id,
      contact_id: contact_id ?? null,
      meta: {
        tenant_id,
        agent_id: agent_id!,
        archetype: archetypeSlug,
        niche: niche_slug ?? null,
        prompt_version: prompt_version,
        voice: { provider: voice.provider, voice_id: voice.voice_id },
        debug: {
          pipeline_step_times: steps,
          prompt_tokens: llmResult.prompt_tokens ?? 0,
          memory_items_loaded: interactions.length,
          agent_id: agent_id!,
          tenant_id,
        },
      },
    };
  }

  if (case_id && reply) {
    await supabase
      .from("cases")
      .update({
        summary: reply.slice(0, 500),
        updated_at: new Date().toISOString(),
      })
      .eq("id", case_id)
      .eq("tenant_id", tenant_id);
  }

  try {
    await addAgentLearning(
      supabase,
      tenant_id,
      agent_id,
      "conversation",
      `User: ${trimmedMessage.slice(0, 200)} | Assistant: ${reply.slice(0, 200)}`,
      contact_id_resolved
    );
  } catch {
    // ignore
  }

  steps.persist = now() - stepStart;

  const debug: ConversationTurnDebug = {
    pipeline_step_times: steps,
    prompt_tokens: llmResult.prompt_tokens ?? 0,
    memory_items_loaded: interactions.length,
    agent_id: agent_id!,
    tenant_id,
  };

  await supabase.from("telemetry_logs").insert({
    tenant_id,
    event_type: "conversation_turn",
    component: "runtime",
    details: debug,
  });

  return {
    ok: true,
    reply,
    interaction_id,
    case_id,
    contact_id: contact_id ?? null,
    meta: {
      tenant_id,
      agent_id: agent_id!,
      archetype: archetypeSlug,
      niche: niche_slug ?? null,
      prompt_version: prompt_version,
      voice: { provider: voice.provider, voice_id: voice.voice_id },
      debug,
    },
  };
}
