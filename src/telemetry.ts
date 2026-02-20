import type { SupabaseClient } from "@supabase/supabase-js";

export interface TelemetryPayload {
  [key: string]: unknown;
}

/**
 * Schreibt einen Eintrag in telemetry_events (Observability).
 * event_type z. B.: conversation_start, message, intent_detected, case_created, task_created, error.
 */
export async function recordTelemetryEvent(
  supabase: SupabaseClient,
  params: {
    tenant_id: string;
    agent_id?: string | null;
    event_type: string;
    payload?: TelemetryPayload;
  }
): Promise<{ id: string } | { error: string }> {
  const { data, error } = await supabase
    .from("telemetry_events")
    .insert({
      tenant_id: params.tenant_id,
      agent_id: params.agent_id ?? null,
      event_type: params.event_type,
      payload: params.payload ?? {},
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  return { id: data.id };
}
