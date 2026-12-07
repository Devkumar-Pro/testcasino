import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { toApiError, USER_MESSAGES } from "@/lib/api/errors";

const config = { headers: {} } as InternalAxiosRequestConfig;

function httpError(status: number, data: unknown, headers: Record<string, string> = {}) {
  const response = { status, statusText: "", data, headers, config } as AxiosResponse;
  return new AxiosError("fail", "ERR_BAD_RESPONSE", config, null, response);
}

describe("toApiError", () => {
  it("maps server codes to fixed user copy (never the server's message)", () => {
    const err = toApiError(
      httpError(401, { success: false, error: { code: "INVALID_CREDENTIALS", message: "<b>raw</b>" } }),
    );
    expect(err).toEqual({ code: "INVALID_CREDENTIALS", status: 401, message: USER_MESSAGES.INVALID_CREDENTIALS });
  });

  it("keeps well-formed field errors and Retry-After", () => {
    const err = toApiError(
      httpError(
        429,
        { error: { code: "RATE_LIMITED", details: [{ path: "email", message: "bad" }] } },
        { "retry-after": "120" },
      ),
    );
    expect(err.fieldErrors).toEqual([{ path: "email", message: "bad" }]);
    expect(err.retryAfterSeconds).toBe(120);
  });

  it("is idempotent, so thunks re-normalizing the interceptor's rejection keep the real code", () => {
    const once = toApiError(
      httpError(401, { success: false, error: { code: "INVALID_CREDENTIALS", message: "x" } }),
    );
    expect(toApiError(once)).toEqual(once);
    expect(toApiError(once).message).toBe(USER_MESSAGES.INVALID_CREDENTIALS);
  });

  it("re-derives the message of a payload and rejects look-alikes with unknown codes", () => {
    expect(toApiError({ code: "RATE_LIMITED", status: 429, message: "<b>spoof</b>" }).message).toBe(
      USER_MESSAGES.RATE_LIMITED,
    );
    expect(toApiError({ code: "WEIRD", status: 400, message: "x" }).code).toBe("INTERNAL_ERROR");
  });

  it("drops malformed details", () => {
    const err = toApiError(httpError(400, { error: { code: "VALIDATION_ERROR", details: "<script>" } }));
    expect(err.fieldErrors).toBeUndefined();
  });

  it("treats unknown codes and non-JSON bodies as INTERNAL_ERROR copy", () => {
    expect(toApiError(httpError(502, "<html>Bad gateway</html>")).message).toBe(USER_MESSAGES.INTERNAL_ERROR);
    expect(toApiError(httpError(418, { error: { code: "WEIRD" } })).message).toBe(USER_MESSAGES.INTERNAL_ERROR);
  });

  it("distinguishes network errors and timeouts", () => {
    expect(toApiError(new AxiosError("net", "ERR_NETWORK", config)).code).toBe("NETWORK_ERROR");
    expect(toApiError(new AxiosError("t", "ECONNABORTED", config)).code).toBe("TIMEOUT");
  });

  it("handles non-Axios values", () => {
    expect(toApiError(new Error("x")).code).toBe("INTERNAL_ERROR");
    expect(toApiError(undefined).code).toBe("INTERNAL_ERROR");
  });
});
