import { http } from "@/lib/api/http";
import type { ThemeColors } from "@/lib/themes/constants";

export type AdminTheme = ThemeColors & {
  id: string;
  name: string;
  isBuiltIn: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ThemeFields = ThemeColors & { name: string };

type Envelope<T> = { success: true; data: T };

/**
 * Admin theme API. Players never call it: the root layout applies the active theme
 * on the server.
 */
export const themeService = {
  async list(): Promise<AdminTheme[]> {
    const res = await http.get<Envelope<{ themes: AdminTheme[] }>>("/admin/themes");
    return res.data.data.themes;
  },

  async create(fields: ThemeFields): Promise<AdminTheme> {
    const res = await http.post<Envelope<{ theme: AdminTheme }>>("/admin/themes", fields);
    return res.data.data.theme;
  },

  async update(id: string, fields: ThemeFields): Promise<AdminTheme> {
    const res = await http.patch<Envelope<{ theme: AdminTheme }>>(
      `/admin/themes/${encodeURIComponent(id)}`,
      fields,
    );
    return res.data.data.theme;
  },

  async activate(id: string): Promise<AdminTheme> {
    const res = await http.post<Envelope<{ theme: AdminTheme }>>(
      `/admin/themes/${encodeURIComponent(id)}/activate`,
    );
    return res.data.data.theme;
  },

  async remove(id: string): Promise<void> {
    await http.delete(`/admin/themes/${encodeURIComponent(id)}`);
  },
};
