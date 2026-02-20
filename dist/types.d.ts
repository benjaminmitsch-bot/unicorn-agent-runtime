export interface Tenant {
    id: string;
    name: string | null;
    created_at: string;
}
export interface Agent {
    id: string;
    tenant_id: string;
    archetype: string;
    is_active: boolean;
    created_at: string;
}
export interface Archetype {
    id: string;
    name: string;
    voice_id?: string | null;
    voice_settings?: Record<string, unknown> | null;
}
export interface Contact {
    id: string;
    tenant_id: string;
    phone: string | null;
    email: string | null;
    name: string | null;
    last_interaction_at: string | null;
    created_at: string;
    updated_at: string;
}
export interface Case {
    id: string;
    tenant_id: string;
    contact_id: string | null;
    status: string | null;
    summary: string | null;
    created_at: string;
    updated_at: string;
}
export interface Interaction {
    id: string;
    tenant_id: string;
    case_id: string | null;
    direction: string | null;
    channel: string | null;
    content: string | null;
    created_at: string;
}
export interface LastAppointment {
    id: string;
    start_at: string;
    end_at: string;
    status: string | null;
}
export interface Memory {
    recentInteractions: Interaction[];
    openCases: Case[];
    lastAppointment?: LastAppointment | null;
}
export interface ConversationState {
    contactId: string | null;
    caseId: string | null;
    contact: Contact | null;
    case: Case | null;
}
export interface AgentRuntimeResult {
    tenant: Tenant | null;
    agent: Agent | null;
    archetype: Archetype | null;
    memory: Memory;
    state: ConversationState;
}
export interface BuildRuntimeOptions {
    contactId?: string;
    caseId?: string;
    memoryLimit?: number;
}
//# sourceMappingURL=types.d.ts.map