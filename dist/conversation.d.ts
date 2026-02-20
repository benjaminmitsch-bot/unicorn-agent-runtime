/**
 * Single canonical pipeline: createConversationTurn().
 * Used by ALL entry points (nova-chat, inbound-call, etc.) via runtime HTTP or direct call.
 * ENTRY → session → runtime → prompt → LLM → memory → persist → response
 */
import type { SupabaseClient } from "@supabase/supabase-js";
export interface CreateConversationTurnParams {
    tenant_id: string;
    message: string;
    case_id?: string | null;
    contact_id?: string | null;
    agent_id?: string | null;
    niche_slug?: string | null;
    channel?: string;
    is_demo?: boolean;
    /** Training Studio: use training_memory instead of interactions; do not persist. */
    training?: boolean;
    /** Training Studio: previous turns for context (user/assistant). */
    training_memory?: Array<{
        role: "user" | "assistant";
        content: string;
    }>;
}
export interface ConversationTurnDebug {
    pipeline_step_times: Record<string, number>;
    prompt_tokens: number;
    memory_items_loaded: number;
    agent_id: string;
    tenant_id: string;
}
export interface CreateConversationTurnResult {
    ok: true;
    reply: string;
    interaction_id: string;
    case_id: string | null;
    contact_id: string | null;
    meta: {
        tenant_id: string;
        agent_id: string;
        archetype: string;
        niche?: string | null;
        prompt_version: string;
        voice: {
            provider: string;
            voice_id: string | null;
        };
        debug: ConversationTurnDebug;
        /** Training Studio: optional from LLM/heuristic. */
        intent_tag?: string;
        suggested_rule?: string;
        suggested_example?: string;
    };
}
export interface CreateConversationTurnError {
    ok: false;
    error: string;
    code?: string;
}
/**
 * Single canonical pipeline. All entry points must use this.
 */
export interface CreateConversationTurnOptions {
    openaiApiKey: string;
    /** JWT des eingeloggten Users (Lovable RLS). Wenn nicht gesetzt, wird LOVABLE_CRM_ANON_KEY als Bearer genutzt. */
    crmUserJwt?: string | null;
}
export declare function createConversationTurn(supabase: SupabaseClient, params: CreateConversationTurnParams, options: CreateConversationTurnOptions): Promise<CreateConversationTurnResult | CreateConversationTurnError>;
//# sourceMappingURL=conversation.d.ts.map