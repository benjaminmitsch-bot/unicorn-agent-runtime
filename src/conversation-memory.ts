/**
 * Deterministic conversation memory for createConversationTurn.
 * Load last 25 interactions ordered ASC; tenant guard; never mix tenants.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Interaction } from "./types.js";

const CONVERSATION_MEMORY_LIMIT = 25;

export class TenantIsolationViolation extends Error {
  constructor() {
    super("tenant_isolation_violation");
    this.name = "TenantIsolationViolation";
  }
}

/**
 * Loads last N interactions for the tenant (and optional case), ordered by created_at ASC (oldest first for context).
 * Throws TenantIsolationViolation if any row has a different tenant_id.
 */
export async function loadConversationMemory(
  supabase: SupabaseClient,
  tenantId: string,
  caseId: string | null,
  limit: number = CONVERSATION_MEMORY_LIMIT
): Promise<Interaction[]> {
  let query = supabase
    .from("interactions")
    .select("id, tenant_id, case_id, direction, channel, content, created_at")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (caseId) {
    query = query.or(`case_id.eq.${caseId},case_id.is.null`);
  }

  const { data: rows, error } = await query;

  if (error) throw new Error(error.message);

  const interactions = (rows ?? []) as Interaction[];

  for (const row of interactions) {
    if (row.tenant_id !== tenantId) {
      throw new TenantIsolationViolation();
    }
  }

  const ordered = [...interactions].reverse();
  return ordered;
}
