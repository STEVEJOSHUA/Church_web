import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { authAPI, LoginResponse } from "@/api/auth";
import { toast } from "sonner";
import { clearPushSubscriptionOnLogout } from "@/hooks/usePwa";
import {
  readAdminFromAccessToken,
  readVolunteerFromAccessToken,
  readPermissionsFromAccessToken,
} from "@/utils/jwtPayload";

export type AuthPortal = "admin" | "user" | "volunteer";

export interface SessionUser {
  userId: string;
  personId?: string;
  admin: boolean;
  volunteer: boolean;
  permissions: string[];
  portal: AuthPortal;
}

interface AuthContextType {
  user: SessionUser | null;
  loading: boolean;
  requestCode: (identifier: string, portal: AuthPortal, channel?: "sms" | "email") => Promise<{ message: string; smsEnabled: boolean }>;
  verifyCode: (identifier: string, code: string, portal: AuthPortal) => Promise<void>;
  passwordLogin: (identifier: string, password: string, portal: AuthPortal) => Promise<{ temporary: boolean }>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function portalFromFlags(admin: boolean, volunteer: boolean): AuthPortal {
  if (admin) return "admin";
  if (volunteer) return "volunteer";
  return "user";
}

function applyAuthPayload(data: LoginResponse["data"], portal: AuthPortal) {
  localStorage.setItem("access_token", data.access_token);
  localStorage.setItem("refresh_token", data.refresh_token);
  localStorage.setItem("user_id", data.user_id);
  localStorage.setItem("user_admin", data.admin ? "true" : "false");
  localStorage.setItem("user_volunteer", data.volunteer ? "true" : "false");
  localStorage.setItem("user_permissions", JSON.stringify(data.permissions || []));
  localStorage.setItem("user_portal", portal);
  localStorage.removeItem("user_role");
  if (data.person_id) {
    localStorage.setItem("person_id", data.person_id);
  } else {
    localStorage.removeItem("person_id");
  }
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    const userId = localStorage.getItem("user_id");
    const adminStr = localStorage.getItem("user_admin");
    const volunteerStr = localStorage.getItem("user_volunteer");
    const permissionsStr = localStorage.getItem("user_permissions");
    const portalStored = localStorage.getItem("user_portal") as AuthPortal | null;
    const legacyRole = localStorage.getItem("user_role");
    const personId = localStorage.getItem("person_id") || undefined;

    let admin = adminStr === "true" || legacyRole === "admin";
    let volunteer = volunteerStr === "true" || legacyRole === "volunteer";
    let permissions: string[] = [];
    if (permissionsStr) {
      try {
        const parsed = JSON.parse(permissionsStr);
        if (Array.isArray(parsed)) {
          permissions = parsed.filter((item): item is string => typeof item === "string");
        }
      } catch {
      }
    }
    if (token) {
      const fromJwtAdmin = readAdminFromAccessToken(token);
      if (fromJwtAdmin !== null) admin = fromJwtAdmin;
      const fromJwtVolunteer = readVolunteerFromAccessToken(token);
      if (fromJwtVolunteer !== null) volunteer = fromJwtVolunteer;
      const fromJwtPermissions = readPermissionsFromAccessToken(token);
      if (fromJwtPermissions !== null) permissions = fromJwtPermissions;
    }

    const portal = portalStored || portalFromFlags(admin, volunteer);

    if (token && userId) {
      setUser({ userId, personId, admin, volunteer, permissions, portal });
    }
    setLoading(false);
  }, []);

  // All portals share one browser storage, so signing in or out in another tab
  // replaces this tab's session. Reload so this tab never keeps showing one
  // account's screens while sending another account's requests.
  const currentUserId = user?.userId;
  useEffect(() => {
    if (!currentUserId) return;
    const onStorage = (e: StorageEvent) => {
      if (e.storageArea !== localStorage || (e.key !== null && e.key !== "user_id")) return;
      if (localStorage.getItem("user_id") === currentUserId) return;
      try {
        sessionStorage.setItem("account_switched", "1");
      } catch {
      }
      window.location.reload();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [currentUserId]);

  useEffect(() => {
    let switched = false;
    try {
      switched = sessionStorage.getItem("account_switched") === "1";
      sessionStorage.removeItem("account_switched");
    } catch {
    }
    if (!switched) return;
    const timer = window.setTimeout(
      () =>
        toast.info("You signed in or out in another tab, so this tab now follows that account. To use two accounts at once, use a private window or another browser.", {
          duration: 10000,
        }),
      600,
    );
    return () => window.clearTimeout(timer);
  }, []);

  const requestCode = async (identifier: string, portal: AuthPortal, channel?: "sms" | "email") => {
    const response = await authAPI.requestCode(portal, identifier, channel);
    return { message: response.data?.message || response.message, smsEnabled: response.data?.smsEnabled !== false };
  };

  const startSession = (response: Awaited<ReturnType<typeof authAPI.verifyCode>>, portal: AuthPortal) => {
    if (response.success && response.data) {
      applyAuthPayload(response.data, portal);
      setUser({
        userId: response.data.user_id,
        personId: response.data.person_id || undefined,
        admin: response.data.admin,
        volunteer: response.data.volunteer ?? false,
        permissions: response.data.permissions || [],
        portal,
      });
    }
  };

  const verifyCode = async (identifier: string, code: string, portal: AuthPortal) => {
    startSession(await authAPI.verifyCode(portal, identifier, code), portal);
  };

  const passwordLogin = async (identifier: string, password: string, portal: AuthPortal) => {
    const response = await authAPI.passwordLogin(portal, identifier, password);
    startSession(response, portal);
    return { temporary: Boolean(response.data?.password_temporary) };
  };

  const logout = async () => {
    try {
      await clearPushSubscriptionOnLogout();
      await authAPI.logout();
    } catch {
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        requestCode,
        verifyCode,
        passwordLogin,
        logout,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
