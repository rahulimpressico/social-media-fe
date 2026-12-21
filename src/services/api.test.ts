import { afterEach, expect, test, vi } from "vitest";

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

test("API calls are same-origin unless VITE_API_URL is set", async () => {
  vi.stubEnv("VITE_API_URL", "");
  expect((await import("./api")).BASE).toBe("/api/v1");
  vi.resetModules();
  vi.stubEnv("VITE_API_URL", "https://my-api.onrender.com/");
  expect((await import("./api")).BASE).toBe("https://my-api.onrender.com/api/v1");
});
