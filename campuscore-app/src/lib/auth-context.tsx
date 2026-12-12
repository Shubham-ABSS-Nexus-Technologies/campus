import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest } from "./api";
import { registerDevicePushToken } from "./notifications";
import {
  clearAuthToken,
  clearSelectedSchool,
  clearSessionMeta,
  getAuthToken,
  getSelectedSchool,
  getSessionMeta,
  saveAuthToken,
  saveSelectedSchool,
  saveSessionMeta,
} from "./storage";
import type { MobileUser, RoleInfo, SchoolInfo } from "./types";

interface AuthContextValue {
  isReady: boolean;
  token: string | null;
  school: SchoolInfo | null;
  user: MobileUser | null;
  activeRole: string | null;
  roles: RoleInfo[];
  permissions: string[];
  homeRoute: string;
  selectSchool: (school: SchoolInfo) => Promise<void>;
  clearSchool: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  switchRole: (roleCode: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isReady, setIsReady] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [user, setUser] = useState<MobileUser | null>(null);
  const [activeRole, setActiveRole] = useState<string | null>(null);
  const [roles, setRoles] = useState<RoleInfo[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [homeRoute, setHomeRoute] = useState<string>("/");

  useEffect(() => {
    let mounted = true;
    const timeoutId = setTimeout(() => {
      if (mounted) setIsReady(true);
    }, 1500);

    (async () => {
      try {
        const [storedToken, storedSchool, storedMeta] = await Promise.all([
          getAuthToken(),
          getSelectedSchool(),
          getSessionMeta(),
        ]);
        if (!mounted) return;
        setToken(storedToken);
        setSchool(storedSchool);
        if (storedMeta) {
          setUser(storedMeta.user);
          setActiveRole(storedMeta.activeRole);
          setRoles(storedMeta.roles);
          setPermissions(storedMeta.permissions);
          setHomeRoute(storedMeta.homeRoute);
        }
      } catch {
        // Fallback cleanly on storage error
      } finally {
        clearTimeout(timeoutId);
        if (mounted) setIsReady(true);
      }
    })();

    return () => {
      mounted = false;
      clearTimeout(timeoutId);
    };
  }, []);

  const selectSchool = useCallback(async (chosen: SchoolInfo) => {
    await saveSelectedSchool(chosen);
    setSchool(chosen);
  }, []);

  const clearSchool = useCallback(async () => {
    await clearAuthToken();
    await clearSessionMeta();
    await clearSelectedSchool();
    setToken(null);
    setUser(null);
    setActiveRole(null);
    setRoles([]);
    setPermissions([]);
    setSchool(null);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!school) {
        throw new Error("Please select your school first.");
      }

      const data = await apiRequest<{
        token: string;
        user: MobileUser;
        activeRole: string;
        roles: RoleInfo[];
        permissions: string[];
        school: SchoolInfo;
        homeRoute: string;
      }>("/api/mobile/login", {
        method: "POST",
        schoolSlug: school.slug,
        body: JSON.stringify({ email, password }),
      });

      await saveAuthToken(data.token);
      await saveSelectedSchool(data.school);
      await saveSessionMeta({
        user: data.user,
        activeRole: data.activeRole,
        roles: data.roles,
        permissions: data.permissions,
        homeRoute: data.homeRoute,
      });

      setToken(data.token);
      setSchool(data.school);
      setUser(data.user);
      setActiveRole(data.activeRole);
      setRoles(data.roles);
      setPermissions(data.permissions);
      setHomeRoute(data.homeRoute);

      void registerDevicePushToken(data.school.slug);
    },
    [school]
  );

  const switchRole = useCallback(
    async (roleCode: string) => {
      if (!school || !user) return;
      const res = await apiRequest<{ ok: boolean; activeRole: string; redirectTo?: string }>(
        "/api/auth/switch-role",
        {
          method: "POST",
          schoolSlug: school.slug,
          body: JSON.stringify({ roleCode }),
        }
      );
      const nextRole = res.activeRole ?? roleCode;
      const nextRoute = res.redirectTo ?? homeRoute;
      setActiveRole(nextRole);
      setHomeRoute(nextRoute);
      await saveSessionMeta({
        user,
        activeRole: nextRole,
        roles,
        permissions,
        homeRoute: nextRoute,
      });
    },
    [homeRoute, permissions, roles, school, user]
  );

  const signOut = useCallback(async () => {
    await clearAuthToken();
    await clearSessionMeta();
    setToken(null);
    setUser(null);
    setActiveRole(null);
    setRoles([]);
    setPermissions([]);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isReady,
        token,
        school,
        user,
        activeRole,
        roles,
        permissions,
        homeRoute,
        selectSchool,
        clearSchool,
        signIn,
        switchRole,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
