import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import AboutPage, { metadata } from "@/app/about/page";
import { FAQ, FEATURES, SITE } from "@/lib/seo/site";

describe("/about for crawlers", () => {
  it("names the entity in the h1 and links back to the app", () => {
    render(<AboutPage />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Email Productivity Agent");
    expect(screen.getByRole("link", { name: "Open the inbox" })).toHaveAttribute("href", "/");
  });

  it("renders every feature and every FAQ answer in the markup", () => {
    const { container } = render(<AboutPage />);
    for (const f of FEATURES) expect(container.textContent).toContain(f.detail);
    expect(container.querySelectorAll("details")).toHaveLength(FAQ.length);
    for (const f of FAQ) expect(container.textContent).toContain(f.a);
  });

  it("embeds one JSON-LD graph whose FAQPage matches the visible questions", () => {
    const { container } = render(<AboutPage />);
    const scripts = container.querySelectorAll('script[type="application/ld+json"]');
    expect(scripts).toHaveLength(1);
    const graph = JSON.parse(scripts[0].textContent ?? "{}")["@graph"] as Array<{ "@type": string; mainEntity?: Array<{ name: string }> }>;
    expect(graph.find((n) => n["@type"] === "FAQPage")!.mainEntity!.map((q) => q.name)).toEqual(FAQ.map((f) => f.q));
  });

  it("is canonical at /about with a title under 60 characters", () => {
    expect(metadata.alternates?.canonical).toBe("/about");
    const title = (metadata.title as { absolute: string }).absolute;
    expect(title.length).toBeLessThanOrEqual(60);
  });

  it("links the source and the author", () => {
    render(<AboutPage />);
    expect(screen.getByRole("link", { name: "Source on GitHub" })).toHaveAttribute("href", SITE.repository);
    expect(screen.getByRole("link", { name: "Sunny Gogoi" })).toHaveAttribute("rel", "author");
  });
});
