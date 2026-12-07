import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { bannerService, type AdminBanner, type BannerFields } from "@/services/banner.service";
import { toApiError, type ApiErrorPayload } from "@/lib/api/errors";
import { logout, signedOut } from "@/store/slices/authSlice";

export type AdminBannersState = {
  items: AdminBanner[];
  loading: boolean;
  loaded: boolean;
  /** Ids with a toggle/delete in flight, to disable their controls. */
  busy: string[];
  error: ApiErrorPayload | null;
};

const initialState: AdminBannersState = {
  items: [],
  loading: false,
  loaded: false,
  busy: [],
  error: null,
};

/** Same order as the server: sortOrder ascending, newest first within a tie. */
const byDisplayOrder = (a: AdminBanner, b: AdminBanner) =>
  a.sortOrder - b.sortOrder || b.createdAt.localeCompare(a.createdAt);

export const fetchBanners = createAsyncThunk<AdminBanner[], void, { rejectValue: ApiErrorPayload }>(
  "adminBanners/fetch",
  async (_, { rejectWithValue }) => {
    try {
      return await bannerService.list();
    } catch (err) {
      return rejectWithValue(toApiError(err));
    }
  },
);

/** Field-only updates (e.g. publish/unpublish). Uploads go through the form, outside Redux. */
export const updateBannerFields = createAsyncThunk<
  AdminBanner,
  { id: string; fields: Partial<BannerFields> },
  { rejectValue: ApiErrorPayload }
>("adminBanners/update", async ({ id, fields }, { rejectWithValue }) => {
  try {
    return await bannerService.update(id, fields);
  } catch (err) {
    return rejectWithValue(toApiError(err));
  }
});

export const deleteBanner = createAsyncThunk<string, string, { rejectValue: ApiErrorPayload }>(
  "adminBanners/delete",
  async (id, { rejectWithValue }) => {
    try {
      await bannerService.remove(id);
      return id;
    } catch (err) {
      return rejectWithValue(toApiError(err));
    }
  },
);

const release = (state: AdminBannersState, id: string) => {
  state.busy = state.busy.filter((busyId) => busyId !== id);
};

const adminBannersSlice = createSlice({
  name: "adminBanners",
  initialState,
  reducers: {
    /** After the form creates/updates a banner (File objects never enter the store). */
    bannerSaved(state, action: PayloadAction<AdminBanner>) {
      state.items = [action.payload, ...state.items.filter((b) => b.id !== action.payload.id)].sort(
        byDisplayOrder,
      );
    },
    clearBannersError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBanners.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchBanners.fulfilled, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.items = action.payload;
      })
      .addCase(fetchBanners.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? toApiError(null);
      })
      .addCase(updateBannerFields.pending, (state, action) => {
        state.busy.push(action.meta.arg.id);
        state.error = null;
      })
      .addCase(updateBannerFields.fulfilled, (state, action) => {
        release(state, action.payload.id);
        state.items = state.items
          .map((b) => (b.id === action.payload.id ? action.payload : b))
          .sort(byDisplayOrder);
      })
      .addCase(updateBannerFields.rejected, (state, action) => {
        release(state, action.meta.arg.id);
        state.error = action.payload ?? toApiError(null);
      })
      .addCase(deleteBanner.pending, (state, action) => {
        state.busy.push(action.meta.arg);
        state.error = null;
      })
      .addCase(deleteBanner.fulfilled, (state, action) => {
        release(state, action.payload);
        state.items = state.items.filter((b) => b.id !== action.payload);
      })
      .addCase(deleteBanner.rejected, (state, action) => {
        release(state, action.meta.arg);
        state.error = action.payload ?? toApiError(null);
      })
      // Staff data doesn't outlive the session.
      .addCase(signedOut, () => initialState)
      .addCase(logout.fulfilled, () => initialState)
      .addCase(logout.rejected, () => initialState);
  },
});

export const { bannerSaved, clearBannersError } = adminBannersSlice.actions;
export const adminBannersReducer = adminBannersSlice.reducer;
