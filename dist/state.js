export async function prepareConversationState(supabase, tenantId, options = {}) {
    let contact = null;
    let caseRow = null;
    if (options.contactId) {
        const { data } = await supabase
            .from("contacts")
            .select("id, tenant_id, phone, email, name, last_interaction_at, created_at, updated_at")
            .eq("id", options.contactId)
            .eq("tenant_id", tenantId)
            .maybeSingle();
        contact = data;
    }
    if (options.caseId) {
        const { data } = await supabase
            .from("cases")
            .select("id, tenant_id, contact_id, status, summary, created_at, updated_at")
            .eq("id", options.caseId)
            .eq("tenant_id", tenantId)
            .maybeSingle();
        caseRow = data;
    }
    if (!caseRow && contact) {
        const { data } = await supabase
            .from("cases")
            .select("id, tenant_id, contact_id, status, summary, created_at, updated_at")
            .eq("tenant_id", tenantId)
            .eq("contact_id", contact.id)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        caseRow = data;
    }
    if (!contact && caseRow?.contact_id) {
        const { data } = await supabase
            .from("contacts")
            .select("id, tenant_id, phone, email, name, last_interaction_at, created_at, updated_at")
            .eq("id", caseRow.contact_id)
            .eq("tenant_id", tenantId)
            .maybeSingle();
        contact = data;
    }
    return {
        contactId: options.contactId ?? null,
        caseId: caseRow?.id ?? options.caseId ?? null,
        contact,
        case: caseRow,
    };
}
