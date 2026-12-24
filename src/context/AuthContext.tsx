import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { Profile } from '../types/database';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  isConfigured: boolean;
  isAdmin: boolean;
  googleEnabled: boolean;
  signInWithEmail: (email: string, password: string) => Promise<{ error: string | null }>;
  signUpWithEmail: (
    email: string,
    password: string,
    fullName: string,
    targetYear?: number
  ) => Promise<{ error: string | null; needsVerification?: boolean }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [googleEnabled, setGoogleEnabled] = useState<boolean>(false);

  const fetchProfile = useCallback(async (userId: string, authUser?: User | null) => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      const existing = data as Profile;
      const metaAvatar =
        (authUser?.user_metadata?.avatar_url as string | undefined) ||
        (authUser?.user_metadata?.picture as string | undefined) ||
        null;

      // Sync Google avatar once if user hasn't set one yet
      if (!existing.avatar_url && metaAvatar) {
        const { data: updated } = await supabase
          .from('profiles')
          .update({ avatar_url: metaAvatar })
          .eq('id', userId)
          .select('*')
          .maybeSingle();
        if (updated) {
          setProfile(updated as Profile);
          return;
        }
      }

      setProfile(existing);
      return;
    }

    // Self-healing: if a user somehow has no profile row yet, create one safely
    if (authUser) {
      const fullName =
        (authUser.user_metadata?.full_name as string | undefined) ||
        (authUser.user_metadata?.name as string | undefined) ||
        authUser.email?.split('@')[0] ||
        'Student';
      const avatarUrl =
        (authUser.user_metadata?.avatar_url as string | undefined) ||
        (authUser.user_metadata?.picture as string | undefined) ||
        null;

      const { data: inserted } = await supabase
        .from('profiles')
        .upsert(
          {
            id: authUser.id,
            full_name: fullName,
            email: authUser.email ?? '',
            role: 'student',
            target_exam: 'JEE Main 2027',
            target_year: 2027,
            avatar_url: avatarUrl,
            account_status: 'active',
          },
          { onConflict: 'id', ignoreDuplicates: true }
        )
        .select('*')
        .maybeSingle();

      if (inserted) {
        setProfile(inserted as Profile);
        return;
      }

      const { data: refetched } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      setProfile((refetched as Profile) ?? null);
      return;
    }

    setProfile(null);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (url && anon) {
      fetch(`${url}/auth/v1/settings`, { headers: { apikey: anon } })
        .then((r) => (r.ok ? r.json() : null))
        .then((settings) => {
          if (active && settings?.external) {
            setGoogleEnabled(Boolean(settings.external.google));
          }
        })
        .catch(() => {
          // Ignore network error; default false
        });
    }

    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      if (!active) return;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      if (currentSession?.user) {
        fetchProfile(currentSession.user.id).finally(() => {
          if (active) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        fetchProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Supabase is not configured. Check .env settings.' };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  }, []);

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      fullName: string,
      targetYear?: number
    ) => {
      if (!supabase) return { error: 'Supabase is not configured. Check .env settings.' };
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
          data: {
            full_name: fullName,
            target_year: targetYear ?? null,
          },
        },
      });
      if (error) return { error: error.message };
      // Never assign role here; DB trigger always assigns 'student'
      return {
        error: null,
        needsVerification: !data.session,
      };
    },
    []
  );

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return { error: 'Supabase is not configured. Check .env settings.' };
    if (!googleEnabled) {
      return {
        error:
          'Google Sign-In is not enabled on Supabase yet. Please use Email & Password, or enable Google OAuth in Supabase Dashboard.',
      };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`,
      },
    });
    return { error: error ? error.message : null };
  }, [googleEnabled]);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabase) return { error: 'Supabase is not configured. Check .env settings.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error: error ? error.message : null };
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    if (!supabase) return { error: 'Supabase is not configured. Check .env settings.' };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setUser(null);
    setSession(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) await fetchProfile(user.id, user);
  }, [user, fetchProfile]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      profile,
      loading,
      isConfigured: isSupabaseConfigured,
      isAdmin: profile?.role === 'admin',
      googleEnabled,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      updatePassword,
      signOut,
      refreshProfile,
    }),
    [
      user,
      session,
      profile,
      loading,
      googleEnabled,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      sendPasswordReset,
      updatePassword,
      signOut,
      refreshProfile,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
