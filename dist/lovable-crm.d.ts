/**
 * Lovable-CRM-Anbindung: crm_ai_agents (Tenant/Agent-Config) + crm_contacts.
 * Basis-URL: LOVABLE_CRM_URL (default Lovable Supabase REST).
 * Auth: apikey + Authorization Bearer (USER_JWT oder ANON_KEY).
 */
export declare const LOVABLE_CRM_DEFAULT_URL = "https://trdbqqkawmxeunisxjon.supabase.co/rest/v1";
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
/** Agent-Config aus crm_ai_agents (Lovable). Mapping: business_name→from_name, email→email_for_sending, phone_number→phone_for_calls, calendar_link→calendar_url. */
export declare function getAgentChannelConfigFromLovable(agentId: string, config: LovableCrmConfig): Promise<{
    channel: TenantChannelConfigFromLovable;
    account_id?: string;
} | null>;
/** Kontakte aus Lovable crm_contacts (nach account_id). */
export declare function getLovableContacts(accountId: string, config: LovableCrmConfig, limit?: number): Promise<{
    ok: boolean;
    list?: string[];
    error?: string;
}>;
/** Kontakt in Lovable crm_contacts aktualisieren. */
export declare function updateLovableContact(contactId: string, patch: {
    name?: string;
    email?: string;
    phone?: string;
}, config: LovableCrmConfig): Promise<{
    ok: boolean;
    error?: string;
}>;
export declare function isLovableCrmConfigured(): boolean;
/** Erstellt Lovable-Config aus Env + optionalem User-JWT. */
export declare function getLovableCrmConfig(userJwt?: string | null): LovableCrmConfig | null;
//# sourceMappingURL=lovable-crm.d.ts.map