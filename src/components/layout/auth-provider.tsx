"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

interface AuthState {
  profile: Profile | null;
  loading: boolean;
  unread: number;
  maintenanceNotice: string;
  refreshProfile: () => Promise<void>;
  refreshUnread: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** Admin sessions end after this much inactivity (no mouse, keyboard, touch or scroll). */
const ADMIN_IDLE_MS = 30 * 60 * 1000;

/** Where a user lands after signing out: admins go back to the separate admin portal. */
function loginPathFor(isAdmin: boolean) {
  return isAdmin ? "/admin/login" : "/login";
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [unread, setUnread] = useState(0);
  const [maintenanceNotice, setMaintenanceNotice] = useState("");
  const isAdminRef = useRef(false);

  const refreshProfile = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setProfile(null);
      setLoading(false);
      return;
    }
    const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
    setProfile(data as Profile | null);
    setLoading(false);
  }, [supabase]);

  const refreshUnread = useCallback(async () => {
    const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("is_read", false);
    setUnread(count ?? 0);
  }, [supabase]);

  useEffect(() => {
    // Initial load of profile, unread count, and the maintenance banner.
    refreshProfile();
    refreshUnread();
    supabase
      .from("system_settings")
      .select("value")
      .eq("key", "maintenance_notice")
      .maybeSingle()
      .then(({ data }) => setMaintenanceNotice(data?.value ?? ""));

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        const wasAdmin = isAdminRef.current || window.location.pathname.startsWith("/admin");
        setProfile(null);
        router.replace(loginPathFor(wasAdmin));
      }
    });
    const timer = setInterval(refreshUnread, 30000);
    return () => {
      sub.subscription.unsubscribe();
      clearInterval(timer);
    };
  }, [supabase, refreshProfile, refreshUnread, router]);

  const signOut = useCallback(async () => {
    const wasAdmin = isAdminRef.current;
    await supabase.auth.signOut();
    router.replace(loginPathFor(wasAdmin));
    router.refresh();
  }, [supabase, router]);

  // Admin accounts are signed out automatically after a period of inactivity.
  const isAdmin = profile?.role === "admin";
  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);
  useEffect(() => {
    if (!isAdmin) return;
    let timer: ReturnType<typeof setTimeout>;
    const expire = async () => {
      await supabase.auth.signOut();
      router.replace("/admin/login?error=timeout");
    };
    const reset = () => {
      clearTimeout(timer);
      timer = setTimeout(expire, ADMIN_IDLE_MS);
    };
    const events = ["mousedown", "keydown", "touchstart", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
    reset();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, reset));
    };
  }, [isAdmin, supabase, router]);

  return (
    <AuthContext.Provider value={{ profile, loading, unread, maintenanceNotice, refreshProfile, refreshUnread, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
