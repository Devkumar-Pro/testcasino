import { parseAuthEvent } from "@/lib/auth/client/broadcast";

describe("parseAuthEvent (cross-tab message validation)", () => {
  it("accepts known events", () => {
    expect(parseAuthEvent({ type: "logged-out" })).toEqual({ type: "logged-out" });
    expect(parseAuthEvent({ type: "logged-in" })).toEqual({ type: "logged-in" });
    expect(parseAuthEvent({ type: "refreshed", at: 123 })).toEqual({ type: "refreshed", at: 123 });
  });

  it("drops extra fields (nothing else is passed through)", () => {
    expect(parseAuthEvent({ type: "logged-in", token: "secret" })).toEqual({ type: "logged-in" });
  });

  it.each([null, undefined, "logged-out", 1, {}, { type: "evil" }, { type: "refreshed" }, { type: "refreshed", at: "now" }, { type: "refreshed", at: Infinity }])(
    "rejects %p",
    (value) => {
      expect(parseAuthEvent(value)).toBeNull();
    },
  );
});
