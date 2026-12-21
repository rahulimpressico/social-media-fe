import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { api, refreshAccessToken } from "../../services/api";
import { useAuth, type User } from "../../store/auth";

/** Restore the session on first load using the httpOnly refresh cookie. */
export function useBootstrapSession() {
  const { setToken, setUser, setReady } = useAuth();
  useEffect(() => {
    (async () => {
      const t = await refreshAccessToken();
      if (t) {
        setToken(t);
        try { setUser(await api<User>("/auth/me")); } catch { /* stays signed out */ }
      }
      setReady();
    })();
  }, [setToken, setUser, setReady]);
}

export function useSignOut() {
  const qc = useQueryClient();
  return async () => {
    await api("/auth/logout", { method: "POST" }).catch(() => {});
    useAuth.getState().clear();
    qc.clear();
  };
}

export async function signIn(email: string, password: string) {
  const { access_token } = await api<{ access_token: string }>("/auth/login", { method: "POST", json: { email, password } });
  useAuth.getState().setToken(access_token);
  useAuth.getState().setUser(await api<User>("/auth/me"));
}
