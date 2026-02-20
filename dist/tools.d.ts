/**
 * Agent-Runtime-Tools: store_data, CRM, Web-Suche, Konkurrenzanalyse.
 * Werden dem LLM als function/tool angeboten; Ausführung hier.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { type LovableCrmConfig } from "./lovable-crm.js";
export interface AgentToolContext {
    supabase: SupabaseClient;
    tenant_id: string;
    agent_id: string;
    contact_id: string | null;
    /** Wenn gesetzt: CRM-Kontakte über Lovable (crm_contacts) statt Supabase contacts. */
    lovableCrm?: {
        config: LovableCrmConfig;
        accountId: string;
    };
}
declare const OPENAI_TOOLS: Array<{
    type: "function";
    function: {
        name: string;
        description: string;
        parameters: {
            type: "object";
            properties: Record<string, {
                type: string;
                description: string;
            }>;
            required?: string[];
        };
    };
}>;
export declare function getAgentToolDefinitions(): typeof OPENAI_TOOLS;
/** Führt ein Tool aus und gibt eine für das LLM lesbare Kurzantwort zurück. */
export declare function executeAgentTool(name: string, args: Record<string, unknown>, ctx: AgentToolContext): Promise<string>;
export {};
//# sourceMappingURL=tools.d.ts.map