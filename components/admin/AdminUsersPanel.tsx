"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ROLES, type AppRole, type StaffRole } from "@/lib/auth/roles";
import { checkUserChange, type Actor, type UserChange } from "@/lib/admin/policy";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUsers, updateUser } from "@/store/slices/adminUsersSlice";
import type { AdminUser } from "@/services/admin.service";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";

const ROLE_LABELS: Record<AppRole, string> = {
  PLAYER: "Player",
  ADMIN: "Admin",
  SUPER_ADMIN: "Super admin",
};
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

/**
 * Button visibility mirrors the server policy so staff aren't offered actions that
 * will be refused. The server re-checks everything (including "last super admin",
 * which the client can't know, hence the large count passed here).
 */
const allowed = (actor: Actor, user: AdminUser, change: UserChange) =>
  checkUserChange(
    actor,
    { id: user.id, role: user.role, disabled: user.disabledAt !== null },
    change,
    Number.MAX_SAFE_INTEGER,
  ).ok;

export function AdminUsersPanel({ actor }: { actor: Actor }) {
  const dispatch = useAppDispatch();
  const { items, loading, loaded, nextCursor, updating, error, query } = useAppSelector(
    (s) => s.adminUsers,
  );
  const [q, setQ] = useState("");
  const [role, setRole] = useState<AppRole | "">("");

  useEffect(() => {
    dispatch(fetchUsers({ query: {} }));
  }, [dispatch]);

  function onSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    dispatch(fetchUsers({ query: { q: q.trim() || undefined, role: role || undefined } }));
  }

  function change(user: AdminUser, update: UserChange, confirmText: string) {
    if (!window.confirm(confirmText)) return;
    dispatch(updateUser({ id: user.id, change: update }));
  }

  return (
    <section aria-labelledby="users-heading" className="flex flex-col gap-3">
      <h2 id="users-heading" className="text-lg font-semibold">
        All users
      </h2>

      <form onSubmit={onSearch} role="search" className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="user-search" className="sr-only">
          Search by email
        </label>
        <input
          id="user-search"
          type="search"
          placeholder="Search by email"
          maxLength={254}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2"
        />
        <label htmlFor="role-filter" className="sr-only">
          Filter by role
        </label>
        <select
          id="role-filter"
          value={role}
          onChange={(e) => setRole(e.target.value as AppRole | "")}
          className="rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2"
        >
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary" loading={loading && !loaded}>
          Search
        </Button>
      </form>

      {error && <Alert>{error.message}</Alert>}

      <div className="overflow-x-auto rounded-md border border-zinc-800">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-900 text-zinc-400">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Email</th>
              <th scope="col" className="px-3 py-2 font-medium">Role</th>
              <th scope="col" className="px-3 py-2 font-medium">Status</th>
              <th scope="col" className="px-3 py-2 font-medium">Created</th>
              <th scope="col" className="px-3 py-2 font-medium">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {items.map((user) => {
              const busy = updating.includes(user.id);
              const disabled = user.disabledAt !== null;
              const otherStaffRole: StaffRole | null =
                user.role === "ADMIN" ? "SUPER_ADMIN" : user.role === "SUPER_ADMIN" ? "ADMIN" : null;

              return (
                <tr key={user.id}>
                  <td className="px-3 py-2">
                    {user.email}
                    {user.id === actor.id && <span className="ml-2 text-xs text-zinc-500">(you)</span>}
                  </td>
                  <td className="px-3 py-2">{ROLE_LABELS[user.role]}</td>
                  <td className="px-3 py-2">
                    {disabled ? (
                      <span className="text-red-400">Disabled</span>
                    ) : user.mustChangePassword ? (
                      <span className="text-amber-300">Pending password change</span>
                    ) : (
                      <span className="text-emerald-400">Active</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-zinc-400">{dateFormat.format(new Date(user.createdAt))}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-2">
                      {otherStaffRole && allowed(actor, user, { role: otherStaffRole }) && (
                        <Button
                          variant="secondary"
                          loading={busy}
                          onClick={() =>
                            change(
                              user,
                              { role: otherStaffRole },
                              `Change ${user.email} to ${ROLE_LABELS[otherStaffRole]}? They will be signed out.`,
                            )
                          }
                        >
                          Make {ROLE_LABELS[otherStaffRole].toLowerCase()}
                        </Button>
                      )}
                      {allowed(actor, user, { disabled: !disabled }) && (
                        <Button
                          variant={disabled ? "secondary" : "danger"}
                          loading={busy}
                          onClick={() =>
                            change(
                              user,
                              { disabled: !disabled },
                              disabled
                                ? `Re-enable ${user.email}?`
                                : `Disable ${user.email}? They will be signed out everywhere.`,
                            )
                          }
                        >
                          {disabled ? "Enable" : "Disable"}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {loaded && items.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-zinc-400">
                  No users found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {nextCursor && (
        <div>
          <Button
            variant="secondary"
            loading={loading}
            onClick={() => dispatch(fetchUsers({ query: { ...query, cursor: nextCursor }, append: true }))}
          >
            Load more
          </Button>
        </div>
      )}
    </section>
  );
}
