import { render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import manifest from "@/app/manifest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { WebMcpProvider, webMcpTools } from "@/components/seo/WebMcpProvider";
import { BRAND } from "@/lib/seo/brand";
import { agentJson, HOW_IT_WORKS, jsonLdGraph, jsonLdScript, llmsFullTxt, llmsTxt } from "@/lib/seo/exports";
import { AUTHOR, FAQ, FEATURES, SITE, siteUrl } from "@/lib/seo/site";

import nextConfig from "../next.config";

const ORIGIN = "https://email-agent.sunnygogoi.in";

describe("site facts", () => {
  it("defaults the canonical origin and honours NEXT_PUBLIC_SITE_URL", () => {
    expect(siteUrl()).toBe(ORIGIN);
    process.env.NEXT_PUBLIC_SITE_URL = "https://example.org/some/path/";
    expect(siteUrl()).toBe("https://example.org");
    process.env.NEXT_PUBLIC_SITE_URL = "not a url";
    expect(siteUrl()).toBe(ORIGIN);
    delete process.env.NEXT_PUBLIC_SITE_URL;
  });

  it("keeps the title within 60 and the description within 150 to 160 characters", () => {
    expect(SITE.title.length).toBeLessThanOrEqual(60);
    expect(SITE.description.length).toBeGreaterThanOrEqual(150);
    expect(SITE.description.length).toBeLessThanOrEqual(160);
  });

  it("puts the entity, the prompts and the no-send rule in the first 60 words of the summary", () => {
    const first60 = SITE.summary.split(/\s+/).slice(0, 60).join(" ");
    for (const noun of ["Email Productivity Agent", "Prompt Brain", "never sent"]) expect(first60).toContain(noun);
  });
});

describe("/llms.txt and /llms-full.txt", () => {
  it("llms.txt follows llmstxt.org: H1, blockquote, link sections with absolute URLs", () => {
    const txt = llmsTxt();
    expect(txt.startsWith("# Email Productivity Agent\n\n> ")).toBe(true);
    expect(txt).toMatch(/^## Docs$/m);
    expect(txt).toMatch(/^## Optional$/m);
    expect(txt).toContain(`(${ORIGIN}/llms-full.txt)`);
    expect(txt).toContain(`(${ORIGIN}/about)`);
    expect(txt).toContain(SITE.repository);
  });

  it("llms-full.txt carries every feature, step and FAQ answer in one fetch", () => {
    const txt = llmsFullTxt();
    for (const f of FEATURES) expect(txt).toContain(f.detail);
    for (const step of HOW_IT_WORKS) expect(txt).toContain(step);
    for (const f of FAQ) {
      expect(txt).toContain(`### ${f.q}`);
      expect(txt).toContain(f.a);
    }
    expect(txt.split(/\s+/).length).toBeGreaterThan(500);
  });

  it("carries no phone number or email address", () => {
    for (const txt of [llmsTxt(), llmsFullTxt()]) {
      // Strip ISO dates (the "Updated:" line) so only phone-shaped digit runs fail.
      expect(txt.replace(/\b\d{4}-\d{2}-\d{2}\b/g, "")).not.toMatch(/\+?\d[\d ()-]{8,}\d/);
      expect(txt).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    }
  });
});

describe("/.well-known/agent.json", () => {
  it("lists identity, read-only resources, negotiation, the safety rule and no write actions", () => {
    const a = agentJson();
    expect(a.name).toBe(SITE.name);
    expect(a.author["@id"]).toBe(AUTHOR.id);
    expect(a.content_negotiation.markdown_on_root).toBe(true);
    expect(a.resources.every((r) => r.access === "read" && r.url.startsWith(ORIGIN))).toBe(true);
    expect(a.resources.map((r) => r.name)).toContain("about");
    expect(a.safety).toMatch(/never sent/);
    expect(a.actions).toEqual([]);
  });
});

describe("Schema.org @graph", () => {
  const types = (faq: boolean) => (jsonLdGraph({ faq })["@graph"] as Array<Record<string, unknown>>).map((n) => n["@type"]);

  it("adds the FAQPage only where the FAQ is visible", () => {
    expect(types(false).sort()).toEqual(["Person", "SoftwareSourceCode", "WebApplication", "WebSite"]);
    expect(types(true)).toContain("FAQPage");
  });

  it("points every authored node at the hub's Person @id and mirrors the FAQ", () => {
    const graph = jsonLdGraph({ faq: true })["@graph"] as Array<Record<string, unknown>>;
    const byType = (t: string) => graph.find((n) => n["@type"] === t)!;
    expect(byType("Person")["@id"]).toBe("https://sunnygogoi.in/#person");
    for (const t of ["WebApplication", "SoftwareSourceCode"]) expect(byType(t).author).toEqual({ "@id": AUTHOR.id });
    expect(byType("FAQPage").url).toBe(`${ORIGIN}/about`);
    const qs = byType("FAQPage").mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
    expect(qs.map((q) => q.name)).toEqual(FAQ.map((f) => f.q));
    expect(qs.map((q) => q.acceptedAnswer.text)).toEqual(FAQ.map((f) => f.a));
  });

  it("serialises safely inside a script tag", () => {
    expect(jsonLdScript({ x: "</script><script>alert(1)</script>" })).not.toContain("</script>");
  });
});

describe("robots, sitemap, manifest, config", () => {
  it("names AI search, live-fetch and training crawlers and disallows /api/", () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    const agents = rules.flatMap((rule) => (Array.isArray(rule.userAgent) ? rule.userAgent : [rule.userAgent]));
    for (const bot of ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "ExaBot", "Googlebot", "Bingbot", "GPTBot", "ClaudeBot", "Google-Extended", "CCBot"])
      expect(agents).toContain(bot);
    for (const rule of rules) {
      expect(rule.allow).toBe("/");
      expect(rule.disallow).toEqual(["/api/"]);
    }
    expect(r.sitemap).toBe(`${ORIGIN}/sitemap.xml`);
  });

  it("lists the app, /about and the Markdown endpoints", () => {
    expect(sitemap().map((e) => e.url)).toEqual([ORIGIN, `${ORIGIN}/about`, `${ORIGIN}/llms.txt`, `${ORIGIN}/llms-full.txt`]);
  });

  it("gives the manifest SVG, PNG and maskable icons in the dark page colour", () => {
    const m = manifest();
    expect(m.icons?.map((i) => i.type)).toEqual(["image/svg+xml", "image/png", "image/png", "image/png"]);
    expect(m.icons?.some((i) => i.purpose === "maskable")).toBe(true);
    const css = readFileSync(path.resolve(__dirname, "../src/app/globals.css"), "utf8");
    const root = css.match(/:root\s*\{([^}]*)\}/)![1];
    const token = (name: string) => root.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))![1].toLowerCase();
    expect(BRAND.page).toBe(token("surface-page"));
    expect(BRAND.deep).toBe(token("surface-deep"));
    expect(BRAND.accent).toBe(token("accent"));
    expect(BRAND.cell).toBe(token("ink-3"));
  });

  it("keeps one URL per page and the hygiene headers", async () => {
    expect(nextConfig.trailingSlash).toBe(false);
    expect(nextConfig.poweredByHeader).toBe(false);
    const rules = await nextConfig.headers!();
    const keys = rules[0].headers.map((h) => h.key);
    expect(keys).toEqual(expect.arrayContaining(["X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy"]));
  });
});

describe("WebMCP tools", () => {
  it("are read-only and answer from the same facts", async () => {
    const tools = webMcpTools();
    expect(tools.map((t) => t.name)).toEqual(["get_app_overview", "list_features", "search_faq"]);
    expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
    const hit = await tools[2].execute({ query: "send" });
    expect(hit.content[0].text).toContain("Does the agent ever send an email?");
  });

  it("registers when navigator.modelContext exists and unregisters on unmount", () => {
    const registered: string[] = [];
    const removed: string[] = [];
    Object.defineProperty(navigator, "modelContext", {
      configurable: true,
      value: {
        registerTool: (t: { name: string }) => {
          registered.push(t.name);
          return { unregister: () => removed.push(t.name) };
        },
      },
    });
    const view = render(<WebMcpProvider />);
    expect(registered).toEqual(["get_app_overview", "list_features", "search_faq"]);
    view.unmount();
    expect(removed).toEqual(registered);
    delete (navigator as unknown as { modelContext?: unknown }).modelContext;
  });
});
