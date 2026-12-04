import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";

type Route = (config: InternalAxiosRequestConfig) => { status: number; data?: unknown };

/** Fake transport: decides each response from (method, url). Records every call. */
function installFakeAdapter(instances: { defaults: { adapter?: unknown } }[], route: Route) {
  const calls: { method: string; url: string; csrf: string | undefined }[] = [];
  const adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const method = (config.method ?? "get").toUpperCase();
    calls.push({
      method,
      url: config.url ?? "",
      csrf: AxiosHeaders.from(config.headers).get("X-CSRF-Token") as string | undefined,
    });
    const { status, data } = route(config);
    const response: AxiosResponse = {
      status,
      statusText: String(status),
      data,
      headers: {},
      config,
    };
    if (status >= 400) {
      throw new AxiosError(`HTTP ${status}`, "ERR_BAD_RESPONSE", config, null, response);
    }
    return response;
  };
  instances.forEach((i) => (i.defaults.adapter = adapter));
  return calls;
}

const fail = (status: number, code: string) => ({ status, data: { success: false, error: { code } } });
const okBody = (data: unknown = {}) => ({ status: 200, data: { success: true, data } });

async function loadModules() {
  jest.resetModules();
  const base = await import("@/lib/api/base");
  const httpModule = await import("@/lib/api/http");
  return { bareHttp: base.bareHttp, ...httpModule };
}

describe("http client interceptors", () => {
  it("adds the CSRF header to state-changing requests, fetching the token once", async () => {
    const { http, bareHttp } = await loadModules();
    const calls = installFakeAdapter([http, bareHttp], (c) =>
      c.url === "/auth/csrf" ? okBody({ csrfToken: "tok-1" }) : okBody(),
    );

    await http.post("/auth/logout");
    await http.delete("/auth/sessions/abc");
    await http.get("/auth/me");

    expect(calls.filter((c) => c.url === "/auth/csrf")).toHaveLength(1);
    expect(calls.find((c) => c.url === "/auth/logout")?.csrf).toBe("tok-1");
    expect(calls.find((c) => c.method === "DELETE")?.csrf).toBe("tok-1");
    expect(calls.find((c) => c.url === "/auth/me")?.csrf).toBeUndefined();
  });

  it("on CSRF_FAILED fetches a new token and retries once", async () => {
    const { http, bareHttp } = await loadModules();
    let csrfCalls = 0;
    let logoutCalls = 0;
    const calls = installFakeAdapter([http, bareHttp], (c) => {
      if (c.url === "/auth/csrf") return okBody({ csrfToken: `tok-${++csrfCalls}` });
      if (c.url === "/auth/logout") return ++logoutCalls === 1 ? fail(403, "CSRF_FAILED") : okBody();
      return okBody();
    });

    await http.post("/auth/logout");
    const logouts = calls.filter((c) => c.url === "/auth/logout");
    expect(logouts.map((c) => c.csrf)).toEqual(["tok-1", "tok-2"]);
  });

  it("on 401 refreshes the session and retries the request once", async () => {
    const { http, bareHttp } = await loadModules();
    let sessionsCalls = 0;
    const calls = installFakeAdapter([http, bareHttp], (c) => {
      if (c.url === "/auth/csrf") return okBody({ csrfToken: "t" });
      if (c.url === "/auth/refresh") return okBody();
      if (c.url === "/auth/sessions") return ++sessionsCalls === 1 ? fail(401, "UNAUTHORIZED") : okBody({ sessions: [] });
      return okBody();
    });

    const res = await http.get("/auth/sessions");
    expect(res.status).toBe(200);
    expect(calls.map((c) => c.url)).toEqual([
      "/auth/sessions",
      "/auth/csrf",
      "/auth/refresh",
      "/auth/sessions",
    ]);
  });

  it("shares ONE refresh between concurrent 401s (single-use refresh tokens)", async () => {
    const { http, bareHttp } = await loadModules();
    const seen = new Set<string>();
    const calls = installFakeAdapter([http, bareHttp], (c) => {
      if (c.url === "/auth/csrf") return okBody({ csrfToken: "t" });
      if (c.url === "/auth/refresh") return okBody();
      const key = `${c.url}`;
      if (!seen.has(key)) {
        seen.add(key);
        return fail(401, "UNAUTHORIZED");
      }
      return okBody();
    });

    await Promise.all([http.get("/a"), http.get("/b"), http.get("/c")]);
    expect(calls.filter((c) => c.url === "/auth/refresh")).toHaveLength(1);
  });

  it("when refresh fails: notifies session-expired and rejects with a normalized error", async () => {
    const { http, bareHttp, onSessionExpired } = await loadModules();
    installFakeAdapter([http, bareHttp], (c) => {
      if (c.url === "/auth/csrf") return okBody({ csrfToken: "t" });
      if (c.url === "/auth/refresh") return fail(401, "UNAUTHORIZED");
      return fail(401, "UNAUTHORIZED");
    });
    const expired = jest.fn();
    onSessionExpired(expired);

    await expect(http.get("/auth/sessions")).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    });
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it("never refreshes on a failed login (401 = bad credentials)", async () => {
    const { http, bareHttp } = await loadModules();
    const calls = installFakeAdapter([http, bareHttp], (c) => {
      if (c.url === "/auth/csrf") return okBody({ csrfToken: "t" });
      return fail(401, "INVALID_CREDENTIALS");
    });

    await expect(http.post("/auth/login", {})).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
    expect(calls.some((c) => c.url === "/auth/refresh")).toBe(false);
  });

  it("refuses absolute URLs (requests can't leave the origin)", async () => {
    const { http, bareHttp } = await loadModules();
    let resolved = "";
    installFakeAdapter([http, bareHttp], (c) => {
      resolved = http.getUri(c);
      return okBody();
    });
    await http.get("https://evil.example/steal");
    // Joined onto the same-origin base instead of replacing it.
    expect(resolved.startsWith("/api/")).toBe(true);
    expect(http.defaults.allowAbsoluteUrls).toBe(false);
    expect(bareHttp.defaults.allowAbsoluteUrls).toBe(false);
  });
});
