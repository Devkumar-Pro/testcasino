import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { themeService, type AdminTheme } from "@/services/theme.service";
import { toApiError, type ApiErrorPayload } from "@/lib/api/errors";
import { logout, signedOut } from "@/store/slices/authSlice";

export type AdminThemesState = {
  items: AdminTheme[];
  loading: boolean;
  loaded: boolean;
  /** Ids with an activate/delete in flight, to disable their controls. */
  busy: string[];
  error: ApiErrorPayload | null;
};

const initialState: AdminThemesState = {
  items: [],
  loading: false,
  loaded: false,
  busy: [],
  error: null,
};

/** Same order as the server: built-ins first, then custom themes oldest first. */
const byDisplayOrder = (a: AdminTheme, b: AdminTheme) =>
  Number(b.isBuiltIn) - Number(a.isBuiltIn) || a.createdAt.localeCompare(b.createdAt);

export const fetchThemes = createAsyncThunk<AdminTheme[], void, { rejectValue: ApiErrorPayload }>(
  "adminThemes/fetch",
  async (_, { rejectWithValue }) => {
    try {
      return await themeService.list();
    } catch (err) {
      return rejectWithValue(toApiError(err));
    }
  },
);

export const activateTheme = createAsyncThunk<AdminTheme, string, { rejectValue: ApiErrorPayload }>(
  "adminThemes/activate",
  async (id, { rejectWithValue }) => {
    try {
      return await themeService.activate(id);
    } catch (err) {
      return rejectWithValue(toApiError(err));
    }
  },
);

export const deleteTheme = createAsyncThunk<string, string, { rejectValue: ApiErrorPayload }>(
  "adminThemes/delete",
  async (id, { rejectWithValue }) => {
    try {
      await themeService.remove(id);
      return id;
    } catch (err) {
      return rejectWithValue(toApiError(err));
    }
  },
);

const release = (state: AdminThemesState, id: string) => {
  state.busy = state.busy.filter((busyId) => busyId !== id);
};

const adminThemesSlice = createSlice({
  name: "adminThemes",
  initialState,
  reducers: {
    /** After the form creates/updates a theme (the form shows its own field errors). */
    themeSaved(state, action: PayloadAction<AdminTheme>) {
      state.items = [action.payload, ...state.items.filter((t) => t.id !== action.payload.id)].sort(
        byDisplayOrder,
      );
    },
    clearThemesError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchThemes.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchThemes.fulfilled, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.items = action.payload;
      })
      .addCase(fetchThemes.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? toApiError(null);
      })
      .addCase(activateTheme.pending, (state, action) => {
        state.busy.push(action.meta.arg);
        state.error = null;
      })
      .addCase(activateTheme.fulfilled, (state, action) => {
        release(state, action.payload.id);
        // Exactly one theme is active.
        state.items = state.items.map((t) =>
          t.id === action.payload.id ? action.payload : { ...t, isActive: false },
        );
      })
      .addCase(activateTheme.rejected, (state, action) => {
        release(state, action.meta.arg);
        state.error = action.payload ?? toApiError(null);
      })
      .addCase(deleteTheme.pending, (state, action) => {
        state.busy.push(action.meta.arg);
        state.error = null;
      })
      .addCase(deleteTheme.fulfilled, (state, action) => {
        release(state, action.payload);
        state.items = state.items.filter((t) => t.id !== action.payload);
      })
      .addCase(deleteTheme.rejected, (state, action) => {
        release(state, action.meta.arg);
        state.error = action.payload ?? toApiError(null);
      })
      // Staff data doesn't outlive the session.
      .addCase(signedOut, () => initialState)
      .addCase(logout.fulfilled, () => initialState)
      .addCase(logout.rejected, () => initialState);
  },
});

export const { themeSaved, clearThemesError } = adminThemesSlice.actions;
export const adminThemesReducer = adminThemesSlice.reducer;
