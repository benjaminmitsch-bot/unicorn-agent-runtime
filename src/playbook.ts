/**
 * Training Studio: load active playbook (rules + golden examples) for an agent.
 * Additive only. Tables: agent_playbook_versions, agent_playbook_rules, agent_golden_examples.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

const MAX_RULES = 20;
const MAX_EXAMPLES = 15;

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
export async function getActivePlaybook(
  supabase: SupabaseClient,
  tenant_id: string,
  agent_id: string
): Promise<ActivePlaybook> {
  const out: ActivePlaybook = { rules: [], examples: [] };

  try {
    const { data: version } = await supabase
      .from("agent_playbook_versions")
      .select("id")
      .eq("tenant_id", tenant_id)
      .eq("agent_id", agent_id)
      .eq("status", "active")
      .maybeSingle();

    if (!version?.id) return out;

    const { data: ruleRows } = await supabase
      .from("agent_playbook_rules")
      .select("rule_text")
      .eq("playbook_version_id", version.id)
      .eq("enabled", true)
      .order("priority", { ascending: false })
      .limit(MAX_RULES);

    if (ruleRows?.length) {
      out.rules = ruleRows.map((r) => (r as { rule_text: string }).rule_text).filter(Boolean);
    }

    const { data: exampleRows } = await supabase
      .from("agent_golden_examples")
      .select("intent_tag, scenario, best_reply")
      .eq("playbook_version_id", version.id)
      .eq("enabled", true)
      .order("created_at", { ascending: false })
      .limit(MAX_EXAMPLES);

    if (exampleRows?.length) {
      out.examples = exampleRows.map((e) => ({
        intent_tag: (e as { intent_tag?: string }).intent_tag ?? "general",
        scenario: (e as { scenario?: string }).scenario ?? "",
        best_reply: (e as { best_reply?: string }).best_reply ?? "",
      }));
    }
  } catch {
    // Tables may not exist in older deployments
  }

  return out;
}
