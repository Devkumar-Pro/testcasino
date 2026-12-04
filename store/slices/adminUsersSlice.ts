import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { adminService, type AdminUser, type UserListQuery } from "@/services/admin.service";
import { toApiError, type ApiErrorPayload } from "@/lib/api/errors";
import { logout, signedOut } from "@/store/slices/authSlice";
import type { StaffRole } from "@/lib/auth/roles";

export type AdminUsersState = {
  items: AdminUser[];
  query: UserListQuery;
  nextCursor: string | null;
  loading: boolean;
  loaded: boolean;
  /** Ids with an update in flight, to disable their controls. */
  updating: string[];
  error: ApiErrorPayload | null;
};

const initialState: AdminUsersState = {
  items: [],
  query: {},
  nextCursor: null,
  loading: false,
  loaded: false,
  updating: [],
  error: null,
};

export const fetchUsers = createAsyncThunk<
  { users: AdminUser[]; nextCursor: string | null; append: boolean },
  { query: UserListQuery; append?: boolean },
  { rejectValue: ApiErrorPayload }
>("adminUsers/fetch", async ({ query, append = false }, { rejectWithValue }) => {
  try {
    return { ...(await adminService.listUsers(query)), append };
  } catch (err) {
    return rejectWithValue(toApiError(err));
  }
});

export const updateUser = createAsyncThunk<
  AdminUser,
  { id: string; change: { role?: StaffRole; disabled?: boolean } },
  { rejectValue: ApiErrorPayload }
>("adminUsers/update", async ({ id, change }, { rejectWithValue }) => {
  try {
    return await adminService.updateUser(id, change);
  } catch (err) {
    return rejectWithValue(toApiError(err));
  }
});

const adminUsersSlice = createSlice({
  name: "adminUsers",
  initialState,
  reducers: {
    /** After createStaff (called outside Redux so the one-time password never enters the store). */
    userAdded(state, action: PayloadAction<AdminUser>) {
      state.items = [action.payload, ...state.items.filter((u) => u.id !== action.payload.id)];
    },
    clearAdminError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchUsers.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.query = action.meta.arg.query;
      })
      .addCase(fetchUsers.fulfilled, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.items = action.payload.append ? [...state.items, ...action.payload.users] : action.payload.users;
        state.nextCursor = action.payload.nextCursor;
      })
      .addCase(fetchUsers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload ?? toApiError(null);
      })
      .addCase(updateUser.pending, (state, action) => {
        state.updating.push(action.meta.arg.id);
        state.error = null;
      })
      .addCase(updateUser.fulfilled, (state, action) => {
        state.updating = state.updating.filter((id) => id !== action.payload.id);
        state.items = state.items.map((u) => (u.id === action.payload.id ? action.payload : u));
      })
      .addCase(updateUser.rejected, (state, action) => {
        state.updating = state.updating.filter((id) => id !== action.meta.arg.id);
        state.error = action.payload ?? toApiError(null);
      })
      // Never keep user data around after sign-out.
      .addCase(signedOut, () => initialState)
      .addCase(logout.fulfilled, () => initialState)
      .addCase(logout.rejected, () => initialState);
  },
});

export const { userAdded, clearAdminError } = adminUsersSlice.actions;
export const adminUsersReducer = adminUsersSlice.reducer;
