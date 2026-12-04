import { makeStore } from "@/store";
import { login, logout, sessionHydrated } from "@/store/slices/authSlice";
import { fetchSessions } from "@/store/slices/sessionsSlice";
import { authService, type PublicUser } from "@/services/auth.service";

jest.mock("@/services/auth.service", () => ({
  authService: {
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    logoutAll: jest.fn(),
    listSessions: jest.fn(),
    revokeSession: jest.fn(),
  },
}));

const mocked = jest.mocked(authService);
const user: PublicUser = {
  id: "u1",
  email: "a@b.co",
  role: "PLAYER",
  createdAt: "2026-01-01T00:00:00.000Z",
  mustChangePassword: false,
};

describe("auth slice", () => {
  beforeEach(() => jest.resetAllMocks());

  it("preloads the server user", () => {
    expect(makeStore(user).getState().auth).toMatchObject({ user, status: "authenticated" });
    expect(makeStore(null).getState().auth).toMatchObject({ user: null, status: "anonymous" });
  });

  it("login success stores the user", async () => {
    mocked.login.mockResolvedValue(user);
    const store = makeStore();
    await store.dispatch(login({ email: "a@b.co", password: "pw" }));
    expect(store.getState().auth).toMatchObject({ user, status: "authenticated", pending: false, error: null });
  });

  it("login failure stores a normalized error and no user", async () => {
    mocked.login.mockRejectedValue({ code: "INVALID_CREDENTIALS" });
    const store = makeStore();
    await store.dispatch(login({ email: "a@b.co", password: "pw" }));
    expect(store.getState().auth.user).toBeNull();
    expect(store.getState().auth.error?.code).toBeDefined();
  });

  it("logout clears auth AND the device list, even if the server call fails", async () => {
    mocked.listSessions.mockResolvedValue([
      { id: "s1", userAgent: null, ip: null, createdAt: "", lastUsedAt: "", current: true },
    ]);
    mocked.logout.mockRejectedValue(new Error("network"));
    const store = makeStore(user);
    await store.dispatch(fetchSessions());
    expect(store.getState().sessions.items).toHaveLength(1);

    await store.dispatch(logout("this"));
    expect(store.getState().auth).toMatchObject({ user: null, status: "anonymous" });
    expect(store.getState().sessions.items).toHaveLength(0);
  });

  it("logout('all') calls the logout-all endpoint", async () => {
    mocked.logoutAll.mockResolvedValue();
    await makeStore(user).dispatch(logout("all"));
    expect(mocked.logoutAll).toHaveBeenCalled();
    expect(mocked.logout).not.toHaveBeenCalled();
  });

  it("sessionHydrated syncs with the server", () => {
    const store = makeStore(user);
    store.dispatch(sessionHydrated(null));
    expect(store.getState().auth.status).toBe("anonymous");
  });
});
