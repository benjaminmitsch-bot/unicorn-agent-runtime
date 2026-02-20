/**
 * Pro-Agent-Kunden-Ordner: Agent kann pro Kontakt (Kunde) Daten ablegen und abrufen.
 * Jeder Agent hat pro contact_id einen „Ordner“ mit Key/Value.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export async function getAgentContactStorage(
  supabase: SupabaseClient,
  tenantId: string,
  agentId: string,
  contactId: string
): Promise<Record<string, string>> {
  try {
    const { data, error } = await supabase
      .from("agent_contact_storage")
      .select("folder, key, value")
      .eq("tenant_id", tenantId)
      .eq("agent_id", agentId)
      .eq("contact_id", contactId);
    if (error) return {};
    const rows = (data ?? []) as { folder: string; key: string; value: string | null }[];
    const out: Record<string, string> = {};
    for (const r of rows) {
      const k = r.folder ? `${r.folder}/${r.key}` : r.key;
      out[k] = r.value ?? "";
    }
    return out;
  } catch {
    return {};
  }
}

export async function setAgentContactStorage(
  supabase: SupabaseClient,
  tenantId: string,
  agentId: string,
  contactId: string,
  folder: string,
  key: string,
  value: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { error } = await supabase
      .from("agent_contact_storage")
      .upsert(
        {
          tenant_id: tenantId,
          agent_id: agentId,
          contact_id: contactId,
          folder: folder || "",
          key,
          value: value.slice(0, 10000),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "tenant_id,agent_id,contact_id,folder,key" }
      );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
