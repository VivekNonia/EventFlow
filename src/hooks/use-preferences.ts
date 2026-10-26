import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "./use-theme";
import { ensureMyProfile } from "../services/profile-service";
import { getPreferences, updatePreferences, type PreferencesUpdate } from "../services/preferences-service";
import type { UserPreferences } from "../types/database";

const loadError = "We could not load your preferences. Please try again.";

export function usePreferences(userId: string | null) {
  const { setTheme } = useTheme();
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const active = useRef(false);
  const request = useRef(0);
  const currentUserId = useRef(userId);
  currentUserId.current = userId;

  const refresh = useCallback(async () => {
    const generation = ++request.current;
    setLoading(true);
    setError(null);
    setPreferences(null);

    if (!userId) {
      if (active.current && generation === request.current) {
        setLoading(false);
        setError("Sign in to edit your preferences.");
      }
      return;
    }

    try {
      let row = await getPreferences(userId);
      if (!row) {
        await ensureMyProfile();
        row = await getPreferences(userId);
      }
      if (!row) throw new Error(loadError);
      if (active.current && currentUserId.current === userId && generation === request.current) {
        setPreferences(row);
        setTheme(row.theme);
      }
    } catch (cause) {
      if (active.current && currentUserId.current === userId && generation === request.current) {
        setError(cause instanceof Error ? cause.message : loadError);
      }
    } finally {
      if (active.current && currentUserId.current === userId && generation === request.current) setLoading(false);
    }
  }, [setTheme, userId]);

  useEffect(() => {
    active.current = true;
    void refresh();
    return () => {
      active.current = false;
      request.current++;
    };
  }, [refresh]);

  const save = useCallback(async (update: PreferencesUpdate) => {
    if (!userId || !preferences || loading || saving) throw new Error("Preferences are not ready to save.");
    const generation = ++request.current;
    setSaving(true);
    setError(null);
    try {
      const row = await updatePreferences(userId, update);
      if (active.current && currentUserId.current === userId && generation === request.current) {
        setPreferences(row);
        if (update.theme !== undefined) setTheme(row.theme);
      }
      return row;
    } catch (cause) {
      if (active.current && currentUserId.current === userId && generation === request.current) {
        setError(cause instanceof Error ? cause.message : "We could not save your preferences. Please try again.");
      }
      throw cause;
    } finally {
      if (active.current && currentUserId.current === userId && generation === request.current) setSaving(false);
    }
  }, [loading, preferences, saving, setTheme, userId]);

  return { preferences, loading, saving, error, refresh, save };
}
