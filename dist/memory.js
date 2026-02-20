export async function loadTenantMemoryContext(supabase, tenantId, limit = 50) {
    const [interactionsRes, casesRes] = await Promise.all([
        supabase
            .from("interactions")
            .select("id, tenant_id, case_id, direction, channel, content, created_at")
            .eq("tenant_id", tenantId)
            .order("created_at", { ascending: false })
            .limit(limit),
        supabase
            .from("cases")
            .select("id, tenant_id, contact_id, status, summary, created_at, updated_at")
            .eq("tenant_id", tenantId)
            .or("status.eq.open,status.is.null")
            .order("updated_at", { ascending: false })
            .limit(limit),
    ]);
    const recentInteractions = (interactionsRes.data ?? []);
    const openCases = (casesRes.data ?? []);
    let lastAppointment = null;
    try {
        const { data: app } = await supabase
            .from("appointments")
            .select("id, start_at, end_at, status")
            .eq("tenant_id", tenantId)
            .order("start_at", { ascending: false })
            .limit(1)
            .maybeSingle();
        if (app)
            lastAppointment = { id: app.id, start_at: app.start_at, end_at: app.end_at, status: app.status };
    }
    catch {
        lastAppointment = null;
    }
    return {
        recentInteractions,
        openCases,
        lastAppointment: lastAppointment ?? undefined,
    };
}
