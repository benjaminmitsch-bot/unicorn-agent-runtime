/**
 * Lovable-CRM-Anbindung: crm_ai_agents (Tenant/Agent-Config) + crm_contacts.
 * Basis-URL: LOVABLE_CRM_URL (default Lovable Supabase REST).
 * Auth: apikey + Authorization Bearer (USER_JWT oder ANON_KEY).
 */

export const LOVABLE_CRM_DEFAULT_URL = "https://trdbqqkawmxeunisxjon.supabase.co/rest/v1";

export interface TenantChannelConfigFromLovable {
  email_for_sending?: string | null;
  phone_for_calls?: string | null;
  calendar_url?: string | null;
  from_name?: string | null;
  forwarding_number?: string | null;
  whatsapp_number?: string | null;
}

export interface LovableCrmConfig {
  url: string;
  anonKey: string;
  userJwt?: string | null;
}

function getEnv(name: string, fallback: string): string {
  if (typeof process === "undefined" || !process.env) return fallback;
  return (process.env[name] as string) ?? fallback;
}

function lovableFetch(
  config: LovableCrmConfig,
  path: string,
  options: { method?: string; body?: string } = {}
): Promise<Response> {
  const base = config.url.replace(/\/$/, "");
  const url = path.startsWith("/") ? `${base}${path}` : `${base}/${path}`;
  const token = config.userJwt ?? config.anonKey;
  return fetch(url, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      apikey: config.anonKey,
      Authorization: `Bearer ${token}`,
    },
    body: options.body,
  });
}

/** Agent-Config aus crm_ai_agents (Lovable). Mapping: business_name→from_name, email→email_for_sending, phone_number→phone_for_calls, calendar_link→calendar_url. */
export async function getAgentChannelConfigFromLovable(
  agentId: string,
  config: LovableCrmConfig
): Promise<{ channel: TenantChannelConfigFromLovable; account_id?: string } | null> {
  const path = `/crm_ai_agents?id=eq.${encodeURIComponent(agentId)}&select=business_name,email,phone_number,calendar_link,forwarding_number,whatsapp_number,account_id`;
  const res = await lovableFetch(config, path);
  if (!res.ok) return null;
  const data = (await res.json()) as Array<{
    business_name?: string | null;
    email?: string | null;
    phone_number?: string | null;
    calendar_link?: string | null;
    forwarding_number?: string | null;
    whatsapp_number?: string | null;
    account_id?: string | null;
  }>;
  const row = data?.[0];
  if (!row) return null;
  return {
    channel: {
      from_name: row.business_name ?? null,
      email_for_sending: row.email ?? null,
      phone_for_calls: row.phone_number ?? null,
      calendar_url: row.calendar_link ?? null,
      forwarding_number: row.forwarding_number ?? null,
      whatsapp_number: row.whatsapp_number ?? null,
    },
    account_id: row.account_id ?? undefined,
  };
}

/** Kontakte aus Lovable crm_contacts (nach account_id). */
export async function getLovableContacts(
  accountId: string,
  config: LovableCrmConfig,
  limit = 20
): Promise<{ ok: boolean; list?: string[]; error?: string }> {
  const path = `/crm_contacts?account_id=eq.${encodeURIComponent(accountId)}&select=id,name,email,phone&order=created_at.desc&limit=${Math.min(50, limit)}`;
  const res = await lovableFetch(config, path);
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, error: `Lovable CRM ${res.status}: ${text.slice(0, 150)}` };
  }
  const data = (await res.json()) as Array<{ id?: string; name?: string; email?: string; phone?: string }>;
  const list = (data ?? []).map(
    (c) => `${c.name ?? "—"} | ${c.email ?? ""} | ${c.phone ?? ""} | id: ${c.id ?? "—"}`
  );
  return { ok: true, list };
}

/** Kontakt in Lovable crm_contacts aktualisieren. */
export async function updateLovableContact(
  contactId: string,
  patch: { name?: string; email?: string; phone?: string },
  config: LovableCrmConfig
): Promise<{ ok: boolean; error?: string }> {
  const body: Record<string, unknown> = {};
  if (patch.name !== undefined) body.name = patch.name;
  if (patch.email !== undefined) body.email = patch.email;
  if (patch.phone !== undefined) body.phone = patch.phone;
  if (Object.keys(body).length === 0) return { ok: true };
  body.updated_at = new Date().toISOString();
  const path = `/crm_contacts?id=eq.${encodeURIComponent(contactId)}`;
  const res = await lovableFetch(config, path, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, error: `Lovable CRM ${res.status}: ${text.slice(0, 150)}` };
  }
  return { ok: true };
}

export function isLovableCrmConfigured(): boolean {
  const key = typeof process !== "undefined" && process.env?.LOVABLE_CRM_ANON_KEY;
  return Boolean(key);
}

/** Erstellt Lovable-Config aus Env + optionalem User-JWT. */
export function getLovableCrmConfig(userJwt?: string | null): LovableCrmConfig | null {
  const url = getEnv("LOVABLE_CRM_URL", LOVABLE_CRM_DEFAULT_URL);
  const anonKey = typeof process !== "undefined" && process.env?.LOVABLE_CRM_ANON_KEY;
  if (!anonKey) return null;
  return { url, anonKey, userJwt: userJwt ?? null };
}
