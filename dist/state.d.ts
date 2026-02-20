import type { SupabaseClient } from "@supabase/supabase-js";
import type { ConversationState } from "./types.js";
export declare function prepareConversationState(supabase: SupabaseClient, tenantId: string, options?: {
    contactId?: string;
    caseId?: string;
}): Promise<ConversationState>;
//# sourceMappingURL=state.d.ts.map