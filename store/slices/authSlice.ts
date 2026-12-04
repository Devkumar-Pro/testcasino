import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { authService, type PublicUser } from "@/services/auth.service";
import { toApiError, type ApiErrorPayload } from "@/lib/api/errors";
import { postAuthEvent } from "@/lib/auth/client/broadcast";
import type { ChangePasswordInput, LoginInput, RegisterInput } from "@/lib/validation/auth";

/**
 * Client view of the session, for UI only. The server decides access on every
 * request; nothing here grants or checks permissions.
 */
export type AuthStatus = "authenticated" | "anonymous";

export type AuthState = {
  user: PublicUser | null;
  status: AuthStatus;
  pending: boolean;
  error: ApiErrorPayload | null;
};

export const initialAuthState: AuthState = {
  user: null,
  status: "anonymous",
  pending: false,
  error: null,
};

export const login = createAsyncThunk<PublicUser, LoginInput, { rejectValue: ApiErrorPayload }>(
  "auth/login",
  async (input, { rejectWithValue }) => {
    try {
      const user = await authService.login(input);
      postAuthEvent({ type: "logged-in" });
      return user;
    } catch (err) {
      return rejectWithValue(toApiError(err));
    }
  },
);

export const register = createAsyncThunk<
  PublicUser,
  RegisterInput,
  { rejectValue: ApiErrorPayload }
>("auth/register", async (input, { rejectWithValue }) => {
  try {
    const user = await authService.register(input);
    postAuthEvent({ type: "logged-in" });
    return user;
  } catch (err) {
    return rejectWithValue(toApiError(err));
  }
});

export const changePassword = createAsyncThunk<
  PublicUser,
  ChangePasswordInput,
  { rejectValue: ApiErrorPayload }
>("auth/changePassword", async (input, { rejectWithValue }) => {
  try {
    const user = await authService.changePassword(input);
    // Other devices were signed out; other tabs in this browser share the new cookies.
    postAuthEvent({ type: "logged-in" });
    return user;
  } catch (err) {
    return rejectWithValue(toApiError(err));
  }
});

/** Always ends signed out locally, even if the server call fails. */
export const logout = createAsyncThunk("auth/logout", async (scope: "this" | "all" = "this") => {
  try {
    await (scope === "all" ? authService.logoutAll() : authService.logout());
  } finally {
    postAuthEvent({ type: "logged-out" });
  }
});

const authSlice = createSlice({
  name: "auth",
  initialState: initialAuthState,
  reducers: {
    /** Sync with the server-rendered session (initial load and after router.refresh()). */
    sessionHydrated(state, action: PayloadAction<PublicUser | null>) {
      state.user = action.payload;
      state.status = action.payload ? "authenticated" : "anonymous";
    },
    signedOut(state) {
      state.user = null;
      state.status = "anonymous";
      state.error = null;
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    const pending = (state: AuthState) => {
      state.pending = true;
      state.error = null;
    };
    const fulfilled = (state: AuthState, action: PayloadAction<PublicUser>) => {
      state.pending = false;
      state.user = action.payload;
      state.status = "authenticated";
    };
    const rejected = (state: AuthState, action: { payload?: ApiErrorPayload }) => {
      state.pending = false;
      state.error = action.payload ?? toApiError(null);
    };

    builder
      .addCase(login.pending, pending)
      .addCase(login.fulfilled, fulfilled)
      .addCase(login.rejected, rejected)
      .addCase(register.pending, pending)
      .addCase(register.fulfilled, fulfilled)
      .addCase(register.rejected, rejected)
      .addCase(changePassword.pending, pending)
      .addCase(changePassword.fulfilled, fulfilled)
      .addCase(changePassword.rejected, rejected)
      .addCase(logout.pending, (state) => {
        state.pending = true;
      })
      .addCase(logout.fulfilled, (state) => {
        Object.assign(state, initialAuthState);
      })
      .addCase(logout.rejected, (state) => {
        Object.assign(state, initialAuthState);
      });
  },
});

export const { sessionHydrated, signedOut, clearAuthError } = authSlice.actions;
export const authReducer = authSlice.reducer;
