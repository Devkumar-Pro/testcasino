import { z } from "zod";
import { ROLES, STAFF_ROLES } from "@/lib/auth/roles";
import { emailSchema } from "@/lib/validation/auth";

export const createStaffSchema = z.object({
  email: emailSchema,
  role: z.enum(STAFF_ROLES),
});

export const updateUserSchema = z
  .object({
    role: z.enum(STAFF_ROLES).optional(),
    disabled: z.boolean().optional(),
  })
  .refine((v) => v.role !== undefined || v.disabled !== undefined, {
    message: "Provide role and/or disabled",
  });

export const listUsersQuerySchema = z.object({
  q: z.string().trim().max(254).optional().transform((v) => v || undefined),
  role: z.enum(ROLES).optional(),
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CreateStaffInput = z.infer<typeof createStaffSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
