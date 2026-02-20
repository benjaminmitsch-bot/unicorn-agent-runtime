import type { SupabaseClient } from "@supabase/supabase-js";
import type { Contact, Case, ConversationState } from "./types.js";

export async function prepareConversationState(
  supabase: SupabaseClient,
  tenantId: string,
  options: { contactId?: string; caseId?: string } = {}
): Promise<ConversationState> {
  let contact: Contact | null = null;
  let caseRow: Case | null = null;

  if (options.contactId) {
    const { data } = await supabase
      .from("contacts")
      .select("id, tenant_id, phone, email, name, last_interaction_at, created_at, updated_at")
      .eq("id", options.contactId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    contact = data as Contact | null;
  }

  if (options.caseId) {
    const { data } = await supabase
      .from("cases")
      .select("id, tenant_id, contact_id, status, summary, created_at, updated_at")
      .eq("id", options.caseId)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    caseRow = data as Case | null;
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
    caseRow = data as Case | null;
  }

  if (!contact && caseRow?.contact_id) {
    const { data } = await supabase
      .from("contacts")
      .select("id, tenant_id, phone, email, name, last_interaction_at, created_at, updated_at")
      .eq("id", caseRow.contact_id)
      .eq("tenant_id", tenantId)
      .maybeSingle();
    contact = data as Contact | null;
  }

  return {
    contactId: options.contactId ?? null,
    caseId: caseRow?.id ?? options.caseId ?? null,
    contact,
    case: caseRow,
  };
}
