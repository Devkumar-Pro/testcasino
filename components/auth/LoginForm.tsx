"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { loginSchema } from "@/lib/validation/auth";
import { homeFor, ROUTES, safeNextPath } from "@/lib/auth/routes";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { clearAuthError, login } from "@/store/slices/authSlice";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { Alert } from "@/components/ui/Alert";
import {
  formErrorMessage,
  serverFieldErrors,
  zodFieldErrors,
  type FieldErrors,
} from "@/components/auth/form-utils";

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { pending, error } = useAppSelector((s) => s.auth);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;

    // Client validation is for UX only; the server validates again.
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(zodFieldErrors(parsed.error));
      return;
    }
    setFieldErrors({});

    const result = await dispatch(login(parsed.data));
    if (login.fulfilled.match(result)) {
      const user = result.payload;
      router.replace(
        user.mustChangePassword ? ROUTES.changePassword : safeNextPath(next, homeFor(user.role)),
      );
      router.refresh();
    } else {
      setPassword("");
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
      aria-label="Sign in"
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
        autoComplete="current-password"
        required
        maxLength={128}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        error={fieldErrors.password}
      />

      <Button type="submit" loading={pending}>
        Sign in
      </Button>

      <p className="text-sm text-zinc-400">
        No account?{" "}
        <Link href={ROUTES.register} className="text-emerald-400 hover:underline">
          Create one
        </Link>
      </p>
    </form>
  );
}
