export async function createContact(supabase, row) {
    const { data, error } = await supabase.from("contacts").insert(row).select("id").single();
    if (error)
        return { error: error.message };
    return { id: data.id };
}
/**
 * Schreibt eine neue Interaction (z. B. nach User-Nachricht oder Anruf).
 * Erfordert Service-Role oder User mit tenant_users-Zuordnung.
 */
export async function recordInteraction(supabase, row) {
    const { data, error } = await supabase
        .from("interactions")
        .insert(row)
        .select("id")
        .single();
    if (error)
        return { error: error.message };
    return { id: data.id };
}
/**
 * Legt ein neues Case an (z. B. bei neuem Thema/Kontakt).
 */
export async function createCase(supabase, row) {
    const { data, error } = await supabase.from("cases").insert(row).select("id").single();
    if (error)
        return { error: error.message };
    return { id: data.id };
}
/**
 * Legt eine neue Task an (z. B. Follow-up, Rückruf).
 */
export async function createTask(supabase, row) {
    const { data, error } = await supabase.from("tasks").insert(row).select("id").single();
    if (error)
        return { error: error.message };
    return { id: data.id };
}
