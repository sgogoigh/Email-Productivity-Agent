"use client";

import { useEffect } from "react";

import { llmsFullTxt } from "@/lib/seo/exports";
import { FAQ, FEATURES } from "@/lib/seo/site";

type ToolResult = { content: Array<{ type: "text"; text: string }> };
type Tool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: Record<string, unknown>) => Promise<ToolResult>;
};
type ModelContext = {
  registerTool?: (tool: Tool) => { unregister?: () => void } | void;
  unregisterTool?: (name: string) => void;
};

const text = (value: string): ToolResult => ({ content: [{ type: "text", text: value }] });

/** Read-only tools an in-browser agent can call. Nothing here touches the account or the API. */
export function webMcpTools(): Tool[] {
  return [
    {
      name: "get_app_overview",
      description: "Describe the Email Productivity Agent: what it does, how prompts drive it, the safety rule, the stack and the FAQ, as Markdown.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: async () => text(llmsFullTxt()),
    },
    {
      name: "list_features",
      description: "List the Email Productivity Agent's features with one-line details.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true },
      execute: async () => text(FEATURES.map((f) => `- ${f.name}: ${f.detail}`).join("\n")),
    },
    {
      name: "search_faq",
      description: "Find Email Productivity Agent FAQ answers whose question or answer contains the query (case-insensitive).",
      inputSchema: {
        type: "object",
        properties: { query: { type: "string", description: "Words to look for, e.g. 'draft' or 'prompt'." } },
        required: ["query"],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: true },
      execute: async (input) => {
        const q = String(input.query ?? "").trim().toLowerCase();
        const hits = FAQ.filter((f) => !q || `${f.q} ${f.a}`.toLowerCase().includes(q));
        return text(hits.length ? hits.map((f) => `Q: ${f.q}\nA: ${f.a}`).join("\n\n") : "No FAQ entry matches.");
      },
    },
  ];
}

/**
 * WebMCP (navigator.modelContext): registers the tools when an agent-enabled browser exposes the API,
 * and does nothing anywhere else. Tools are removed on unmount.
 */
export function WebMcpProvider() {
  useEffect(() => {
    const ctx = ((navigator as unknown as { modelContext?: ModelContext }).modelContext ??
      (document as unknown as { modelContext?: ModelContext }).modelContext) as ModelContext | undefined;
    if (!ctx?.registerTool) return;
    const handles = webMcpTools().map((tool) => ({ name: tool.name, handle: ctx.registerTool!(tool) }));
    return () => {
      for (const { name, handle } of handles) {
        if (handle && typeof handle.unregister === "function") handle.unregister();
        else ctx.unregisterTool?.(name);
      }
    };
  }, []);
  return null;
}
