"use client";

import { useState, type FormEvent } from "react";
import { createStaffSchema } from "@/lib/validation/admin";
import { STAFF_ROLES, type StaffRole } from "@/lib/auth/roles";
import { toApiError } from "@/lib/api/errors";
import { adminService } from "@/services/admin.service";
import { useAppDispatch } from "@/store/hooks";
import { userAdded } from "@/store/slices/adminUsersSlice";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { Alert } from "@/components/ui/Alert";
import { formErrorMessage, zodFieldErrors, type FieldErrors } from "@/components/auth/form-utils";

const ROLE_LABELS: Record<StaffRole, string> = { ADMIN: "Admin", SUPER_ADMIN: "Super admin" };

/**
 * SUPER_ADMIN only (the API enforces it). The one-time password lives only in this
 * component's state: not in Redux, not in storage, and it's cleared when dismissed.
 */
export function CreateStaffForm() {
  const dispatch = useAppDispatch();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("ADMIN");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    setFormError(null);

    const parsed = createStaffSchema.safeParse({ email, role });
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error));
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      const result = await adminService.createStaff(parsed.data);
      dispatch(userAdded(result.user));
      setCreated({ email: result.user.email, password: result.temporaryPassword });
      setCopied(false);
      setEmail("");
    } catch (err) {
      setFormError(formErrorMessage(toApiError(err)));
    } finally {
      setPending(false);
    }
  }

  async function copy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby="create-staff-heading" className="flex flex-col gap-3 rounded-lg border border-zinc-800 p-4">
      <h2 id="create-staff-heading" className="text-lg font-semibold">
        Add staff member
      </h2>

      {created && (
        <div role="status" className="flex flex-col gap-2 rounded-md border border-amber-700 bg-amber-950/40 p-3 text-sm">
          <p>
            Account created for <strong>{created.email}</strong>. Share this one-time password over a
            secure channel. It is shown <strong>only once</strong> and must be changed at first sign-in.
          </p>
          <code className="select-all break-all rounded bg-zinc-900 px-2 py-1 font-mono">{created.password}</code>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={copy}>
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button variant="secondary" onClick={() => setCreated(null)}>
              I&apos;ve shared it, hide
            </Button>
          </div>
        </div>
      )}

      {formError && <Alert>{formError}</Alert>}

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <TextField
            label="Email"
            type="email"
            name="staffEmail"
            autoComplete="off"
            required
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="staff-role" className="text-sm font-medium text-zinc-200">
            Role
          </label>
          <select
            id="staff-role"
            value={role}
            onChange={(e) => setRole(e.target.value as StaffRole)}
            className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-100"
          >
            {STAFF_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" loading={pending}>
          Create
        </Button>
      </form>
    </section>
  );
}
