import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { authReducer, initialAuthState } from "@/store/slices/authSlice";
import { sessionsReducer } from "@/store/slices/sessionsSlice";
import { adminUsersReducer } from "@/store/slices/adminUsersSlice";
import { adminBannersReducer } from "@/store/slices/adminBannersSlice";
import { adminThemesReducer } from "@/store/slices/adminThemesSlice";
import type { PublicUser } from "@/services/auth.service";

const rootReducer = combineReducers({
  auth: authReducer,
  sessions: sessionsReducer,
  adminUsers: adminUsersReducer,
  adminBanners: adminBannersReducer,
  adminThemes: adminThemesReducer,
});

export type RootState = ReturnType<typeof rootReducer>;

/**
 * One store per browser session (created in StoreProvider), never a module-level
 * singleton: on the server a shared store would leak one user's state into another's render.
 */
export function makeStore(initialUser: PublicUser | null = null) {
  return configureStore({
    reducer: rootReducer,
    preloadedState: {
      auth: {
        ...initialAuthState,
        user: initialUser,
        status: initialUser ? "authenticated" : "anonymous",
      },
    },
    devTools: process.env.NODE_ENV !== "production",
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore["dispatch"];
