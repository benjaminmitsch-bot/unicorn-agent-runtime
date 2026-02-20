/**
 * Agent-Runtime-Tools: store_data, CRM, Web-Suche, Konkurrenzanalyse.
 * Werden dem LLM als function/tool angeboten; Ausführung hier.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { setAgentContactStorage } from "./agent-storage.js";
import {
  getLovableContacts,
  updateLovableContact,
  type LovableCrmConfig,
} from "./lovable-crm.js";

export interface AgentToolContext {
  supabase: SupabaseClient;
  tenant_id: string;
  agent_id: string;
  contact_id: string | null;
  /** Wenn gesetzt: CRM-Kontakte über Lovable (crm_contacts) statt Supabase contacts. */
  lovableCrm?: { config: LovableCrmConfig; accountId: string };
}

const OPENAI_TOOLS: Array<{
  type: "function";
  function: { name: string; description: string; parameters: { type: "object"; properties: Record<string, { type: string; description: string }>; required?: string[] };
  };
}> = [
  {
    type: "function",
    function: {
      name: "store_data",
      description:
        "Daten zu DIESEM Kunden in deinem eigenen Speicher ablegen (z.B. Präferenzen, Notizen, Terminwunsch). Nur für diesen Kontakt; niemals für andere nutzen.",
      parameters: {
        type: "object",
        properties: {
          folder: { type: "string", description: "Ordner/Kategorie (z.B. preferences, notes)" },
          key: { type: "string", description: "Schlüssel (z.B. preferred_time)" },
          value: { type: "string", description: "Wert (kurz, max. 2000 Zeichen)" },
        },
        required: ["folder", "key", "value"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_crm_contacts",
      description: "Kontakte des Mandanten aus dem CRM abrufen (Name, E-Mail, Telefon, letzte Interaktion).",
      parameters: {
        type: "object",
        properties: {
          limit: { type: "number", description: "Max. Anzahl (Standard 20)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_crm_contact",
      description: "Einen Kontakt im CRM aktualisieren (Name, E-Mail, Telefon, last_interaction_at).",
      parameters: {
        type: "object",
        properties: {
          contact_id: { type: "string", description: "UUID des Kontakts" },
          name: { type: "string", description: "Name (optional)" },
          email: { type: "string", description: "E-Mail (optional)" },
          phone: { type: "string", description: "Telefon (optional)" },
        },
        required: ["contact_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "web_search",
      description: "Online-Suche durchführen (z.B. aktuelle Infos, Öffnungszeiten, Begriffe).",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Suchanfrage" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "competitor_analysis",
      description:
        "Konkurrenzanalyse: Suche nach Mitbewerbern/Branche des Mandanten (Branche oder Produktname angeben).",
      parameters: {
        type: "object",
        properties: {
          branch_or_product: { type: "string", description: "Branche oder Produkt (z.B. 'Zahnarzt München', 'Kfz-Werkstatt')" },
        },
        required: ["branch_or_product"],
      },
    },
  },
];

export function getAgentToolDefinitions(): typeof OPENAI_TOOLS {
  return OPENAI_TOOLS;
}

async function webSearchImpl(query: string): Promise<{ ok: boolean; summary?: string; error?: string }> {
  const key = typeof process !== "undefined" && process.env?.SERPER_API_KEY
    ? process.env.SERPER_API_KEY
    : (typeof process !== "undefined" && process.env?.RAYAN_SEARCH_API_KEY ? process.env.RAYAN_SEARCH_API_KEY : null);
  if (!key) return { ok: false, error: "SERPER_API_KEY oder RAYAN_SEARCH_API_KEY nicht gesetzt." };
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": key },
      body: JSON.stringify({ q: String(query).trim().slice(0, 500), num: 10 }),
    });
    if (!res.ok) return { ok: false, error: `Serper ${res.status}: ${(await res.text()).slice(0, 150)}` };
    const data = (await res.json()) as { organic?: Array<{ title?: string; link?: string; snippet?: string }> };
    const organic = data.organic ?? [];
    const summary = organic
      .slice(0, 8)
      .map((o) => `${o.title ?? ""}: ${o.snippet ?? ""}`)
      .join("\n");
    return { ok: true, summary: summary.slice(0, 3000) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Führt ein Tool aus und gibt eine für das LLM lesbare Kurzantwort zurück. */
export async function executeAgentTool(
  name: string,
  args: Record<string, unknown>,
  ctx: AgentToolContext
): Promise<string> {
  switch (name) {
    case "store_data": {
      const contactId = ctx.contact_id;
      if (!contactId) return "Speichern nicht möglich: Kein Kontakt zugeordnet.";
      const folder = String(args.folder ?? "").trim().slice(0, 200);
      const key = String(args.key ?? "").trim().slice(0, 200);
      const value = String(args.value ?? "").slice(0, 10000);
      const result = await setAgentContactStorage(
        ctx.supabase,
        ctx.tenant_id,
        ctx.agent_id,
        contactId,
        folder,
        key,
        value
      );
      return result.ok ? `Gespeichert: ${folder}/${key}` : `Fehler: ${result.error ?? "Unbekannt"}`;
    }
    case "get_crm_contacts": {
      const limit = Math.min(50, Math.max(1, Number(args.limit) || 20));
      if (ctx.lovableCrm) {
        const out = await getLovableContacts(ctx.lovableCrm.accountId, ctx.lovableCrm.config, limit);
        if (!out.ok) return out.error ?? "Lovable CRM-Fehler.";
        return out.list?.length ? out.list.join("\n") : "Keine Kontakte gefunden.";
      }
      const { data, error } = await ctx.supabase
        .from("contacts")
        .select("id, name, email, phone, last_interaction_at")
        .eq("tenant_id", ctx.tenant_id)
        .order("last_interaction_at", { ascending: false, nullsFirst: false })
        .limit(limit);
      if (error) return `CRM-Fehler: ${error.message}`;
      const list = (data ?? []).map(
        (c: { id?: string; name?: string; email?: string; phone?: string; last_interaction_at?: string }) =>
          `${c.name ?? "—"} | ${c.email ?? ""} | ${c.phone ?? ""} | zuletzt: ${c.last_interaction_at ?? "—"}`
      );
      return list.length ? list.join("\n") : "Keine Kontakte gefunden.";
    }
    case "update_crm_contact": {
      const contactId = String(args.contact_id ?? "");
      if (!contactId) return "contact_id fehlt.";
      const patch: { name?: string; email?: string; phone?: string } = {};
      if (args.name !== undefined) patch.name = String(args.name);
      if (args.email !== undefined) patch.email = String(args.email);
      if (args.phone !== undefined) patch.phone = String(args.phone);
      if (ctx.lovableCrm) {
        const out = await updateLovableContact(contactId, patch, ctx.lovableCrm.config);
        return out.ok ? "Kontakt aktualisiert." : out.error ?? "Lovable Update-Fehler.";
      }
      const patchDb: Record<string, unknown> = { ...patch, updated_at: new Date().toISOString() };
      const { error } = await ctx.supabase
        .from("contacts")
        .update(patchDb)
        .eq("id", contactId)
        .eq("tenant_id", ctx.tenant_id);
      return error ? `Update-Fehler: ${error.message}` : "Kontakt aktualisiert.";
    }
    case "web_search": {
      const q = String(args.query ?? "").trim();
      if (!q) return "Bitte Suchanfrage angeben.";
      const out = await webSearchImpl(q);
      return out.ok ? (out.summary ?? "Keine Treffer.") : `Suche fehlgeschlagen: ${out.error}`;
    }
    case "competitor_analysis": {
      const branch = String(args.branch_or_product ?? "").trim();
      if (!branch) return "Bitte Branche oder Produkt angeben.";
      const query = `Mitbewerber Konkurrenz ${branch} Anbieter Vergleich`;
      const out = await webSearchImpl(query);
      return out.ok ? (out.summary ?? "Keine Treffer.") : `Konkurrenzanalyse fehlgeschlagen: ${out.error}`;
    }
    default:
      return `Unbekanntes Tool: ${name}`;
  }
}
