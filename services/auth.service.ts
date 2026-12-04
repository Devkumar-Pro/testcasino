import { http } from "@/lib/api/http";
import type { AppRole } from "@/lib/auth/roles";
import type { ChangePasswordInput, LoginInput, RegisterInput } from "@/lib/validation/auth";

/** Client-side user shape (dates as ISO strings so it is serializable in Redux). */
export type PublicUser = {
  id: string;
  email: string;
  role: AppRole;
  createdAt: string;
  /** True for accounts created with a temporary password. */
  mustChangePassword: boolean;
};

export type DeviceSession = {
  id: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
};

type Envelope<T> = { success: true; data: T };

export const authService = {
  async login(input: LoginInput): Promise<PublicUser> {
    const res = await http.post<Envelope<{ user: PublicUser }>>("/auth/login", input);
    return res.data.data.user;
  },

  async register(input: RegisterInput): Promise<PublicUser> {
    const res = await http.post<Envelope<{ user: PublicUser }>>("/auth/register", input);
    return res.data.data.user;
  },

  async logout(): Promise<void> {
    await http.post("/auth/logout");
  },

  async logoutAll(): Promise<void> {
    await http.post("/auth/logout-all");
  },

  async changePassword(input: ChangePasswordInput): Promise<PublicUser> {
    const res = await http.post<Envelope<{ user: PublicUser }>>("/auth/password", input);
    return res.data.data.user;
  },

  async me(): Promise<PublicUser> {
    const res = await http.get<Envelope<{ user: PublicUser }>>("/auth/me");
    return res.data.data.user;
  },

  async listSessions(): Promise<DeviceSession[]> {
    const res = await http.get<Envelope<{ sessions: DeviceSession[] }>>("/auth/sessions");
    return res.data.data.sessions;
  },

  async revokeSession(id: string): Promise<{ current: boolean }> {
    const res = await http.delete<Envelope<{ revoked: true; current: boolean }>>(
      `/auth/sessions/${encodeURIComponent(id)}`,
    );
    return { current: res.data.data.current };
  },
};
