import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { authAPI, LoginResponse } from "@/api/auth";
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
  login: (mobile: string, password: string, portal: AuthPortal) => Promise<void>;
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

  const login = async (mobile: string, password: string, portal: AuthPortal) => {
    try {
      let response: LoginResponse;
      if (portal === "admin") {
        response = await authAPI.adminLogin(mobile, password);
      } else if (portal === "volunteer") {
        response = await authAPI.volunteerLogin(mobile, password);
      } else {
        response = await authAPI.userLogin(mobile, password);
      }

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
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Login failed";
      throw new Error(msg);
    }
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
        login,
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
