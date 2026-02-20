import type { SupabaseClient } from "@supabase/supabase-js";
import type { Tenant, Agent, Archetype } from "./types.js";
export declare function resolveUserToTenant(supabase: SupabaseClient, userId: string): Promise<Tenant | null>;
export declare function resolveTenantToAgent(supabase: SupabaseClient, tenantId: string): Promise<Agent | null>;
export declare function resolveAgentToArchetype(agent: Agent | null): Archetype | null;
/**
 * Lädt Voice-Settings aus der archetypes-Tabelle (falls vorhanden).
 */
export declare function loadArchetypeVoice(supabase: SupabaseClient, archetypeSlug: string): Promise<{
    voice_id: string | null;
    voice_settings: Record<string, unknown> | null;
} | null>;
/**
 * Löst Niche (slug) auf den zugehörigen Archetype-Slug (niches → archetypes).
 * Fallback: null (Caller nutzt z. B. tenant agent.archetype).
 */
export declare function resolveArchetypeForNiche(supabase: SupabaseClient, nicheSlug: string): Promise<string | null>;
//# sourceMappingURL=resolve.d.ts.map