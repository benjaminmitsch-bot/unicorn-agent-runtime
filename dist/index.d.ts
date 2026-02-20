import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgentRuntimeResult, BuildRuntimeOptions } from "./types.js";
/**
 * Loads everything required to handle a live conversation and returns
 * a structured runtime object: { tenant, agent, archetype, memory, state }.
 * Uses existing V2 tables only; requires a Supabase client (e.g. service role).
 * archetype includes voice_id and voice_settings when archetypes table exists.
 */
export declare function buildAgentRuntime(supabase: SupabaseClient, userId: string, options?: BuildRuntimeOptions): Promise<AgentRuntimeResult>;
export type { AgentRuntimeResult, BuildRuntimeOptions } from "./types.js";
export type { Tenant, Agent, Archetype, Memory, ConversationState } from "./types.js";
export { recordInteraction, createCase, createTask, createContact } from "./persist.js";
export type { InsertInteraction, InsertCase, InsertTask, InsertContact } from "./persist.js";
export { recordTelemetryEvent } from "./telemetry.js";
export type { TelemetryPayload } from "./telemetry.js";
export { lookupContact, ensureCaseForContact, ensureContactByPhone } from "./orchestrator.js";
//# sourceMappingURL=index.d.ts.map