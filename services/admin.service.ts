import { http } from "@/lib/api/http";
import type { AppRole, StaffRole } from "@/lib/auth/roles";

export type AdminUser = {
  id: string;
  email: string;
  role: AppRole;
  createdAt: string;
  disabledAt: string | null;
  mustChangePassword: boolean;
  lockedUntil: string | null;
};

export type UserListQuery = { q?: string; role?: AppRole; cursor?: string };

type Envelope<T> = { success: true; data: T };

export const adminService = {
  async listUsers(query: UserListQuery): Promise<{ users: AdminUser[]; nextCursor: string | null }> {
    const res = await http.get<Envelope<{ users: AdminUser[]; nextCursor: string | null }>>(
      "/admin/users",
      { params: { ...query, limit: 20 } },
    );
    return res.data.data;
  },

  /**
   * Returns the one-time password. Callers must show it once and never store it
   * (it is deliberately kept out of Redux so it never reaches devtools or state snapshots).
   */
  async createStaff(input: {
    email: string;
    role: StaffRole;
  }): Promise<{ user: AdminUser; temporaryPassword: string }> {
    const res = await http.post<Envelope<{ user: AdminUser; temporaryPassword: string }>>(
      "/admin/users",
      input,
    );
    return res.data.data;
  },

  async updateUser(id: string, change: { role?: StaffRole; disabled?: boolean }): Promise<AdminUser> {
    const res = await http.patch<Envelope<{ user: AdminUser }>>(
      `/admin/users/${encodeURIComponent(id)}`,
      change,
    );
    return res.data.data.user;
  },
};
