// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { prefersMarkdown, qualityOf } from "@/lib/seo/negotiate";
import { middleware } from "@/middleware";

describe("RFC 9110 Accept negotiation", () => {
  it.each([
    ["text/markdown", true],
    ["text/markdown;q=0.9, text/html;q=0.8", true],
    ["text/html;q=0.1, text/*;q=0.9", true],
    ["TEXT/MARKDOWN", true],
    ["text/html;q=0.9, text/markdown;q=0.2", false],
    ["text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8", false],
    ["*/*", false],
    ["text/*", false],
    ["text/markdown;q=0", false],
    ["text/markdown;q=0.5, text/html;q=0.5", false],
    ["text/markdown;q=abc", false],
    ["", false],
    [null, false],
  ])("%s -> markdown %s", (accept, expected) => {
    expect(prefersMarkdown(accept as string | null)).toBe(expected);
  });

  it("takes the most specific range, not the first", () => {
    expect(qualityOf("*/*;q=0.1, text/*;q=0.3, text/markdown;q=0.7", "text/markdown")).toBe(0.7);
    expect(qualityOf("*/*;q=0.1, text/*;q=0.3", "text/markdown")).toBe(0.3);
    expect(qualityOf("*/*;q=0.1", "text/markdown")).toBe(0.1);
    expect(qualityOf("application/json", "text/markdown")).toBe(0);
  });

  it("clamps q into [0, 1]", () => {
    expect(qualityOf("text/markdown;q=7", "text/markdown")).toBe(1);
    expect(qualityOf("text/markdown;q=-1", "text/markdown")).toBe(0);
  });
});

describe("middleware on /", () => {
  const run = (accept?: string) =>
    middleware(new NextRequest("https://email-agent.sunnygogoi.in/", { headers: accept ? { accept } : {} }));

  it("rewrites a Markdown-preferring agent to /llms-full.txt", () => {
    const res = run("text/markdown");
    expect(res.headers.get("x-middleware-rewrite")).toBe("https://email-agent.sunnygogoi.in/llms-full.txt");
    expect(res.headers.get("vary")).toBe("Accept");
  });

  it("passes a browser through to the HTML, still varying on Accept", () => {
    const res = run("text/html,application/xhtml+xml,*/*;q=0.8");
    expect(res.headers.get("x-middleware-rewrite")).toBeNull();
    expect(res.headers.get("x-middleware-next")).toBe("1");
    expect(res.headers.get("vary")).toBe("Accept");
  });

  it("sends the RFC 8288 Link header either way", () => {
    for (const res of [run("text/markdown"), run()]) {
      const link = res.headers.get("link") ?? "";
      expect(link).toContain('</llms.txt>; rel="describedby"; type="text/markdown"');
      expect(link).toContain('</llms-full.txt>; rel="alternate"; type="text/markdown"');
      expect(link).toContain('</.well-known/agent.json>; rel="service-desc"; type="application/json"');
    }
  });
});
