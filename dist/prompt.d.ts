/**
 * Single place for assembling system prompts.
 * No prompt strings anywhere else in the codebase.
 */
/** Pro Tenant: E-Mail/Telefon/Kalender aus CRM (tenant_channel_config oder Lovable crm_ai_agents). */
export interface TenantChannelConfig {
    email_for_sending?: string | null;
    phone_for_calls?: string | null;
    calendar_url?: string | null;
    from_name?: string | null;
    forwarding_number?: string | null;
    whatsapp_number?: string | null;
}
/** Training Studio: one golden example for playbook. */
export interface PlaybookExampleForPrompt {
    intent_tag: string;
    scenario: string;
    best_reply: string;
}
export interface PromptRuntimeContext {
    archetype: {
        base_prompt: string;
    };
    /** Archetype slug (luna, mira, rocco, orion, axon, nova) for optional add-on instructions. */
    archetypeSlug?: string | null;
    niche?: {
        system_prompt_template: string;
    } | null;
    tenantContext?: {
        name?: string | null;
        hours?: string | null;
        speech_style?: string | null;
    } | null;
    learningContext?: string[];
    /** Vom Agent pro Kontakt abgelegte Daten (eigene Mini-DB). */
    storedData?: Record<string, string>;
    /** Pro-Kunde-Kanäle: Absender-E-Mail, Telefon, Kalender (aus CRM/Kundenmaske). */
    tenantChannel?: TenantChannelConfig | null;
    /** Training Studio: Regeln aus aktivem Playbook (additiv). */
    playbookRules?: string[];
    /** Training Studio: Goldene Beispiele aus aktivem Playbook (additiv). */
    playbookExamples?: PlaybookExampleForPrompt[];
    /** Training-Modus: Antwort mit kurzer Begründung und Aufforderung zur Freigabe. */
    trainingMode?: boolean;
}
/**
 * Builds the final system prompt from archetype, niche, tenant context and learning.
 * Conversation memory is passed separately as the messages array to the LLM.
 * This is the ONLY place prompts are assembled.
 */
export declare function buildSystemPrompt(runtime: PromptRuntimeContext): string;
//# sourceMappingURL=prompt.d.ts.map