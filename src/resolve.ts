import type { SupabaseClient } from "@supabase/supabase-js";
import type { Tenant, Agent, Archetype } from "./types.js";

const DEFAULT_MEMORY_LIMIT = 50;

export async function resolveUserToTenant(
  supabase: SupabaseClient,
  userId: string
): Promise<Tenant | null> {
  const { data: tu } = await supabase
    .from("tenant_users")
    .select("tenant_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (!tu?.tenant_id) return null;

  const { data: tenant } = await supabase
    .from("tenants")
    .select("id, name, created_at")
    .eq("id", tu.tenant_id)
    .single();

  return tenant as Tenant | null;
}

export async function resolveTenantToAgent(
  supabase: SupabaseClient,
  tenantId: string
): Promise<Agent | null> {
  const { data: agent } = await supabase
    .from("agents")
    .select("id, tenant_id, archetype, is_active, created_at")
    .eq("tenant_id", tenantId)
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return agent as Agent | null;
}

export function resolveAgentToArchetype(agent: Agent | null): Archetype | null {
  if (!agent) return null;
  return {
    id: agent.archetype,
    name: agent.archetype,
  };
}

/**
 * Lädt Voice-Settings aus der archetypes-Tabelle (falls vorhanden).
 */
export async function loadArchetypeVoice(
  supabase: SupabaseClient,
  archetypeSlug: string
): Promise<{ voice_id: string | null; voice_settings: Record<string, unknown> | null } | null> {
  const { data } = await supabase
    .from("archetypes")
    .select("voice_id, voice_settings")
    .eq("id", archetypeSlug)
    .maybeSingle();
  if (!data) return null;
  return {
    voice_id: data.voice_id ?? null,
    voice_settings: (data.voice_settings as Record<string, unknown>) ?? null,
  };
}

/**
 * Löst Niche (slug) auf den zugehörigen Archetype-Slug (niches → archetypes).
 * Fallback: null (Caller nutzt z. B. tenant agent.archetype).
 */
export async function resolveArchetypeForNiche(
  supabase: SupabaseClient,
  nicheSlug: string
): Promise<string | null> {
  const { data } = await supabase
    .from("niches")
    .select("archetype_slug")
    .eq("slug", nicheSlug)
    .maybeSingle();
  return data?.archetype_slug ?? null;
}
