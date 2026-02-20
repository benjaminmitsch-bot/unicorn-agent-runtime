/**
 * Deterministic conversation memory for createConversationTurn.
 * Load last 25 interactions ordered ASC; tenant guard; never mix tenants.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Interaction } from "./types.js";
export declare class TenantIsolationViolation extends Error {
    constructor();
}
/**
 * Loads last N interactions for the tenant (and optional case), ordered by created_at ASC (oldest first for context).
 * Throws TenantIsolationViolation if any row has a different tenant_id.
 */
export declare function loadConversationMemory(supabase: SupabaseClient, tenantId: string, caseId: string | null, limit?: number): Promise<Interaction[]>;
//# sourceMappingURL=conversation-memory.d.ts.map