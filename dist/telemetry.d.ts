import type { SupabaseClient } from "@supabase/supabase-js";
export interface TelemetryPayload {
    [key: string]: unknown;
}
/**
 * Schreibt einen Eintrag in telemetry_events (Observability).
 * event_type z. B.: conversation_start, message, intent_detected, case_created, task_created, error.
 */
export declare function recordTelemetryEvent(supabase: SupabaseClient, params: {
    tenant_id: string;
    agent_id?: string | null;
    event_type: string;
    payload?: TelemetryPayload;
}): Promise<{
    id: string;
} | {
    error: string;
}>;
//# sourceMappingURL=telemetry.d.ts.map