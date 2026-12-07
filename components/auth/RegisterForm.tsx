"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { registerSchema } from "@/lib/validation/auth";
import { DEFAULT_AFTER_LOGIN, ROUTES } from "@/lib/auth/routes";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { clearAuthError, register } from "@/store/slices/authSlice";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { Alert } from "@/components/ui/Alert";
import {
  formErrorMessage,
  serverFieldErrors,
  zodFieldErrors,
  type FieldErrors,
} from "@/components/auth/form-utils";

export function RegisterForm() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { pending, error } = useAppSelector((s) => s.auth);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;

    const parsed = registerSchema.safeParse({ email, password });
    const errors: FieldErrors = parsed.success ? {} : zodFieldErrors(parsed.error);
    if (password !== confirm) errors.confirm = "Passwords do not match";
    if (!parsed.success || errors.confirm) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    const result = await dispatch(register(parsed.data));
    if (register.fulfilled.match(result)) {
      router.replace(DEFAULT_AFTER_LOGIN);
      router.refresh();
    } else {
      setPassword("");
      setConfirm("");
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
      aria-label="Create account"
    >
      {formError && <Alert>{formError}</Alert>}

      <TextField
        label="Email"
        type="email"
        name="email"
        autoComplete="username"
        inputMode="email"
        required
        maxLength={254}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        error={fieldErrors.email}
      />
      <TextField
        label="Password"
        type="password"
        name="password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={128}
        hint="At least 8 characters. A passphrase works well."
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldErrors.password}
      />
      <TextField
        label="Confirm password"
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
        Create account
      </Button>

      <p className="text-sm text-zinc-400">
        Already have an account?{" "}
        <Link href={ROUTES.login} className="text-emerald-400 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
