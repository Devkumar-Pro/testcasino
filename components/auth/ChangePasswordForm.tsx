"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { changePasswordSchema } from "@/lib/validation/auth";
import { homeFor } from "@/lib/auth/routes";
import { isStaff } from "@/lib/auth/roles";
import { STAFF_MIN_PASSWORD_LENGTH } from "@/lib/auth/config";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { changePassword, clearAuthError } from "@/store/slices/authSlice";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { Alert } from "@/components/ui/Alert";
import {
  formErrorMessage,
  serverFieldErrors,
  zodFieldErrors,
  type FieldErrors,
} from "@/components/auth/form-utils";

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { pending, error, user } = useAppSelector((s) => s.auth);
  const staff = user ? isStaff(user.role) : false;
  const minLength = staff ? STAFF_MIN_PASSWORD_LENGTH : 8;

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [done, setDone] = useState(false);

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  function reset() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirm("");
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;

    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    const errors: FieldErrors = parsed.success ? {} : zodFieldErrors(parsed.error);
    if (!errors.newPassword && newPassword.length < minLength) {
      errors.newPassword = `Password must be at least ${minLength} characters`;
    }
    if (newPassword !== confirm) errors.confirm = "Passwords do not match";
    if (!parsed.success || Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    const result = await dispatch(changePassword(parsed.data));
    reset();
    if (changePassword.fulfilled.match(result)) {
      if (forced) {
        router.replace(homeFor(result.payload.role));
        router.refresh();
      } else {
        setDone(true);
      }
    } else {
      setFieldErrors(serverFieldErrors(result.payload ?? null));
    }
  }

  const formError = error?.code === "VALIDATION_ERROR" ? null : formErrorMessage(error);

  return (
    <form
      // POST: if JS has not loaded yet, a native submit must never put the password in the URL.
      method="post"
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-4"
      aria-label="Change password"
    >
      {forced && (
        <Alert tone="info">
          Your account uses a temporary password. Choose a new one to continue.
        </Alert>
      )}
      {done && <Alert tone="info">Password changed. Your other devices were signed out.</Alert>}
      {formError && <Alert>{formError}</Alert>}

      {/* Hidden username field so password managers save the new password against the right account. */}
      <input type="email" name="username" autoComplete="username" value={user?.email ?? ""} readOnly hidden />

      <TextField
        label={forced ? "Temporary password" : "Current password"}
        type="password"
        name="currentPassword"
        autoComplete="current-password"
        required
        maxLength={128}
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
        error={fieldErrors.currentPassword}
      />
      <TextField
        label="New password"
        type="password"
        name="newPassword"
        autoComplete="new-password"
        required
        minLength={minLength}
        maxLength={128}
        hint={`At least ${minLength} characters. A passphrase works well.`}
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        error={fieldErrors.newPassword}
      />
      <TextField
        label="Confirm new password"
        type="password"
        name="confirm"
        autoComplete="new-password"
        required
        maxLength={128}
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        error={fieldErrors.confirm}
      />

      <Button type="submit" loading={pending}>
        Change password
      </Button>
    </form>
  );
}
