import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { authService, type DeviceSession } from "@/services/auth.service";
import { toApiError, type ApiErrorPayload } from "@/lib/api/errors";
import { logout, signedOut } from "@/store/slices/authSlice";
import { postAuthEvent } from "@/lib/auth/client/broadcast";

export type SessionsState = {
  items: DeviceSession[];
  loading: boolean;
  loaded: boolean;
  /** Ids currently being revoked, to disable their buttons. */
  revoking: string[];
  error: ApiErrorPayload | null;
};

const initialState: SessionsState = {
  items: [],
  loading: false,
  loaded: false,
  revoking: [],
  error: null,
};

export const fetchSessions = createAsyncThunk<
  DeviceSession[],
  void,
  { rejectValue: ApiErrorPayload }
>("sessions/fetch", async (_, { rejectWithValue }) => {
  try {
    return await authService.listSessions();
  } catch (err) {
    return rejectWithValue(toApiError(err));
  }
});

export const revokeDeviceSession = createAsyncThunk<
  { id: string; current: boolean },
  string,
  { rejectValue: ApiErrorPayload }
>("sessions/revoke", async (id, { rejectWithValue, dispatch }) => {
  try {
    const { current } = await authService.revokeSession(id);
    if (current) {
      dispatch(signedOut());
      postAuthEvent({ type: "logged-out" });
    }
    return { id, current };
  } catch (err) {
    return rejectWithValue(toApiError(err));
  }
});

const sessionsSlice = createSlice({
  name: "sessions",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSessions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSessions.fulfilled, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.items = action.payload;
      })
      .addCase(fetchSessions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? toApiError(null);
      })
      .addCase(revokeDeviceSession.pending, (state, action) => {
        state.revoking.push(action.meta.arg);
        state.error = null;
      })
      .addCase(revokeDeviceSession.fulfilled, (state, action) => {
        state.revoking = state.revoking.filter((id) => id !== action.payload.id);
        state.items = state.items.filter((s) => s.id !== action.payload.id);
      })
      .addCase(revokeDeviceSession.rejected, (state, action) => {
        state.revoking = state.revoking.filter((id) => id !== action.meta.arg);
        state.error = action.payload ?? toApiError(null);
      })
      // Never keep another user's device list around after sign-out.
      .addCase(signedOut, () => initialState)
      .addCase(logout.fulfilled, () => initialState)
      .addCase(logout.rejected, () => initialState);
  },
});

export const sessionsReducer = sessionsSlice.reducer;
