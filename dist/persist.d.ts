import type { SupabaseClient } from "@supabase/supabase-js";
export interface InsertInteraction {
    tenant_id: string;
    case_id?: string | null;
    direction?: string | null;
    channel?: string | null;
    content?: string | null;
}
export interface InsertCase {
    tenant_id: string;
    contact_id?: string | null;
    status?: string | null;
    summary?: string | null;
}
export interface InsertTask {
    tenant_id: string;
    case_id?: string | null;
    type?: string | null;
    due_at?: string | null;
    completed?: boolean;
}
export interface InsertContact {
    tenant_id: string;
    phone?: string | null;
    email?: string | null;
    name?: string | null;
}
export declare function createContact(supabase: SupabaseClient, row: InsertContact): Promise<{
    id: string;
} | {
    error: string;
}>;
/**
 * Schreibt eine neue Interaction (z. B. nach User-Nachricht oder Anruf).
 * Erfordert Service-Role oder User mit tenant_users-Zuordnung.
 */
export declare function recordInteraction(supabase: SupabaseClient, row: InsertInteraction): Promise<{
    id: string;
} | {
    error: string;
}>;
/**
 * Legt ein neues Case an (z. B. bei neuem Thema/Kontakt).
 */
export declare function createCase(supabase: SupabaseClient, row: InsertCase): Promise<{
    id: string;
} | {
    error: string;
}>;
/**
 * Legt eine neue Task an (z. B. Follow-up, Rückruf).
 */
export declare function createTask(supabase: SupabaseClient, row: InsertTask): Promise<{
    id: string;
} | {
    error: string;
}>;
//# sourceMappingURL=persist.d.ts.map