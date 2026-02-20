/**
 * Pro-Agent-Kunden-Ordner: Agent kann pro Kontakt (Kunde) Daten ablegen und abrufen.
 * Jeder Agent hat pro contact_id einen „Ordner“ mit Key/Value.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
export declare function getAgentContactStorage(supabase: SupabaseClient, tenantId: string, agentId: string, contactId: string): Promise<Record<string, string>>;
export declare function setAgentContactStorage(supabase: SupabaseClient, tenantId: string, agentId: string, contactId: string, folder: string, key: string, value: string): Promise<{
    ok: boolean;
    error?: string;
}>;
//# sourceMappingURL=agent-storage.d.ts.map