import { create } from "zustand";
import { getSupabase } from "@/lib/supabase";
import { errorText } from "@/lib/commerce";
import { useCartStore } from "@/store/cartStore";
function classifyAuthError(error) {
  const message = error?.message || error?.toString() || "";
  const lower = message.toLowerCase();
  if (lower.includes("invalid login") || lower.includes("wrong password") || lower.includes("email not confirmed") || lower.includes("not confirmed")) {
    if (lower.includes("email not confirmed") || lower.includes("not confirmed")) {
      return { message: "Email not verified. Please check your inbox and confirm your account before signing in.", code: "email_not_confirmed" };
    }
    return { message: "Invalid email or password.", code: "invalid_credentials" };
  }
  if (lower.includes("user not found") || lower.includes("no user") || lower.includes("email does not exist")) {
    return { message: "Invalid email or password.", code: "invalid_credentials" };
  }
  if (lower.includes("rate limit") || lower.includes("too many requests") || lower.includes("429")) {
    return { message: "Too many login attempts. Please wait a moment and try again.", code: "rate_limit" };
  }
  if (lower.includes("failed to fetch") || lower.includes("network") || lower.includes("fetch") || lower.includes("connection")) {
    return { message: "Unable to reach Supabase. Please check your internet connection and Supabase configuration.", code: "network_error" };
  }
  if (lower.includes("not configured")) {
    return { message: "Supabase is not configured. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.", code: "supabase_not_configured" };
  }
  return { message: errorText(error), code: "unknown" };
}
const useAuthStore = create((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  sessionChecked: false,
  error: null,
  errorCode: null,
  lastCheckedAt: null,
  login: async (email, password) => {
    const supabase = getSupabase();
    if (!supabase) {
      set({ error: "Supabase is not configured.", errorCode: "supabase_not_configured", isLoading: false, sessionChecked: true });
      return false;
    }
    set({ isLoading: true, error: null, errorCode: null, sessionChecked: true });
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      const classified = classifyAuthError(error);
      set({ error: classified.message, errorCode: classified.code, isLoading: false, sessionChecked: true });
      return false;
    }
    await get().refreshProfile();
    return get().isAuthenticated;
  },
  signup: async (email, password, fullName, phone) => {
    const supabase = getSupabase();
    if (!supabase) {
      set({ error: "Supabase is not configured.", errorCode: "supabase_not_configured", isLoading: false, sessionChecked: true });
      return false;
    }
    set({ isLoading: true, error: null, errorCode: null, sessionChecked: true });
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, phone: phone ?? "" } }
    });
    if (error) {
      const classified = classifyAuthError(error);
      set({ error: classified.message, errorCode: classified.code, isLoading: false, sessionChecked: true });
      return false;
    }
    if (!data.session) {
      set({
        error: "Account created. Confirm the email if confirmation is enabled, then sign in. New accounts are customers until an owner assigns a staff role.",
        errorCode: null,
        isLoading: false,
        sessionChecked: true
      });
      return false;
    }
    await get().refreshProfile();
    return get().isAuthenticated;
  },
  logout: async () => {
    const supabase = getSupabase();
    if (supabase) await supabase.auth.signOut();
    set({ user: null, isAuthenticated: false, sessionChecked: true, error: null, errorCode: null, lastCheckedAt: null });
  },
  resetPassword: async (email) => {
    const supabase = getSupabase();
    if (!supabase) {
      set({ error: "Supabase is not configured.", errorCode: "supabase_not_configured", sessionChecked: true });
      return false;
    }
    set({ isLoading: true, error: null, errorCode: null, sessionChecked: true });
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });
    if (error) {
      const classified = classifyAuthError(error);
      set({ error: classified.message, errorCode: classified.code, isLoading: false, sessionChecked: true });
      return false;
    }
    set({
      error: "If an account exists for this email, a password reset link has been sent. Check your inbox.",
      errorCode: null,
      isLoading: false,
      sessionChecked: true
    });
    return true;
  },
  clearError: () => {
    set({ error: null, errorCode: null });
  },
  /**
   * Fast session check for page loads / navigation.
   * Uses getSession() (localStorage, instant — no network call).
   * Falls back to refreshProfile() only when the session cannot be resolved locally.
   */
  /**
   * Fast session check for page loads / navigation.
   * Uses getSession() (localStorage, instant — no network round-trip).
   * Sets isAuthenticated immediately so public pages render without waiting.
   * Profile is loaded in the background; admin Guard waits for `user` to be non-null.
   * Runs silently — does not set isLoading, so the page never shows a "Checking session" blocker.
   */
  checkAuth: async () => {
    const supabase = getSupabase();
    if (!supabase) {
      set({ user: null, isAuthenticated: false, sessionChecked: true, lastCheckedAt: Date.now() });
      return;
    }
    const now = Date.now();
    const { user: currentUser, lastCheckedAt } = get();
    if (lastCheckedAt && now - lastCheckedAt < 3e5 && currentUser) {
      set({ sessionChecked: true });
      return;
    }
    const { data: session, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !session?.user) {
      set({ user: null, isAuthenticated: false, sessionChecked: true, lastCheckedAt: now });
      return;
    }
    set({ isAuthenticated: true, sessionChecked: true, lastCheckedAt: now });
    if (!currentUser || currentUser.id !== session.user.id) {
      void supabase.from("profiles").select("*").eq("id", session.user.id).maybeSingle().then(({ data: profile, error: profileError }) => {
        if (profileError) {
          set({ user: null, isAuthenticated: false });
          return;
        }
        if (!profile || profile.account_status !== "active") {
          if (profile) void supabase.auth.signOut();
          set({ user: null, isAuthenticated: false });
          return;
        }
        set({ user: profile, isAuthenticated: true });
        try {
          void useCartStore.getState().syncFromServer();
        } catch {
        }
      });
    }
  },
  /**
   * Full profile refresh used right after login/signup.
   * Uses getUser() (server-side validation) for reliability immediately after auth state change.
   */
  refreshProfile: async () => {
    const supabase = getSupabase();
    if (!supabase) {
      set({ user: null, isAuthenticated: false, isLoading: false, sessionChecked: true, lastCheckedAt: Date.now() });
      return;
    }
    const now = Date.now();
    const { user: currentUser, isAuthenticated: currentAuth, lastCheckedAt } = get();
    if (lastCheckedAt && now - lastCheckedAt < 3e5 && currentUser) {
      set({ isLoading: false, sessionChecked: true });
      return;
    }
    set({ isLoading: true });
    try {
      const { data: authUser, error: userError } = await supabase.auth.getUser();
      if (userError || !authUser?.user) {
        set({ user: null, isAuthenticated: false, isLoading: false, sessionChecked: true, lastCheckedAt: now });
        return;
      }
      const sessionUser = authUser.user;
      if (currentUser && currentUser.id === sessionUser.id && currentAuth) {
        set({ isLoading: false, lastCheckedAt: now });
        return;
      }
      const { data: profile, error: profileError } = await supabase.from("profiles").select("*").eq("id", sessionUser.id).maybeSingle();
      if (profileError) throw profileError;
      if (!profile || profile.account_status !== "active") {
        await supabase.auth.signOut();
        set({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          sessionChecked: true,
          lastCheckedAt: now,
          error: profile ? "This account is suspended." : "No profile was found for this account.",
          errorCode: profile ? "account_suspended" : "no_profile"
        });
        return;
      }
      set({ user: profile, isAuthenticated: true, isLoading: false, error: null, errorCode: null, lastCheckedAt: now });
      try {
        await useCartStore.getState().syncFromServer();
      } catch {
      }
    } catch (error) {
      set({ user: null, isAuthenticated: false, isLoading: false, sessionChecked: true, lastCheckedAt: now, error: errorText(error), errorCode: "unknown" });
    }
  }
}));
export {
  useAuthStore
};
//# sourceMappingURL=auth.js.map
