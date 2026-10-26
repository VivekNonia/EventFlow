import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { apiClient } from "../lib/api-client";
import {
  requestPasswordReset as requestPasswordResetService,
  signInWithPassword,
  signOut as signOutService,
  signUpWithPassword,
  updatePassword as updatePasswordService,
  type AuthData,
} from "../services/auth-service";
import { ensureMyProfile, getProfile, updateProfile as updateProfileService, type EditableProfileUpdate } from "../services/profile-service";
import type { ApiSession, ApiUser, AuthSessionResponse } from "../types/api";
import type { Profile } from "../types/database";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

type AuthContextValue = {
  status: AuthStatus;
  session: ApiSession | null;
  user: ApiUser | null;
  profile: Profile | null;
  profileLoading: boolean;
  profileError: string | null;
  error: string | null;
  signIn: (email: string, password: string) => Promise<AuthData>;
  signUp: (email: string, password: string, fullName: string) => Promise<AuthData>;
  requestPasswordReset: (email: string) => Promise<void>;
  updatePassword: (currentPassword: string, newPassword: string) => Promise<ApiUser>;
  updateProfile: (update: EditableProfileUpdate) => Promise<Profile>;
  refreshProfile: () => Promise<Profile | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [session, setSession] = useState<ApiSession | null>(null);
  const [user, setUser] = useState<ApiUser | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sessionRequestStarted = useRef(false);
  const profileRequestId = useRef(0);

  useEffect(() => {
    if (sessionRequestStarted.current) return;
    sessionRequestStarted.current = true;

    void apiClient.get<AuthSessionResponse>("/auth/session").then((response) => {
      setUser(response.authenticated ? response.user : null);
      setSession(response.authenticated ? {} : null);
      setStatus(response.authenticated && response.user ? "authenticated" : "unauthenticated");
      setError(null);
    }).catch((cause: unknown) => {
      setStatus("error");
      setError(cause instanceof Error ? cause.message : "We could not restore your session. Please try again.");
    });
  }, []);

  const refreshProfile = useCallback(async () => {
    const currentUser = user;
    if (!currentUser) {
      setProfile(null);
      setProfileError(null);
      setProfileLoading(false);
      return null;
    }
    const requestId = ++profileRequestId.current;
    setProfileLoading(true);
    setProfileError(null);
    try {
      const nextProfile = await getProfile(currentUser.id) ?? await ensureMyProfile();
      if (requestId === profileRequestId.current) setProfile(nextProfile);
      return nextProfile;
    } catch (profileLoadError) {
      const message = profileLoadError instanceof Error ? profileLoadError.message : "We could not load your profile. Please try again.";
      if (requestId === profileRequestId.current) {
        setProfile(null);
        setProfileError(message);
      }
      throw profileLoadError;
    } finally {
      if (requestId === profileRequestId.current) setProfileLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (status !== "authenticated") return;
    void refreshProfile().catch(() => undefined);
  }, [refreshProfile, status]);

  const runAuthAction = useCallback(async <T,>(action: () => Promise<T>) => {
    setError(null);
    try {
      return await action();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Authentication failed. Please try again.");
      throw actionError;
    }
  }, []);

  const applyAuthData = useCallback((data: AuthData) => {
    profileRequestId.current += 1;
    setSession(data.session);
    setUser(data.user);
    setStatus("authenticated");
    setError(null);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    status,
    session,
    user,
    profile,
    profileLoading,
    profileError,
    error,
    signIn: (email, password) => runAuthAction(async () => {
      const data = await signInWithPassword(email, password);
      applyAuthData(data);
      return data;
    }),
    signUp: (email, password, fullName) => runAuthAction(async () => {
      const data = await signUpWithPassword(email, password, fullName);
      applyAuthData(data);
      return data;
    }),
    requestPasswordReset: (email) => runAuthAction(() => requestPasswordResetService(email)),
    updatePassword: (currentPassword, newPassword) => runAuthAction(async () => {
      const data = await updatePasswordService(currentPassword, newPassword);
      applyAuthData(data);
      return data.user;
    }),
    updateProfile: (update) => runAuthAction(async () => {
      if (!user) throw new Error("You must be signed in to update your profile.");
      const nextProfile = await updateProfileService(user.id, update);
      setProfile(nextProfile);
      setProfileError(null);
      return nextProfile;
    }),
    refreshProfile,
    signOut: () => runAuthAction(async () => {
      await signOutService();
      profileRequestId.current += 1;
      setSession(null);
      setUser(null);
      setProfile(null);
      setProfileError(null);
      setStatus("unauthenticated");
    }),
  }), [applyAuthData, error, profile, profileError, profileLoading, refreshProfile, runAuthAction, session, status, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
