/**
 * Agent-Learning: Lernen aus Konversationen pro Mandant und pro Kontakt (Kunde).
 * Luna/Mira/Rocco/Orion: immer andere Kunden in derselben Nische – Lernen von Kunde A
 * darf niemals bei Kunde B verwendet werden. contact_id = strikte Isolation pro Kunde.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
export declare function getAgentLearning(supabase: SupabaseClient, tenantId: string, agentId: string | null, limit?: number, contactId?: string | null, 
/** Wenn true: Langzeitgedächtnis (mehr Einträge, bis 5 Wochen). */
longTerm?: boolean): Promise<string[]>;
export declare function addAgentLearning(supabase: SupabaseClient, tenantId: string, agentId: string | null, kind: "conversation" | "process" | "preference" | "emotional_cue", content: string, contactId?: string | null): Promise<void>;
//# sourceMappingURL=agent-learning.d.ts.map