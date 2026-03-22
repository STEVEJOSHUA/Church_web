import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { authAPI, LoginResponse } from "@/api/auth";
import { readAdminFromAccessToken } from "@/utils/jwtPayload";

export interface SessionUser {
  userId: string;
  personId?: string;
  admin: boolean;
}

interface AuthContextType {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string, portal: "admin" | "user") => Promise<void>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function applyAuthPayload(data: LoginResponse["data"]) {
  localStorage.setItem("access_token", data.access_token);
  localStorage.setItem("refresh_token", data.refresh_token);
  localStorage.setItem("user_id", data.user_id);
  localStorage.setItem("user_admin", data.admin ? "true" : "false");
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
    const legacyRole = localStorage.getItem("user_role");
    const personId = localStorage.getItem("person_id") || undefined;

    let admin = adminStr === "true" || legacyRole === "admin";
    if (token) {
      const fromJwt = readAdminFromAccessToken(token);
      if (fromJwt !== null) admin = fromJwt;
    }

    if (token && userId) {
      setUser({ userId, personId, admin });
    }
    setLoading(false);
  }, []);

  const login = async (email: string, password: string, portal: "admin" | "user") => {
    try {
      let response: LoginResponse;
      if (portal === "admin") {
        response = await authAPI.adminLogin(email, password);
      } else {
        response = await authAPI.userLogin(email, password);
      }

      if (response.success && response.data) {
        applyAuthPayload(response.data);
        setUser({
          userId: response.data.user_id,
          personId: response.data.person_id || undefined,
          admin: response.data.admin,
        });
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Login failed";
      throw new Error(msg);
    }
  };

  const logout = async () => {
    try {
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
