import type { SupabaseClient } from "@supabase/supabase-js";
import type { Contact } from "./types.js";
/**
 * Sucht einen Contact im Tenant nach phone oder email (erste Treffer).
 */
export declare function lookupContact(supabase: SupabaseClient, tenantId: string, opts: {
    phone?: string;
    email?: string;
}): Promise<Contact | null>;
/**
 * Stellt sicher, dass für den Contact ein offenes Case existiert; erstellt ggf. eines.
 * Gibt die case_id zurück (bestehend oder neu).
 */
export declare function ensureCaseForContact(supabase: SupabaseClient, tenantId: string, contactId: string, summary?: string | null): Promise<{
    caseId: string;
} | {
    error: string;
}>;
/**
 * Stellt sicher, dass ein Contact mit dieser Telefonnummer existiert; erstellt ggf. einen.
 */
export declare function ensureContactByPhone(supabase: SupabaseClient, tenantId: string, phone: string, name?: string | null): Promise<{
    contact: Contact;
} | {
    error: string;
}>;
//# sourceMappingURL=orchestrator.d.ts.map