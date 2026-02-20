const DEFAULT_MEMORY_LIMIT = 50;
export async function resolveUserToTenant(supabase, userId) {
    const { data: tu } = await supabase
        .from("tenant_users")
        .select("tenant_id")
        .eq("user_id", userId)
        .limit(1)
        .maybeSingle();
    if (!tu?.tenant_id)
        return null;
    const { data: tenant } = await supabase
        .from("tenants")
        .select("id, name, created_at")
        .eq("id", tu.tenant_id)
        .single();
    return tenant;
}
export async function resolveTenantToAgent(supabase, tenantId) {
    const { data: agent } = await supabase
        .from("agents")
        .select("id, tenant_id, archetype, is_active, created_at")
        .eq("tenant_id", tenantId)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
    return agent;
}
export function resolveAgentToArchetype(agent) {
    if (!agent)
        return null;
    return {
        id: agent.archetype,
        name: agent.archetype,
    };
}
/**
 * Lädt Voice-Settings aus der archetypes-Tabelle (falls vorhanden).
 */
export async function loadArchetypeVoice(supabase, archetypeSlug) {
    const { data } = await supabase
        .from("archetypes")
        .select("voice_id, voice_settings")
        .eq("id", archetypeSlug)
        .maybeSingle();
    if (!data)
        return null;
    return {
        voice_id: data.voice_id ?? null,
        voice_settings: data.voice_settings ?? null,
    };
}
/**
 * Löst Niche (slug) auf den zugehörigen Archetype-Slug (niches → archetypes).
 * Fallback: null (Caller nutzt z. B. tenant agent.archetype).
 */
export async function resolveArchetypeForNiche(supabase, nicheSlug) {
    const { data } = await supabase
        .from("niches")
        .select("archetype_slug")
        .eq("slug", nicheSlug)
        .maybeSingle();
    return data?.archetype_slug ?? null;
}
