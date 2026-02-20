/**
 * Agent-Learning: Lernen aus Konversationen pro Mandant und pro Kontakt (Kunde).
 * Luna/Mira/Rocco/Orion: immer andere Kunden in derselben Nische – Lernen von Kunde A
 * darf niemals bei Kunde B verwendet werden. contact_id = strikte Isolation pro Kunde.
 */
const LEARNING_LIMIT = 15;
/** Langzeitgedächtnis: bis zu 80 Einträge pro Kontakt, bis 5 Wochen zurück. */
const LONG_TERM_MEMORY_LIMIT = 80;
const LONG_TERM_DAYS = 35;
export async function getAgentLearning(supabase, tenantId, agentId, limit = LEARNING_LIMIT, contactId, 
/** Wenn true: Langzeitgedächtnis (mehr Einträge, bis 5 Wochen). */
longTerm) {
    try {
        const useLimit = longTerm && contactId ? LONG_TERM_MEMORY_LIMIT : limit;
        const since = longTerm && contactId ? new Date(Date.now() - LONG_TERM_DAYS * 24 * 60 * 60 * 1000).toISOString() : undefined;
        let q = supabase
            .from("agent_learning")
            .select("content, kind, created_at")
            .eq("tenant_id", tenantId)
            .order("created_at", { ascending: false })
            .limit(useLimit);
        if (contactId) {
            q = q.eq("contact_id", contactId);
            if (since)
                q = q.gte("created_at", since);
        }
        else {
            q = q.is("contact_id", null);
        }
        if (agentId)
            q = q.or(`agent_id.eq.${agentId},agent_id.is.null`);
        else
            q = q.is("agent_id", null);
        const { data, error } = await q;
        if (error)
            return [];
        const rows = (data ?? []);
        return rows.map((r) => `[${r.kind}] ${r.content}`);
    }
    catch {
        return [];
    }
}
export async function addAgentLearning(supabase, tenantId, agentId, kind, content, contactId) {
    try {
        await supabase.from("agent_learning").insert({
            tenant_id: tenantId,
            agent_id: agentId,
            contact_id: contactId ?? null,
            kind,
            content: content.slice(0, 2000),
        });
    }
    catch {
        // Table may not exist yet; ignore
    }
}
