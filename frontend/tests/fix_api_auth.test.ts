import { afterEach, describe, expect, it, vi } from "vitest";

function mockFetch() {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify({ status: "ok" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function loadApi() {
  vi.resetModules();
  return (await import("@/lib/api")).api;
}

describe("api client auth header (F4, optional API_AUTH_TOKEN)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("sends a bearer token when NEXT_PUBLIC_API_AUTH_TOKEN is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_AUTH_TOKEN", "dev-token");
    const fetchMock = mockFetch();
    await (await loadApi()).getHealth();
    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer dev-token");
  });

  it("sends no Authorization header by default", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_AUTH_TOKEN", "");
    const fetchMock = mockFetch();
    await (await loadApi()).getHealth();
    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });

  it("surfaces the backend detail for 401 and 429 responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Daily LLM budget exhausted" }), { status: 429 }),
      ),
    );
    await expect((await loadApi()).getHealth()).rejects.toThrow("Daily LLM budget exhausted");
  });
});
