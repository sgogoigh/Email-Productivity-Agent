#!/usr/bin/env node
/**
 * Live HTTP checks for the search and agent surfaces (docs/SEO_AND_AGENT_SEARCH.md).
 * Usage: node scripts/check-seo.mjs http://127.0.0.1:3000   (after `next build && next start`)
 * Also works against a deploy. Exits 1 on the first failed check group, printing every failure.
 */
const base = (process.argv[2] || "http://127.0.0.1:3000").replace(/\/$/, "");
const BROWSER = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8";
let failed = 0;

async function check(name, fn) {
  try {
    await fn();
    console.log(`ok   ${name}`);
  } catch (err) {
    failed += 1;
    console.log(`FAIL ${name}: ${err.message}`);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
const get = (path, accept) => fetch(base + path, { headers: accept ? { accept } : {}, redirect: "manual" });

await check("GET / as a browser: HTML, Vary, Link, JSON-LD, metadata", async () => {
  const res = await get("/", BROWSER);
  assert(res.status === 200, `status ${res.status}`);
  assert(res.headers.get("content-type")?.includes("text/html"), res.headers.get("content-type"));
  assert(res.headers.get("vary")?.includes("Accept"), `vary ${res.headers.get("vary")}`);
  assert(res.headers.get("link")?.includes('</llms.txt>; rel="describedby"'), `link ${res.headers.get("link")}`);
  assert(!res.headers.get("x-powered-by"), "x-powered-by present");
  const html = await res.text();
  assert(html.includes('"@type":"WebApplication"'), "no WebApplication JSON-LD");
  assert(html.includes('"@id":"https://sunnygogoi.in/#person"'), "no hub Person @id");
  assert(/<link rel="canonical" href="https:\/\/[^"]+"/.test(html), "no canonical");
  assert(html.includes('rel="describedby" type="text/markdown" href="/llms.txt"'), "no describedby link");
  assert(/<link rel="alternate" type="text\/markdown" href="[^"]*\/llms-full\.txt"/.test(html), "no markdown alternate");
  assert(html.includes("max-image-preview:large"), "no googlebot directives");
  assert(html.includes('property="og:image"'), "no og:image");
  assert(html.includes('href="/about"'), "no link to /about in the SSR HTML");
});

await check("GET / preferring Markdown: the dossier under the same URL", async () => {
  const res = await get("/", "text/markdown");
  assert(res.status === 200, `status ${res.status}`);
  assert(res.headers.get("content-type")?.includes("text/markdown"), res.headers.get("content-type"));
  assert(res.headers.get("vary")?.includes("Accept"), "no Vary");
  assert((await res.text()).startsWith("# Email Productivity Agent: product dossier"), "wrong body");
});

await check("GET / with Markdown ranked below HTML gets HTML", async () => {
  const res = await get("/", "text/html;q=0.9, text/markdown;q=0.2");
  assert(res.headers.get("content-type")?.includes("text/html"), res.headers.get("content-type"));
});

await check("GET /about: SSR content, FAQPage, own canonical", async () => {
  const res = await get("/about", BROWSER);
  assert(res.status === 200, `status ${res.status}`);
  const html = await res.text();
  assert(html.includes("Email Productivity Agent sorts an inbox with prompts you write"), "no h1");
  assert(html.includes('"@type":"FAQPage"'), "no FAQPage");
  assert(html.includes("Does the agent ever send an email?"), "FAQ not in HTML");
  assert(/<link rel="canonical" href="https:\/\/[^"]+\/about"/.test(html), "canonical is not /about");
});

for (const [path, start] of [
  ["/llms.txt", "# Email Productivity Agent\n"],
  ["/llms-full.txt", "# Email Productivity Agent: product dossier"],
]) {
  await check(`GET ${path}`, async () => {
    const res = await get(path);
    assert(res.status === 200, `status ${res.status}`);
    assert(res.headers.get("content-type") === "text/markdown; charset=utf-8", res.headers.get("content-type"));
    assert((await res.text()).startsWith(start), "wrong body");
  });
}

await check("GET /.well-known/agent.json", async () => {
  const res = await get("/.well-known/agent.json");
  assert(res.status === 200, `status ${res.status}`);
  assert(res.headers.get("access-control-allow-origin") === "*", "no CORS *");
  const body = await res.json();
  assert(body.content_negotiation?.markdown_on_root === true, "markdown_on_root");
  assert(body.author?.["@id"] === "https://sunnygogoi.in/#person", "author @id");
});

await check("GET /robots.txt and /sitemap.xml", async () => {
  const robots = await (await get("/robots.txt")).text();
  for (const bot of ["OAI-SearchBot", "Claude-SearchBot", "PerplexityBot", "ExaBot", "GPTBot", "ClaudeBot"]) assert(robots.includes(bot), `robots lacks ${bot}`);
  assert(robots.includes("Disallow: /api/"), "robots lacks Disallow: /api/");
  assert(/Sitemap: https:\/\/\S+\/sitemap\.xml/.test(robots), "robots lacks Sitemap");
  const sitemap = await (await get("/sitemap.xml")).text();
  assert(sitemap.includes("/about</loc>"), "sitemap lacks /about");
  assert(sitemap.includes("/llms.txt</loc>"), "sitemap lacks /llms.txt");
  assert(sitemap.includes("<image:image>"), "sitemap lacks images");
});

await check("GET manifest, share image and icons", async () => {
  const manifest = await (await get("/manifest.webmanifest")).json();
  assert(manifest.name === "Email Productivity Agent", `manifest name ${manifest.name}`);
  const og = await get("/opengraph-image.png");
  assert(og.status === 200 && og.headers.get("content-type") === "image/png", `og ${og.status}`);
  for (const icon of ["/icons/192", "/icons/512", "/icons/maskable"]) {
    const res = await get(icon);
    assert(res.status === 200 && res.headers.get("content-type") === "image/png", `${icon} ${res.status}`);
  }
  assert((await get("/icons/64")).status === 404, "/icons/64 should 404");
});

console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
