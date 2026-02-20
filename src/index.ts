import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgentRuntimeResult, BuildRuntimeOptions } from "./types.js";
import { resolveUserToTenant, resolveTenantToAgent, resolveAgentToArchetype, loadArchetypeVoice } from "./resolve.js";
import { loadTenantMemoryContext } from "./memory.js";
import { prepareConversationState } from "./state.js";

const DEFAULT_MEMORY_LIMIT = 50;

/**
 * Loads everything required to handle a live conversation and returns
 * a structured runtime object: { tenant, agent, archetype, memory, state }.
 * Uses existing V2 tables only; requires a Supabase client (e.g. service role).
 * archetype includes voice_id and voice_settings when archetypes table exists.
 */
export async function buildAgentRuntime(
  supabase: SupabaseClient,
  userId: string,
  options: BuildRuntimeOptions = {}
): Promise<AgentRuntimeResult> {
  const tenant = await resolveUserToTenant(supabase, userId);
  const agent = tenant
    ? await resolveTenantToAgent(supabase, tenant.id)
    : null;
  let archetype = resolveAgentToArchetype(agent);
  if (archetype) {
    try {
      const voice = await loadArchetypeVoice(supabase, archetype.id);
      if (voice) {
        archetype = { ...archetype, voice_id: voice.voice_id ?? undefined, voice_settings: voice.voice_settings ?? undefined };
      }
    } catch {
      // archetypes table may not exist
    }
  }

  const memoryLimit = options.memoryLimit ?? DEFAULT_MEMORY_LIMIT;
  const memory = tenant
    ? await loadTenantMemoryContext(supabase, tenant.id, memoryLimit)
    : { recentInteractions: [], openCases: [] };

  const state = tenant
    ? await prepareConversationState(supabase, tenant.id, {
        contactId: options.contactId,
        caseId: options.caseId,
      })
    : {
        contactId: null,
        caseId: null,
        contact: null,
        case: null,
      };

  return {
    tenant,
    agent,
    archetype,
    memory,
    state,
  };
}

export type { AgentRuntimeResult, BuildRuntimeOptions } from "./types.js";
export type { Tenant, Agent, Archetype, Memory, ConversationState } from "./types.js";

export { recordInteraction, createCase, createTask, createContact } from "./persist.js";
export type { InsertInteraction, InsertCase, InsertTask, InsertContact } from "./persist.js";
export { recordTelemetryEvent } from "./telemetry.js";
export type { TelemetryPayload } from "./telemetry.js";
export { lookupContact, ensureCaseForContact, ensureContactByPhone } from "./orchestrator.js";
