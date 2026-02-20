/**
 * Training Studio: load active playbook (rules + golden examples) for an agent.
 * Additive only. Tables: agent_playbook_versions, agent_playbook_rules, agent_golden_examples.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
export interface PlaybookExample {
    intent_tag: string;
    scenario: string;
    best_reply: string;
}
export interface ActivePlaybook {
    rules: string[];
    examples: PlaybookExample[];
}
/**
 * Load active playbook for (tenant_id, agent_id). Returns rules (top N by priority) and examples (top M).
 * If no active version exists, returns empty arrays. Does not throw.
 */
export declare function getActivePlaybook(supabase: SupabaseClient, tenant_id: string, agent_id: string): Promise<ActivePlaybook>;
//# sourceMappingURL=playbook.d.ts.map