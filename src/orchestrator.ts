import type { SupabaseClient } from "@supabase/supabase-js";
import type { Contact } from "./types.js";
import { createCase, createContact } from "./persist.js";

/**
 * Sucht einen Contact im Tenant nach phone oder email (erste Treffer).
 */
export async function lookupContact(
  supabase: SupabaseClient,
  tenantId: string,
  opts: { phone?: string; email?: string }
): Promise<Contact | null> {
  if (opts.phone) {
    const { data } = await supabase
      .from("contacts")
      .select("id, tenant_id, phone, email, name, last_interaction_at, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .eq("phone", opts.phone)
      .limit(1)
      .maybeSingle();
    if (data) return data as Contact;
  }
  if (opts.email) {
    const { data } = await supabase
      .from("contacts")
      .select("id, tenant_id, phone, email, name, last_interaction_at, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .eq("email", opts.email)
      .limit(1)
      .maybeSingle();
    if (data) return data as Contact;
  }
  return null;
}

/**
 * Stellt sicher, dass für den Contact ein offenes Case existiert; erstellt ggf. eines.
 * Gibt die case_id zurück (bestehend oder neu).
 */
export async function ensureCaseForContact(
  supabase: SupabaseClient,
  tenantId: string,
  contactId: string,
  summary?: string | null
): Promise<{ caseId: string } | { error: string }> {
  const { data: existing } = await supabase
    .from("cases")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("contact_id", contactId)
    .or("status.eq.open,status.is.null")
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (existing?.id) return { caseId: existing.id };

  const result = await createCase(supabase, {
    tenant_id: tenantId,
    contact_id: contactId,
    status: "open",
    summary: summary ?? null,
  });

  if ("error" in result) return result;
  return { caseId: result.id };
}

/**
 * Stellt sicher, dass ein Contact mit dieser Telefonnummer existiert; erstellt ggf. einen.
 */
export async function ensureContactByPhone(
  supabase: SupabaseClient,
  tenantId: string,
  phone: string,
  name?: string | null
): Promise<{ contact: Contact } | { error: string }> {
  const existing = await lookupContact(supabase, tenantId, { phone });
  if (existing) return { contact: existing };
  const result = await createContact(supabase, { tenant_id: tenantId, phone, name });
  if ("error" in result) return result;
  const { data } = await supabase
    .from("contacts")
    .select("id, tenant_id, phone, email, name, last_interaction_at, created_at, updated_at")
    .eq("id", result.id)
    .single();
  if (!data) return { error: "Contact created but fetch failed" };
  return { contact: data as Contact };
}
