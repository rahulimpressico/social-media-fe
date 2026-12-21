import { create } from "zustand";
import { persist } from "zustand/middleware";

export type User = { id: string; email: string; full_name: string; timezone: string; email_verified: boolean; is_super_admin: boolean };

type AuthState = {
  token: string | null; // access token lives in memory only; the refresh token is an httpOnly cookie
  user: User | null;
  ready: boolean; // initial session restore finished
  setToken: (t: string | null) => void;
  setUser: (u: User | null) => void;
  setReady: () => void;
  clear: () => void;
};

export const useAuth = create<AuthState>((set) => ({
  token: null, user: null, ready: false,
  setToken: (token) => set({ token }),
  setUser: (user) => set({ user }),
  setReady: () => set({ ready: true }),
  clear: () => set({ token: null, user: null }),
}));

// Persist only the UI preference of which workspace is active.
export const useWorkspaceStore = create<{ id: string | null; set: (id: string | null) => void }>()(
  persist((set) => ({ id: null, set: (id) => set({ id }) }), { name: "smm-workspace" }),
);
